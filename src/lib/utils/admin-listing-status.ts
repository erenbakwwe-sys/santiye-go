/** Admin ilan listesinde durum etiketini ve işlem sonucu yazısını seçer. */

export type AdminListingTone = 'live' | 'pending' | 'rejected' | 'off';

const STATUS: Record<string, { label: string; tone: AdminListingTone }> = {
  active: { label: 'Yayında', tone: 'live' },
  pending_approval: { label: 'Onay bekliyor', tone: 'pending' },
  rejected: { label: 'Reddedildi', tone: 'rejected' },
  inactive: { label: 'Yayından kaldırıldı', tone: 'off' },
  draft: { label: 'Taslak', tone: 'off' },
  expired: { label: 'Süresi doldu', tone: 'off' },
};

export function adminListingStatus(status: string | null | undefined): { label: string; tone: AdminListingTone } {
  return (status && STATUS[status]) || { label: 'Pasif', tone: 'off' };
}

type ModerationAction = 'approve' | 'reject' | 'remove';

const DONE: Record<ModerationAction, string> = {
  approve: 'İlan yayına alındı.',
  reject: 'İlan reddedildi.',
  remove: 'İlan yayından kaldırıldı.',
};

const FAILED: Record<ModerationAction, string> = {
  approve: 'İlan yayına alınamadı.',
  reject: 'İlan reddedilemedi.',
  remove: 'İlan yayından kaldırılamadı.',
};

/** ok=false ise yazı ekranda kalmalı; admin kapatana kadar silinmez. */
export function moderationNotice(
  res: { success: boolean; error?: string | null },
  action: ModerationAction
): { ok: boolean; text: string } {
  if (res.success) return { ok: true, text: DONE[action] };
  return { ok: false, text: res.error ? `${FAILED[action]} Sebep: ${res.error}` : FAILED[action] };
}

/** Admin ilan listesindeki filtre düğmeleri; anahtar, ilanın veritabanındaki durumudur. */
export const ADMIN_LISTING_FILTERS = [
  { key: 'all', label: 'Tüm İlanlar' },
  { key: 'pending_approval', label: 'Onay bekleyenler' },
  { key: 'active', label: 'Yayındakiler' },
  { key: 'inactive', label: 'Pasif / Kaldırılan' },
] as const;

/** Panel uyarısındaki bağlantı (?durum=onay-bekleyen) listeyi doğrudan o filtreyle açar. */
export const PENDING_LISTINGS_HREF = '/admin/ilanlar?durum=onay-bekleyen';

export function adminListingFilterFromQuery(search: string): string {
  return new URLSearchParams(search).get('durum') === 'onay-bekleyen' ? 'pending_approval' : 'all';
}

export function pendingListingsAlert(count: number): string | null {
  return count > 0 ? `${count} ilan onayınızı bekliyor.` : null;
}
