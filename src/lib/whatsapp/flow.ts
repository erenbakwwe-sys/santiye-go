/**
 * WhatsApp ilan botu – durum makinesi (telefon numarası başına bir oturum).
 *
 *   karşılama → kategori (ana + alt) → ilan tipi → detaylar → fotoğraflar → firma/yetkili → özet
 *     → (Evet) tamamlandı  |  (Düzenle) alan seç → özet  |  (İptal) tamamlandı
 *   Her durumdan: "yetkili / insan / şikayet" ya da bilinmeyen soru → yetkiliye aktarıldı.
 *   Israrlı alakasız/küfürlü mesaj → kapatıldı (12 saat sonra yeniden başlar).
 *
 * Saf fonksiyondur: veritabanı, WhatsApp ve yapay zeka bağımlılıkları FlowDeps ile verilir;
 * yan etkiler (ilan kaydı, yetkiliye bildirim) FlowAction olarak döner ve işleyicide uygulanır.
 * Bot metinleri sabit şablonlardır; yapay zeka yalnızca bilgi ayıklar, cevap uydurmaz.
 */
import { cleanExtraction, cleanText, matchCategory, ruleExtractor } from './extract';
import {
  MAX_PHOTOS,
  GROUP_PARTS,
  categoryBySlug,
  childrenOf,
  editRows,
  groupsOf,
  isRequired,
  nextMissingField,
  questionFor,
  summaryText,
  toListingRecord,
} from './fields';
import { isAbusive, isCancel, isDone, isGreeting, isNo, isSkip, isStaffQuestion, isYes, norm, truncate, wantsHuman } from './text';
import type {
  CategoryInfo,
  DraftData,
  EditTarget,
  Extraction,
  ExtractedFields,
  FieldKey,
  FlowAction,
  FlowDeps,
  FlowResult,
  InboundEvent,
  ListRow,
  OutboundMessage,
  SessionSnapshot,
} from './types';

const HOUR = 3600 * 1000;
export const HANDOFF_ACK_INTERVAL_MS = 6 * HOUR;
export const CLOSED_COOLDOWN_MS = 12 * HOUR;
export const MAX_STRIKES = 3;

/** Kategoriye özel alanlar: ana kategori değişince sıfırlanır. */
const GROUP_SPECIFIC: (keyof DraftData)[] = ['brand_model', 'year', 'condition', 'working_hours', 'unit', 'quantity', 'capacity', 'title'];

export interface StepOptions {
  /** Son 24 saatte bu numaradan gönderilen ilan sayısı ve limit (işleyici doldurur). */
  recentListingCount?: number;
  dailyLimit?: number;
}

class Ctx {
  messages: OutboundMessage[] = [];
  actions: FlowAction[] = [];
  constructor(
    public s: SessionSnapshot,
    public deps: FlowDeps,
    public opts: StepOptions
  ) {}
  get d(): DraftData {
    return this.s.data;
  }
  say(m: OutboundMessage) {
    this.messages.push(m);
  }
  text(body: string) {
    this.messages.push({ type: 'text', body });
  }
  get categories(): CategoryInfo[] {
    return this.deps.categories;
  }
}

function cloneSession(s: SessionSnapshot): SessionSnapshot {
  return JSON.parse(JSON.stringify(s)) as SessionSnapshot;
}

function freshData(): DraftData {
  return { photos: [], skipped: [] };
}

// ---------------------------------------------------------------------------------------------
// Sabit metinler
// ---------------------------------------------------------------------------------------------

const PRIVACY = 'İlan bilgileriniz sitede yayınlanır; telefon numaranız yayınlanmaz.';

function firstName(profile?: string | null): string {
  const n = (profile || '').trim().split(/\s+/)[0];
  return n && n.length <= 20 ? `, ${n}` : '';
}

function greetingMessage(s: SessionSnapshot): OutboundMessage {
  return {
    type: 'buttons',
    body:
      `Merhaba${firstName(s.profileName)} 👋 Ben ŞantiyeGO'nun yapay zeka asistanıyım. ` +
      `İş makinesi, yapı malzemesi ve nakliye ilanınızı buradan birkaç adımda alabilirim.\n\n${PRIVACY}\n\n` +
      'Size nasıl yardımcı olayım?',
    buttons: [
      { id: 'menu_listing', title: 'İlan vermek' },
      { id: 'menu_info', title: 'Bilgi almak' },
      { id: 'menu_human', title: 'Yetkiliyle görüşmek' },
    ],
  };
}

/** WhatsApp liste başlığı en fazla 24 karakterdir; uzun adın tamamı açıklama satırında gösterilir. */
function categoryRow(id: string, name: string): ListRow {
  return name.length > 24 ? { id, title: name, description: name } : { id, title: name };
}

function groupPrompt(c: Ctx): OutboundMessage {
  const groups = groupsOf(c.categories);
  const body = 'Ne tür bir ilan vereceksiniz?';
  if (groups.length <= 3) {
    return { type: 'buttons', body, buttons: groups.map((g) => ({ id: `grp_${g.slug}`, title: g.name })) };
  }
  return { type: 'list', body, button: 'Kategori seçin', rows: groups.slice(0, 10).map((g) => categoryRow(`grp_${g.slug}`, g.name)) };
}

const LIST_PAGE = 9;

function categoryPrompt(c: Ctx): OutboundMessage {
  const group = c.d.group as string;
  const children = childrenOf(c.categories, group);
  const groupName = categoryBySlug(c.categories, group)?.name || 'Kategori';
  if (children.length <= 10) {
    return {
      type: 'list',
      body: `${groupName} içinde hangisi?`,
      button: 'Listeden seçin',
      rows: children.map((ch) => categoryRow(`cat_${ch.slug}`, ch.name)),
    };
  }
  const pages = Math.ceil(children.length / LIST_PAGE);
  const page = Math.min(Math.max(c.d.category_page || 0, 0), pages - 1);
  const slice = children.slice(page * LIST_PAGE, page * LIST_PAGE + LIST_PAGE);
  const rows: ListRow[] = slice.map((ch) => categoryRow(`cat_${ch.slug}`, ch.name));
  const next = (page + 1) % pages;
  rows.push({ id: `catpage_${next}`, title: next === 0 ? 'İlk seçenekler' : 'Diğer seçenekler', description: 'Listenin devamı' });
  return { type: 'list', body: `${groupName} içinde hangisi?`, button: 'Listeden seçin', rows };
}

function typePrompt(): OutboundMessage {
  return {
    type: 'buttons',
    body: 'İlanınız satılık mı, kiralık mı?',
    buttons: [
      { id: 'type_sale', title: 'Satılık' },
      { id: 'type_rental', title: 'Kiralık' },
    ],
  };
}

function photosPrompt(): OutboundMessage {
  return {
    type: 'text',
    body: `Şimdi ilan için fotoğraf gönderin: en az 1, en fazla ${MAX_PHOTOS}. Bitince "Tamam" yazın.`,
  };
}

function photoAck(n: number): OutboundMessage {
  return {
    type: 'buttons',
    body: `Fotoğraf alındı (${n}/${MAX_PHOTOS}). Başka varsa gönderin, bitince "Tamam" yazın.`,
    buttons: [{ id: 'photos_done', title: 'Tamam, bitti' }],
  };
}

function companyPrompt(): OutboundMessage {
  return {
    type: 'buttons',
    body: 'Firma adınız nedir? Firmanız yoksa aşağıdaki düğmeye basabilirsiniz.',
    buttons: [{ id: 'firm_none', title: 'Firmam yok' }],
  };
}

function contactPrompt(c: Ctx): OutboundMessage {
  const profile = (c.s.profileName || '').trim();
  if (profile && !c.d.name_custom) {
    return {
      type: 'buttons',
      body: `Yetkili adı olarak "${truncate(profile, 40)}" yazalım mı?`,
      buttons: [
        { id: 'name_profile', title: 'Evet' },
        { id: 'name_other', title: 'Başka bir isim' },
      ],
    };
  }
  return { type: 'text', body: 'Yetkili adı soyadı nedir?' };
}

function summaryPrompt(c: Ctx): OutboundMessage {
  return {
    type: 'buttons',
    body: summaryText(c.d, c.categories),
    buttons: [
      { id: 'confirm_yes', title: 'Evet, gönder' },
      { id: 'confirm_edit', title: 'Düzenle' },
      { id: 'confirm_cancel', title: 'İptal' },
    ],
  };
}

function editPrompt(c: Ctx): OutboundMessage {
  return { type: 'list', body: 'Hangi bilgiyi değiştirelim?', button: 'Bilgi seçin', rows: editRows(c.d) };
}

/** Bulunulan durumun sorusunu yeniden sorar. */
function prompt(c: Ctx) {
  switch (c.s.state) {
    case 'greeting':
      return c.say(greetingMessage(c.s));
    case 'info':
      return c.text('Sorunuzu yazın; yetkili arkadaşımıza ileteyim.');
    case 'category_group':
      return c.say(groupPrompt(c));
    case 'category':
      return c.say(categoryPrompt(c));
    case 'listing_type':
      return c.say(typePrompt());
    case 'details':
      return c.say(questionFor((c.d.awaiting || nextMissingField(c.d) || 'description') as FieldKey, c.d));
    case 'photos':
      return c.say(photosPrompt());
    case 'company_name':
      return c.say(companyPrompt());
    case 'contact_name':
      return c.say(contactPrompt(c));
    case 'summary':
      return c.say(summaryPrompt(c));
    case 'edit_select':
      return c.say(editPrompt(c));
    default:
      return;
  }
}

// ---------------------------------------------------------------------------------------------
// İlerleme
// ---------------------------------------------------------------------------------------------

/** Eksik ilk adıma geçer ve sorusunu sorar. */
function advance(c: Ctx) {
  const d = c.d;
  d.awaiting = null;
  if (!d.group) {
    c.s.state = 'category_group';
  } else if (!d.category_slug) {
    c.s.state = 'category';
  } else if (!d.listing_type) {
    c.s.state = 'listing_type';
  } else {
    const missing = nextMissingField(d);
    if (missing) {
      c.s.state = 'details';
      d.awaiting = missing;
    } else if ((d.photos || []).length === 0 || !d.photos_done) {
      c.s.state = 'photos';
    } else if (d.company_name === undefined) {
      c.s.state = 'company_name';
    } else if (!d.contact_name) {
      c.s.state = 'contact_name';
    } else {
      c.s.state = 'summary';
    }
  }
  prompt(c);
}

function startListing(c: Ctx, withIntro: boolean): boolean {
  const limit = c.opts.dailyLimit ?? 5;
  if ((c.opts.recentListingCount ?? 0) >= limit) {
    c.text(
      `Son 24 saatte en fazla ${limit} ilan gönderebiliyorsunuz. Yarın tekrar yazabilir ya da "yetkili" yazarak ekibimize ulaşabilirsiniz.`
    );
    c.s.state = 'completed';
    return false;
  }
  if (withIntro) {
    c.text(`Merhaba${firstName(c.s.profileName)}! Ben ŞantiyeGO'nun yapay zeka asistanıyım; ilanınızı birkaç adımda alacağım. ${PRIVACY}`);
  }
  // Daha önce ilan veren satıcının adlarını hatırla (özetten değiştirilebilir)
  const seller = c.s.seller;
  if (seller?.contactName && c.d.contact_name === undefined) {
    c.d.contact_name = seller.contactName;
    if (c.d.company_name === undefined) c.d.company_name = seller.companyName ?? null;
  }
  advance(c);
  return true;
}

function handoff(c: Ctx, reason: string, note?: string) {
  c.s.state = 'handed_off';
  c.s.handedOff = true;
  c.s.handoffReason = reason;
  if (note) c.d.handoff_note = truncate(note, 500);
  c.d.handoff_ack_at = c.deps.now.toISOString();
  c.text(
    reason === 'soru'
      ? 'Bu konuda size yanlış bilgi vermek istemem; sorunuzu yetkili arkadaşımıza iletiyorum. En kısa sürede size dönüş yapılacak.'
      : 'Sizi yetkili arkadaşımıza aktarıyorum. En kısa sürede size dönüş yapılacak.'
  );
  c.actions.push({ type: 'handoff', reason, note });
}

function cancel(c: Ctx) {
  const inFlow = !['greeting', 'info', 'completed'].includes(c.s.state);
  c.s.state = 'completed';
  c.s.data = freshData();
  c.text(inFlow ? 'İlanı iptal ettim. Yeniden başlamak isterseniz bana yazmanız yeterli.' : 'Tamam. İhtiyacınız olursa yazmanız yeterli.');
}

function strike(c: Ctx, kind: 'off_topic' | 'abusive') {
  c.s.strikes += kind === 'abusive' ? 2 : 1;
  if (c.s.strikes >= MAX_STRIKES) {
    c.s.state = 'closed';
    c.d.closed_at = c.deps.now.toISOString();
    c.text('Şimdilik sohbeti burada sonlandırıyorum. İlan vermek isterseniz daha sonra yazabilirsiniz.');
    c.actions.push({ type: 'close' });
    return;
  }
  c.text(
    kind === 'abusive'
      ? 'Lütfen nazik bir dil kullanalım; size yardımcı olmak istiyorum.'
      : 'Ben yalnızca ilan vermenize yardımcı olabiliyorum.'
  );
  prompt(c);
}

// ---------------------------------------------------------------------------------------------
// Alan uygulama
// ---------------------------------------------------------------------------------------------

function setGroup(c: Ctx, group: string) {
  if (c.d.group && c.d.group !== group) {
    for (const k of GROUP_SPECIFIC) delete c.d[k];
    c.d.skipped = [];
  }
  c.d.group = group;
  // Yedek parça yalnız satılır; satılık/kiralık sorulmaz.
  if (group === GROUP_PARTS) {
    c.d.listing_type = 'sale';
    delete c.d.price_period;
  }
}

function setCategory(c: Ctx, cat: CategoryInfo) {
  if (cat.parentSlug) setGroup(c, cat.parentSlug);
  c.d.category_slug = cat.slug;
  c.d.category_page = 0;
}

function markContactRemoved(c: Ctx) {
  c.d.flags = { ...(c.d.flags || {}), contact_removed: true };
  c.text('Not: Telefon, IBAN gibi iletişim bilgilerini ilanda yayınlamıyoruz; yazdığınızdan çıkardım.');
}

async function applyLocation(
  c: Ctx,
  f: ExtractedFields,
  rawText: string | null,
  freeText: string | null
): Promise<'set' | 'city_only' | 'district_miss' | 'none'> {
  const d = c.d;
  const geo = c.deps.geo;
  let match = f.city || f.district ? await geo.resolve(f.city, f.district) : null;
  // Serbest metin (karşılama / özet): konum henüz yoksa metinde il/ilçe ara
  if (!match && freeText && typeof d.city_id !== 'number') match = await geo.parse(freeText);
  if (!match && rawText && d.awaiting === 'location') {
    // Önce bilinen ilde ilçe ara, sonra serbest metin
    if (typeof d.city_id === 'number' && typeof d.district_id !== 'number') {
      const dist = await geo.findDistrict(d.city_id, rawText);
      if (dist) {
        d.district_id = dist.id;
        d.district_name = dist.name;
        return 'set';
      }
    }
    match = await geo.parse(rawText);
  }
  if (!match) {
    if (d.awaiting === 'location' && typeof d.city_id === 'number' && typeof d.district_id !== 'number' && rawText) {
      d.district_misses = (d.district_misses || 0) + 1;
      if (d.district_misses >= 2) {
        const def = await geo.defaultDistrict(d.city_id);
        if (def) {
          d.district_id = def.id;
          d.district_name = def.name;
          d.flags = { ...(d.flags || {}), district_guessed: true };
          return 'set';
        }
      }
      return 'district_miss';
    }
    return 'none';
  }
  d.city_id = match.cityId;
  d.city_name = match.cityName;
  delete d.lat;
  delete d.lng;
  if (typeof match.districtId === 'number') {
    d.district_id = match.districtId;
    d.district_name = match.districtName;
    return 'set';
  }
  delete d.district_id;
  delete d.district_name;
  return 'city_only';
}

/** Ayıklanan alanları taslağa yazar. Konum sonucu döner (soru seçimi için). */
async function applyFields(
  c: Ctx,
  raw: ExtractedFields,
  rawText: string | null,
  freeText: string | null = null
): Promise<{ any: boolean; location: string }> {
  const { fields: f, contactRemoved } = cleanExtraction(raw, c.categories, c.deps.now);
  const d = c.d;
  let any = false;
  // Kategori/tip yalnız henüz seçilmemişse ya da özette düzeltme yapılıyorsa değişir
  // (ör. "JCB 3CX" marka cevabı seçilmiş ekskavatör kategorisini değiştirmesin).
  const canReclassify = !d.category_slug || c.s.state === 'summary';
  const cat = canReclassify ? categoryBySlug(c.categories, f.category_slug) : null;
  // "Ekskavatör pompası" yazan yedek parça satıcısı, ekskavatör kategorisine kaymasın.
  const leavesParts = d.group === GROUP_PARTS && cat?.parentSlug !== GROUP_PARTS;
  if (cat && !leavesParts && cat.slug !== d.category_slug) {
    setCategory(c, cat);
    any = true;
  }
  if (f.listing_type && d.group !== GROUP_PARTS && f.listing_type !== d.listing_type && (!d.listing_type || c.s.state === 'summary')) {
    d.listing_type = f.listing_type;
    any = true;
  }
  const simple: (keyof ExtractedFields & keyof DraftData)[] = [
    'title',
    'brand_model',
    'year',
    'condition',
    'working_hours',
    'unit',
    'quantity',
    'capacity',
    'description',
  ];
  for (const k of simple) {
    if (f[k] !== undefined && f[k] !== null) {
      (d as Record<string, unknown>)[k] = f[k];
      any = true;
    }
  }
  if (f.price_on_request) {
    d.price_on_request = true;
    delete d.price;
    delete d.price_period;
    any = true;
  } else if (typeof f.price === 'number') {
    d.price = f.price;
    d.price_on_request = false;
    any = true;
  }
  if (f.price_period) {
    d.price_period = f.price_period;
    any = true;
  }
  if (f.company_name && c.s.state === 'company_name') d.company_name = f.company_name;
  if (f.contact_name && c.s.state === 'contact_name') d.contact_name = f.contact_name;
  const location = await applyLocation(c, f, rawText, freeText);
  if (location !== 'none' && location !== 'district_miss') any = true;
  if (contactRemoved) markContactRemoved(c);
  return { any, location };
}

async function extract(c: Ctx, text: string): Promise<Extraction> {
  const input = { text, state: c.s.state, awaiting: c.d.awaiting || null, data: c.d, categories: c.categories };
  try {
    return await c.deps.extractor.extract(input);
  } catch {
    return ruleExtractor.extract(input);
  }
}

function hasListingSignal(f: ExtractedFields, text: string): boolean {
  if (Object.values(f).some((v) => v !== null && v !== undefined && v !== false)) return true;
  return /\bilan\b/.test(norm(text));
}

// ---------------------------------------------------------------------------------------------
// Olay işleyicileri
// ---------------------------------------------------------------------------------------------

async function onDetailsText(c: Ctx, text: string, ex: Extraction) {
  const d = c.d;
  const awaiting = (d.awaiting || nextMissingField(d)) as FieldKey | null;
  d.awaiting = awaiting;

  if (ex.intent === 'skip' || (awaiting && isSkip(text) && !isRequired(d, awaiting))) {
    if (awaiting && !isRequired(d, awaiting)) {
      d.skipped = Array.from(new Set([...(d.skipped || []), awaiting]));
      return advance(c);
    }
    if (awaiting === 'price' || awaiting === 'location' || awaiting === 'brand_model' || awaiting === 'title' || awaiting === 'unit') {
      c.text('Bu bilgi ilan için gerekli.');
      return prompt(c);
    }
  }

  const res = await applyFields(c, ex.fields, text);
  if (awaiting === 'location' && !res.any) {
    if (res.location === 'district_miss') {
      c.text(`${d.city_name} içinde bu ilçeyi bulamadım. İlçe adını tekrar yazar mısınız?`);
      return;
    }
    c.text('Bu konumu bulamadım. İl ve ilçeyi "Ankara Çankaya" gibi yazar ya da konum gönderebilirsiniz.');
    return;
  }
  if (!res.any) {
    if (ex.intent === 'off_topic') return strike(c, 'off_topic');
    c.text('Tam anlayamadım.');
    return prompt(c);
  }
  advance(c);
}

async function onText(c: Ctx, rawText: string) {
  const text = rawText.trim().slice(0, 2000);
  if (!text) return prompt(c);
  const st = c.s.state;

  // Kesin kurallar (yapay zekadan önce)
  if (wantsHuman(text)) return handoff(c, 'kullanici_istegi', text);
  if (isStaffQuestion(text)) return handoff(c, 'soru', text);
  if (isAbusive(text)) return strike(c, 'abusive');
  if (isCancel(text) && st !== 'greeting') return cancel(c);

  if (st === 'info') return handoff(c, 'soru', text);

  if (st === 'photos') {
    if (isDone(text)) return finishPhotos(c);
  }
  if (st === 'company_name') {
    if (isSkip(text) || /^(firmam yok|firma yok|sahis|şahıs|bireysel)/.test(norm(text))) {
      c.d.company_name = null;
      return advance(c);
    }
    const r = cleanText(text, 100);
    if (r.removed) markContactRemoved(c);
    if (!r.text) return prompt(c);
    c.d.company_name = r.text;
    return advance(c);
  }
  if (st === 'contact_name') {
    const custom = c.d.name_custom;
    if (!custom && c.s.profileName && isYes(text)) {
      c.d.contact_name = truncate(c.s.profileName, 80);
      return advance(c);
    }
    if (!custom && isNo(text)) {
      c.d.name_custom = true;
      return prompt(c);
    }
    const r = cleanText(text, 80);
    if (r.removed) markContactRemoved(c);
    if (!r.text) return prompt(c);
    c.d.contact_name = r.text;
    return advance(c);
  }
  if (st === 'summary') {
    if (isYes(text)) return submit(c);
    if (isNo(text) || /duzenle|degistir/.test(norm(text))) {
      c.s.state = 'edit_select';
      return prompt(c);
    }
  }
  if (st === 'edit_select') {
    const n = norm(text);
    const row = editRows(c.d).find((r) => norm(r.title) === n || n.includes(norm(r.title)));
    if (row) return onEditTarget(c, row.id.slice('edit_'.length) as EditTarget);
  }
  if (st === 'category_group') {
    const n = norm(text);
    const words = ` ${n} `;
    const g = groupsOf(c.categories).find((x) => {
      if (/yedek parca/.test(n)) return x.slug === GROUP_PARTS;
      const gn = norm(x.name);
      const first = gn.split(' ')[0];
      return (
        gn === n ||
        words.includes(` ${gn.slice(0, Math.min(gn.length, 9))}`) ||
        (first.length >= 4 && words.includes(` ${first}`))
      );
    });
    if (g) {
      setGroup(c, g.slug);
      c.s.state = 'category';
      return prompt(c);
    }
  }
  if (st === 'category') {
    const cat = matchCategory(text, childrenOf(c.categories, c.d.group as string));
    if (cat) {
      setCategory(c, cat);
      return advance(c);
    }
  }

  const ex = await extract(c, text);
  if (ex.intent === 'wants_human') return handoff(c, 'kullanici_istegi', text);
  if (ex.intent === 'question') return handoff(c, 'soru', text);
  if (ex.intent === 'abusive') return strike(c, 'abusive');
  if (ex.intent === 'cancel' && st !== 'greeting') return cancel(c);

  switch (st) {
    case 'greeting': {
      if (hasListingSignal(ex.fields, text) && ex.intent !== 'off_topic') {
        const before = { ...c.d };
        await applyFields(c, ex.fields, null, text);
        if (startListing(c, true)) return;
        c.s.data = { ...before };
        return;
      }
      return prompt(c);
    }
    case 'details':
      return onDetailsText(c, text, ex);
    case 'summary': {
      if (ex.intent === 'confirm') return submit(c);
      if (ex.intent === 'deny') {
        c.s.state = 'edit_select';
        return prompt(c);
      }
      const res = await applyFields(c, ex.fields, text);
      if (res.any) return advance(c);
      if (ex.intent === 'off_topic') return strike(c, 'off_topic');
      return prompt(c);
    }
    case 'photos': {
      const res = await applyFields(c, ex.fields, null);
      if (ex.intent === 'done') return finishPhotos(c);
      if (res.any) {
        c.text('Not aldım.');
        return prompt(c);
      }
      if (ex.intent === 'off_topic') return strike(c, 'off_topic');
      return prompt(c);
    }
    default: {
      // category_group / category / listing_type / edit_select: serbest metinden çıkar
      const res = await applyFields(c, ex.fields, null);
      if (res.any) return advance(c);
      if (ex.intent === 'off_topic') return strike(c, 'off_topic');
      if (ex.intent === 'greeting' || isGreeting(text)) return prompt(c);
      c.text(st === 'listing_type' ? 'Düğmelerden birini seçebilir misiniz?' : 'Listeden seçebilir misiniz?');
      return prompt(c);
    }
  }
}

function finishPhotos(c: Ctx) {
  if ((c.d.photos || []).length === 0) {
    c.text('İlan için en az bir fotoğraf gerekiyor. Fotoğrafı buradan gönderebilirsiniz.');
    return;
  }
  c.d.photos_done = true;
  advance(c);
}

async function submit(c: Ctx) {
  const record = toListingRecord(c.d, c.categories, c.deps.now);
  if (!record || nextMissingField(c.d)) return advance(c);
  c.s.state = 'completed';
  c.actions.push({ type: 'submit_listing' });
  c.text(
    'Teşekkürler, ilanınızı aldık. Ekibimiz kontrol ettikten sonra sitede yayınlanacak. Yeni bir ilan için istediğiniz zaman yazabilirsiniz.'
  );
}

function onEditTarget(c: Ctx, target: EditTarget) {
  const d = c.d;
  const drop = (keys: (keyof DraftData)[]) => keys.forEach((k) => delete d[k]);
  d.skipped = (d.skipped || []).filter((k) => k !== target);
  switch (target) {
    case 'category':
      delete d.category_slug;
      c.s.state = 'category_group';
      return prompt(c);
    case 'listing_type':
      drop(['listing_type', 'price_period']);
      break;
    case 'photos':
      d.photos = [];
      d.photos_done = false;
      break;
    case 'seller':
      d.company_name = undefined;
      delete d.contact_name;
      d.name_custom = false;
      break;
    case 'location':
      drop(['city_id', 'city_name', 'district_id', 'district_name', 'lat', 'lng', 'district_misses']);
      break;
    case 'price':
      drop(['price', 'price_on_request', 'price_period']);
      break;
    default:
      drop([target as keyof DraftData]);
  }
  advance(c);
}

async function onInteractive(c: Ctx, id: string, title: string) {
  const d = c.d;
  if (id === 'menu_human') return handoff(c, 'kullanici_istegi');
  if (id === 'menu_info') {
    c.s.state = 'info';
    return prompt(c);
  }
  if (id === 'menu_listing') {
    c.d.photos = c.d.photos || [];
    return void startListing(c, false);
  }
  if (id === 'confirm_cancel') return cancel(c);
  if (id === 'confirm_yes') return c.s.state === 'summary' ? submit(c) : prompt(c);
  if (id === 'confirm_edit') {
    if (c.s.state !== 'summary') return prompt(c);
    c.s.state = 'edit_select';
    return prompt(c);
  }
  if (id.startsWith('edit_')) return onEditTarget(c, id.slice(5) as EditTarget);
  if (id.startsWith('grp_')) {
    const g = categoryBySlug(c.categories, id.slice(4));
    if (!g) return prompt(c);
    setGroup(c, g.slug);
    delete d.category_slug;
    d.category_page = 0;
    c.s.state = 'category';
    return prompt(c);
  }
  if (id.startsWith('catpage_')) {
    d.category_page = Number(id.slice(8)) || 0;
    c.s.state = 'category';
    return prompt(c);
  }
  if (id.startsWith('cat_')) {
    const cat = categoryBySlug(c.categories, id.slice(4));
    if (!cat) return prompt(c);
    setCategory(c, cat);
    return advance(c);
  }
  if (id === 'type_sale' || id === 'type_rental') {
    d.listing_type = id === 'type_sale' ? 'sale' : 'rental';
    if (d.listing_type === 'sale') delete d.price_period;
    return advance(c);
  }
  if (id === 'cond_new' || id === 'cond_used') {
    d.condition = id === 'cond_new' ? 'new' : 'used';
    return advance(c);
  }
  if (id.startsWith('unit_')) {
    d.unit = id.slice(5);
    return advance(c);
  }
  if (id === 'price_quote') {
    d.price_on_request = true;
    delete d.price;
    delete d.price_period;
    return advance(c);
  }
  if (id.startsWith('period_')) {
    const p = id.slice(7);
    if (p === 'daily' || p === 'weekly' || p === 'monthly') d.price_period = p;
    return advance(c);
  }
  if (id === 'skip') return onText(c, 'geç');
  if (id === 'photos_done') return finishPhotos(c);
  if (id === 'firm_none') {
    d.company_name = null;
    return advance(c);
  }
  if (id === 'name_profile') {
    if (c.s.profileName) d.contact_name = truncate(c.s.profileName, 80);
    return advance(c);
  }
  if (id === 'name_other') {
    d.name_custom = true;
    c.s.state = 'contact_name';
    return prompt(c);
  }
  // Bilinmeyen / eski düğme: başlığını yazı gibi işle
  return onText(c, title || id);
}

async function onImage(c: Ctx, url: string | null, caption?: string) {
  const d = c.d;
  d.photos = d.photos || [];
  if (!url) {
    c.text('Bu fotoğrafı alamadım, tekrar gönderebilir misiniz?');
    return;
  }
  if (d.photos.length >= MAX_PHOTOS) {
    c.text(`En fazla ${MAX_PHOTOS} fotoğraf ekleyebiliyorum; bu fotoğrafı eklemedim.`);
    if (c.s.state === 'photos') finishPhotos(c);
    return;
  }
  d.photos.push(url);
  if (caption) await applyFields(c, (await extract(c, caption)).fields, null);

  if (c.s.state === 'greeting') {
    startListing(c, true);
    return;
  }
  if (c.s.state === 'photos') {
    if (d.photos.length >= MAX_PHOTOS) {
      c.text(`${MAX_PHOTOS} fotoğrafı da aldım.`);
      return finishPhotos(c);
    }
    c.say(photoAck(d.photos.length));
    return;
  }
  c.text(`Fotoğrafı aldım (${d.photos.length}/${MAX_PHOTOS}), ilana ekleyeceğim.`);
}

async function onLocation(c: Ctx, lat: number, lng: number) {
  const d = c.d;
  const match = await c.deps.geo.nearest(lat, lng);
  if (!match || typeof match.districtId !== 'number') {
    c.text('Konumdan il ve ilçeyi bulamadım. İl ve ilçeyi yazar mısınız?');
    return;
  }
  d.city_id = match.cityId;
  d.city_name = match.cityName;
  d.district_id = match.districtId;
  d.district_name = match.districtName;
  d.lat = lat;
  d.lng = lng;
  c.text(`Konumu aldım: ${match.cityName} / ${match.districtName}.`);
  if (c.s.state === 'greeting') return void startListing(c, false);
  if (c.s.state === 'details' || c.s.state === 'summary') return advance(c);
}

// ---------------------------------------------------------------------------------------------
// Giriş noktası
// ---------------------------------------------------------------------------------------------

export async function step(session: SessionSnapshot, event: InboundEvent, deps: FlowDeps, opts: StepOptions = {}): Promise<FlowResult> {
  const c = new Ctx(cloneSession(session), deps, opts);
  const s = c.s;
  s.data = s.data && typeof s.data === 'object' ? s.data : freshData();
  const nowMs = deps.now.getTime();

  // Yetkiliye aktarılmış: bot susar, en fazla 6 saatte bir "ilettim" der
  if (s.handedOff || s.state === 'handed_off') {
    s.state = 'handed_off';
    s.handedOff = true;
    const last = s.data.handoff_ack_at ? Date.parse(s.data.handoff_ack_at) : 0;
    if (!last || nowMs - last > HANDOFF_ACK_INTERVAL_MS) {
      s.data.handoff_ack_at = deps.now.toISOString();
      c.text('Mesajınızı yetkili arkadaşımıza ilettim; size en kısa sürede dönüş yapılacak.');
    }
    return { session: s, messages: c.messages, actions: c.actions };
  }

  if (s.state === 'closed') {
    const closedAt = s.data.closed_at ? Date.parse(s.data.closed_at) : 0;
    if (closedAt && nowMs - closedAt < CLOSED_COOLDOWN_MS) {
      return { session: s, messages: [], actions: [] };
    }
    s.state = 'greeting';
    s.data = freshData();
    s.strikes = 0;
  }

  if (s.state === 'completed') {
    s.state = 'greeting';
    s.data = freshData();
    s.strikes = 0;
  }

  switch (event.kind) {
    case 'text':
      await onText(c, event.text);
      break;
    case 'audio':
      if (!event.transcript) {
        c.text('Sesli mesajınızı anlayamadım. Yazarak iletebilir misiniz?');
      } else {
        await onText(c, event.transcript);
      }
      break;
    case 'interactive':
      await onInteractive(c, event.id, event.title);
      break;
    case 'image':
      await onImage(c, event.url, event.caption);
      break;
    case 'location':
      await onLocation(c, event.lat, event.lng);
      break;
    case 'unsupported':
      c.text('Şu an yazı, sesli mesaj, fotoğraf ve konum alabiliyorum.');
      if (s.state !== 'greeting') prompt(c);
      break;
  }

  return { session: s, messages: c.messages, actions: c.actions };
}

export function newSession(waId: string, profileName?: string | null): SessionSnapshot {
  return { waId, state: 'greeting', data: freshData(), handedOff: false, strikes: 0, profileName: profileName || null };
}
