/** İç bağlantı haritası: hangi kategori hangi hesaplayıcı, fiyat sayfası ve rehberle ilgilidir. */
import { getCalculatorInfo } from '@/lib/calculators/registry';
import { getPricePage } from '@/lib/seo/price-pages';
import { getGuide } from '@/app/rehber/articles';

interface Related {
  calculators: string[];
  prices: string[];
  guides: string[];
}

const RENT_GUIDES = ['is-makinesi-kiralama-fiyatlarini-etkileyen-faktorler', 'gunluk-aylik-is-makinesi-kiralama-karsilastirmasi'];

/** Önce alt kategori, bulunamazsa ana kategori. */
const MAP: Record<string, Related> = {
  'is-makineleri': {
    calculators: ['is-makinesi-yakit-maliyeti', 'hafriyat-hesaplama'],
    prices: ['ekskavator-kiralama', 'vinc-kiralama', 'forklift-kiralama'],
    guides: [...RENT_GUIDES, 'is-makinesi-kiralamak-mi-satin-almak-mi', 'is-makinesi-kiralarken-dikkat-edilmesi-gerekenler'],
  },
  ekskavator: { calculators: ['hafriyat-hesaplama', 'is-makinesi-yakit-maliyeti'], prices: ['ekskavator-kiralama'], guides: ['ekskavator-kiralama-rehberi', ...RENT_GUIDES] },
  'mini-ekskavator': { calculators: ['hafriyat-hesaplama', 'is-makinesi-yakit-maliyeti'], prices: ['ekskavator-kiralama'], guides: ['ekskavator-kiralama-rehberi', ...RENT_GUIDES] },
  vinc: { calculators: ['vinc-kiralama-maliyeti'], prices: ['vinc-kiralama'], guides: ['vinc-kiralarken-nelere-dikkat-edilmeli', 'sepetli-vinc-nedir', ...RENT_GUIDES] },
  'sepetli-vinc': { calculators: ['vinc-kiralama-maliyeti'], prices: ['vinc-kiralama'], guides: ['sepetli-vinc-nedir', 'vinc-kiralarken-nelere-dikkat-edilmeli'] },
  forklift: { calculators: ['is-makinesi-yakit-maliyeti'], prices: ['forklift-kiralama', 'manitou-kiralama'], guides: ['forklift-manitou-farklari', 'manitou-nedir', ...RENT_GUIDES] },
  manitou: { calculators: ['is-makinesi-yakit-maliyeti'], prices: ['manitou-kiralama'], guides: ['manitou-nedir', 'forklift-manitou-farklari'] },
  telehandler: { calculators: ['is-makinesi-yakit-maliyeti'], prices: ['manitou-kiralama'], guides: ['manitou-nedir', 'forklift-manitou-farklari'] },
  'asansor-platform': { calculators: ['vinc-kiralama-maliyeti'], prices: ['vinc-kiralama', 'manitou-kiralama'], guides: ['sepetli-vinc-nedir', ...RENT_GUIDES] },
  nakliye: { calculators: ['kamyon-sefer-maliyeti', 'hafriyat-hesaplama'], prices: ['kamyon-kiralama', 'hafriyat'], guides: ['nakliye-maliyeti-nasil-hesaplanir', 'hafriyat-maliyeti-nasil-hesaplanir'] },
  hafriyat: { calculators: ['hafriyat-hesaplama', 'kamyon-sefer-maliyeti'], prices: ['hafriyat'], guides: ['hafriyat-maliyeti-nasil-hesaplanir', 'ekskavator-kiralama-rehberi'] },
  'hafriyat-hizmetleri': { calculators: ['hafriyat-hesaplama', 'kamyon-sefer-maliyeti'], prices: ['hafriyat'], guides: ['hafriyat-maliyeti-nasil-hesaplanir', 'ekskavator-kiralama-rehberi'] },
  'yapi-malzemeleri': {
    calculators: ['beton-metrekup-hesaplama', 'demir-metraj-hesaplama', 'tugla-hesaplama', 'cimento-hesaplama', 'kum-hesaplama'],
    prices: ['hazir-beton', 'insaat-demiri'],
    guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir', 'hazir-beton-siparisi-vermeden-once'],
  },
  cimento: { calculators: ['cimento-hesaplama', 'siva-hesaplama', 'kum-hesaplama'], prices: ['hazir-beton'], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'demir-donati': { calculators: ['demir-metraj-hesaplama', 'kalip-metraj-hesaplama'], prices: ['insaat-demiri'], guides: ['insaat-demiri-agirligi-nasil-hesaplanir', 'insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'hazir-beton': { calculators: ['beton-metrekup-hesaplama', 'kalip-metraj-hesaplama', 'cimento-hesaplama'], prices: ['hazir-beton'], guides: ['hazir-beton-siparisi-vermeden-once', 'beton-metrekup-hesaplama-nasil-yapilir'] },
  'kum-cakil': { calculators: ['kum-hesaplama', 'cimento-hesaplama'], prices: [], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'tugla-bims': { calculators: ['tugla-hesaplama', 'siva-hesaplama'], prices: [], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'alci-siva': { calculators: ['siva-hesaplama', 'boya-hesaplama'], prices: [], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'insaat-boyasi': { calculators: ['boya-hesaplama', 'siva-hesaplama'], prices: [], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'seramik-fayans': { calculators: ['fayans-hesaplama', 'parke-hesaplama'], prices: [], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'parke-zemin': { calculators: ['parke-hesaplama', 'fayans-hesaplama'], prices: [], guides: ['insaat-malzemesi-tedarikcisi-nasil-secilir'] },
  'iskele-kalip': { calculators: ['kalip-metraj-hesaplama', 'beton-metrekup-hesaplama'], prices: [], guides: ['santiye-kurulumunda-gereken-ekipmanlar'] },
  'santiye-ekipmanlari': { calculators: ['insaat-maliyeti'], prices: [], guides: ['santiye-kurulumunda-gereken-ekipmanlar'] },
  'insaat-hizmetleri': { calculators: ['insaat-maliyeti', 'kalip-metraj-hesaplama', 'demir-metraj-hesaplama'], prices: ['hafriyat'], guides: ['hafriyat-maliyeti-nasil-hesaplanir', 'santiye-kurulumunda-gereken-ekipmanlar'] },
  'is-makinesi-yedek-parca': { calculators: ['is-makinesi-yakit-maliyeti'], prices: [], guides: ['is-makinesi-kiralamak-mi-satin-almak-mi'] },
};

export interface RelatedLink {
  href: string;
  label: string;
}

/** Yalnız gerçekten var olan sayfalara bağlantı döner. */
export function relatedLinks(slug: string, mainSlug?: string): RelatedLink[] {
  const r = MAP[slug] || (mainSlug ? MAP[mainSlug] : undefined);
  if (!r) return [];
  return [
    ...r.calculators.map((s) => {
      const c = getCalculatorInfo(s);
      return c && { href: `/hesaplayici/${s}`, label: c.name };
    }),
    ...r.prices.map((s) => {
      const p = getPricePage(s);
      return p && { href: `/fiyatlar/${s}`, label: `${p.name} Fiyatları` };
    }),
    ...r.guides.map((s) => {
      const g = getGuide(s);
      return g && { href: `/rehber/${s}`, label: g.title };
    }),
  ].filter((l): l is RelatedLink => !!l);
}

export const RELATED_MAP = MAP;
