/** /fiyatlar/... sayfaları. Rakamların tamamı yayındaki ilanlardan gelir; burada fiyat YAZILMAZ. */
export interface PricePage {
  slug: string;
  /** "Vinç Kiralama" */
  name: string;
  /** İlanların alındığı kategoriler */
  categories: string[];
  /** Kategori yerine konu (Manitou gibi) */
  topic?: string;
  listingType: 'rental' | 'sale' | 'service' | null;
  /** İhtiyacı tarif eden, fiyat içermeyen açıklama */
  intro: string;
  calculator?: string;
}

export const PRICE_PAGES: PricePage[] = [
  {
    slug: 'vinc-kiralama',
    name: 'Vinç Kiralama',
    categories: ['vinc'],
    listingType: 'rental',
    intro:
      'Vinçte tek bir “liste fiyatı” yoktur: aynı 30 tonluk vinç, yükü 5 metreden de 25 metreden de kaldırabilir ama ikisi farklı iştir. Fiyatı asıl belirleyen, yükün ağırlığı ile vincin yüke uzaklığıdır.',
    calculator: 'vinc-kiralama-maliyeti',
  },
  {
    slug: 'ekskavator-kiralama',
    name: 'Ekskavatör Kiralama',
    categories: ['ekskavator', 'mini-ekskavator'],
    listingType: 'rental',
    intro:
      'Ekskavatör genelde günlük kiralanır; mini ekskavatör ile 20 tonun üzerindeki paletli makine aynı tabloda karşılaştırılmaz. Paletli makinelerde lowbed taşıması ayrı bir kalemdir.',
    calculator: 'is-makinesi-yakit-maliyeti',
  },
  {
    slug: 'manitou-kiralama',
    name: 'Manitou Kiralama',
    categories: ['forklift', 'telehandler'],
    topic: 'manitou',
    listingType: 'rental',
    intro:
      '“Manitou” bir markadır, sahada teleskopik yükleyicilerin (telehandler) genel adı gibi kullanılır. Fiyatı en çok bom uzunluğu, kapasite ve operatör ile yakıtın dahil olup olmaması değiştirir.',
  },
  {
    slug: 'hafriyat',
    name: 'Hafriyat',
    categories: ['hafriyat-hizmetleri', 'hafriyat-nakliyesi'],
    listingType: null,
    intro:
      'Hafriyat m³, sefer ya da günlük makine üzerinden fiyatlanır. Teklifleri karşılaştırırken aynı birimi isteyin: yerindeki hacim ile kabarmış (kamyondaki) hacim aynı değildir.',
    calculator: 'hafriyat-hesaplama',
  },
  {
    slug: 'hazir-beton',
    name: 'Hazır Beton',
    categories: ['hazir-beton'],
    listingType: 'sale',
    intro: 'Hazır beton m³ ile satılır. Fiyat beton sınıfına, miktara, santrale uzaklığa ve pompa kullanılıp kullanılmamasına göre değişir.',
    calculator: 'beton-metrekup-hesaplama',
  },
  {
    slug: 'insaat-demiri',
    name: 'İnşaat Demiri',
    categories: ['demir-donati'],
    listingType: 'sale',
    intro: 'İnşaat demiri ton ile satılır ve fiyatı gün içinde bile değişebilir. Teklifin hangi saate kadar geçerli olduğunu mutlaka sorun.',
    calculator: 'demir-metraj-hesaplama',
  },
  {
    slug: 'kamyon-kiralama',
    name: 'Kamyon Kiralama',
    categories: ['kamyon-kiralama'],
    listingType: 'rental',
    intro: 'Kamyon günlük, sefer başı ya da aylık kiralanır. Kısa mesafede günlük, uzun mesafede sefer fiyatı daha kolay karşılaştırılır.',
    calculator: 'kamyon-sefer-maliyeti',
  },
  {
    slug: 'forklift-kiralama',
    name: 'Forklift Kiralama',
    categories: ['forklift'],
    listingType: 'rental',
    intro: 'Forklift saatlik, günlük ya da aylık kiralanır; aylık kiralamada günlük bedel genelde düşer. Teleskopik (arazi tipi) makineler standart forkliftten ayrı değerlendirilmelidir.',
  },
];

/** Sayfanın arama motorunda listelenmesi için gereken gerçek fiyatlı ilan sayısı. */
export const MIN_PRICED_LISTINGS = 3;
export const getPricePage = (slug: string) => PRICE_PAGES.find((p) => p.slug === slug);
