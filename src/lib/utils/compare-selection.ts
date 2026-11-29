// Karşılaştırma seçimi: ekleme/çıkarma/sınır kararı saf fonksiyonda.
export function toggleCompareId(
  current: string[],
  id: string,
  max = 3,
): { next: string[]; limitHit: boolean } {
  if (current.includes(id)) {
    return { next: current.filter((x) => x !== id), limitHit: false };
  }
  if (current.length >= max) {
    return { next: current, limitHit: true };
  }
  return { next: [...current, id], limitHit: false };
}
