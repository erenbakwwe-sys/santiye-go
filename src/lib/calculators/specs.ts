/** Hesaplayıcı formlarının tanımı: alanlar + hesap. Uzun metinler content.ts içindedir (tarayıcıya gitmez). */
import * as m from './math';
import { formatTr } from './number';

export interface Unit {
  label: string;
  /** Bu birimdeki 1'in temel birimdeki karşılığı */
  factor: number;
}

export interface NumberField {
  kind: 'number';
  key: string;
  label: string;
  units: Unit[];
  /** Başlangıç değeri (ilk birimde). Fiyat alanlarında bilerek boş bırakılır. */
  initial?: number;
  placeholder?: string;
  /** Temel birimde sınırlar */
  min?: number;
  max: number;
  integer?: boolean;
  /** Boş bırakılırsa 0 sayılır */
  optional?: boolean;
  hint?: string;
  showIf?: { key: string; in: string[] };
}
export interface SelectField {
  kind: 'select';
  key: string;
  label: string;
  options: { value: string; label: string }[];
  hint?: string;
  /** Seçim, başka sayı alanlarını doldurur (temel ilk birimde) */
  fills?: Record<string, Record<string, number>>;
}
export type Field = NumberField | SelectField;

export interface ResultRow {
  label: string;
  value: string;
}
export interface CalcOutput {
  /** Hesap mantıken yapılamıyorsa (ör. boşluk duvardan büyük) */
  error?: string;
  rows: ResultRow[];
  /** "Hesaplanan beton ihtiyacınız: 48 m³" */
  headline: string;
  /** Teklif formuna giden başlık ve adet */
  quoteTitle: string;
  quoteQty: number;
}
export type Values = Record<string, number | string>;

export interface CalcSpec {
  slug: string;
  fields: Field[];
  run: (v: Values) => CalcOutput;
  /** "Bölgenizdeki beton tedarikçilerinden ücretsiz teklif alın." */
  cta: string;
  /** Sayfadaki örnek hesabın girdileri (temel birimde) */
  example: Values;
}

const M: Unit = { label: 'm', factor: 1 };
const CM: Unit = { label: 'cm', factor: 0.01 };
const MM: Unit = { label: 'mm', factor: 0.001 };
const LEN = [M, CM];
const M2: Unit[] = [{ label: 'm²', factor: 1 }];
const M3: Unit[] = [{ label: 'm³', factor: 1 }];
const PCT: Unit[] = [{ label: '%', factor: 1 }];
const TL: Unit[] = [{ label: 'TL', factor: 1 }];
const one = (label: string): Unit[] => [{ label, factor: 1 }];

const num = (key: string, label: string, units: Unit[], max: number, extra: Partial<NumberField> = {}): NumberField => ({
  kind: 'number', key, label, units, max, ...extra,
});
const waste = (initial: number, hint = 'Kırık, kesim ve dökülme payı') => num('waste', 'Fire payı', PCT, 50, { initial, optional: true, hint });
const count = (label = 'Adet') => num('count', label, one('adet'), 100000, { initial: 1, min: 1, integer: true });
const vat = num('vat', 'KDV', PCT, 50, { initial: 20, optional: true, hint: 'Fiyatlar KDV dahilse 0 yazın' });
const price = (key: string, label: string, extra: Partial<NumberField> = {}) => num(key, label, TL, 1e9, extra);

const n = (v: Values, k: string) => Number(v[k] ?? 0);
const s = (v: Values, k: string) => String(v[k] ?? '');
const f = formatTr;
const tl = (x: number) => `${f(x, 0)} TL`;
const up = (x: number) => Math.max(1, m.ceil(x));
const fail = (error: string): CalcOutput => ({ error, rows: [], headline: '', quoteTitle: '', quoteQty: 1 });

export const CALC_SPECS: Record<string, CalcSpec> = Object.fromEntries(
  (
    [
      {
        slug: 'beton-metrekup-hesaplama',
        fields: [
          { kind: 'select', key: 'shape', label: 'Şekil', options: [{ value: 'box', label: 'Dikdörtgen (döşeme, temel, kiriş, kolon)' }, { value: 'cylinder', label: 'Yuvarlak (kolon, kazık)' }] },
          num('length', 'Uzunluk (yuvarlakta: çap)', LEN, 1000, { placeholder: '10' }),
          num('width', 'Genişlik', LEN, 1000, { placeholder: '8', showIf: { key: 'shape', in: ['box'] } }),
          num('height', 'Kalınlık / yükseklik', [CM, M], 100, { placeholder: '15' }),
          count('Aynı ölçüde kaç tane?'),
          waste(5, 'Dökülme, kalıp esnemesi ve zemin düzensizliği payı'),
          num('mixer', 'Mikser kapasitesi', M3, 20, { initial: 8, min: 1, hint: 'Santralinize sorun; genelde 7–10 m³' }),
        ],
        example: { shape: 'box', length: 10, width: 8, height: 0.15, count: 1, waste: 5, mixer: 8 },
        cta: 'Bölgenizdeki hazır beton firmalarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.concrete({ shape: s(v, 'shape') === 'cylinder' ? 'cylinder' : 'box', length: n(v, 'length'), width: n(v, 'width'), height: n(v, 'height'), count: n(v, 'count'), waste: n(v, 'waste'), mixer: n(v, 'mixer') });
          return {
            headline: `Hesaplanan beton ihtiyacınız: ${f(r.total)} m³`,
            rows: [
              { label: 'Sipariş edilecek beton', value: `${f(r.total)} m³` },
              { label: 'Net hacim (firesiz)', value: `${f(r.net)} m³` },
              { label: 'Mikser sayısı', value: `${r.mixers} mikser` },
            ],
            quoteTitle: `${f(r.total)} m³ hazır beton`,
            quoteQty: up(r.total),
          };
        },
      },
      {
        slug: 'demir-metraj-hesaplama',
        fields: [
          { kind: 'select', key: 'diameter', label: 'Demir çapı', options: [8, 10, 12, 14, 16, 18, 20, 22, 25, 26, 28, 32].map((d) => ({ value: String(d), label: `Ø${d} mm` })) },
          num('barLength', 'Bir çubuğun boyu', [M], 50, { initial: 12, min: 0.1, hint: 'Nervürlü demir genelde 12 m boyda satılır' }),
          count('Çubuk sayısı'),
          waste(5, 'Kesim ve bindirme payı; projede ayrıca verilmişse onu yazın'),
        ],
        example: { diameter: '12', barLength: 12, count: 100, waste: 5 },
        cta: 'Bölgenizdeki demir satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.rebar({ diameterMm: n(v, 'diameter'), barLength: n(v, 'barLength'), count: n(v, 'count'), waste: n(v, 'waste') });
          return {
            headline: `Hesaplanan demir ihtiyacınız: ${f(r.total, 1)} kg (${f(r.total / 1000, 3)} ton)`,
            rows: [
              { label: 'Toplam ağırlık (fire dahil)', value: `${f(r.total, 1)} kg` },
              { label: 'Ton karşılığı', value: `${f(r.total / 1000, 3)} ton` },
              { label: 'Metre ağırlığı', value: `${f(r.perMeter, 3)} kg/m` },
              { label: 'Bir çubuk', value: `${f(r.perBar)} kg` },
              { label: 'Toplam uzunluk', value: `${f(r.meters)} m` },
            ],
            quoteTitle: `${f(r.total / 1000, 3)} ton Ø${s(v, 'diameter')} inşaat demiri`,
            quoteQty: up(r.total / 1000),
          };
        },
      },
      {
        slug: 'hafriyat-hesaplama',
        fields: [
          num('length', 'Kazı uzunluğu', LEN, 10000, { placeholder: '20' }),
          num('width', 'Kazı genişliği', LEN, 10000, { placeholder: '15' }),
          num('depth', 'Kazı derinliği', LEN, 100, { placeholder: '3' }),
          {
            kind: 'select', key: 'soil', label: 'Zemin', hint: 'Kabarma oranını doldurur; aşağıdan değiştirebilirsiniz',
            options: [{ value: 'toprak', label: 'Toprak' }, { value: 'kum', label: 'Kum / çakıl' }, { value: 'kil', label: 'Kil' }, { value: 'kaya', label: 'Kaya' }],
            fills: { kum: { swell: 12 }, toprak: { swell: 25 }, kil: { swell: 30 }, kaya: { swell: 50 } },
          },
          num('swell', 'Kabarma oranı', PCT, 100, { initial: 25, optional: true, hint: 'Kazılan toprak yerindekinden daha çok yer kaplar' }),
          num('truck', 'Kamyon kasası', M3, 60, { initial: 14, min: 1, hint: 'Kamyonun taşıdığı hacim' }),
        ],
        example: { length: 20, width: 15, depth: 3, soil: 'toprak', swell: 25, truck: 14 },
        cta: 'Bölgenizdeki hafriyat firmalarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.excavation({ length: n(v, 'length'), width: n(v, 'width'), depth: n(v, 'depth'), swell: n(v, 'swell'), truck: n(v, 'truck') });
          return {
            headline: `Hesaplanan hafriyat: ${f(r.bank)} m³ kazı, ${f(r.loose)} m³ taşıma`,
            rows: [
              { label: 'Taşınacak (kabarmış) hacim', value: `${f(r.loose)} m³` },
              { label: 'Yerindeki kazı hacmi', value: `${f(r.bank)} m³` },
              { label: 'Kamyon seferi', value: `${f(r.trips, 0)} sefer` },
            ],
            quoteTitle: `${f(r.bank)} m³ hafriyat kazısı ve nakliyesi`,
            quoteQty: up(r.bank),
          };
        },
      },
      {
        slug: 'vinc-kiralama-maliyeti',
        fields: [
          num('days', 'Kaç gün?', one('gün'), 3650, { placeholder: '5', min: 0.5 }),
          price('daily', 'Günlük kira', { hint: 'Firmanın verdiği fiyatı yazın', min: 1 }),
          price('transport', 'Getirme–götürme (toplam)', { optional: true }),
          price('operatorDaily', 'Operatör (günlük)', { optional: true, hint: 'Kiraya dahilse boş bırakın' }),
          price('fuelDaily', 'Yakıt (günlük)', { optional: true, hint: 'Kiraya dahilse boş bırakın' }),
          vat,
        ],
        example: { days: 5, daily: 10000, transport: 4000, operatorDaily: 0, fuelDaily: 1500, vat: 20 },
        cta: 'Vinç firmalarından ücretsiz teklif alın, gerçek fiyatla karşılaştırın.',
        run: (v) => {
          const r = m.craneCost({ days: n(v, 'days'), daily: n(v, 'daily'), transport: n(v, 'transport'), operatorDaily: n(v, 'operatorDaily'), fuelDaily: n(v, 'fuelDaily'), vat: n(v, 'vat') });
          return {
            headline: `Toplam vinç maliyeti: ${tl(r.total)}`,
            rows: [
              { label: 'Toplam (KDV dahil)', value: tl(r.total) },
              { label: 'KDV hariç', value: tl(r.net) },
              { label: 'Yalnız kira', value: tl(r.rent) },
              { label: 'Günlük gerçek maliyet', value: tl(r.perDay) },
            ],
            quoteTitle: `${f(n(v, 'days'))} günlük vinç kiralama`,
            quoteQty: 1,
          };
        },
      },
      {
        slug: 'kamyon-sefer-maliyeti',
        fields: [
          num('load', 'Toplam yük', one('ton'), 1e6, { placeholder: '100' }),
          num('capacity', 'Kamyonun bir seferde taşıdığı', one('ton'), 100, { placeholder: '20', min: 0.1 }),
          num('distanceKm', 'Tek yön mesafe', one('km'), 5000, { placeholder: '30' }),
          num('consumption', 'Yakıt tüketimi', one('L/100 km'), 200, { placeholder: '35', hint: 'Kendi aracınızın ortalaması' }),
          price('fuelPrice', 'Yakıt fiyatı (litre)', { min: 0.01, hint: 'Bugünkü pompa fiyatını yazın' }),
          price('otherPerTrip', 'Sefer başı diğer gider', { optional: true, hint: 'Şoför, geçiş ücreti, döküm bedeli' }),
        ],
        example: { load: 100, capacity: 20, distanceKm: 30, consumption: 35, fuelPrice: 50, otherPerTrip: 500 },
        cta: 'Bölgenizdeki kamyon ve nakliye firmalarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.truckTrips({ load: n(v, 'load'), capacity: n(v, 'capacity'), distanceKm: n(v, 'distanceKm'), consumption: n(v, 'consumption'), fuelPrice: n(v, 'fuelPrice'), otherPerTrip: n(v, 'otherPerTrip') });
          return {
            headline: `${f(r.trips, 0)} sefer, toplam ${tl(r.total)}`,
            rows: [
              { label: 'Toplam maliyet', value: tl(r.total) },
              { label: 'Sefer sayısı', value: `${f(r.trips, 0)} sefer` },
              { label: 'Sefer başı', value: tl(r.perTrip) },
              { label: 'Ton başı', value: `${f(r.perUnit)} TL` },
              { label: 'Toplam yol (gidiş–dönüş)', value: `${f(r.km)} km` },
              { label: 'Yakıt', value: `${f(r.liters)} L` },
            ],
            quoteTitle: `${f(n(v, 'load'))} ton yük, ${f(n(v, 'distanceKm'))} km nakliye`,
            quoteQty: up(r.trips),
          };
        },
      },
      {
        slug: 'tugla-hesaplama',
        fields: [
          num('wallLength', 'Duvar uzunluğu', LEN, 10000, { placeholder: '10' }),
          num('wallHeight', 'Duvar yüksekliği', LEN, 100, { placeholder: '2,8' }),
          num('openings', 'Kapı–pencere boşluğu', M2, 100000, { optional: true, placeholder: '3' }),
          {
            kind: 'select', key: 'type', label: 'Hazır ölçü', hint: 'Ölçüleri doldurur; elinizdeki ürüne göre değiştirin',
            options: [{ value: 't1', label: 'Yatay delikli 19 × 19 × 8,5 cm' }, { value: 't2', label: 'Yatay delikli 19 × 19 × 13,5 cm' }, { value: 't3', label: 'Dolu / harman 19 × 9 × 5 cm' }, { value: 't4', label: 'Bims blok 39 × 18,5 × 19 cm' }],
            fills: { t1: { brickLength: 19, brickHeight: 19, thickness: 8.5 }, t2: { brickLength: 19, brickHeight: 19, thickness: 13.5 }, t3: { brickLength: 19, brickHeight: 5, thickness: 9 }, t4: { brickLength: 39, brickHeight: 18.5, thickness: 19 } },
          },
          num('brickLength', 'Tuğla boyu (duvarda görünen)', [CM], 2, { initial: 19, min: 0.01 }),
          num('brickHeight', 'Tuğla yüksekliği (duvarda görünen)', [CM], 2, { initial: 19, min: 0.01 }),
          num('thickness', 'Duvar kalınlığı', [CM], 2, { initial: 8.5, min: 0.01 }),
          num('joint', 'Derz (harç) kalınlığı', [MM, CM], 0.05, { initial: 10, optional: true }),
          waste(5),
        ],
        example: { wallLength: 10, wallHeight: 2.8, openings: 3, type: 't1', brickLength: 0.19, brickHeight: 0.19, thickness: 0.085, joint: 0.01, waste: 5 },
        cta: 'Bölgenizdeki tuğla ve bims satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          if (n(v, 'openings') >= n(v, 'wallLength') * n(v, 'wallHeight')) return fail('Kapı–pencere boşluğu duvar alanından küçük olmalı.');
          const r = m.bricks({ wallLength: n(v, 'wallLength'), wallHeight: n(v, 'wallHeight'), openings: n(v, 'openings'), brickLength: n(v, 'brickLength'), brickHeight: n(v, 'brickHeight'), thickness: n(v, 'thickness'), joint: n(v, 'joint'), waste: n(v, 'waste') });
          return {
            headline: `Hesaplanan tuğla ihtiyacınız: ${f(r.count, 0)} adet`,
            rows: [
              { label: 'Gereken tuğla (fire dahil)', value: `${f(r.count, 0)} adet` },
              { label: 'Net duvar alanı', value: `${f(r.area)} m²` },
              { label: '1 m² duvara', value: `${f(r.perM2, 1)} adet` },
              { label: 'Derz harcı (yaklaşık)', value: `${f(r.mortar)} m³` },
            ],
            quoteTitle: `${f(r.count, 0)} adet tuğla`,
            quoteQty: up(r.count),
          };
        },
      },
      {
        slug: 'cimento-hesaplama',
        fields: [
          num('volume', 'Harç veya beton hacmi', M3, 100000, { placeholder: '2' }),
          {
            kind: 'select', key: 'use', label: 'Kullanım', hint: 'Dozajı doldurur; projeniz varsa projedekini yazın',
            options: [{ value: 'sap', label: 'Şap harcı (350 kg/m³)' }, { value: 'duvar', label: 'Duvar harcı (300 kg/m³)' }, { value: 'grobeton', label: 'Grobeton (200 kg/m³)' }],
            fills: { sap: { dosage: 350 }, duvar: { dosage: 300 }, grobeton: { dosage: 200 } },
          },
          num('dosage', 'Çimento dozajı', one('kg/m³'), 700, { initial: 350, min: 50 }),
          waste(5),
          num('bag', 'Torba ağırlığı', one('kg'), 100, { initial: 50, min: 1, hint: 'Torbanın üzerinde yazar (25, 42,5 ya da 50 kg)' }),
        ],
        example: { volume: 2, use: 'sap', dosage: 350, waste: 5, bag: 50 },
        cta: 'Bölgenizdeki çimento satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.cement({ volume: n(v, 'volume'), dosage: n(v, 'dosage'), waste: n(v, 'waste'), bag: n(v, 'bag') });
          return {
            headline: `Hesaplanan çimento ihtiyacınız: ${f(r.bags, 0)} torba`,
            rows: [
              { label: 'Torba sayısı', value: `${f(r.bags, 0)} torba` },
              { label: 'Toplam çimento', value: `${f(r.kg, 1)} kg` },
              { label: 'Ton karşılığı', value: `${f(r.kg / 1000, 3)} ton` },
            ],
            quoteTitle: `${f(r.bags, 0)} torba (${f(n(v, 'bag'))} kg) çimento`,
            quoteQty: up(r.bags),
          };
        },
      },
      {
        slug: 'insaat-maliyeti',
        fields: [
          num('area', 'Bir katın alanı', M2, 1e6, { placeholder: '120' }),
          num('floors', 'Kat sayısı (bodrum dahil)', one('kat'), 200, { initial: 1, min: 1, integer: true }),
          price('unitCost', 'm² başı inşaat maliyeti', { min: 1, hint: 'Müteahhidinizin ya da keşfinizin rakamı' }),
          price('extra', 'Ek giderler (toplam)', { optional: true, hint: 'Proje, ruhsat, zemin etüdü, çevre düzenleme' }),
          num('contingency', 'Beklenmeyen gider payı', PCT, 50, { initial: 10, optional: true }),
          vat,
        ],
        example: { area: 120, floors: 2, unitCost: 20000, extra: 200000, contingency: 10, vat: 20 },
        cta: 'İnşaat firmalarından ücretsiz teklif alın, gerçek rakamla karşılaştırın.',
        run: (v) => {
          const r = m.buildingCost({ area: n(v, 'area'), floors: n(v, 'floors'), unitCost: n(v, 'unitCost'), extra: n(v, 'extra'), contingency: n(v, 'contingency'), vat: n(v, 'vat') });
          return {
            headline: `Tahmini inşaat bütçeniz: ${tl(r.total)}`,
            rows: [
              { label: 'Toplam (KDV dahil)', value: tl(r.total) },
              { label: 'KDV hariç', value: tl(r.net) },
              { label: 'Toplam inşaat alanı', value: `${f(r.totalArea)} m²` },
              { label: 'Beklenmeyen gider payı', value: tl(r.reserve) },
              { label: 'm² başı (her şey dahil)', value: tl(r.perM2) },
            ],
            quoteTitle: `${f(r.totalArea)} m² inşaat işi`,
            quoteQty: 1,
          };
        },
      },
      {
        slug: 'boya-hesaplama',
        fields: [
          num('area', 'Boyanacak yüzey', M2, 1e6, { placeholder: '120', hint: 'Duvar çevresi × yükseklik; tavanı da boyayacaksanız ekleyin' }),
          num('openings', 'Kapı–pencere boşluğu', M2, 1e6, { optional: true, placeholder: '10' }),
          num('coats', 'Kat sayısı', one('kat'), 10, { initial: 2, min: 1, integer: true }),
          num('coverage', 'Boyanın kaplaması', one('m²/L (1 kat)'), 30, { initial: 10, min: 1, hint: 'Kutunun üzerinde yazar' }),
          waste(5, 'Rulo ve kapta kalan pay'),
          num('can', 'Kutu boyu', one('L'), 50, { initial: 15, min: 0.5 }),
        ],
        example: { area: 120, openings: 10, coats: 2, coverage: 10, waste: 5, can: 15 },
        cta: 'Bölgenizdeki boya satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          if (n(v, 'openings') >= n(v, 'area')) return fail('Kapı–pencere boşluğu toplam yüzeyden küçük olmalı.');
          const r = m.paint({ area: n(v, 'area'), openings: n(v, 'openings'), coats: n(v, 'coats'), coverage: n(v, 'coverage'), waste: n(v, 'waste'), can: n(v, 'can') });
          return {
            headline: `Hesaplanan boya ihtiyacınız: ${f(r.liters, 1)} litre`,
            rows: [
              { label: 'Gereken boya', value: `${f(r.liters, 1)} L` },
              { label: 'Kutu sayısı', value: `${f(r.cans, 0)} kutu` },
              { label: 'Net yüzey', value: `${f(r.net)} m²` },
            ],
            quoteTitle: `${f(r.liters, 1)} litre boya`,
            quoteQty: up(r.cans),
          };
        },
      },
      {
        slug: 'fayans-hesaplama',
        fields: [
          num('length', 'Alanın uzunluğu', LEN, 1000, { placeholder: '4' }),
          num('width', 'Alanın genişliği (duvarda: yükseklik)', LEN, 1000, { placeholder: '3' }),
          num('tileLength', 'Fayans boyu', [CM], 3, { initial: 60, min: 0.01 }),
          num('tileWidth', 'Fayans eni', [CM], 3, { initial: 60, min: 0.01 }),
          num('joint', 'Derz genişliği', [MM], 0.03, { initial: 2, optional: true }),
          num('thickness', 'Fayans kalınlığı', [MM], 0.05, { initial: 9, min: 0.001 }),
          waste(10, 'Kesim ve kırık payı; çapraz döşemede artırın'),
          num('perBox', 'Kutudaki adet', one('adet'), 1000, { optional: true, integer: true, hint: 'Kutunun üzerinde yazar' }),
          num('adhesive', 'Yapıştırıcı tüketimi', one('kg/m²'), 20, { initial: 5, optional: true, hint: 'Torbanın üzerinde yazar' }),
        ],
        example: { length: 4, width: 3, tileLength: 0.6, tileWidth: 0.6, joint: 0.002, thickness: 0.009, waste: 10, perBox: 4, adhesive: 5 },
        cta: 'Bölgenizdeki seramik ve fayans satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.tiles({ length: n(v, 'length'), width: n(v, 'width'), tileLength: n(v, 'tileLength'), tileWidth: n(v, 'tileWidth'), joint: n(v, 'joint'), thickness: n(v, 'thickness'), waste: n(v, 'waste'), perBox: n(v, 'perBox'), adhesive: n(v, 'adhesive') });
          return {
            headline: `Hesaplanan fayans ihtiyacınız: ${f(r.count, 0)} adet`,
            rows: [
              { label: 'Fayans (fire dahil)', value: `${f(r.count, 0)} adet` },
              ...(r.boxes ? [{ label: 'Kutu', value: `${f(r.boxes, 0)} kutu` }] : []),
              { label: 'Kaplanacak alan', value: `${f(r.area)} m²` },
              ...(r.adhesive ? [{ label: 'Yapıştırıcı', value: `${f(r.adhesive, 1)} kg` }] : []),
              { label: 'Derz dolgusu (yaklaşık)', value: `${f(r.grout, 1)} kg` },
            ],
            quoteTitle: `${f(r.area)} m² için ${f(r.count, 0)} adet fayans`,
            quoteQty: up(r.count),
          };
        },
      },
      {
        slug: 'parke-hesaplama',
        fields: [
          num('length', 'Oda uzunluğu', LEN, 1000, { placeholder: '5' }),
          num('width', 'Oda genişliği', LEN, 1000, { placeholder: '4' }),
          waste(8, 'Kesim payı; çapraz ya da balıksırtı döşemede artırın'),
          num('pack', 'Bir paketteki parke', M2, 20, { initial: 2, min: 0.1, hint: 'Paketin üzerinde yazar' }),
          num('doors', 'Kapı genişlikleri toplamı', LEN, 100, { initial: 0.9, optional: true, hint: 'Süpürgelik buraya konmaz' }),
        ],
        example: { length: 5, width: 4, waste: 8, pack: 2, doors: 0.9 },
        cta: 'Bölgenizdeki parke satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.parquet({ length: n(v, 'length'), width: n(v, 'width'), waste: n(v, 'waste'), pack: n(v, 'pack'), doors: n(v, 'doors') });
          return {
            headline: `Hesaplanan parke ihtiyacınız: ${f(r.packs, 0)} paket`,
            rows: [
              { label: 'Paket sayısı', value: `${f(r.packs, 0)} paket` },
              { label: 'Alınacak parke (fire dahil)', value: `${f(r.needed)} m²` },
              { label: 'Oda alanı', value: `${f(r.area)} m²` },
              { label: 'Süpürgelik', value: `${f(r.skirting)} m` },
            ],
            quoteTitle: `${f(r.needed)} m² parke`,
            quoteQty: up(r.needed),
          };
        },
      },
      {
        slug: 'siva-hesaplama',
        fields: [
          num('area', 'Sıvanacak alan', M2, 1e6, { placeholder: '80' }),
          num('thicknessCm', 'Sıva kalınlığı', [{ label: 'cm', factor: 1 }, { label: 'mm', factor: 0.1 }], 10, { initial: 2, min: 0.1 }),
          num('consumption', 'Tüketim (1 cm için)', one('kg/m²'), 30, { initial: 14, min: 1, hint: 'Hazır sıva torbasının üzerinde yazar' }),
          waste(10),
          num('bag', 'Torba ağırlığı', one('kg'), 100, { initial: 35, min: 1 }),
        ],
        example: { area: 80, thicknessCm: 2, consumption: 14, waste: 10, bag: 35 },
        cta: 'Bölgenizdeki sıva ve alçı satıcılarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.plaster({ area: n(v, 'area'), thicknessCm: n(v, 'thicknessCm'), consumption: n(v, 'consumption'), waste: n(v, 'waste'), bag: n(v, 'bag') });
          return {
            headline: `Hesaplanan sıva ihtiyacınız: ${f(r.bags, 0)} torba`,
            rows: [
              { label: 'Torba sayısı', value: `${f(r.bags, 0)} torba` },
              { label: 'Toplam kuru sıva', value: `${f(r.kg, 0)} kg` },
              { label: 'Duvardaki sıva hacmi', value: `${f(r.volume)} m³` },
            ],
            quoteTitle: `${f(n(v, 'area'))} m² için ${f(r.bags, 0)} torba hazır sıva`,
            quoteQty: up(r.bags),
          };
        },
      },
      {
        slug: 'kum-hesaplama',
        fields: [
          num('length', 'Alanın uzunluğu', LEN, 10000, { placeholder: '10' }),
          num('width', 'Alanın genişliği', LEN, 10000, { placeholder: '5' }),
          num('thickness', 'Serim kalınlığı (sıkışmış)', [CM, M], 10, { placeholder: '10' }),
          num('compaction', 'Sıkışma payı', PCT, 60, { initial: 15, optional: true, hint: 'Kum sıkıştırılınca azalır; bu kadar fazla alınır' }),
          num('density', 'Yoğunluk (gevşek)', one('ton/m³'), 3, { initial: 1.6, min: 0.5, hint: 'Neme göre 1,4–1,8 arası değişir; satıcıya sorun' }),
          num('truckTon', 'Kamyonun taşıdığı', one('ton'), 60, { initial: 20, min: 0.5 }),
        ],
        example: { length: 10, width: 5, thickness: 0.1, compaction: 15, density: 1.6, truckTon: 20 },
        cta: 'Bölgenizdeki kum ve çakıl ocaklarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.sand({ length: n(v, 'length'), width: n(v, 'width'), thickness: n(v, 'thickness'), compaction: n(v, 'compaction'), density: n(v, 'density'), truckTon: n(v, 'truckTon') });
          return {
            headline: `Hesaplanan kum ihtiyacınız: ${f(r.tons)} ton (${f(r.volume)} m³)`,
            rows: [
              { label: 'Alınacak kum', value: `${f(r.tons)} ton` },
              { label: 'Hacim (gevşek)', value: `${f(r.volume)} m³` },
              { label: 'Serilen net hacim', value: `${f(r.net)} m³` },
              { label: 'Kamyon', value: `${f(r.trucks, 0)} sefer` },
            ],
            quoteTitle: `${f(r.tons)} ton kum / çakıl`,
            quoteQty: up(r.tons),
          };
        },
      },
      {
        slug: 'kalip-metraj-hesaplama',
        fields: [
          { kind: 'select', key: 'element', label: 'Eleman', options: [{ value: 'kolon', label: 'Kolon (dört yan yüz)' }, { value: 'kiris', label: 'Kiriş (iki yan + alt)' }, { value: 'doseme', label: 'Döşeme (alt + kenarlar)' }, { value: 'perde', label: 'Perde duvar (iki yüz + uçlar)' }, { value: 'temel', label: 'Temel (yalnız yan yüzler)' }] },
          num('a', 'En (kiriş, perde ve kolonda kalınlık)', [CM, M], 1000, { placeholder: '40' }),
          num('b', 'Boy / uzunluk', LEN, 10000, { placeholder: '0,6' }),
          num('h', 'Yükseklik (döşemede kalınlık)', LEN, 100, { placeholder: '3' }),
          count('Aynı elemandan kaç tane?'),
          waste(5, 'Kesim ve bini payı'),
        ],
        example: { element: 'kolon', a: 0.4, b: 0.6, h: 3, count: 10, waste: 5 },
        cta: 'Bölgenizdeki kalıp firmalarından ücretsiz teklif alın.',
        run: (v) => {
          const r = m.formwork({ element: s(v, 'element') as m.FormElement, a: n(v, 'a'), b: n(v, 'b'), h: n(v, 'h'), count: n(v, 'count'), waste: n(v, 'waste') });
          return {
            headline: `Hesaplanan kalıp yüzeyi: ${f(r.total)} m²`,
            rows: [
              { label: 'Kalıp yüzeyi (fire dahil)', value: `${f(r.total)} m²` },
              { label: 'Net kalıp yüzeyi', value: `${f(r.net)} m²` },
              { label: 'Bir eleman', value: `${f(r.single)} m²` },
            ],
            quoteTitle: `${f(r.total)} m² beton kalıbı`,
            quoteQty: up(r.total),
          };
        },
      },
      {
        slug: 'is-makinesi-yakit-maliyeti',
        fields: [
          num('litersPerHour', 'Saatlik yakıt tüketimi', one('L/saat'), 200, { placeholder: '15', min: 0.1, hint: 'Makine kitapçığında ya da operatörünüzde vardır' }),
          num('hoursPerDay', 'Günlük çalışma', one('saat'), 24, { initial: 8, min: 0.5 }),
          num('days', 'Kaç gün?', one('gün'), 3650, { initial: 1, min: 1 }),
          price('fuelPrice', 'Yakıt fiyatı (litre)', { min: 0.01, hint: 'Bugünkü pompa fiyatını yazın' }),
        ],
        example: { litersPerHour: 15, hoursPerDay: 8, days: 22, fuelPrice: 50 },
        cta: 'Yakıt dahil fiyat veren makine sahiplerinden ücretsiz teklif alın.',
        run: (v) => {
          const r = m.machineFuel({ litersPerHour: n(v, 'litersPerHour'), hoursPerDay: n(v, 'hoursPerDay'), days: n(v, 'days'), fuelPrice: n(v, 'fuelPrice') });
          return {
            headline: `Toplam yakıt gideri: ${tl(r.cost)}`,
            rows: [
              { label: 'Toplam yakıt gideri', value: tl(r.cost) },
              { label: 'Toplam yakıt', value: `${f(r.liters)} L` },
              { label: 'Bir günlük gider', value: tl(r.perDay) },
              { label: 'Bir saatlik gider', value: tl(r.perHour) },
              { label: 'Toplam çalışma', value: `${f(r.hours)} saat` },
            ],
            quoteTitle: `${f(n(v, 'days'))} günlük iş makinesi kiralama`,
            quoteQty: 1,
          };
        },
      },
    ] as CalcSpec[]
  ).map((c) => [c.slug, c]),
);

export const isVisible = (field: Field, values: Record<string, string>) =>
  field.kind === 'select' || !field.showIf || field.showIf.in.includes(values[field.showIf.key]);
