/**
 * Reklam görseli için tarayıcı kaynakları: yazı tipleri, fotoğraf ve logolar.
 *
 * - Yazı tipleri kendi alan adımızdan gelir (public/fonts/ad, OFL) ve çizimden ÖNCE
 *   tümüyle yüklenir; aksi halde tuval ilk çizimde yedek yazı tipine düşer.
 * - Fotoğraflar /_next/image üzerinden aynı alan adından okunur; böylece tuval "kirlenmez"
 *   (CORS) ve PNG olarak dışa aktarılabilir. Ayrıca EXIF yönü düzeltilmiş gelir.
 */

export const DISPLAY = 'SG Ad Display';
export const BODY = 'SG Ad Text';

const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD';
const LATIN_EXT = 'U+0100-0130, U+0132-0151, U+0154-02BA, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0';

const FACES: [family: string, file: string, weight: string][] = [
  [DISPLAY, 'barlow-condensed', '600'],
  [DISPLAY, 'barlow-condensed', '700'],
  [DISPLAY, 'barlow-condensed', '800'],
  [BODY, 'barlow', '500'],
  [BODY, 'barlow', '700'],
];

let fontsReady: Promise<void> | null = null;

export function loadAdFonts(): Promise<void> {
  if (!fontsReady) {
    fontsReady = Promise.all(
      FACES.flatMap(([family, file, weight]) =>
        ([['latin', LATIN], ['latin-ext', LATIN_EXT]] as const).map(async ([subset, unicodeRange]) => {
          const face = new FontFace(family, `url(/fonts/ad/${file}-${subset}-${weight}-normal.woff2) format("woff2")`, {
            weight,
            style: 'normal',
            unicodeRange,
          });
          await face.load();
          document.fonts.add(face);
        })
      )
    ).then(
      () => undefined,
      (err) => {
        fontsReady = null; // Bağlantı koptuysa sonraki açılışta yeniden denensin
        throw err;
      }
    );
  }
  return fontsReady;
}

function loadImage(src: string, crossOrigin?: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel yüklenemedi'));
    img.src = src;
  });
}

const cache = new Map<string, Promise<HTMLImageElement>>();

function cached(key: string, make: () => Promise<HTMLImageElement>): Promise<HTMLImageElement> {
  let p = cache.get(key);
  if (!p) {
    p = make();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

/** Yerel dosya (logo). */
export function loadLocal(path: string): Promise<HTMLImageElement> {
  return cached(path, () => loadImage(path));
}

/** Uzak ilan fotoğrafı / firma logosu; önce aynı alan adı, olmazsa CORS ile doğrudan. */
export function loadRemote(url: string, width = 1920): Promise<HTMLImageElement> {
  if (url.startsWith('/') && !url.startsWith('//')) return loadLocal(url);
  return cached(`${width}|${url}`, () =>
    loadImage(`/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`).catch(() => loadImage(url, true))
  );
}

/**
 * Fotoğrafın "ilgi merkezi": ayrıntının (kenar yoğunluğunun) toplandığı yer. Gökyüzü ve düz zemin
 * az, makine çok kenar üretir; kırpma gerektiğinde pencere oraya kayar. 0..1 aralığında döner.
 */
export function focalPoint(gray: ArrayLike<number>, w: number, h: number): { x: number; y: number } {
  let sum = 0;
  let sx = 0;
  let sy = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const e = Math.abs(gray[i + 1] - gray[i - 1]) + Math.abs(gray[i + w] - gray[i - w]);
      // Kenarlardaki rastgele ayrıntı (ağaç, çit) yerine kadraj ortasına hafif öncelik
      const cx = 1 - 0.6 * Math.abs((2 * x) / w - 1);
      const cy = 1 - 0.4 * Math.abs((2 * y) / h - 1);
      const v = e * e * cx * cy;
      sum += v;
      sx += v * x;
      sy += v * y;
    }
  }
  if (sum < 1) return { x: 0.5, y: 0.5 };
  return { x: sx / sum / w, y: sy / sum / h };
}

export function photoFocus(img: HTMLImageElement): { x: number; y: number } {
  try {
    const w = 96;
    const h = Math.max(8, Math.round((w * img.naturalHeight) / img.naturalWidth));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const gray = new Float32Array(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
    return focalPoint(gray, w, h);
  } catch {
    return { x: 0.5, y: 0.5 };
  }
}
