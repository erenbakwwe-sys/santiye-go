/** WhatsApp bot testleri için sabit kategori ve konum verisi (canlı veritabanının küçük bir kesiti). */
import type { CategoryInfo, Extraction, ExtractInput, Extractor, FlowDeps, GeoMatch, GeoResolver } from '../src/lib/whatsapp/types.ts';
import { normalizeTurkish } from '../src/lib/turkish.ts';
import { ruleExtractor } from '../src/lib/whatsapp/extract.ts';

export const CATEGORIES: CategoryInfo[] = [
  { id: 'g1', slug: 'is-makineleri', name: 'İş Makineleri', parentSlug: null },
  { id: 'g2', slug: 'yapi-malzemeleri', name: 'Yapı Malzemeleri', parentSlug: null },
  { id: 'g3', slug: 'nakliye', name: 'Nakliye', parentSlug: null },
  ...[
    ['ekskavator', 'Ekskavatör'],
    ['mini-ekskavator', 'Mini Ekskavatör'],
    ['jcb-beko-loder', 'JCB (Beko Loder)'],
    ['dozer', 'Dozer'],
    ['greyder', 'Greyder'],
    ['loder-yukleyici', 'Loder (Yükleyici)'],
    ['forklift', 'Forklift'],
    ['vinc', 'Vinç (Mobil / Kule)'],
    ['beton-mikseri', 'Beton Mikseri'],
    ['silindir', 'Silindir'],
    ['kompresor', 'Kompresör'],
    ['jenerator', 'Jeneratör'],
  ].map(([slug, name]) => ({ id: `c-${slug}`, slug, name, parentSlug: 'is-makineleri' })),
  ...[
    ['cimento', 'Çimento'],
    ['demir-donati', 'Demir / Donatı'],
    ['hazir-beton', 'Hazır Beton'],
  ].map(([slug, name]) => ({ id: `c-${slug}`, slug, name, parentSlug: 'yapi-malzemeleri' })),
  ...[
    ['hafriyat-nakliyesi', 'Hafriyat Nakliyesi'],
    ['lowbed-agir-nakliyat', 'Lowbed (Ağır Nakliyat)'],
  ].map(([slug, name]) => ({ id: `c-${slug}`, slug, name, parentSlug: 'nakliye' })),
];

const CITIES = [
  { id: 34, name: 'İstanbul' },
  { id: 6, name: 'Ankara' },
];
const DISTRICTS = [
  { id: 1001, cityId: 34, name: 'Esenyurt' },
  { id: 1002, cityId: 34, name: 'Kadıköy' },
  { id: 2001, cityId: 6, name: 'Çankaya' },
  { id: 2002, cityId: 6, name: 'Merkez' },
];

const n = (s: string) => normalizeTurkish(s).trim();

export const fakeGeo: GeoResolver = {
  async parse(text) {
    const t = ` ${n(text)} `;
    const city = CITIES.find((c) => t.includes(` ${n(c.name)} `) || t.includes(` ${n(c.name)}`));
    const dist = DISTRICTS.find((d) => (!city || d.cityId === city.id) && t.includes(n(d.name)));
    if (dist) {
      const c = CITIES.find((x) => x.id === dist.cityId)!;
      return { cityId: c.id, cityName: c.name, districtId: dist.id, districtName: dist.name };
    }
    return city ? { cityId: city.id, cityName: city.name } : null;
  },
  async resolve(city, district) {
    return this.parse(`${city || ''} ${district || ''}`);
  },
  async findDistrict(cityId, text) {
    const d = DISTRICTS.find((x) => x.cityId === cityId && n(text).includes(n(x.name)));
    return d ? { id: d.id, name: d.name } : null;
  },
  async nearest(): Promise<GeoMatch | null> {
    return { cityId: 34, cityName: 'İstanbul', districtId: 1001, districtName: 'Esenyurt' };
  },
  async defaultDistrict(cityId) {
    const d = DISTRICTS.find((x) => x.cityId === cityId && x.name === 'Merkez') || DISTRICTS.find((x) => x.cityId === cityId);
    return d ? { id: d.id, name: d.name } : null;
  },
};

/** Belirli metinler için LLM cevabını taklit eder; diğerlerinde kural tabanlı ayıklayıcıya düşer. */
export function scriptedExtractor(script: Record<string, Extraction>): Extractor {
  return {
    async extract(input: ExtractInput) {
      return script[input.text] ?? ruleExtractor.extract(input);
    },
  };
}

export function deps(extractor: Extractor = ruleExtractor, now = new Date('2026-12-18T10:00:00Z')): FlowDeps {
  return { categories: CATEGORIES, extractor, geo: fakeGeo, now };
}
