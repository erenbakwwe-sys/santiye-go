import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/lib/calculators/math';
import { formatTr, parseTr } from '../src/lib/calculators/number';
import { CALCULATORS } from '../src/lib/calculators/registry';
import { CALC_SPECS, isVisible } from '../src/lib/calculators/specs';
import { CALCULATOR_CONTENT } from '../src/lib/calculators/content';
import { applySelect, calculatorQuoteHref, changeUnit, initialState, readForm } from '../src/lib/calculators/validate';
import { calculateDuvar, calculateIskeleMant } from '../src/lib/utils/constructionCalculators';

const near = (a: number, b: number, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('Türkçe sayı okuma', () => {
  const cases: [string, number | null][] = [
    ['12,5', 12.5], ['12.5', 12.5], ['1.250', 1250], ['1.250,5', 1250.5], ['1.250.000', 1250000], ['0,15', 0.15], ['0.150', 0.15],
    ['', null], ['-5', null], ['abc', null], ['1,2,3', null], ['12.50,5', null], ['1e5', null], ['5m', null],
  ];
  for (const [input, expected] of cases) assert.equal(parseTr(input), expected, input);
  assert.equal(formatTr(1234.5), '1.234,5');
});

test('elle hesaplanmış sonuçlar', () => {
  const c = m.concrete({ shape: 'box', length: 10, width: 8, height: 0.15, count: 1, waste: 5, mixer: 8 });
  near(c.net, 12); near(c.total, 12.6); assert.equal(c.mixers, 2);
  near(m.concrete({ shape: 'cylinder', length: 0.4, width: 0, height: 3, count: 1, waste: 0, mixer: 8 }).net, 0.377, 0.001);

  // Standart tablo: Ø8 0,395 · Ø12 0,888 · Ø16 1,578 · Ø32 6,313 kg/m
  for (const [d, kg] of [[8, 0.395], [12, 0.888], [16, 1.578], [32, 6.313]]) near(m.rebarKgPerMeter(d), kg, 0.001);
  near(m.rebar({ diameterMm: 12, barLength: 12, count: 100, waste: 0 }).net, 1065.4, 0.2);

  const h = m.excavation({ length: 20, width: 15, depth: 3, swell: 25, truck: 14 });
  assert.deepEqual([h.bank, h.loose, h.trips], [900, 1125, 81]);

  const v = m.craneCost({ days: 2, daily: 10000, transport: 5000, operatorDaily: 1000, fuelDaily: 500, vat: 20 });
  assert.deepEqual([v.net, v.vat, v.total, v.perDay], [28000, 5600, 33600, 16800]);

  const k = m.truckTrips({ load: 100, capacity: 20, distanceKm: 30, consumption: 35, fuelPrice: 10, otherPerTrip: 100 });
  assert.deepEqual([k.trips, k.km, k.liters, k.total, k.perTrip, k.perUnit], [5, 300, 105, 1550, 310, 15.5]);

  const t = m.bricks({ wallLength: 10, wallHeight: 1, openings: 0, brickLength: 0.19, brickHeight: 0.19, thickness: 0.085, joint: 0.01, waste: 0 });
  near(t.perM2, 25); assert.equal(t.count, 250); near(t.mortar, 0.0829, 0.0005);

  assert.deepEqual(m.cement({ volume: 1, dosage: 350, waste: 0, bag: 50 }), { kg: 350, bags: 7 });
  const b = m.buildingCost({ area: 100, floors: 2, unitCost: 1000, extra: 0, contingency: 10, vat: 20 });
  near(b.total, 264000); near(b.perM2, 1320);
  const p = m.paint({ area: 100, openings: 10, coats: 2, coverage: 10, waste: 0, can: 15 });
  assert.deepEqual([p.liters, p.cans], [18, 2]);
  // 600×600×9 mm karo, 3 mm derz: (1200/360000)·9·3·1,6 = 0,144 kg/m²
  const f = m.tiles({ length: 5, width: 4, tileLength: 0.6, tileWidth: 0.6, joint: 0.003, thickness: 0.009, waste: 10, perBox: 4, adhesive: 5 });
  near(f.grout, 2.88); assert.equal(f.count, 61); assert.equal(f.boxes, 16); assert.equal(f.adhesive, 100);
  const pk = m.parquet({ length: 5, width: 4, waste: 8, pack: 2.4, doors: 0.9 });
  near(pk.needed, 21.6); assert.equal(pk.packs, 9); near(pk.skirting, 17.1);
  assert.equal(m.plaster({ area: 100, thicknessCm: 2, consumption: 14, waste: 0, bag: 35 }).bags, 80);
  const s = m.sand({ length: 10, width: 10, thickness: 0.1, compaction: 0, density: 1.6, truckTon: 16 });
  near(s.tons, 16); assert.equal(s.trucks, 1);
  near(m.formwork({ element: 'kolon', a: 0.4, b: 0.6, h: 3, count: 10, waste: 5 }).total, 63);
  near(m.formwork({ element: 'kiris', a: 0.25, b: 4, h: 0.35, count: 1, waste: 0 }).net, 3.8);
  near(m.machineFuel({ litersPerHour: 15, hoursPerDay: 8, days: 10, fuelPrice: 50 }).cost, 60000);
});

test('15 aracın hepsi tanımlı, örneği çalışıyor, metni tam', () => {
  assert.equal(CALCULATORS.length, 15);
  assert.deepEqual(Object.keys(CALC_SPECS).sort(), CALCULATORS.map((c) => c.slug).sort());
  assert.deepEqual(Object.keys(CALCULATOR_CONTENT).sort(), CALCULATORS.map((c) => c.slug).sort());
  for (const { slug } of CALCULATORS) {
    const spec = CALC_SPECS[slug];
    const out = spec.run(spec.example);
    assert.ok(!out.error && out.headline && out.rows.length > 1, slug);
    assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(out)), slug);
    const { related, title, description } = CALCULATOR_CONTENT[slug];
    assert.ok(related.length && related.every((r) => r !== slug && CALC_SPECS[r]), slug);
    assert.ok(title.length <= 65 && description.length <= 160, `${slug} ${title.length} ${description.length}`);
  }
});

test('ilk açılış, hatalı ve aşırı değerler', () => {
  for (const [slug, spec] of Object.entries(CALC_SPECS)) {
    const start = initialState(spec);
    assert.deepEqual(readForm(spec, start).errors, {}, `${slug}: açılışta hata olmamalı`);
    for (const f of spec.fields) {
      if (f.kind !== 'number' || !isVisible(f, start.text)) continue;
      const bad = (value: string) => readForm(spec, { ...start, text: { ...start.text, [f.key]: value } });
      assert.ok(bad('abc').errors[f.key], `${slug}.${f.key}`);
      assert.ok(bad('999999999999').errors[f.key], `${slug}.${f.key} üst sınır`);
      if (!f.optional) assert.ok(bad('0').errors[f.key], `${slug}.${f.key} sıfır`);
    }
    // Her hazır seçenek geçerli değer doldurmalı
    for (const f of spec.fields) if (f.kind === 'select') for (const o of f.options) assert.deepEqual(readForm(spec, applySelect(spec, start, f.key, o.value)).errors, {}, `${slug}.${o.value}`);
  }
});

test('birim değişince ölçü aynı kalır', () => {
  for (const [slug, spec] of Object.entries(CALC_SPECS)) {
    for (const f of spec.fields) {
      if (f.kind !== 'number' || f.units.length < 2) continue;
      const st = { ...initialState(spec) };
      st.text = { ...st.text, [f.key]: '15' };
      const next = changeUnit(f, st, 1);
      near(parseTr(next.text[f.key])! * f.units[1].factor, 15 * f.units[0].factor, 1e-5);
      assert.equal(next.unit[f.key], 1, slug);
    }
  }
});

test('teklif bağlantısı sonucu taşır ve sınırlıdır', () => {
  const href = calculatorQuoteHref({ title: 'Hazır beton – 48 m³', lines: ['Hacim: 48 m³'], qty: 48.2, category: 'hazir-beton' });
  const q = new URL(href, 'https://x').searchParams;
  assert.equal(q.get('title'), 'Hazır beton – 48 m³');
  assert.equal(q.get('qty'), '48');
  assert.ok(q.get('description')!.includes('48 m³'));
  assert.ok(new URL(calculatorQuoteHref({ title: 'a', lines: ['b'.repeat(9000)], qty: 1e12, category: 'x' }), 'https://x').searchParams.get('description')!.length <= 1500);
});

test('eski hızlı hesap: tuğla ve boya miktarı gerçekçi', () => {
  assert.equal(calculateDuvar({ duvarAlani: 100, boslukAlani: 0, malzeme: 'tugla' }).adet, 2500);
  assert.equal(calculateIskeleMant({ cepheAlani: 500 }).boyaKova, 20);
});
