import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATEGORIES, DEMO_LISTINGS } from '../src/lib/mock-data';
import { getCategoryAttributes } from '../src/lib/services/attribute-service';
import { SPEC_LABELS_TR } from '../src/lib/utils/listing-specs';
import { adGroup, buildAdContent, type AdListing } from '../src/lib/share/ad-content';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const all = CATEGORIES.flatMap((m) => [m, ...(m.subcategories || [])]);
const parts = CATEGORIES.find((c) => c.slug === 'is-makinesi-yedek-parca')!;

/** Migration 55'ten önce canlı tabloda bulunan kimlikler. */
const inDbBefore55 = (id: string) =>
  /^a0{7}-0000-0000-0000-0{11}[1-3]$/.test(id) || /^b0{7}-/.test(id) || /^d0{7}-/.test(id) ||
  (/^c0{7}-/.test(id) && Number(id.slice(-2)) <= 10);

test('formdaki her kategori veritabanına kaydedilebilir bir kimlik taşır', () => {
  for (const c of all) assert.match(c.id, UUID, c.slug);
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  assert.equal(new Set(all.map((c) => c.slug)).size, all.length);
});

test('sonradan eklenen her kategori aynı kimlik, ad ve kısa adla migration 55te var', () => {
  const sql = readFileSync(new URL('../supabase/migrations/55_categories_catchup_and_spare_parts.sql', import.meta.url), 'utf8');
  for (const m of CATEGORIES) {
    if (!inDbBefore55(m.id)) assert.ok(sql.includes(`('${m.id}', null, '${m.name}', '${m.slug}'`), m.slug);
    for (const s of m.subcategories || []) {
      if (!inDbBefore55(s.id)) assert.ok(sql.includes(`('${s.id}', '${m.id}', '${s.name}', '${s.slug}'`), s.slug);
    }
  }
});

test('örnek ilanlar da var olan kategorilere bağlı', () => {
  const ids = new Set(all.map((c) => c.id));
  for (const l of DEMO_LISTINGS) assert.ok(ids.has(l.category_id), l.title);
});

test('yedek parça alanları: yalnız satış, hiçbir bilgi önceden seçili değil, ilanda etiketi var', async () => {
  assert.deepEqual(parts.allowed_listing_types, ['sale']);
  const attrs = await getCategoryAttributes(parts.slug);
  assert.deepEqual(attrs.map((a) => a.slug), ['compatible_model', 'part_number', 'condition', 'part_origin']);
  for (const a of attrs) {
    assert.equal(a.is_required, false);
    assert.ok(SPEC_LABELS_TR[a.slug], a.slug);
  }
  for (const c of CATEGORIES) assert.ok((await getCategoryAttributes(c.slug)).length > 0, c.slug);
});

const pump: AdListing = {
  id: 'x', title: 'Satılık Hidrolik Pompa', listing_type: 'sale', price_sale: 85000,
  category_slug: 'hidrolik-parcalar', category_name: 'Hidrolik Pompa, Silindir ve Hortum',
  technical_specs: { compatible_model: 'CAT 320D', part_number: '173-3381', condition: 'Çıkma (kullanılmış)', part_origin: 'Orijinal' },
  city_name: 'Ankara', district_name: 'Ostim',
};

test('reklam görseli yedek parçayı tanır', () => {
  for (const s of [parts, ...parts.subcategories!]) assert.equal(adGroup({ ...pump, category_slug: s.slug }), 'parca', s.slug);
  const c = buildAdContent(pump);
  assert.equal(`${c.lead} ${c.headline}`, 'SATILIK HİDROLİK POMPA');
  assert.deepEqual(c.specs.map((s) => `${s.value} ${s.label}`), ['CAT 320D uyumlu', 'Çıkma parça', 'Orijinal ürün']);
  assert.equal(c.price?.amount, '85.000 TL');
});

test('yedek parça: boş alan uydurulmaz, başlıktaki model tekrarlanmaz', () => {
  assert.deepEqual(buildAdContent({ ...pump, technical_specs: { compatible_model: '', condition: '', part_origin: '', part_number: '' } }).specs, []);
  const c = buildAdContent({ ...pump, title: 'CAT 320D Hidrolik Pompa' });
  assert.deepEqual(c.specs.map((s) => s.value), ['Çıkma', 'Orijinal', '173-3381']);
});
