/** İlan formundaki örnek yazıları ve düğme metinleri. Firma neyi, nereye yazdığını ilk bakışta anlasın diye. */

const TITLE_EXAMPLES: Record<string, string> = {
  'is-makineleri': 'Örn: 2019 Model 22 Ton Paletli Ekskavatör',
  'yapi-malzemeleri': 'Örn: 50 kg Torba Portland Çimento',
  nakliye: 'Örn: 10 Teker Damperli Kamyon ile Hafriyat Nakliyesi',
  'iskele-kalip': 'Örn: 1.000 m² Flanşlı Cephe İskelesi',
  'asansor-platform': 'Örn: 24 m Eklemli Dizel Manlift Platform',
  'santiye-ekipmanlari': 'Örn: 3x7 m Şantiye Ofis Konteyneri',
  'insaat-hizmetleri': 'Örn: Temel Kazısı ve Hafriyat Ekibi',
  'is-makinesi-yedek-parca': 'Örn: CAT 320D Hidrolik Pompa',
};

const TITLE_FALLBACK = 'Örn: Ne ilan ettiğinizi kısaca yazın';

export function listingTitlePlaceholder(parentCategorySlug: string | undefined | null): string {
  return (parentCategorySlug && TITLE_EXAMPLES[parentCategorySlug]) || TITLE_FALLBACK;
}

const ATTRIBUTE_EXAMPLES: Record<string, string> = {
  brand_model: 'Örn: Caterpillar 320',
  compatible_model: 'Örn: Caterpillar 320D, 323D',
  part_number: 'Parçanın üstünde yazar, örn: 173-3381',
  tonnage: 'Örn: 20',
  working_hours: 'Örn: 4500',
  boom_length: 'Vinç veya platform ise, örn: 30',
  min_order_quantity: 'Örn: 100',
  haulage_capacity: 'Örn: 18',
  surface_area_m2: 'Örn: 1000',
  max_working_height_m: 'Örn: 24',
  working_height_m: 'Örn: 24',
  lifting_capacity_kg: 'Örn: 2000',
  power_output_kva: 'Örn: 110',
  dimensions_spec: 'Örn: 3 x 7 m',
  team_experience_years: 'Örn: 10',
  crew_size_people: 'Örn: 6',
};

/** Örneği bilinmeyen alanda boş döner; alan adını "Örn:" diye tekrar etmek bilgi vermez. */
export function attributePlaceholder(slug: string): string {
  return ATTRIBUTE_EXAMPLES[slug] || '';
}

/** Sitedeki ilan sayfası yalnız yayındaki ilanı gösterir; diğerlerinde 404 çıkar. */
export function canOpenPublicListing(status: string | undefined | null): boolean {
  return status === 'active';
}

export function listingSubmitLabel(opts: { isEdit: boolean; wasRejected: boolean; isPlatformAccount: boolean }): string {
  if (opts.wasRejected) return 'Kaydet ve onaya gönder';
  if (opts.isEdit) return 'Değişiklikleri kaydet';
  return opts.isPlatformAccount ? 'İlanı yayınla' : 'İlanı onaya gönder';
}
