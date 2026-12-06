// "Kodu tekrar gönder" isteğinin gerçekten başarılı olup olmadığını söyler.
// Sunucu reddettiğinde ya da adres bilgisi eksikken "gönderildi" denmemeli;
// kullanıcı hiç gelmeyecek bir kodu beklemesin.
export function otpSendOutcome(
  email: string | null | undefined,
  phone: string | null | undefined,
  body: unknown
): { sent: boolean; message: string } {
  if (!email || !phone) {
    return {
      sent: false,
      message: 'Kodun gönderileceği adres bulunamadı. Lütfen kayıt sayfasına dönüp tekrar deneyiniz.',
    };
  }
  const b = body && typeof body === 'object' ? (body as { success?: unknown; message?: unknown }) : {};
  if (b.success === true) return { sent: true, message: '' };
  const msg = typeof b.message === 'string' && b.message.trim() ? b.message : '';
  return { sent: false, message: msg || 'Yeni kod gönderilemedi. Lütfen biraz sonra tekrar deneyiniz.' };
}
