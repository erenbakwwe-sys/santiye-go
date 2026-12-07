export type ProfileSaveOutcome = { ok: true } | { ok: false; message: string };

/** Firma profili kaydının gerçekten yazılıp yazılmadığına göre gösterilecek sonucu verir. */
export function profileSaveOutcome(input: {
  hasUser: boolean;
  failed: boolean;
  updatedRows: number;
}): ProfileSaveOutcome {
  if (!input.hasUser) {
    return { ok: false, message: 'Oturumunuz kapanmış. Lütfen yeniden giriş yapıp tekrar deneyin.' };
  }
  if (input.failed) {
    return { ok: false, message: 'Profil kaydedilemedi. Lütfen tekrar deneyin.' };
  }
  if (input.updatedRows < 1) {
    return { ok: false, message: 'Firma kaydınız bulunamadı, değişiklikler kaydedilmedi.' };
  }
  return { ok: true };
}
