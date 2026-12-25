import { parseTr } from './number';
import { isVisible, type CalcSpec, type Field, type NumberField, type Values } from './specs';

export interface FormState {
  text: Record<string, string>;
  /** Alan → seçili birimin sırası */
  unit: Record<string, number>;
}

const toText = (n: number) => String(+n.toFixed(6)).replace('.', ',');

export function initialState(spec: CalcSpec): FormState {
  const text: Record<string, string> = {};
  const unit: Record<string, number> = {};
  for (const f of spec.fields) {
    if (f.kind === 'select') text[f.key] = f.options[0].value;
    else {
      text[f.key] = f.initial === undefined ? '' : toText(f.initial);
      unit[f.key] = 0;
    }
  }
  return { text, unit };
}

/** Hazır ölçü seçilince ilgili alanlar dolar. */
export function applySelect(spec: CalcSpec, state: FormState, key: string, value: string): FormState {
  const field = spec.fields.find((f) => f.key === key);
  const text = { ...state.text, [key]: value };
  const unit = { ...state.unit };
  const fills = field?.kind === 'select' ? field.fills?.[value] : undefined;
  for (const [k, v] of Object.entries(fills || {})) {
    text[k] = toText(v);
    unit[k] = 0;
  }
  return { text, unit };
}

/** Birim değişince yazılı değer çevrilir: 15 cm → 0,15 m */
export function changeUnit(field: NumberField, state: FormState, next: number): FormState {
  const n = parseTr(state.text[field.key] || '');
  const from = field.units[state.unit[field.key] ?? 0].factor;
  const text = n === null ? state.text : { ...state.text, [field.key]: toText((n * from) / field.units[next].factor) };
  return { text, unit: { ...state.unit, [field.key]: next } };
}

export function readForm(spec: CalcSpec, state: FormState): { values: Values | null; errors: Record<string, string>; missing: boolean } {
  const values: Values = {};
  const errors: Record<string, string> = {};
  let missing = false;
  for (const f of spec.fields as Field[]) {
    if (!isVisible(f, state.text)) continue;
    const raw = (state.text[f.key] || '').trim();
    if (f.kind === 'select') {
      values[f.key] = raw;
      continue;
    }
    if (!raw) {
      if (f.optional) values[f.key] = 0;
      else missing = true;
      continue;
    }
    const parsed = parseTr(raw);
    const unit = f.units[state.unit[f.key] ?? 0];
    if (parsed === null) {
      errors[f.key] = 'Yalnız sayı yazın (ör. 12,5).';
      continue;
    }
    const n = parsed * unit.factor;
    if (f.integer && !Number.isInteger(n)) errors[f.key] = 'Tam sayı yazın.';
    else if (!f.optional && n <= 0) errors[f.key] = 'Sıfırdan büyük olmalı.';
    else if (f.min !== undefined && n < f.min && !(f.optional && n === 0)) errors[f.key] = `En az ${toText(f.min / unit.factor)} ${unit.label} olmalı.`;
    else if (n > f.max) errors[f.key] = `Çok büyük; en fazla ${toText(f.max / unit.factor)} ${unit.label}.`;
    values[f.key] = n;
  }
  return { values: missing || Object.keys(errors).length ? null : values, errors, missing };
}

/** Girdiyi okunur satırlara çevirir: teklif açıklaması ve sayfadaki örnek için. */
export function describeInputs(spec: CalcSpec, values: Values): string[] {
  const text = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)]));
  return spec.fields.flatMap((f) => {
    if (!isVisible(f, text)) return [];
    const v = values[f.key];
    if (f.kind === 'select') return [`${f.label}: ${f.options.find((o) => o.value === v)?.label ?? v}`];
    if (v === undefined || (f.optional && Number(v) === 0)) return [];
    const u = f.units[0];
    const shown = (Number(v) / u.factor).toLocaleString('tr-TR', { maximumFractionDigits: 3 });
    return [`${f.label}: ${u.label === '%' ? `%${shown}` : `${shown} ${u.label}`}`];
  });
}

/** Sonuç, mevcut teklif formuna adres parametresiyle gider; form uzunluk ve adedi ayrıca sınırlar. */
export function calculatorQuoteHref(p: { title: string; lines: string[]; qty: number; category: string }): string {
  const q = new URLSearchParams({
    from_calc: '1',
    title: p.title.slice(0, 200),
    description: `${p.lines.join('\n')}\n\nŞantiyeGO hesaplayıcısıyla hazırlandı; miktar tahminidir.`.slice(0, 1500),
    qty: String(Math.min(Math.max(1, Math.round(p.qty)), 1_000_000)),
    cat: p.category,
  });
  return `/teklif-iste?${q}`;
}
