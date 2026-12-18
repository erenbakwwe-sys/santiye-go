/**
 * WhatsApp ilan botu simülasyonu – gerçek WhatsApp olmadan akışı denemek için.
 *
 * 1) Yerel (varsayılan): bellek içi veritabanı + sahte WhatsApp. Gerçek durum makinesi çalışır.
 *      npx tsx scripts/whatsapp-simulate.ts              # örnek senaryo
 *      npx tsx scripts/whatsapp-simulate.ts --chat       # kendiniz yazın
 *    LLM_API_KEY tanımlıysa Gemini ile bilgi ayıklanır, değilse kural tabanlı ayıklayıcı kullanılır.
 *    --chat modunda komutlar:  /btn <id> [başlık]  /img  /loc <enlem> <boylam>  /ses <metin>  /cik
 *
 * 2) Çalışan sunucuya imzalı webhook (uçtan uca; veritabanına gerçekten yazar!):
 *      WHATSAPP_APP_SECRET=... npx tsx scripts/whatsapp-simulate.ts --url http://localhost:3000/api/webhooks/whatsapp
 *    Not: sunucu cevapları gerçek Graph API'ye gönderir; test numarası (Meta) ile deneyin.
 */
import readline from 'node:readline';
import { computeSignature } from '../src/lib/whatsapp/signature';
import { processWebhookPayload, type ProcessorDeps } from '../src/lib/whatsapp/processor';
import { MemoryStore, RecordingSender, fakeMedia, fakeMediaStore } from '../src/lib/whatsapp/memory-store';
import { ruleExtractor } from '../src/lib/whatsapp/extract';
import { createGeminiExtractor } from '../src/lib/whatsapp/gemini';
import { createGeoResolver } from '../src/lib/whatsapp/geo';
import type { CategoryInfo, OutboundMessage } from '../src/lib/whatsapp/types';
import { DEMO_SCENARIO, samplePayload, type SampleMessage } from './whatsapp-samples';
import { CITIES, DISTRICTS } from '../src/lib/mock-data';

const WA_ID = '905551112233';
const PROFILE = 'Ahmet Demir';

const CATEGORIES: CategoryInfo[] = [
  { id: 'g1', slug: 'is-makineleri', name: 'İş Makineleri', parentSlug: null },
  { id: 'g2', slug: 'yapi-malzemeleri', name: 'Yapı Malzemeleri', parentSlug: null },
  { id: 'g3', slug: 'nakliye', name: 'Nakliye', parentSlug: null },
  ...['Ekskavatör', 'Mini Ekskavatör', 'JCB (Beko Loder)', 'Dozer', 'Greyder', 'Loder (Yükleyici)', 'Forklift', 'Vinç (Mobil / Kule)', 'Beton Mikseri', 'Silindir', 'Kompresör', 'Jeneratör'].map(
    (name, i) => ({ id: `m${i}`, slug: ['ekskavator', 'mini-ekskavator', 'jcb-beko-loder', 'dozer', 'greyder', 'loder-yukleyici', 'forklift', 'vinc', 'beton-mikseri', 'silindir', 'kompresor', 'jenerator'][i], name, parentSlug: 'is-makineleri' })
  ),
  ...['Çimento', 'Demir / Donatı', 'Kum & Çakıl', 'Hazır Beton', 'Tuğla & Bims'].map((name, i) => ({
    id: `y${i}`,
    slug: ['cimento', 'demir-donati', 'kum-cakil', 'hazir-beton', 'tugla-bims'][i],
    name,
    parentSlug: 'yapi-malzemeleri',
  })),
  ...['Hafriyat Nakliyesi', 'Kamyon Kiralama', 'Lowbed (Ağır Nakliyat)'].map((name, i) => ({
    id: `n${i}`,
    slug: ['hafriyat-nakliyesi', 'kamyon-kiralama', 'lowbed-agir-nakliyat'][i],
    name,
    parentSlug: 'nakliye',
  })),
];

function render(msg: OutboundMessage): string {
  const lines = [`🤖 ${msg.body}`];
  if (msg.type === 'buttons') lines.push(...msg.buttons.map((b) => `   [${b.title}]  → /btn ${b.id}`));
  if (msg.type === 'list') lines.push(`   (${msg.button})`, ...msg.rows.map((r) => `   • ${r.title}  → /btn ${r.id}`));
  return lines.join('\n');
}

function localDeps(store: MemoryStore, sender: RecordingSender): ProcessorDeps {
  const key = process.env.LLM_API_KEY;
  const geo = createGeoResolver(
    async () => ({
      cities: CITIES.map((c: { id: number; name: string }) => ({ id: c.id, name: c.name })),
      districts: DISTRICTS.map((d: { id: number; city_id: number; name: string }) => ({ id: d.id, cityId: d.city_id, name: d.name })),
    }),
    async () => ({ cityId: 34, cityName: 'İstanbul', districtId: 0, districtName: 'Esenyurt (simülasyon)' })
  );
  return {
    store,
    sender,
    media: fakeMedia,
    mediaStore: fakeMediaStore,
    loadCategories: async () => CATEGORIES,
    geo,
    extractor: key ? createGeminiExtractor(key, process.env.LLM_MODEL || 'gemini-2.5-flash') : ruleExtractor,
    transcribe: async (a) => a.data.toString(),
    dailyLimit: 5,
    log: () => undefined,
  };
}

const ANSWERS: Record<string, SampleMessage> = {
  brand_model: { type: 'text', text: 'JCB 3CX' },
  year: { type: 'text', text: '2018' },
  condition: { type: 'button', id: 'cond_used', title: 'İkinci el' },
  working_hours: { type: 'text', text: '6.500 saat' },
  location: { type: 'text', text: 'İstanbul Esenyurt' },
  price: { type: 'text', text: '1.2 milyon' },
  price_period: { type: 'button', id: 'period_daily', title: 'Günlük' },
  description: { type: 'text', text: 'Bakımları yapıldı, lastikler yeni.' },
};

function scriptedReply(state: string, awaiting: string | null, photos: number): SampleMessage {
  if (state === 'details' && awaiting && ANSWERS[awaiting]) return ANSWERS[awaiting];
  if (state === 'category_group') return { type: 'button', id: 'grp_is-makineleri', title: 'İş Makineleri' };
  if (state === 'category') return { type: 'list', id: 'cat_jcb-beko-loder', title: 'JCB (Beko Loder)' };
  if (state === 'listing_type') return { type: 'button', id: 'type_sale', title: 'Satılık' };
  if (state === 'photos') return photos < 2 ? { type: 'image', mediaId: `img-jcb-${photos + 1}` } : { type: 'text', text: 'tamam' };
  if (state === 'company_name') return { type: 'text', text: 'Demir Hafriyat' };
  if (state === 'contact_name') return { type: 'button', id: 'name_profile', title: 'Evet' };
  if (state === 'summary') return { type: 'button', id: 'confirm_yes', title: 'Evet, gönder' };
  return { type: 'text', text: 'merhaba' };
}

function describe(m: SampleMessage): string {
  switch (m.type) {
    case 'text':
      return m.text;
    case 'button':
    case 'list':
      return `[${m.title}]`;
    case 'image':
      return '[fotoğraf]';
    case 'audio':
      return `[sesli mesaj: ${m.mediaId.slice(4)}]`;
    case 'location':
      return `[konum ${m.lat}, ${m.lng}]`;
    default:
      return `[${m.type}]`;
  }
}

async function runLocal(chat: boolean) {
  const store = new MemoryStore();
  const sender = new RecordingSender((_to, msg) => console.log(`${render(msg)}\n`));
  const deps = localDeps(store, sender);
  console.log(`Simülasyon (${process.env.LLM_API_KEY ? 'Gemini' : 'kural tabanlı ayıklayıcı'})\n`);

  const send = async (m: SampleMessage) => {
    console.log(`👤 ${describe(m)}`);
    await processWebhookPayload(samplePayload(WA_ID, PROFILE, [m]), deps);
  };

  if (!chat) {
    // İlk mesaj çoklu bilgi içerir; sonra "kullanıcı" botun sorduğu soruya göre cevap verir
    // (Gemini çoğu bilgiyi ilk mesajdan alır, kural tabanlı mod alan alan sorar).
    await send(DEMO_SCENARIO[0]);
    let photos = 0;
    for (let i = 0; i < 30; i++) {
      const s = store.sessions.get(WA_ID)?.snapshot;
      if (!s || s.state === 'completed' || s.state === 'handed_off') break;
      const reply = scriptedReply(s.state, s.data.awaiting || null, photos);
      if (reply.type === 'image') photos++;
      await send(reply);
    }
  } else {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let img = 0;
    for await (const line of rl) {
      const t = line.trim();
      if (!t) continue;
      if (t === '/cik') break;
      if (t.startsWith('/btn ')) {
        const [, id, ...title] = t.split(' ');
        await send({ type: 'button', id, title: title.join(' ') || id });
      } else if (t === '/img') {
        await send({ type: 'image', mediaId: `img-${++img}` });
      } else if (t.startsWith('/loc ')) {
        const [, lat, lng] = t.split(' ');
        await send({ type: 'location', lat: Number(lat), lng: Number(lng) });
      } else if (t.startsWith('/ses ')) {
        await send({ type: 'audio', mediaId: `aud-${t.slice(5)}` });
      } else {
        await send({ type: 'text', text: t });
      }
    }
    rl.close();
  }

  const listing = store.listings[0];
  if (listing) {
    console.log('\n✅ Kaydedilecek ilan (onay bekliyor):');
    console.log(JSON.stringify(listing.input.record, null, 2));
  }
  console.log(`\nOturum durumu: ${store.sessions.get(WA_ID)?.snapshot.state}`);
}

async function runRemote(url: string) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) throw new Error('WHATSAPP_APP_SECRET tanımlı değil');
  for (const m of DEMO_SCENARIO) {
    const body = JSON.stringify(samplePayload(WA_ID, PROFILE, [m]));
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': computeSignature(body, secret) },
      body,
    });
    console.log(`${describe(m)} -> HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 2500)); // sunucu bir önceki mesajı işlesin
  }
}

const args = process.argv.slice(2);
const urlIdx = args.indexOf('--url');
(urlIdx >= 0 ? runRemote(args[urlIdx + 1]) : runLocal(args.includes('--chat'))).catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
