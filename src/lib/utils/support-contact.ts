export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'destek@santiyego.com';

/** Hesap silme talebi için hazır konu ve metinle e-posta bağlantısı üretir. */
export function accountDeletionMailto(email: string, companyName?: string | null): string {
  const name = (companyName || '').trim();
  const lines = ['Merhaba,', '', 'ŞantiyeGO hesabımın silinmesini talep ediyorum.'];
  if (name) lines.push('', `Firma: ${name}`);
  const subject = encodeURIComponent('Hesap silme talebi');
  const body = encodeURIComponent(lines.join('\n'));
  return `mailto:${email}?subject=${subject}&body=${body}`;
}
