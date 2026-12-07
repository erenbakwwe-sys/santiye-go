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

// Doğrulama ekranında, kayıt anındaki ilk kod gönderilemediyse gösterilen uyarı.
export const OTP_NOT_SENT_NOTICE =
  'Onay kodunuz gönderilemedi. Lütfen aşağıdaki "Kodu tekrar gönder" seçeneğini kullanınız.';

// Kayıt bittikten sonra ilk kodun gönderilip gönderilmediğine göre
// gösterilecek yazıyı ve doğrulama ekranına taşınacak işareti verir.
export function signupOtpStep(sent: boolean): { message: string; query: string } {
  if (sent) {
    return { message: 'Hesabınız oluşturuldu! Doğrulama e-postanız ve onay kodunuz gönderildi.', query: '' };
  }
  return {
    message: 'Hesabınız oluşturuldu. Onay kodu şu anda iletilemedi; sonraki ekranda yeniden isteyebilirsiniz.',
    query: '&kod=gonderilemedi',
  };
}
