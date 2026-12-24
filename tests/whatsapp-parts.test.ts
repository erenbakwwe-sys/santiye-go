import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSession, step } from '../src/lib/whatsapp/flow.ts';
import { toListingRecord } from '../src/lib/whatsapp/fields.ts';
import { matchCategory } from '../src/lib/whatsapp/extract.ts';
import { CATEGORIES as SITE } from '../src/lib/mock-data.ts';
import type { CategoryInfo, InboundEvent, OutboundMessage } from '../src/lib/whatsapp/types.ts';
import { deps } from './whatsapp-fixtures.ts';

/** Sitedeki tüm kategoriler (yalnız hizmet verilen ana kategori bota yüklenmez). */
const cats: CategoryInfo[] = SITE.filter((m) => m.allowed_listing_types!.some((t) => t !== 'service')).flatMap((m) => [
  { id: m.id, slug: m.slug, name: m.name, parentSlug: null },
  ...m.subcategories!.map((s) => ({ id: s.id, slug: s.slug, name: s.name, parentSlug: m.slug })),
]);
const T = (text: string): InboundEvent => ({ kind: 'text', text });
const B = (id: string): InboundEvent => ({ kind: 'interactive', id, title: '' });

async function run(events: InboundEvent[]) {
  let s = newSession('905551112233', 'Ahmet Yılmaz');
  const d = { ...deps(), categories: cats };
  const all: OutboundMessage[] = [];
  for (const e of events) {
    const r = await step(s, e, d);
    s = r.session;
    all.push(...r.messages);
  }
  return { s, all, last: all[all.length - 1] };
}

test('yedek parça akışı: satılık/kiralık sorulmaz, parçaya uygun kayıt oluşur', async () => {
  const r = await run([
    B('menu_listing'), T('yedek parça'), B('cat_hidrolik-parcalar'),
    T('Ekskavatör hidrolik pompası'), T('CAT 320D'), B('cond_used'),
    T('Ankara Çankaya'), T('85.000 TL'), B('skip'),
    { kind: 'image', url: 'https://x/1.jpg' }, T('tamam'), T('Yılmaz Parça'), B('name_profile'),
  ]);
  assert.equal(r.s.state, 'summary');
  assert.ok(!r.all.some((m) => /satılık mı, kiralık mı/.test(m.body)));
  assert.ok(!r.all.some((m) => /Makine (sıfır|hangi)/.test(m.body)));
  assert.match(r.last.body, /Uyumlu makine: CAT 320D/);
  assert.match(r.last.body, /Çıkma/);
  const rec = toListingRecord(r.s.data, cats, new Date())!;
  assert.equal(rec.categoryId, 'e8000000-0000-0000-0000-000000000002');
  assert.equal(rec.listingType, 'sale');
  assert.equal(rec.priceSale, 85000);
  assert.equal(rec.technicalSpecs.compatible_model, 'CAT 320D');
  assert.equal(rec.technicalSpecs.condition, 'Çıkma (kullanılmış)');
  assert.equal(rec.technicalSpecs.brand_model, undefined);
});

test('8 ana kategorili listede uzun adın tamamı açıklamada görünür', async () => {
  const { last } = await run([B('menu_listing')]);
  assert.equal(last.type, 'list');
  if (last.type !== 'list') return;
  assert.equal(last.rows.length, 7);
  for (const r of last.rows) if (r.title.length > 24) assert.equal(r.description, r.title);
});

test('makine ilanı yeni kategorilere kaymaz', () => {
  const m = (t: string) => matchCategory(t, cats)?.slug;
  assert.equal(m('JCB 3CX kırıcılı satılık'), 'jcb-beko-loder');
  assert.equal(m('Satılık dizel JCB, hidrolik kırıcı var, yürüyüş takımı yeni'), 'jcb-beko-loder');
  assert.equal(m('22 ton paletli ekskavatör, kova tırnakları sıfır'), 'ekskavator');
});
