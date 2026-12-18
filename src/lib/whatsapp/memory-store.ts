/**
 * Bellek içi depo: testler ve simülasyon scripti için (gerçek WhatsApp / veritabanı olmadan).
 */
import type { MediaDownloader, Sender } from './graph';
import type { MediaStore, StoredSession, SubmitInput, SubmitResult, WhatsappStore } from './processor';
import type { OutboundMessage, SessionSnapshot } from './types';

export interface MemoryMessage {
  wamid: string;
  waId: string;
  direction: 'in' | 'out';
  type: string;
  content: string;
  mediaRef?: string | null;
  status?: string;
  at: Date;
}

export class MemoryStore implements WhatsappStore {
  messages: MemoryMessage[] = [];
  sessions = new Map<string, { snapshot: SessionSnapshot; version: number; lastInboundAt: string }>();
  sellers = new Map<string, { contactName: string | null; companyName: string | null }>();
  listings: { id: string; waId: string; input: SubmitInput; at: Date }[] = [];
  blocked = new Set<string>();
  notifications: { kind: string; waId: string; text: string }[] = [];
  constructor(private clock: () => Date = () => new Date()) {}

  async recordInbound(m: { wamid: string; waId: string; type: string; content: string; mediaRef?: string | null }) {
    if (this.messages.some((x) => x.wamid === m.wamid)) return false;
    this.messages.push({ ...m, direction: 'in', at: this.clock() });
    return true;
  }
  async updateMessageContent(wamid: string, content: string, mediaRef?: string | null) {
    const m = this.messages.find((x) => x.wamid === wamid);
    if (m) {
      m.content = content;
      m.mediaRef = mediaRef ?? null;
    }
  }
  async recordOutbound(m: { wamid: string | null; waId: string; type: string; content: string; status: string }) {
    this.messages.push({ wamid: m.wamid || `local:${this.messages.length}`, waId: m.waId, direction: 'out', type: m.type, content: m.content, status: m.status, at: this.clock() });
  }
  async isBlocked(waId: string) {
    return this.blocked.has(waId);
  }
  async countInboundSince(waId: string, since: Date) {
    return this.messages.filter((m) => m.waId === waId && m.direction === 'in' && m.at >= since).length;
  }
  async hasDuplicateText(waId: string, text: string, since: Date, excludeWamid: string) {
    return this.messages.some((m) => m.waId === waId && m.direction === 'in' && m.content === text && m.wamid !== excludeWamid && m.at >= since);
  }
  async loadSession(waId: string): Promise<StoredSession | null> {
    const s = this.sessions.get(waId);
    if (!s) return null;
    return { snapshot: { ...JSON.parse(JSON.stringify(s.snapshot)), lastInboundAt: s.lastInboundAt }, version: s.version, exists: true };
  }
  async saveSession(snapshot: SessionSnapshot, expectedVersion: number, isNew: boolean, inboundAt: Date) {
    const cur = this.sessions.get(snapshot.waId);
    if (isNew ? !!cur : !cur || cur.version !== expectedVersion) return false;
    const { seller: _seller, ...rest } = snapshot;
    void _seller;
    this.sessions.set(snapshot.waId, { snapshot: JSON.parse(JSON.stringify(rest)), version: (cur?.version ?? 0) + 1, lastInboundAt: inboundAt.toISOString() });
    return true;
  }
  async getSeller(waId: string) {
    return this.sellers.get(waId) || null;
  }
  async countRecentListings(waId: string, since: Date) {
    return this.listings.filter((l) => l.waId === waId && l.at >= since).length;
  }
  async submitListing(input: SubmitInput): Promise<SubmitResult> {
    const since = new Date(this.clock().getTime() - 24 * 3600 * 1000);
    if ((await this.countRecentListings(input.waId, since)) >= input.dailyLimit) return { ok: false, reason: 'daily_limit' };
    const id = `listing-${this.listings.length + 1}`;
    this.listings.push({ id, waId: input.waId, input, at: this.clock() });
    this.sellers.set(input.waId, { contactName: input.data.contact_name || null, companyName: input.data.company_name || null });
    return { ok: true, listingId: id };
  }
  async notifyAdmins(kind: 'new_listing' | 'handoff', waId: string, text: string) {
    this.notifications.push({ kind, waId, text });
  }
}

export class RecordingSender implements Sender {
  sent: { to: string; msg: OutboundMessage }[] = [];
  read: string[] = [];
  constructor(private onSend?: (to: string, msg: OutboundMessage) => void) {}
  async send(to: string, msg: OutboundMessage) {
    this.sent.push({ to, msg });
    this.onSend?.(to, msg);
    return { wamid: `wamid.out.${this.sent.length}` };
  }
  async markRead(wamid: string) {
    this.read.push(wamid);
  }
}

/** Simülasyonda medya: media id "img-…" fotoğraf, "aud-…" ses (içeriği = yazıya dökülmüş metin). */
export const fakeMedia: MediaDownloader = {
  async download(mediaId: string) {
    if (mediaId.startsWith('img-')) return { data: Buffer.from(mediaId), mimeType: 'image/jpeg' };
    if (mediaId.startsWith('aud-')) return { data: Buffer.from(mediaId.slice(4)), mimeType: 'audio/ogg' };
    return null;
  },
};

export const fakeMediaStore: MediaStore = {
  async savePhoto(_waId, file) {
    return `https://example.invalid/whatsapp/${file.data.toString()}.jpg`;
  },
  async saveAudio(_waId, file) {
    return `audio/${file.data.length}.ogg`;
  },
};
