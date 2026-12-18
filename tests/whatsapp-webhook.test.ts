import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeSignature, verifySignature } from '../src/lib/whatsapp/signature.ts';
import { parseWebhook } from '../src/lib/whatsapp/parse.ts';
import { buildMessagePayload } from '../src/lib/whatsapp/graph.ts';
import { parseTurkishNumber, wantsHuman, isAbusive } from '../src/lib/whatsapp/text.ts';
import { processWebhookPayload, type ProcessorDeps } from '../src/lib/whatsapp/processor.ts';
import { MemoryStore, RecordingSender, fakeMedia, fakeMediaStore } from '../src/lib/whatsapp/memory-store.ts';
import { ruleExtractor } from '../src/lib/whatsapp/extract.ts';
import { createGeoResolver } from '../src/lib/whatsapp/geo.ts';
import { CATEGORIES, fakeGeo } from './whatsapp-fixtures.ts';
import { samplePayload } from '../scripts/whatsapp-samples.ts';

test('imza: doğru imza kabul, yanlış/eksik imza ret', () => {
  const body = JSON.stringify({ a: 1 });
  const sig = computeSignature(body, 'gizli');
  assert.equal(verifySignature(body, sig, 'gizli'), true);
  assert.equal(verifySignature(body + ' ', sig, 'gizli'), false);
  assert.equal(verifySignature(body, sig, 'baska'), false);
  assert.equal(verifySignature(body, null, 'gizli'), false);
  assert.equal(verifySignature(body, 'sha256=abc', 'gizli'), false);
  assert.equal(verifySignature(body, sig, ''), false);
});

test('parse: metin, düğme, liste, fotoğraf, ses, konum; durum bildirimleri yok sayılır', () => {
  const items = parseWebhook(
    samplePayload('905551112233', 'Ahmet', [
      { type: 'text', text: 'merhaba' },
      { type: 'button', id: 'menu_listing', title: 'İlan vermek' },
      { type: 'list', id: 'cat_ekskavator', title: 'Ekskavatör' },
      { type: 'image', mediaId: 'img-1', caption: 'ön' },
      { type: 'audio', mediaId: 'aud-merhaba' },
      { type: 'location', lat: 41, lng: 29 },
      { type: 'sticker' },
    ])
  );
  assert.deepEqual(items.map((i) => i.kind), ['text', 'interactive', 'interactive', 'image', 'audio', 'location', 'unsupported']);
  assert.equal(items[0].profileName, 'Ahmet');
  assert.equal(items[2].interactiveId, 'cat_ekskavator');
  assert.equal(items[3].caption, 'ön');
  const statusOnly = parseWebhook({
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: { statuses: [{ id: 'x', status: 'read' }] } }] }],
  });
  assert.equal(statusOnly.length, 0);
  assert.equal(parseWebhook({ object: 'page' }).length, 0);
});

test('giden mesaj gövdesi WhatsApp sınırlarına uyar', () => {
  const b = buildMessagePayload('90555', {
    type: 'buttons',
    body: 'x',
    buttons: [
      { id: 'a', title: 'Çok uzun bir düğme başlığı olur mu' },
      { id: 'b', title: 'B' },
      { id: 'c', title: 'C' },
      { id: 'd', title: 'D' },
    ],
  }) as { interactive: { action: { buttons: { reply: { title: string } }[] } } };
  assert.equal(b.interactive.action.buttons.length, 3);
  assert.ok(b.interactive.action.buttons[0].reply.title.length <= 20);
  const l = buildMessagePayload('90555', {
    type: 'list',
    body: 'x',
    button: 'Seçin',
    rows: Array.from({ length: 14 }, (_, i) => ({ id: `r${i}`, title: `Satır başlığı çok uzun olabilir ${i}` })),
  }) as { interactive: { action: { sections: { rows: { title: string }[] }[] } } };
  assert.equal(l.interactive.action.sections[0].rows.length, 10);
  assert.ok(l.interactive.action.sections[0].rows.every((r) => r.title.length <= 24));
});

test('Türkçe sayı okuma', () => {
  assert.equal(parseTurkishNumber('1.2 milyon'), 1200000);
  assert.equal(parseTurkishNumber('1,2 milyon TL'), 1200000);
  assert.equal(parseTurkishNumber('850 bin'), 850000);
  assert.equal(parseTurkishNumber('1.200.000 TL'), 1200000);
  assert.equal(parseTurkishNumber('8.000'), 8000);
  assert.equal(parseTurkishNumber('12,5'), 12.5);
  assert.equal(parseTurkishNumber('günlük 8 bin'), 8000);
  assert.equal(parseTurkishNumber('teklif'), null);
});

test('niyet: yetkili/şikayet ve küfür; yanlış alarm yok', () => {
  assert.ok(wantsHuman('yetkili biriyle görüşmek istiyorum'));
  assert.ok(wantsHuman('şikayetim var'));
  assert.ok(!wantsHuman('operatörlü kiralık vinç'));
  assert.ok(isAbusive('salak mısın'));
  assert.ok(!isAbusive('mal sahibi benim, malzeme satıyorum'));
});

test('il/ilçe çözümleyici: parantezli ilçe, ilçeden il bulma, belirsiz "Merkez"', async () => {
  const geo = createGeoResolver(
    async () => ({
      cities: [{ id: 6, name: 'Ankara' }, { id: 34, name: 'İstanbul' }, { id: 1, name: 'Adana' }],
      districts: [
        { id: 10, cityId: 6, name: 'Çankaya' },
        { id: 11, cityId: 6, name: 'Ostim / İvedik (Yenimahalle)' },
        { id: 12, cityId: 6, name: 'Yenimahalle' },
        { id: 20, cityId: 34, name: 'Esenyurt' },
        { id: 30, cityId: 1, name: 'Merkez' },
      ],
    }),
    async () => null
  );
  assert.deepEqual(await geo.parse('ankara çankaya'), { cityId: 6, cityName: 'Ankara', districtId: 10, districtName: 'Çankaya' });
  assert.equal((await geo.parse('Esenyurt'))?.cityId, 34);
  assert.equal((await geo.parse('Ostim'))?.districtId, 11);
  assert.equal((await geo.parse('Ankara Yenimahalle'))?.districtId, 12);
  assert.equal(await geo.parse('merkez'), null);
  assert.equal((await geo.parse('Adana merkez'))?.districtId, 30);
  assert.deepEqual(await geo.parse('İSTANBUL'), { cityId: 34, cityName: 'İstanbul' });
});

function processorDeps(store: MemoryStore, sender: RecordingSender, now: () => Date): ProcessorDeps {
  return {
    store,
    sender,
    media: fakeMedia,
    mediaStore: fakeMediaStore,
    loadCategories: async () => CATEGORIES,
    geo: fakeGeo,
    extractor: ruleExtractor,
    transcribe: async (a) => a.data.toString(),
    dailyLimit: 5,
    now,
    log: () => undefined,
  };
}

test('işleyici: aynı wamid ikinci kez işlenmez; art arda aynı metin atlanır; engelli numaraya cevap yok', async () => {
  let t = new Date('2026-12-18T10:00:00Z');
  const store = new MemoryStore(() => t);
  const sender = new RecordingSender();
  const deps = processorDeps(store, sender, () => t);
  const p = samplePayload('905551112233', 'Ahmet', [{ type: 'text', text: 'merhaba', wamid: 'wamid.A' }]);
  assert.deepEqual(await processWebhookPayload(p, deps), ['processed']);
  assert.deepEqual(await processWebhookPayload(p, deps), ['duplicate']);
  assert.equal(sender.sent.length, 1);

  t = new Date(t.getTime() + 2000);
  const again = samplePayload('905551112233', 'Ahmet', [{ type: 'text', text: 'merhaba', wamid: 'wamid.B' }]);
  assert.deepEqual(await processWebhookPayload(again, deps), ['repeat']);

  store.blocked.add('905559999999');
  const blocked = samplePayload('905559999999', 'X', [{ type: 'text', text: 'selam', wamid: 'wamid.C' }]);
  assert.deepEqual(await processWebhookPayload(blocked, deps), ['blocked']);
  assert.equal(sender.sent.length, 1);
});

test('işleyici: uçtan uca ilan, fotoğraf depoya, ses yazıya; ilan kaydı ve yöneticiye bildirim', async () => {
  let t = new Date('2026-12-18T10:00:00Z');
  const store = new MemoryStore(() => t);
  const sender = new RecordingSender();
  const deps = processorDeps(store, sender, () => t);
  const steps: Parameters<typeof samplePayload>[2] = [
    { type: 'text', text: 'merhaba' },
    { type: 'button', id: 'menu_listing', title: 'İlan vermek' },
    { type: 'button', id: 'grp_is-makineleri', title: 'İş Makineleri' },
    { type: 'list', id: 'cat_ekskavator', title: 'Ekskavatör' },
    { type: 'button', id: 'type_sale', title: 'Satılık' },
    { type: 'audio', mediaId: 'aud-Komatsu PC200' },
    { type: 'text', text: '2016' },
    { type: 'button', id: 'cond_used', title: 'İkinci el' },
    { type: 'button', id: 'skip', title: 'Bilmiyorum' },
    { type: 'location', lat: 41.03, lng: 28.67 },
    { type: 'text', text: '2 milyon' },
    { type: 'button', id: 'skip', title: 'Açıklama yok' },
    { type: 'image', mediaId: 'img-on' },
    { type: 'image', mediaId: 'img-yan' },
    { type: 'button', id: 'photos_done', title: 'Tamam, bitti' },
    { type: 'button', id: 'firm_none', title: 'Firmam yok' },
    { type: 'button', id: 'name_profile', title: 'Evet' },
    { type: 'button', id: 'confirm_yes', title: 'Evet, gönder' },
  ];
  let i = 0;
  for (const s of steps) {
    t = new Date(t.getTime() + 15000);
    await processWebhookPayload(samplePayload('905551112233', 'Ahmet', [{ ...s, wamid: `wamid.${i++}` }]), deps);
  }
  assert.equal(store.listings.length, 1);
  const rec = store.listings[0].input.record;
  assert.equal(rec.title, 'Komatsu PC200 Ekskavatör');
  assert.equal(rec.priceSale, 2000000);
  assert.deepEqual(rec.images, ['https://example.invalid/whatsapp/img-on.jpg', 'https://example.invalid/whatsapp/img-yan.jpg']);
  assert.equal(rec.lat, 41.03);
  assert.equal(store.sessions.get('905551112233')?.snapshot.state, 'completed');
  assert.equal(store.sessions.get('905551112233')?.snapshot.data.listing_id, 'listing-1');
  assert.deepEqual(store.notifications.map((n) => n.kind), ['new_listing']);
  const audioMsg = store.messages.find((m) => m.type === 'audio');
  assert.match(audioMsg!.content, /Komatsu PC200/);
  assert.match(sender.sent.at(-1)!.msg.body, /Teşekkürler/);
});

test('işleyici: yetkiliye aktarılınca yöneticiye bildirim gider', async () => {
  const t = new Date('2026-12-18T10:00:00Z');
  const store = new MemoryStore(() => t);
  const sender = new RecordingSender();
  await processWebhookPayload(samplePayload('905550001111', 'Ayşe', [{ type: 'text', text: 'şikayetim var', wamid: 'w1' }]), processorDeps(store, sender, () => t));
  assert.equal(store.sessions.get('905550001111')?.snapshot.handedOff, true);
  assert.deepEqual(store.notifications.map((n) => n.kind), ['handoff']);
});
