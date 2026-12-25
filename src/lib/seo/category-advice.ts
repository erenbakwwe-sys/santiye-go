/**
 * Kategori ve lokasyon sayfalarındaki "sözleşmeden önce netleştirin" ve "fiyatı ne belirler" bilgileri.
 * Genel, doğrulanabilir bilgiler; fiyat, garanti ya da güvenlik onayı içermez.
 */
export interface CategoryAdvice {
  /** Kiralama / satın alma koşulları */
  conditions: string[];
  /** Fiyatı etkileyen faktörler */
  factors: string[];
}

const BY_SLUG: Record<string, CategoryAdvice> = {
  'is-makineleri': {
    conditions: [
      'Günlük kiranın kaç çalışma saatini kapsadığını ve fazla mesainin nasıl hesaplandığını yazılı alın.',
      'Operatör, yakıt ve makinenin şantiyeye getirilip götürülmesinin kime ait olduğunu netleştirin.',
      'Arıza ve bakım sırasında kiranın durup durmadığını sözleşmeye ekletin.',
    ],
    factors: ['Makinenin tonajı ve model yılı', 'Kiralama süresi', 'Operatör ve yakıtın dahil olup olmaması', 'Şantiyenin makine parkına uzaklığı'],
  },
  ekskavator: {
    conditions: [
      'Zemini (toprak, kil, kaya) ve kazı derinliğini baştan söyleyin; tonaj ve kova buna göre seçilir.',
      'Kırıcı, kanal kovası gibi ataşmanların fiyata dahil olup olmadığını sorun.',
      'Paletli makine yola çıkamaz; lowbed ile taşıma ücretini ayrıca netleştirin.',
    ],
    factors: ['Makine tonajı (mini, orta, ağır)', 'Paletli ya da lastikli olması', 'Kırıcı gibi ek ataşman ihtiyacı', 'Kiralama süresi ve lowbed mesafesi'],
  },
  vinc: {
    conditions: [
      'Yükün ağırlığını, kaldırılacağı yüksekliği ve vincin yüke olan yatay uzaklığını birlikte bildirin; kapasite mesafe arttıkça düşer.',
      'Vincin kurulacağı alanın genişliğini ve zeminini fotoğrafla gösterin.',
      'Geçerli periyodik kontrol raporunu ve operatör belgesini iş başlamadan isteyin.',
    ],
    factors: ['Kaldırma kapasitesi ve bom uzunluğu', 'Çalışma saati ya da gün sayısı', 'Yol ve kurulum süresi', 'Ek denge ağırlığı veya yol izni ihtiyacı'],
  },
  'sepetli-vinc': {
    conditions: [
      'Çalışma yüksekliğini ve binaya ne kadar yaklaşılabildiğini bildirin; ikisi birlikte sepet boyunu belirler.',
      'Sepete binecek kişi sayısını ve malzeme ağırlığını söyleyin; sepetin taşıma sınırı vardır.',
      'Elektrik hattı yakınında çalışma varsa kiralamadan önce mutlaka belirtin.',
    ],
    factors: ['Çalışma yüksekliği', 'Yarım gün, gün ya da aylık kiralama', 'Aracın gireceği yolun genişliği', 'Şehir içi mesafe'],
  },
  forklift: {
    conditions: [
      'Taşınacak yükün ağırlığını ve istifleneceği yüksekliği bildirin.',
      'Zemin düz beton mu, arazi mi belirtin; arazide teleskopik (arazi tipi) makine gerekebilir.',
      'Kapalı alanda çalışılacaksa akülü ya da LPG’li model isteyin.',
    ],
    factors: ['Kaldırma kapasitesi ve yüksekliği', 'Dizel, LPG ya da akülü olması', 'Operatörlü veya operatörsüz kiralama', 'Kiralama süresi'],
  },
  manitou: {
    conditions: [
      'Yükü hem yükseğe hem ileri uzatacaksanız ikisini de bildirin; ileri uzandıkça kapasite düşer.',
      'Çatal, kova, vinç kancası ya da sepet ataşmanlarından hangisinin gerektiğini söyleyin.',
      'Personel sepeti kullanılacaksa makinenin buna uygun donanımda olduğunu teyit edin.',
    ],
    factors: ['Bom uzunluğu ve kaldırma kapasitesi', 'Gerekli ataşmanlar', 'Operatör ve yakıtın dahil olması', 'Kiralama süresi'],
  },
  nakliye: {
    conditions: [
      'Yükün cinsini, ağırlığını ve ölçülerini yazın; araç tipi buna göre seçilir.',
      'Yükleme ve boşaltmayı kimin yapacağını, bekleme süresinin ücretli olup olmadığını sorun.',
      'Taşıma irsaliyesi ve yük sigortasını önceden konuşun.',
    ],
    factors: ['Mesafe ve sefer sayısı', 'Yükün ağırlığı ve hacmi', 'Araç tipi', 'Dönüşün boş olup olmaması'],
  },
  hafriyat: {
    conditions: [
      'Kazı hacmini yerinde (m³) ölçün; kazılan toprak kabarır ve kamyonda daha fazla yer kaplar.',
      'Döküm sahasının neresi olduğunu ve döküm bedelinin kime ait olduğunu yazılı alın.',
      'Hafriyat taşıma izin belgesi gereken yerlerde belgenin kimde olduğunu sorun.',
    ],
    factors: ['Kazı hacmi ve zemin cinsi', 'Döküm sahasına mesafe', 'Döküm bedeli ve izinler', 'Şantiyeye kamyon giriş kolaylığı'],
  },
  'yapi-malzemeleri': {
    conditions: [
      'Fiyatın birimini (ton, m³, torba, palet) ve KDV’nin dahil olup olmadığını netleştirin.',
      'Şantiyeye teslim ve indirme bedelini ayrıca sorun.',
      'Ürünün standart belgesini ve parti bilgisini teslimatta isteyin.',
    ],
    factors: ['Sipariş miktarı', 'Teslimat mesafesi', 'Ürün sınıfı ve standardı', 'Ödeme vadesi'],
  },
  'hazir-beton': {
    conditions: [
      'Beton sınıfını statik projeden alın; kıvam ve en büyük tane çapını da bildirin.',
      'Pompa ihtiyacını ve pompanın kurulacağı yeri önceden söyleyin.',
      'Döküm gününde her mikser için irsaliyeyi kontrol edin; şantiyede betona su eklenmesine izin vermeyin.',
    ],
    factors: ['Beton sınıfı', 'Toplam hacim', 'Santrale uzaklık', 'Pompa gerekip gerekmemesi'],
  },
  'demir-donati': {
    conditions: [
      'Çap ve boy listesini metrajdan çıkarın; fiyatı ton üzerinden karşılaştırın.',
      'Teslimatta kantar fişini ve ürün sertifikasını isteyin.',
      'Kesme-bükme hizmetinin fiyata dahil olup olmadığını sorun.',
    ],
    factors: ['Günlük piyasa fiyatı', 'Çap dağılımı', 'Toplam tonaj', 'Nakliye mesafesi'],
  },
  'iskele-kalip': {
    conditions: [
      'Cephe alanını ve en yüksek noktayı bildirin.',
      'Kurulum, söküm ve nakliyenin fiyata dahil olup olmadığını netleştirin.',
      'Eksik ya da hasarlı parçanın teslimde nasıl hesaplanacağını yazılı alın.',
    ],
    factors: ['Cephe alanı (m²)', 'Kiralama süresi', 'İskele tipi', 'Kurulum ve söküm işçiliği'],
  },
  'asansor-platform': {
    conditions: [
      'Çalışma yüksekliğini, taşınacak yükü ve kişi sayısını bildirin.',
      'Zeminin eğimini ve kapı/geçiş genişliğini ölçün.',
      'Geçerli periyodik kontrol raporunu isteyin.',
    ],
    factors: ['Çalışma yüksekliği', 'Akülü ya da dizel olması', 'Kiralama süresi', 'Nakliye mesafesi'],
  },
  'santiye-ekipmanlari': {
    conditions: [
      'Teslim ve geri alma tarihini, nakliye bedelini yazılı alın.',
      'Elektrik ve su bağlantısı gereken ekipmanlarda bağlantıyı kimin yapacağını sorun.',
      'Teslim anında ekipmanın durumunu fotoğraflayın.',
    ],
    factors: ['Ekipmanın tipi ve ölçüsü', 'Kiralama ya da satın alma', 'Nakliye ve indirme', 'Adet'],
  },
  'insaat-hizmetleri': {
    conditions: [
      'İşin kapsamını, malzemenin kimden olduğunu ve teslim tarihini yazılı hale getirin.',
      'Ekibin sigorta ve iş güvenliği belgelerini isteyin.',
      'Ödemeyi iş ilerledikçe, ölçülen miktara göre yapın.',
    ],
    factors: ['İşin miktarı (m², m³, ton)', 'Malzemenin dahil olup olmaması', 'İşin süresi ve mevsim', 'Şantiyenin konumu'],
  },
  'is-makinesi-yedek-parca': {
    conditions: [
      'Makinenin marka, model ve şasi numarasını parça numarasıyla birlikte verin.',
      'Parçanın orijinal, yan sanayi ya da çıkma olduğunu yazılı alın.',
      'İade ve garanti koşulunu ödemeden önce sorun.',
    ],
    factors: ['Orijinal ya da yan sanayi olması', 'Makinenin marka ve modeli', 'Stok durumu', 'Kargo ya da ambar gönderimi'],
  },
};

/** Alt kategorinin kendi bilgisi yoksa ana kategorininki kullanılır. */
export function categoryAdvice(slug: string, mainSlug?: string): CategoryAdvice | null {
  return BY_SLUG[slug] || (mainSlug ? BY_SLUG[mainSlug] : undefined) || null;
}
