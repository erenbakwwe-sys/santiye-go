/**
 * WhatsApp gelen mesaj işleyicisi. Sıra:
 *   1) wamid kaydı (benzersiz) – WhatsApp aynı mesajı tekrar gönderirse ikinci kez işlenmez
 *   2) engelli numara / sel (dakikada çok mesaj) / aynı metnin art arda tekrarı kontrolü
 *   3) medya: fotoğraf indirilip depolamaya yüklenir, sesli mesaj yazıya dökülür
 *   4) durum makinesi (flow.step) – oturum iyimser kilitle (version) kaydedilir; çakışırsa yeniden
 *   5) yan etkiler: ilan kaydı, yöneticiye bildirim; sonra cevaplar gönderilir ve kaydedilir
 * Cevaplar yalnızca kullanıcının yazdığı mesaja karşılık gider (24 saatlik pencere içinde).
 */
import { maskWaId } from './config';
import { newSession, step } from './flow';
import { toListingRecord } from './fields';
import { inboundContent, parseWebhook, type ParsedInbound } from './parse';
import type { MediaDownloader, Sender } from './graph';
import type { CategoryInfo, DraftData, Extractor, GeoResolver, InboundEvent, OutboundMessage, SessionSnapshot } from './types';

export const WINDOW_MS = 24 * 3600 * 1000;
export const FLOOD_LIMIT_PER_MINUTE = 20;
export const DUPLICATE_TEXT_WINDOW_MS = 10 * 1000;

export interface StoredSession {
  snapshot: SessionSnapshot;
  version: number;
  exists: boolean;
}

export interface SubmitInput {
  waId: string;
  profileName: string | null;
  data: DraftData;
  record: NonNullable<ReturnType<typeof toListingRecord>>;
  dailyLimit: number;
}

export type SubmitResult = { ok: true; listingId: string } | { ok: false; reason: 'daily_limit' | 'error' };

export interface WhatsappStore {
  /** false: bu wamid daha önce kaydedilmiş (tekrar). */
  recordInbound(m: { wamid: string; waId: string; type: string; content: string; mediaRef?: string | null }): Promise<boolean>;
  updateMessageContent(wamid: string, content: string, mediaRef?: string | null): Promise<void>;
  recordOutbound(m: { wamid: string | null; waId: string; type: string; content: string; status: string }): Promise<void>;
  isBlocked(waId: string): Promise<boolean>;
  countInboundSince(waId: string, since: Date): Promise<number>;
  hasDuplicateText(waId: string, text: string, since: Date, excludeWamid: string): Promise<boolean>;
  loadSession(waId: string): Promise<StoredSession | null>;
  /** expectedVersion eşleşmezse false (başka istek araya girdi). */
  saveSession(snapshot: SessionSnapshot, expectedVersion: number, isNew: boolean, inboundAt: Date): Promise<boolean>;
  getSeller(waId: string): Promise<{ contactName: string | null; companyName: string | null } | null>;
  countRecentListings(waId: string, since: Date): Promise<number>;
  submitListing(input: SubmitInput): Promise<SubmitResult>;
  notifyAdmins(kind: 'new_listing' | 'handoff', waId: string, text: string, listingId?: string): Promise<void>;
}

export interface MediaStore {
  /** Fotoğrafı kalıcı depolamaya yükler, herkese açık URL döner. */
  savePhoto(waId: string, file: { data: Buffer; mimeType: string }): Promise<string | null>;
  /** Sesli mesajı özel kovaya yükler (yönetici dinleyebilir), yol döner. */
  saveAudio(waId: string, file: { data: Buffer; mimeType: string }): Promise<string | null>;
}

export interface ProcessorDeps {
  store: WhatsappStore;
  sender: Sender;
  media: MediaDownloader;
  mediaStore: MediaStore;
  loadCategories(): Promise<CategoryInfo[]>;
  geo: GeoResolver;
  extractor: Extractor;
  transcribe(audio: { data: Buffer; mimeType: string }): Promise<string | null>;
  dailyLimit: number;
  now?: () => Date;
  log?: (msg: string) => void;
}

export type ProcessOutcome = 'processed' | 'duplicate' | 'blocked' | 'flood' | 'repeat' | 'error';

const ALLOWED_IMAGE = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

async function toEvent(m: ParsedInbound, deps: ProcessorDeps): Promise<{ event: InboundEvent; content?: string; mediaRef?: string | null }> {
  switch (m.kind) {
    case 'text':
      return { event: { kind: 'text', text: m.text || '' } };
    case 'interactive':
      return { event: { kind: 'interactive', id: m.interactiveId || '', title: m.interactiveTitle || '' } };
    case 'location':
      return { event: { kind: 'location', lat: m.lat as number, lng: m.lng as number, name: m.locationName, address: m.locationAddress } };
    case 'image': {
      // URL kısa sürede geçersizleşir: hemen indirip kendi depolamamıza yüklüyoruz
      const file = m.mediaId ? await deps.media.download(m.mediaId) : null;
      let url: string | null = null;
      if (file && ALLOWED_IMAGE.has(file.mimeType) && file.data.length <= MAX_IMAGE_BYTES) {
        url = await deps.mediaStore.savePhoto(m.waId, file);
      }
      return { event: { kind: 'image', url, caption: m.caption }, mediaRef: url };
    }
    case 'audio': {
      const file = m.mediaId ? await deps.media.download(m.mediaId) : null;
      if (!file) return { event: { kind: 'audio', transcript: null } };
      const [path, transcript] = await Promise.all([deps.mediaStore.saveAudio(m.waId, file), deps.transcribe(file)]);
      return {
        event: { kind: 'audio', transcript },
        content: transcript ? `[sesli mesaj] ${transcript}` : '[sesli mesaj – anlaşılamadı]',
        mediaRef: path,
      };
    }
    default:
      return { event: { kind: 'unsupported', type: m.rawType } };
  }
}

export async function processInbound(m: ParsedInbound, deps: ProcessorDeps): Promise<ProcessOutcome> {
  const now = deps.now ? deps.now() : new Date();
  const log = deps.log || ((s: string) => console.info(s));
  const who = maskWaId(m.waId);
  const store = deps.store;

  const fresh = await store.recordInbound({ wamid: m.wamid, waId: m.waId, type: m.kind === 'unsupported' ? m.rawType : m.kind, content: inboundContent(m) });
  if (!fresh) {
    log(`[whatsapp] tekrar mesaj atlandı ${who}`);
    return 'duplicate';
  }
  if (await store.isBlocked(m.waId)) return 'blocked';
  if ((await store.countInboundSince(m.waId, new Date(now.getTime() - 60_000))) > FLOOD_LIMIT_PER_MINUTE) {
    log(`[whatsapp] sel koruması ${who}`);
    return 'flood';
  }
  if (m.kind === 'text' && m.text && (await store.hasDuplicateText(m.waId, inboundContent(m), new Date(now.getTime() - DUPLICATE_TEXT_WINDOW_MS), m.wamid))) {
    log(`[whatsapp] art arda aynı metin atlandı ${who}`);
    return 'repeat';
  }

  void deps.sender.markRead(m.wamid);

  const { event, content, mediaRef } = await toEvent(m, deps);
  if (content !== undefined || mediaRef !== undefined) {
    await store.updateMessageContent(m.wamid, content ?? inboundContent(m), mediaRef ?? null);
  }

  const categories = await deps.loadCategories();
  const seller = await store.getSeller(m.waId);
  const recentListingCount = await store.countRecentListings(m.waId, new Date(now.getTime() - WINDOW_MS));

  let result: Awaited<ReturnType<typeof step>> | null = null;
  let before: SessionSnapshot | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const stored = await store.loadSession(m.waId);
    const base = stored?.snapshot ?? newSession(m.waId, m.profileName);
    before = base;
    const snapshot: SessionSnapshot = { ...base, profileName: m.profileName || base.profileName || null, seller };
    result = await step(snapshot, event, { categories, extractor: deps.extractor, geo: deps.geo, now }, {
      recentListingCount,
      dailyLimit: deps.dailyLimit,
    });
    const ok = await store.saveSession(result.session, stored?.version ?? 0, !stored, now);
    if (ok) break;
    result = null; // çakışma: güncel oturumla yeniden dene
  }
  if (!result || !before) {
    log(`[whatsapp] oturum kaydedilemedi ${who}`);
    return 'error';
  }

  let messages: OutboundMessage[] = result.messages;

  for (const action of result.actions) {
    if (action.type === 'submit_listing') {
      const record = toListingRecord(before.data, categories, now);
      const res: SubmitResult = record
        ? await store.submitListing({ waId: m.waId, profileName: m.profileName, data: before.data, record, dailyLimit: deps.dailyLimit })
        : { ok: false, reason: 'error' };
      if (res.ok) {
        result.session.data = { ...result.session.data, listing_id: res.listingId };
        await store.saveSession(result.session, (await store.loadSession(m.waId))?.version ?? 0, false, now);
        await store.notifyAdmins('new_listing', m.waId, record?.title || 'WhatsApp ilanı', res.listingId).catch(() => undefined);
      } else {
        // Kaydedilemedi: özet durumuna geri dön, taslak kaybolmasın
        const restored: SessionSnapshot = { ...result.session, state: 'summary', data: before.data };
        await store.saveSession(restored, (await store.loadSession(m.waId))?.version ?? 0, false, now);
        messages =
          res.reason === 'daily_limit'
            ? [{ type: 'text', body: `Son 24 saatte en fazla ${deps.dailyLimit} ilan gönderebiliyorsunuz. Taslağınız duruyor; yarın "evet" yazarak gönderebilirsiniz.` }]
            : [{ type: 'text', body: 'İlanınızı kaydederken bir sorun oluştu. Birazdan "evet" yazarak tekrar deneyebilir ya da "yetkili" yazabilirsiniz.' }];
      }
    } else if (action.type === 'handoff') {
      await store.notifyAdmins('handoff', m.waId, action.note || action.reason).catch(() => undefined);
    }
  }

  // 24 saatlik pencere: yalnızca az önce gelen mesaja cevap veriyoruz (pencere açık)
  for (const msg of messages) {
    const sent = await deps.sender.send(m.waId, msg);
    await store.recordOutbound({
      wamid: sent.wamid,
      waId: m.waId,
      type: msg.type,
      content: msg.body,
      status: sent.wamid ? 'sent' : `failed: ${sent.error || ''}`.slice(0, 200),
    });
    if (!sent.wamid) log(`[whatsapp] gönderilemedi ${who}: ${sent.error || ''}`);
  }
  return 'processed';
}

/** Webhook gövdesindeki tüm mesajları sırayla işler (aynı numaranın mesajları sırayı korur). */
export async function processWebhookPayload(body: unknown, deps: ProcessorDeps): Promise<ProcessOutcome[]> {
  const inbound = parseWebhook(body);
  const outcomes: ProcessOutcome[] = [];
  for (const m of inbound) {
    try {
      outcomes.push(await processInbound(m, deps));
    } catch (e) {
      console.error('[whatsapp] işleme hatası:', maskWaId(m.waId), e instanceof Error ? e.message : e);
      outcomes.push('error');
    }
  }
  return outcomes;
}
