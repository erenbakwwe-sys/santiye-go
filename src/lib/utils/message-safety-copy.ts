/** Mesaj sayfasındaki ödeme uyarısı metinleri. Ödeme altyapısı yokken havuz güvencesi vaat edilmez. */

export type MessageSafetyCopy = {
  bannerTitle: string;
  bannerText: string;
  modalSubtitle: string;
  alertTitle: string;
  alertText: string;
  bullets: { title: string; text: string }[];
  acceptLabel: string;
};

const PAYMENTLESS_COPY: MessageSafetyCopy = {
  bannerTitle: 'Güvenli Alışveriş:',
  bannerText:
    'ŞantiyeGO şu an ödeme almıyor. Ödemeyi firmayla doğrudan yaparsınız; ürünü veya hizmeti görmeden peşin para göndermeyin.',
  modalSubtitle: 'ŞantiyeGO şu an ödeme almıyor',
  alertTitle: 'ŞantiyeGO adına para isteyen olursa vermeyin',
  alertText:
    'ŞantiyeGO sizden ödeme, kaparo veya kart bilgisi istemez. Bunu isteyen bir mesaj alırsanız karşılık vermeyin.',
  bullets: [
    {
      title: 'Ödeme firmayla doğrudan:',
      text: 'ŞantiyeGO alıcı ile firmayı buluşturur. Fiyatı, ödeme şeklini ve teslimatı firmayla kendiniz kararlaştırırsınız.',
    },
    {
      title: 'Peşin ödemede dikkat:',
      text: 'Makineyi, malzemeyi veya firmayı görmeden kaparo ya da havale göndermeyin. Fatura veya yazılı sözleşme isteyin.',
    },
    {
      title: 'Ödeme güvencesi yok:',
      text: 'Ödeme ŞantiyeGO üzerinden geçmediği için para ŞantiyeGO tarafından tutulmaz ve iade edilemez.',
    },
  ],
  acceptLabel: 'Okudum, anladım',
};

const PLATFORM_PAYMENT_COPY: MessageSafetyCopy = {
  bannerTitle: 'ŞantiyeGO Güvence Sistemi:',
  bannerText:
    'Komisyon kaçağını önlemek ve dolandırıcılık mağduriyeti yaşamamak için tüm ödemeler platform üzerinden Havuz (Escrow) sistemiyle yapılmalıdır. Dışarıdan veya elden ödeme yapmayınız.',
  modalSubtitle: 'Platform Dışı Ödeme ve Komisyon Kaçağı Önleme Kuralı',
  alertTitle: 'Dışarıdan Ödeme Kesinlikle Yasaktır!',
  alertText:
    "Şahsi IBAN'a havale/EFT, elden nakit ödeme veya harici kaparo gönderilmesi platform kurallarımıza aykırıdır.",
  bullets: [
    {
      title: 'Havuz Güvencesi:',
      text: 'Ödemeleriniz ŞantiyeGO Havuz (Escrow) hesabında tutulur, iş veya teslimat onaylanana kadar firmaya aktarılmaz.',
    },
    {
      title: 'Mağduriyet Sorumluluğu:',
      text: 'Platform dışından yapılan ödemeler güvence kapsamı dışındadır ve doğabilecek dolandırıcılık veya anlaşmazlıklardan ŞantiyeGO sorumlu tutulamaz.',
    },
    {
      title: 'Hesap Kapatma Cezası:',
      text: 'Komisyon kaçağı ve sistem dışı işlem teklifinde bulunan kullanıcı ve firmaların hesapları süresiz askıya alınır.',
    },
  ],
  acceptLabel: 'Kuralları okudum, kabul ediyorum',
};

export function messageSafetyCopy(paymentless: boolean): MessageSafetyCopy {
  return paymentless ? PAYMENTLESS_COPY : PLATFORM_PAYMENT_COPY;
}
