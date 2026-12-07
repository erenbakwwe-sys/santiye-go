/**
 * Revizyon talebi yalnızca sözleşmeye kaydedilir; karşı tarafa ayrıca bildirim gitmez.
 * Mesaj bu yüzden "gönderildi" demez, talebin nerede görüleceğini söyler.
 */
export function revisionSavedMessage(role: 'buyer' | 'company'): string {
  const other = role === 'company' ? 'Alıcı' : 'Firma';
  return `Revizyon talebiniz kaydedildi. ${other} bunu kendi sözleşmeler sayfasında görür; ayrıca bildirim gönderilmez.`;
}
