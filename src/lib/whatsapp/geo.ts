/**
 * İl/ilçe çözümleyici: veritabanındaki cities/districts listesinden, Türkçe karakter duyarsız eşleştirme.
 * Veri sağlayıcı dışarıdan verilir (Supabase ya da test verisi).
 */
import { normalizeTurkish } from '../turkish';
import type { GeoMatch, GeoResolver } from './types';

export interface GeoData {
  cities: { id: number; name: string }[];
  districts: { id: number; cityId: number; name: string }[];
}

const n = (s: string) =>
  normalizeTurkish(s || '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** "Ostim / İvedik (Yenimahalle)" -> ["ostim ivedik yenimahalle", "ostim", "ivedik"] */
function districtKeys(name: string): string[] {
  const base = name.replace(/\(.*?\)/g, ' ');
  const parts = base.split('/').map(n).filter(Boolean);
  return Array.from(new Set([n(base), ...parts])).filter((k) => k.length >= 3);
}

function containsWord(haystack: string, needle: string): boolean {
  return ` ${haystack} `.includes(` ${needle} `);
}

export function createGeoResolver(
  load: () => Promise<GeoData>,
  nearestFn: (lat: number, lng: number) => Promise<GeoMatch | null>
): GeoResolver {
  let cache: Promise<GeoData> | null = null;
  const data = () => (cache ??= load().catch((e) => {
    cache = null;
    throw e;
  }));

  async function findDistrictIn(cityId: number | null, text: string): Promise<{ id: number; name: string; cityId: number } | null> {
    const t = n(text);
    if (!t) return null;
    const { districts } = await data();
    let best: { id: number; name: string; cityId: number } | null = null;
    let bestLen = 0;
    let ambiguous = false;
    for (const d of districts) {
      if (cityId !== null && d.cityId !== cityId) continue;
      for (const k of districtKeys(d.name)) {
        if (k === 'merkez' && cityId === null) continue; // "Merkez" il olmadan anlamsız
        if (containsWord(t, k)) {
          if (k.length > bestLen) {
            best = d;
            bestLen = k.length;
            ambiguous = false;
          } else if (k.length === bestLen && best && best.cityId !== d.cityId) {
            ambiguous = true;
          }
        }
      }
    }
    return ambiguous ? null : best;
  }

  async function findCity(text: string): Promise<{ id: number; name: string } | null> {
    const t = n(text);
    const { cities } = await data();
    let best: { id: number; name: string } | null = null;
    for (const c of cities) {
      const k = n(c.name);
      if (containsWord(t, k) && (!best || k.length > n(best.name).length)) best = c;
    }
    return best;
  }

  const resolver: GeoResolver = {
    async parse(text) {
      const city = await findCity(text);
      if (city) {
        const dist = await findDistrictIn(city.id, text.replace(new RegExp(city.name, 'i'), ' '));
        return dist ? { cityId: city.id, cityName: city.name, districtId: dist.id, districtName: dist.name } : { cityId: city.id, cityName: city.name };
      }
      const dist = await findDistrictIn(null, text);
      if (!dist) return null;
      const { cities } = await data();
      const c = cities.find((x) => x.id === dist.cityId);
      return c ? { cityId: c.id, cityName: c.name, districtId: dist.id, districtName: dist.name } : null;
    },
    async resolve(city, district) {
      return resolver.parse(`${city || ''} ${district || ''}`);
    },
    async findDistrict(cityId, text) {
      const d = await findDistrictIn(cityId, text);
      return d ? { id: d.id, name: d.name } : null;
    },
    nearest: nearestFn,
    async defaultDistrict(cityId) {
      const { cities, districts } = await data();
      const inCity = districts.filter((d) => d.cityId === cityId).sort((a, b) => a.id - b.id);
      const city = cities.find((c) => c.id === cityId);
      const pick =
        inCity.find((d) => n(d.name) === 'merkez') || inCity.find((d) => city && n(d.name) === n(city.name)) || inCity[0];
      return pick ? { id: pick.id, name: pick.name } : null;
    },
  };
  return resolver;
}
