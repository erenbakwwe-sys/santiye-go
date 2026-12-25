'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { CALC_SPECS, isVisible } from '@/lib/calculators/specs';
import { applySelect, calculatorQuoteHref, changeUnit, describeInputs, initialState, readForm } from '@/lib/calculators/validate';
import { track } from '@/lib/analytics/track';

const control = 'w-full px-3.5 rounded-md border border-slate-300 bg-white text-navy-900 focus:outline-none focus:border-orange-500';

export default function CalculatorForm({ slug, category }: { slug: string; category: string }) {
  const spec = CALC_SPECS[slug];
  const router = useRouter();
  const [state, setState] = useState(() => initialState(spec));
  const { values, errors, missing } = useMemo(() => readForm(spec, state), [spec, state]);
  const output = useMemo(() => (values ? spec.run(values) : null), [spec, values]);
  const done = output && !output.error ? output : null;

  const tracked = useRef(false);
  useEffect(() => {
    if (!done || tracked.current) return;
    tracked.current = true;
    track('calculator_used', { calculator: slug });
  }, [done, slug]);

  const goToQuote = () => {
    if (!done || !values) return;
    track('calculator_to_quote', { calculator: slug, category });
    router.push(
      calculatorQuoteHref({
        title: done.quoteTitle,
        qty: done.quoteQty,
        category,
        lines: [...describeInputs(spec, values), '', ...done.rows.map((r) => `${r.label}: ${r.value}`)],
      }),
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
      <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
        {spec.fields.filter((f) => isVisible(f, state.text)).map((f) => {
          const id = `calc-${f.key}`;
          const error = errors[f.key];
          const hintId = f.hint || error ? `${id}-hint` : undefined;
          return (
            <div key={f.key} className={f.kind === 'select' ? 'sm:col-span-2' : ''}>
              <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1.5">
                {f.label}
                {f.kind === 'number' && f.optional && <span className="text-slate-500 font-normal"> (isteğe bağlı)</span>}
              </label>
              {f.kind === 'select' ? (
                <select
                  id={id}
                  value={state.text[f.key]}
                  onChange={(e) => setState((s) => applySelect(spec, s, f.key, e.target.value))}
                  aria-describedby={hintId}
                  className={control}
                >
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              ) : (
                <div className="flex gap-2">
                  <input
                    id={id}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={state.text[f.key]}
                    placeholder={f.placeholder ? `Örn. ${f.placeholder}` : undefined}
                    onChange={(e) => setState((s) => ({ ...s, text: { ...s.text, [f.key]: e.target.value } }))}
                    aria-invalid={!!error}
                    aria-describedby={hintId}
                    className={`${control} min-w-0 flex-1 tabular ${error ? '!border-red-500' : ''}`}
                  />
                  {f.units.length > 1 ? (
                    <select
                      aria-label={`${f.label} birimi`}
                      value={state.unit[f.key]}
                      onChange={(e) => setState((s) => changeUnit(f, s, Number(e.target.value)))}
                      className="w-20 shrink-0 px-2 rounded-md border border-slate-300 bg-slate-50 text-navy-900"
                    >
                      {f.units.map((u, i) => (
                        <option key={u.label} value={i}>{u.label}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="shrink-0 self-center text-sm text-slate-500 min-w-[2rem]">{f.units[0].label}</span>
                  )}
                </div>
              )}
              {(error || f.hint) && (
                <p id={hintId} className={`mt-1 text-xs ${error ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
                  {error || f.hint}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="lg:col-span-2 lg:sticky lg:top-24 bg-navy-900 text-white rounded-2xl p-5 sm:p-6 min-h-[260px] flex flex-col" aria-live="polite">
        <h2 className="text-sm font-medium text-slate-300">Sonuç</h2>
        {done ? (
          <>
            <p className="mt-2 text-xl font-semibold leading-snug">{done.headline}</p>
            <dl className="mt-4 divide-y divide-navy-700 text-sm">
              {done.rows.map((r) => (
                <div key={r.label} className="flex justify-between gap-3 py-2">
                  <dt className="text-slate-300">{r.label}</dt>
                  <dd className="font-semibold tabular text-right">{r.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-slate-200">{spec.cta}</p>
            <button type="button" onClick={goToQuote} className="btn-primary mt-3 w-full">
              Bu sonuçla ücretsiz teklif al <ArrowRight className="w-5 h-5" />
            </button>
          </>
        ) : (
          <p className="mt-2 text-slate-200">
            {output?.error || (Object.keys(errors).length ? 'Kırmızı yazılı alanı düzeltin.' : missing ? 'Kutuları doldurun, sonuç burada hemen görünür.' : '')}
          </p>
        )}
      </div>
    </div>
  );
}
