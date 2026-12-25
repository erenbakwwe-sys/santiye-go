/**
 * Hesaplama formülleri: saf fonksiyonlar, uzunluklar METRE, ağırlıklar KG, para TL.
 * Sonuçlar ön metraj içindir; statik/mühendislik hesabı değildir.
 */
const pct = (n: number) => 1 + n / 100;
/** 12,000000001 → 12: kayan nokta artığı yüzünden fazladan 1 adet çıkmasın */
export const ceil = (n: number) => Math.ceil(n - 1e-9);

export function concrete(i: { shape: 'box' | 'cylinder'; length: number; width: number; height: number; count: number; waste: number; mixer: number }) {
  const single = i.shape === 'cylinder' ? Math.PI * (i.length / 2) ** 2 * i.height : i.length * i.width * i.height;
  const net = single * i.count;
  const total = net * pct(i.waste);
  return { net, total, mixers: ceil(total / i.mixer) };
}

/** Çelik yoğunluğu 7850 kg/m³. kg/m = π·d²/4 · 7850 (d metre) ≈ d²/162 (d mm) */
export const STEEL_DENSITY = 7850;
export const rebarKgPerMeter = (diameterMm: number) => ((Math.PI * (diameterMm / 1000) ** 2) / 4) * STEEL_DENSITY;
export function rebar(i: { diameterMm: number; barLength: number; count: number; waste: number }) {
  const perMeter = rebarKgPerMeter(i.diameterMm);
  const meters = i.barLength * i.count;
  const net = perMeter * meters;
  return { perMeter, perBar: perMeter * i.barLength, meters, net, total: net * pct(i.waste) };
}

export function excavation(i: { length: number; width: number; depth: number; swell: number; truck: number }) {
  const bank = i.length * i.width * i.depth;
  const loose = bank * pct(i.swell);
  return { bank, loose, trips: ceil(loose / i.truck) };
}

export function craneCost(i: { days: number; daily: number; transport: number; operatorDaily: number; fuelDaily: number; vat: number }) {
  const rent = i.days * i.daily;
  const operator = i.days * i.operatorDaily;
  const fuel = i.days * i.fuelDaily;
  const net = rent + operator + fuel + i.transport;
  const vat = (net * i.vat) / 100;
  return { rent, operator, fuel, net, vat, total: net + vat, perDay: (net + vat) / i.days };
}

export function truckTrips(i: { load: number; capacity: number; distanceKm: number; consumption: number; fuelPrice: number; otherPerTrip: number }) {
  const trips = ceil(i.load / i.capacity);
  const km = trips * i.distanceKm * 2;
  const liters = (km * i.consumption) / 100;
  const fuel = liters * i.fuelPrice;
  const other = trips * i.otherPerTrip;
  const total = fuel + other;
  return { trips, km, liters, fuel, other, total, perTrip: total / trips, perUnit: total / i.load };
}

/** Görünen yüz: tuğla boyu × yüksekliği; derz kalınlığı iki yönde de eklenir. */
export function bricks(i: { wallLength: number; wallHeight: number; openings: number; brickLength: number; brickHeight: number; thickness: number; joint: number; waste: number }) {
  const gross = i.wallLength * i.wallHeight;
  const area = gross - i.openings;
  const perM2 = 1 / ((i.brickLength + i.joint) * (i.brickHeight + i.joint));
  const netCount = area * perM2;
  const mortarPerM2 = i.thickness * (1 - perM2 * i.brickLength * i.brickHeight);
  return { gross, area, perM2, count: ceil(netCount * pct(i.waste)), mortar: area * mortarPerM2 };
}

export function cement(i: { volume: number; dosage: number; waste: number; bag: number }) {
  const kg = i.volume * i.dosage * pct(i.waste);
  return { kg, bags: ceil(kg / i.bag) };
}

export function buildingCost(i: { area: number; floors: number; unitCost: number; extra: number; contingency: number; vat: number }) {
  const totalArea = i.area * i.floors;
  const works = totalArea * i.unitCost;
  const base = works + i.extra;
  const reserve = (base * i.contingency) / 100;
  const net = base + reserve;
  const vat = (net * i.vat) / 100;
  return { totalArea, works, reserve, net, vat, total: net + vat, perM2: (net + vat) / totalArea };
}

export function paint(i: { area: number; openings: number; coats: number; coverage: number; waste: number; can: number }) {
  const net = i.area - i.openings;
  const liters = ((net * i.coats) / i.coverage) * pct(i.waste);
  return { net, liters, cans: ceil(liters / i.can) };
}

/** Derz: (A+B)/(A×B) × kalınlık × derz genişliği (mm) × 1,6 kg/dm³ → kg/m² */
export function tiles(i: { length: number; width: number; tileLength: number; tileWidth: number; joint: number; thickness: number; waste: number; perBox: number; adhesive: number }) {
  const area = i.length * i.width;
  const cell = (i.tileLength + i.joint) * (i.tileWidth + i.joint);
  const count = ceil((area / cell) * pct(i.waste));
  const [a, b, t, j] = [i.tileLength, i.tileWidth, i.thickness, i.joint].map((m) => m * 1000);
  const groutPerM2 = ((a + b) / (a * b)) * t * j * 1.6;
  return { area, count, boxes: i.perBox > 0 ? ceil(count / i.perBox) : 0, adhesive: area * i.adhesive, grout: area * groutPerM2 };
}

export function parquet(i: { length: number; width: number; waste: number; pack: number; doors: number }) {
  const area = i.length * i.width;
  const needed = area * pct(i.waste);
  return { area, needed, packs: ceil(needed / i.pack), skirting: Math.max(0, 2 * (i.length + i.width) - i.doors) };
}

/** consumption: 1 cm kalınlık için kg/m² (torbanın üzerinde yazar) */
export function plaster(i: { area: number; thicknessCm: number; consumption: number; waste: number; bag: number }) {
  const volume = i.area * (i.thicknessCm / 100);
  const kg = i.area * i.thicknessCm * i.consumption * pct(i.waste);
  return { volume, kg, bags: ceil(kg / i.bag) };
}

/** density: gevşek yığın yoğunluğu t/m³ */
export function sand(i: { length: number; width: number; thickness: number; compaction: number; density: number; truckTon: number }) {
  const net = i.length * i.width * i.thickness;
  const volume = net * pct(i.compaction);
  const tons = volume * i.density;
  return { net, volume, tons, trucks: ceil(tons / i.truckTon) };
}

export type FormElement = 'temel' | 'kolon' | 'kiris' | 'doseme' | 'perde';
/** a: en, b: boy/uzunluk, h: yükseklik/kalınlık. Temel: yalnız yan yüzler. Kiriş: iki yan + alt. */
export function formwork(i: { element: FormElement; a: number; b: number; h: number; count: number; waste: number }) {
  const { a, b, h } = i;
  const single = {
    temel: 2 * (a + b) * h,
    kolon: 2 * (a + b) * h,
    kiris: (2 * h + a) * b,
    doseme: a * b + 2 * (a + b) * h,
    perde: 2 * (a + b) * h,
  }[i.element];
  const net = single * i.count;
  return { single, net, total: net * pct(i.waste) };
}

export function machineFuel(i: { litersPerHour: number; hoursPerDay: number; days: number; fuelPrice: number }) {
  const hours = i.hoursPerDay * i.days;
  const liters = hours * i.litersPerHour;
  return { hours, liters, cost: liters * i.fuelPrice, perHour: i.litersPerHour * i.fuelPrice, perDay: i.litersPerHour * i.hoursPerDay * i.fuelPrice };
}
