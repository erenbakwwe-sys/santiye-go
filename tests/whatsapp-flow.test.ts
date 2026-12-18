import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSession, step } from '../src/lib/whatsapp/flow.ts';
import { toListingRecord } from '../src/lib/whatsapp/fields.ts';
import type { InboundEvent, OutboundMessage, SessionSnapshot } from '../src/lib/whatsapp/types.ts';
import { CATEGORIES, deps, scriptedExtractor } from './whatsapp-fixtures.ts';

const T = (text: string): InboundEvent => ({ kind: 'text', text });
const B = (id: string, title = ''): InboundEvent => ({ kind: 'interactive', id, title });
const IMG = (url: string): InboundEvent => ({ kind: 'image', url });

function bodies(msgs: OutboundMessage[]): string {
  return msgs.map((m) => m.body).join('\n---\n');
}

async function run(events: InboundEvent[], d = deps(), start?: SessionSnapshot) {
  let s = start ?? newSession('905551112233', 'Ahmet Yılmaz');
  let last: Awaited<ReturnType<typeof step>> | null = null;
  const all: OutboundMessage[] = [];
  const actions: string[] = [];
  for (const e of events) {
    last = await step(s, e, d);
    s = last.session;
    all.push(...last.messages);
    actions.push(...last.actions.map((a) => a.type));
  }
  return { s, last: last!, all, actions };
}

test('karşılama: yapay zeka tanıtımı, numara yayınlanmaz notu ve 3 düğme (başlık ≤ 20)', async () => {
  const { last } = await run([T('merhaba')]);
  const m = last.messages[0];
  assert.equal(m.type, 'buttons');
  assert.match(m.body, /yapay zeka asistanı/);
  assert.match(m.body, /telefon numaranız yayınlanmaz/);
  if (m.type === 'buttons') {
    assert.equal(m.buttons.length, 3);
    for (const b of m.buttons) assert.ok(b.title.length <= 20, b.title);
  }
});

test('tam akış (düğmelerle): iş makinesi satılık → özet → gönder', async () => {
  const r = await run([
    T('merhaba'),
    B('menu_listing'),
    B('grp_is-makineleri'),
    B('cat_ekskavator'),
    B('type_sale'),
    T('Komatsu PC200'),
    T('2015'),
    B('cond_used'),
    T('8.500'),
    T('Ankara Çankaya'),
    T('2,4 milyon'),
    B('skip'),
    IMG('https://x/1.jpg'),
    IMG('https://x/2.jpg'),
    T('tamam'),
    T('Yılmaz İnşaat'),
    B('name_profile'),
  ]);
  assert.equal(r.s.state, 'summary');
  const d = r.s.data;
  assert.equal(d.brand_model, 'Komatsu PC200');
  assert.equal(d.year, 2015);
  assert.equal(d.condition, 'used');
  assert.equal(d.working_hours, 8500);
  assert.equal(d.city_id, 6);
  assert.equal(d.district_id, 2001);
  assert.equal(d.price, 2400000);
  assert.deepEqual(d.photos, ['https://x/1.jpg', 'https://x/2.jpg']);
  assert.equal(d.company_name, 'Yılmaz İnşaat');
  assert.equal(d.contact_name, 'Ahmet Yılmaz');
  const summary = r.last.messages[0];
  assert.match(summary.body, /Komatsu PC200 Ekskavatör/);
  assert.match(summary.body, /2\.400\.000 TL/);
  assert.ok(summary.body.length <= 1024);

  const done = await step(r.s, B('confirm_yes'), deps());
  assert.equal(done.session.state, 'completed');
  assert.deepEqual(done.actions.map((a) => a.type), ['submit_listing']);
  const rec = toListingRecord(r.s.data, CATEGORIES, new Date());
  assert.ok(rec);
  assert.equal(rec!.listingType, 'sale');
  assert.equal(rec!.priceSale, 2400000);
  assert.equal(rec!.categoryId, 'c-ekskavator');
  assert.match(rec!.description, /Satılık Komatsu PC200/);
});

test('tek mesajda çoklu bilgi: yalnız eksikler sorulur', async () => {
  const msg = '2018 model JCB 3CX satılık, İstanbul Esenyurt, 1.2 milyon';
  const llm = scriptedExtractor({
    [msg]: {
      intent: 'provide_info',
      fields: {
        category_slug: 'jcb-beko-loder',
        listing_type: 'sale',
        brand_model: 'JCB 3CX',
        year: 2018,
        city: 'İstanbul',
        district: 'Esenyurt',
        price: 1200000,
      },
    },
  });
  const r = await run([T(msg)], deps(llm));
  const d = r.s.data;
  assert.equal(d.category_slug, 'jcb-beko-loder');
  assert.equal(d.group, 'is-makineleri');
  assert.equal(d.listing_type, 'sale');
  assert.equal(d.year, 2018);
  assert.equal(d.district_id, 1001);
  assert.equal(d.price, 1200000);
  // İlk eksik: sıfır/ikinci el
  assert.equal(r.s.state, 'details');
  assert.equal(d.awaiting, 'condition');
  assert.match(bodies(r.all), /yapay zeka asistanı/);
  assert.match(bodies(r.all), /sıfır mı, ikinci el mi/);
});

test('LLM uydurma yıl/fiyat döndürse de doğrulama atar', async () => {
  const llm = scriptedExtractor({
    'Komatsu': { intent: 'provide_info', fields: { brand_model: 'Komatsu', year: 3020, price: -5 } },
  });
  const r = await run([B('menu_listing'), B('grp_is-makineleri'), B('cat_ekskavator'), B('type_sale'), T('Komatsu')], deps(llm));
  assert.equal(r.s.data.year, undefined);
  assert.equal(r.s.data.price, undefined);
  assert.equal(r.s.data.awaiting, 'year');
});

test('eksik zorunlu alan atlanamaz, isteğe bağlı atlanır', async () => {
  const r = await run([B('menu_listing'), B('grp_is-makineleri'), B('cat_dozer'), B('type_rental'), T('geç')]);
  assert.equal(r.s.data.awaiting, 'brand_model');
  assert.match(bodies(r.last.messages), /gerekli/);
  const r2 = await run([T('CAT D6'), T('bilmiyorum')], deps(), r.s);
  assert.deepEqual(r2.s.data.skipped, ['year']);
  assert.equal(r2.s.data.awaiting, 'working_hours'); // kiralıkta sıfır/ikinci el sorulmaz
});

test('kiralık fiyatta süre sorulur (günlük/haftalık/aylık)', async () => {
  const base = await run([
    B('menu_listing'), B('grp_is-makineleri'), B('cat_dozer'), B('type_rental'),
    T('CAT D6'), B('skip'), B('skip'), T('Esenyurt'), T('15.000'),
  ]);
  assert.equal(base.s.data.price, 15000);
  assert.equal(base.s.data.awaiting, 'price_period');
  const r = await run([B('period_daily')], deps(), base.s);
  assert.equal(r.s.data.price_period, 'daily');
  const rec = toListingRecord({ ...r.s.data, photos: ['u'] }, CATEGORIES, new Date());
  assert.equal(rec!.priceDaily, 15000);
  assert.equal(rec!.priceSale, null);
});

test('malzeme: birim + birim fiyat → unit_rate, teklif alınır → custom_quote', async () => {
  const r = await run([
    B('menu_listing'), B('grp_yapi-malzemeleri'), B('cat_hazir-beton'), B('type_sale'),
    T('C30 hazır beton'), B('unit_m3'), T('geç'), T('İstanbul Kadıköy'), T('2.750 TL'),
  ]);
  assert.equal(r.s.data.unit, 'm3');
  assert.equal(r.s.data.price, 2750);
  const rec = toListingRecord({ ...r.s.data, photos: ['u'] }, CATEGORIES, new Date())!;
  assert.equal(rec.pricingType, 'unit_rate');
  assert.equal(rec.priceUnit, 'm3');
  assert.equal(rec.priceSale, 2750);
  const q = await run([B('price_quote')], deps(), { ...r.s, data: { ...r.s.data, price: undefined, awaiting: 'price' }, state: 'details' });
  assert.equal(q.s.data.price_on_request, true);
  assert.equal(toListingRecord({ ...q.s.data, photos: ['u'] }, CATEGORIES, new Date())!.pricingType, 'custom_quote');
});

async function toSummary() {
  return run([
    B('menu_listing'), B('grp_is-makineleri'), B('cat_ekskavator'), B('type_sale'),
    T('Hitachi ZX210'), T('2019'), B('cond_used'), B('skip'), T('Ankara Çankaya'), T('3 milyon'), T('çok temiz'),
    IMG('https://x/a.jpg'), B('photos_done'), B('firm_none'), B('name_profile'),
  ]);
}

test('düzenleme: fiyat değiştirilir ve özete dönülür', async () => {
  const s = await toSummary();
  assert.equal(s.s.state, 'summary');
  const e = await run([B('confirm_edit'), B('edit_price'), T('2.850.000')], deps(), s.s);
  assert.equal(e.s.state, 'summary');
  assert.equal(e.s.data.price, 2850000);
  assert.match(e.last.messages[0].body, /2\.850\.000 TL/);
});

test('düzenleme listesi en fazla 10 satır, başlıklar ≤ 24', async () => {
  const s = await toSummary();
  const e = await step(s.s, B('confirm_edit'), deps());
  const m = e.messages[0];
  assert.equal(m.type, 'list');
  if (m.type === 'list') {
    assert.ok(m.rows.length <= 10);
    for (const r of m.rows) assert.ok(r.title.length <= 24, r.title);
  }
});

test('iptal: özetten ya da akış ortasından', async () => {
  const s = await toSummary();
  const c = await step(s.s, B('confirm_cancel'), deps());
  assert.equal(c.session.state, 'completed');
  assert.deepEqual(c.actions, []);
  assert.deepEqual(c.session.data.photos, []);
  const mid = await run([B('menu_listing'), B('grp_nakliye'), T('iptal')]);
  assert.equal(mid.s.state, 'completed');
  assert.match(bodies(mid.last.messages), /iptal ettim/);
});

test('yetkiliye aktarma: anahtar kelime, düğme ve bilinmeyen soru', async () => {
  const a = await run([B('menu_listing'), T('bir yetkiliyle görüşmek istiyorum')]);
  assert.equal(a.s.state, 'handed_off');
  assert.equal(a.s.handedOff, true);
  assert.deepEqual(a.actions, ['handoff']);

  const b = await run([B('menu_human')]);
  assert.equal(b.s.state, 'handed_off');

  const q = await run([B('menu_info'), T('İlan vermek ücretli mi?')]);
  assert.equal(q.s.state, 'handed_off');
  assert.equal(q.s.handoffReason, 'soru');
  assert.match(bodies(q.all), /yetkili arkadaşımıza/);

  const fee = await run([B('menu_listing'), T('komisyon alıyor musunuz')]);
  assert.equal(fee.s.handoffReason, 'soru');

  // aktarıldıktan sonra bot susar (6 saatte bir hatırlatma)
  const after = await step(a.s, T('merhaba?'), deps());
  assert.equal(after.messages.length, 0);
  const later = await step(a.s, T('merhaba?'), deps(undefined, new Date('2026-12-18T20:00:00Z')));
  assert.equal(later.messages.length, 1);
});

test('"operatörlü" kelimesi yetkiliye aktarmaz', async () => {
  const r = await run([B('menu_listing'), B('grp_is-makineleri'), B('cat_vinc'), B('type_rental'), T('Liebherr operatörlü')]);
  assert.notEqual(r.s.state, 'handed_off');
  assert.equal(r.s.data.brand_model, 'Liebherr operatörlü');
});

test('küfür ısrarında sohbet kapanır, 12 saat sonra yeniden başlar', async () => {
  const r = await run([T('merhaba'), T('salak bot'), T('siktir')]);
  assert.equal(r.s.state, 'closed');
  assert.ok(r.actions.includes('close'));
  const quiet = await step(r.s, T('merhaba'), deps());
  assert.equal(quiet.messages.length, 0);
  const later = await step(r.s, T('merhaba'), deps(undefined, new Date('2026-12-19T10:00:00Z')));
  assert.equal(later.session.state, 'greeting');
  assert.equal(later.messages.length, 1);
});

test('alakasız mesaj: nazikçe konuya dön', async () => {
  const llm = scriptedExtractor({ 'maç kaç kaç?': { intent: 'off_topic', fields: {} } });
  const r = await run([B('menu_listing'), B('grp_nakliye'), B('cat_hafriyat-nakliyesi'), B('type_rental'), T('maç kaç kaç?')], deps(llm));
  assert.match(bodies(r.last.messages), /yalnızca ilan/);
  assert.equal(r.s.strikes, 1);
  assert.equal(r.s.state, 'details');
});

test('açıklamadaki telefon/IBAN temizlenir ve yönetici için işaretlenir', async () => {
  const r = await run([
    B('menu_listing'), B('grp_is-makineleri'), B('cat_ekskavator'), B('type_sale'),
    T('Hitachi ZX210'), B('skip'), B('cond_used'), B('skip'), T('Ankara Çankaya'), T('3 milyon'),
    T('Bakımlı, arayın 0532 123 45 67'),
  ]);
  assert.ok(!/0532|123 45 67/.test(r.s.data.description || ''), r.s.data.description);
  assert.equal(r.s.data.flags?.contact_removed, true);
  assert.match(bodies(r.all), /iletişim bilgilerini ilanda yayınlamıyoruz/);
});

test('fotoğraf: en az 1 zorunlu, en fazla 8', async () => {
  const base = await run([
    B('menu_listing'), B('grp_is-makineleri'), B('cat_ekskavator'), B('type_sale'),
    T('Hitachi ZX210'), B('skip'), B('cond_used'), B('skip'), T('Ankara Çankaya'), T('3 milyon'), B('skip'),
  ]);
  assert.equal(base.s.state, 'photos');
  const none = await step(base.s, T('tamam'), deps());
  assert.equal(none.session.state, 'photos');
  assert.match(bodies(none.messages), /en az bir fotoğraf/);
  const eight = await run(Array.from({ length: 8 }, (_, i) => IMG(`https://x/${i}.jpg`)), deps(), base.s);
  assert.equal(eight.s.data.photos?.length, 8);
  assert.equal(eight.s.state, 'company_name');
});

test('günlük ilan limiti dolduysa ilan başlatılmaz', async () => {
  const r = await step(newSession('905550000000'), B('menu_listing'), deps(), { recentListingCount: 5, dailyLimit: 5 });
  assert.equal(r.session.state, 'completed');
  assert.match(bodies(r.messages), /en fazla 5 ilan/);
});

test('ilçe iki kez bulunamazsa il merkezi seçilir ve işaretlenir', async () => {
  const r = await run([
    B('menu_listing'), B('grp_is-makineleri'), B('cat_dozer'), B('type_rental'), T('CAT D6'), B('skip'), B('skip'),
    T('Ankara'), T('Yenimahalle'), T('Yenimahallee'),
  ]);
  assert.equal(r.s.data.district_name, 'Merkez');
  assert.equal(r.s.data.flags?.district_guessed, true);
});

test('alt kategori listesi 10 satırı geçmez (12 iş makinesi → sayfalı)', async () => {
  const r = await run([B('menu_listing'), B('grp_is-makineleri')]);
  const m = r.last.messages[0];
  assert.equal(m.type, 'list');
  if (m.type === 'list') {
    assert.equal(m.rows.length, 10);
    assert.equal(m.rows[9].id, 'catpage_1');
  }
  const p2 = await step(r.s, B('catpage_1', 'Diğer seçenekler'), deps());
  const m2 = p2.messages[0];
  if (m2.type === 'list') assert.ok(m2.rows.some((x) => x.id === 'cat_jenerator'));
});

test('sesli mesaj metne çevrildiyse yazı gibi işlenir; çevrilemediyse yazı istenir', async () => {
  const base = await run([B('menu_listing'), B('grp_is-makineleri'), B('cat_dozer'), B('type_rental')]);
  const ok = await step(base.s, { kind: 'audio', transcript: 'CAT D6' }, deps());
  assert.equal(ok.session.data.brand_model, 'CAT D6');
  const fail = await step(base.s, { kind: 'audio', transcript: null }, deps());
  assert.match(bodies(fail.messages), /yazarak/i);
});

test('konum mesajı il/ilçe ve koordinatı doldurur', async () => {
  const base = await run([B('menu_listing'), B('grp_is-makineleri'), B('cat_dozer'), B('type_rental'), T('CAT D6'), B('skip'), B('skip')]);
  assert.equal(base.s.data.awaiting, 'location');
  const r = await step(base.s, { kind: 'location', lat: 41.03, lng: 28.67 }, deps());
  assert.equal(r.session.data.district_id, 1001);
  assert.equal(r.session.data.lat, 41.03);
  assert.equal(r.session.data.awaiting, 'price');
});

test('daha önce ilan veren satıcının adları hatırlanır', async () => {
  const s = { ...newSession('905551112233', 'Ahmet'), seller: { contactName: 'Ahmet Kaya', companyName: 'Kaya Hafriyat' } };
  const r = await run([
    B('menu_listing'), B('grp_nakliye'), B('cat_hafriyat-nakliyesi'), B('type_rental'),
    T('10 teker damperli kamyon'), B('skip'), T('Esenyurt'), B('price_quote'), B('skip'), IMG('https://x/1.jpg'), T('tamam'),
  ], deps(), s);
  assert.equal(r.s.state, 'summary');
  assert.match(r.last.messages[0].body, /Kaya Hafriyat/);
});
