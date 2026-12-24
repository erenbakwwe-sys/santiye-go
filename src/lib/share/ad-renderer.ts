import type { AdContent } from './ad-content';
import { NO_PRICE_TEXT } from './ad-content';
import { BODY, DISPLAY } from './ad-assets';

/**
 * Reklam görselini tuvale çizer. Her ölçü gerçek çıktı pikselidir (1080 genişlik).
 * Yerleşim sabit koordinatlarla değil, içerikle kurulur: üst blok yukarıdan, alt blok aşağıdan
 * yığılır, kalan alan fotoğrafındır. Eksik bilgi boşluk bırakmaz, fotoğraf büyür.
 */

export type AdFormat = 'story' | 'whatsapp' | 'post';
export type AdTemplate = 'dark' | 'light' | 'photo';

export const AD_SIZES: Record<AdFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  whatsapp: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1350 },
};

/**
 * Kenar boşlukları. Hikâye ve durumda uygulama kendi çubuğunu görselin üstüne çizer;
 * sticker: Instagram bağlantı çıkartması için boş bırakılan şerit.
 */
const INSET: Record<AdFormat, { top: number; bottom: number; sticker: number }> = {
  story: { top: 112, bottom: 84, sticker: 150 },
  whatsapp: { top: 112, bottom: 132, sticker: 0 },
  post: { top: 48, bottom: 40, sticker: 0 },
};

/** Çıkartma alanının yeri (önizlemedeki kılavuz için; çıktıya çizilmez). */
export function stickerZone(format: AdFormat): { y: number; h: number } | null {
  const { bottom, sticker } = INSET[format];
  return sticker ? { y: AD_SIZES[format].h - bottom - sticker + 24, h: sticker - 24 } : null;
}

export interface PhotoAdjust {
  /** 1 = otomatik; büyüdükçe yakınlaşır, küçüldükçe daha çok alan görünür. */
  zoom: number;
  /** Kaydırma, -1..1 */
  x: number;
  y: number;
}
export const NO_ADJUST: PhotoAdjust = { zoom: 1, x: 0, y: 0 };

export interface AdImages {
  photo: HTMLImageElement | null;
  focus: { x: number; y: number };
  logoDark: HTMLImageElement | null; // açık zemin için
  logoLight: HTMLImageElement | null; // koyu zemin için
  companyLogo: HTMLImageElement | null;
}

export interface AdOptions {
  format: AdFormat;
  template: AdTemplate;
  showPrice: boolean;
  adjust: PhotoAdjust;
  /** Görselin üstündeki okunur adres, ör. santiyego.com/i/AB12CD */
  linkLabel: string;
  qr: boolean[][];
}

type Ctx = CanvasRenderingContext2D;

const M = 64;
const NAVY = '#0F2846';
const NAVY_DEEP = '#0A1D35';
const ORANGE = '#EE7513';
const WHITE = '#FFFFFF';

// ── Yerleştirme matematiği (saf, testli) ─────────────────────

export interface Placement {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Fotoğrafı kutuya oranını BOZMADAN yerleştirir. Alanı tam doldurmak çok kırpma gerektiriyorsa
 * (maxCrop) fotoğraf daha küçük tutulur; kalan yer çizimde bulanık zeminle doldurulur.
 */
export function placePhoto(
  img: { w: number; h: number },
  box: Placement,
  focus: { x: number; y: number },
  adjust: PhotoAdjust,
  maxCrop: number,
  anchorY = 0.5,
  /** Kırpma gerekirse ilgi merkezinin kutuda düşeceği yükseklik (0..1) */
  targetY = 0.5
): Placement {
  const contain = Math.min(box.w / img.w, box.h / img.h);
  const cover = Math.max(box.w / img.w, box.h / img.h);
  // Dikey fotoğrafta kırpılan genelde gökyüzü ve zemindir: orada biraz daha fazlasına izin var.
  const limit = img.w / img.h < box.w / box.h ? Math.min(0.5, maxCrop + (img.h > img.w * 1.15 ? 0.24 : 0.08)) : maxCrop;
  const base = Math.min(cover, contain / (1 - limit));
  const scale = Math.max(contain, base * adjust.zoom);
  const w = img.w * scale;
  const h = img.h * scale;
  const axis = (size: number, span: number, f: number, a: number, anchor: number, target: number) => {
    const slack = size - span; // negatifse taşıyor (kırpılıyor)
    if (slack >= 0) return slack * Math.min(1, Math.max(0, anchor + a * 0.5));
    const wanted = size * target - f * span - (a * slack) / 2;
    return Math.min(0, Math.max(slack, wanted));
  };
  return {
    x: box.x + axis(box.w, w, focus.x, adjust.x, 0.5, 0.5),
    y: box.y + axis(box.h, h, focus.y, adjust.y, anchorY, targetY),
    w,
    h,
  };
}

// ── Çizim yardımcıları ───────────────────────────────────────

const font = (weight: number, size: number, family: string) => `${weight} ${size}px "${family}", sans-serif`;

function canvasOf(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Logodaki eğimle aynı açıda paralelkenar: tasarımın ortak imzası. */
const SLANT = 0.24;
function slab(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const d = h * SLANT;
  ctx.beginPath();
  ctx.moveTo(x + d, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - d, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function ellipsize(ctx: Ctx, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Metni en çok maxLines satıra, sığan en büyük puntoyla yerleştirir. */
function fit(
  ctx: Ctx, text: string, maxW: number, maxLines: number, max: number, min: number, weight: number, family: string
): { size: number; lines: string[] } {
  for (let size = max; size >= min; size -= 2) {
    ctx.font = font(weight, size, family);
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { size, lines };
  }
  ctx.font = font(weight, min, family);
  const all = wrap(ctx, text, maxW);
  const lines = all.slice(0, maxLines);
  if (all.length > maxLines) lines[maxLines - 1] = all.slice(maxLines - 1).join(' ');
  return { size: min, lines: lines.map((l) => ellipsize(ctx, l, maxW)) };
}

type IconName = 'pin' | 'truck' | 'check' | 'info' | 'arrow';
const ICONS: Record<IconName, string[]> = {
  pin: ['M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0', 'M12 7a3 3 0 1 0 0 6a3 3 0 1 0 0-6'],
  truck: ['M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2', 'M15 18H9',
    'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14',
    'M17 16a2 2 0 1 0 0 4a2 2 0 1 0 0-4', 'M7 16a2 2 0 1 0 0 4a2 2 0 1 0 0-4'],
  check: ['M20 6 9 17l-5-5'],
  info: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20', 'M12 16v-4', 'M12 8h.01'],
  arrow: ['M4 12h16', 'M13 5l7 7l-7 7'],
};

function icon(ctx: Ctx, name: IconName, x: number, y: number, size: number, color: string, stroke = 2.4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of ICONS[name]) ctx.stroke(new Path2D(d));
  ctx.restore();
}

function drawQr(ctx: Ctx, qr: boolean[][], x: number, y: number, size: number, color: string): void {
  // Modüller tam piksele oturur: bulanık kenar okumayı zorlaştırır.
  const n = qr.length + 8; // iki yanda 4 modül sessiz bölge
  const px = Math.floor(size / n);
  const off = Math.floor((size - px * qr.length) / 2);
  ctx.fillStyle = color;
  qr.forEach((row, r) =>
    row.forEach((on, c) => {
      if (on) ctx.fillRect(Math.round(x) + off + c * px, Math.round(y) + off + r * px, px, px);
    })
  );
}

/** Safari'de ctx.filter yok: bulanıklık küçültüp büyütmeyle elde edilir. */
function blurred(img: CanvasImageSource, iw: number, ih: number, w: number, h: number): HTMLCanvasElement {
  const s = Math.max(w / iw, h / ih);
  let [cur, cctx] = canvasOf(Math.round(w / 8), Math.round(h / 8));
  cctx.drawImage(img, (cur.width - (iw * s) / 8) / 2, (cur.height - (ih * s) / 8) / 2, (iw * s) / 8, (ih * s) / 8);
  for (const f of [2, 2, 2, 2, 0.5, 0.5, 0.5, 0.5]) {
    const [next, nctx] = canvasOf(Math.max(4, Math.round(cur.width / f)), Math.max(4, Math.round(cur.height / f)));
    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = 'high';
    nctx.drawImage(cur, 0, 0, next.width, next.height);
    cur = next;
  }
  return cur;
}

type Stop = [offset: number, alpha: number];
function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function vGradient(ctx: Ctx, color: string, y0: number, y1: number, stops: Stop[]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, a] of stops) g.addColorStop(o, rgba(color, a));
  return g;
}
/** Doğrusal yerine yumuşak eğri: geçişte görünür bant çizgisi kalmaz. */
const EASE_OUT: Stop[] = [[0, 1], [0.2, 0.86], [0.45, 0.52], [0.7, 0.2], [0.88, 0.05], [1, 0]];
const EASE_IN: Stop[] = EASE_OUT.map(([o, a]) => [1 - o, a] as Stop).reverse();

/** Fotoğrafı kutuya çizer; kutuyu doldurmuyorsa kenarları bulanık zemine eritir. */
function paintPhoto(ctx: Ctx, im: AdImages, box: Placement, o: AdOptions, maxCrop: number, anchorY = 0.5, targetY = 0.5) {
  const img = im.photo;
  if (!img) return false;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const p = placePhoto({ w: iw, h: ih }, box, im.focus, o.adjust, maxCrop, anchorY, targetY);
  const gapY = p.h < box.h - 1;
  const gapX = p.w < box.w - 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  if (gapX || gapY) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(blurred(img, iw, ih, box.w, box.h), box.x, box.y, box.w, box.h);
    ctx.fillStyle = o.template === 'light' ? 'rgba(255,255,255,0.42)' : rgba(NAVY_DEEP, 0.5);
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  const [layer, l] = canvasOf(Math.round(box.w), Math.round(box.h));
  l.imageSmoothingQuality = 'high';
  l.drawImage(img, p.x - box.x, p.y - box.y, p.w, p.h);
  l.globalCompositeOperation = 'destination-out';
  if (gapY) {
    const f = Math.min(150, p.h * 0.16);
    const t = p.y - box.y;
    if (t > 1) {
      l.fillStyle = vGradient(l, '#000000', t, t + f, EASE_OUT);
      l.fillRect(0, 0, box.w, t + f);
    }
    const b = t + p.h;
    if (b < box.h - 1) {
      l.fillStyle = vGradient(l, '#000000', b - f, b, EASE_IN);
      l.fillRect(0, b - f, box.w, box.h - b + f);
    }
  }
  if (gapX) {
    const f = Math.min(150, p.w * 0.16);
    const side = (x0: number, x1: number, stops: Stop[]) => {
      const g = l.createLinearGradient(x0, 0, x1, 0);
      for (const [off, a] of stops) g.addColorStop(off, `rgba(0,0,0,${a})`);
      l.fillStyle = g;
    };
    const left = p.x - box.x;
    side(left, left + f, EASE_OUT);
    l.fillRect(0, 0, left + f, box.h);
    const right = left + p.w;
    side(right - f, right, EASE_IN);
    l.fillRect(right - f, 0, box.w - right + f, box.h);
  }
  ctx.drawImage(layer, box.x, box.y);
  ctx.restore();
  return true;
}

// ── Ortak bloklar ────────────────────────────────────────────

interface Skin {
  text: string;
  muted: string;
  accent: string; // büyük vurgu
  accentText: string; // küçük yazıda okunur turuncu
  rule: string;
}
const ON_DARK: Skin = { text: WHITE, muted: '#B9C6D6', accent: ORANGE, accentText: '#FF9A47', rule: 'rgba(255,255,255,0.22)' };
const ON_LIGHT: Skin = { text: NAVY, muted: '#55657A', accent: ORANGE, accentText: '#C2560A', rule: '#D9DFE7' };

function header(ctx: Ctx, c: AdContent, logo: HTMLImageElement | null, y: number, skin: Skin): number {
  const h = 66;
  const lw = logo ? (logo.naturalWidth * h) / logo.naturalHeight : 0;
  if (logo) ctx.drawImage(logo, 1080 - M - lw, y, lw, h);
  if (c.location) {
    const f = fit(ctx, c.location, 1080 - 2 * M - lw - 48 - 40, 1, 46, 26, 700, DISPLAY);
    icon(ctx, 'pin', M - 4, y + h / 2 - 23, 46, skin.accent, 2.6);
    ctx.font = font(700, f.size, DISPLAY);
    ctx.fillStyle = skin.text;
    ctx.textBaseline = 'middle';
    ctx.fillText(f.lines[0], M + 50, y + h / 2 + 3);
    ctx.textBaseline = 'alphabetic';
  }
  return h;
}

/** KİRALIK + büyük başlık + alt başlık. draw=false yalnız ölçer. */
function headline(
  ctx: Ctx, c: AdContent, x: number, y: number, w: number, skin: Skin,
  max: { inline: number; stacked: number }, draw: boolean
): number {
  let cy = y;
  // Ç ve Ş'nin çengeli alttaki satıra değmesin
  const tail = (line: string, size: number) => (/[ÇŞ]/.test(line) ? size * 0.17 : 0);
  // Kısa ad: tek satırda "KİRALIK MANITOU"
  if (c.lead && max.inline && c.headline.length <= 11) {
    const f = fit(ctx, `${c.lead} ${c.headline}`, w, 1, max.inline, 60, 800, DISPLAY);
    cy += f.size * 0.7;
    if (draw) {
      ctx.font = font(800, f.size, DISPLAY);
      ctx.fillStyle = skin.accent;
      ctx.fillText(c.lead, x - f.size * 0.03, cy);
      const lw = ctx.measureText(`${c.lead} `).width;
      ctx.fillStyle = skin.text;
      ctx.fillText(c.headline, x - f.size * 0.03 + lw, cy);
    }
    cy += tail(c.headline, f.size);
  } else {
    const one = c.headline.length <= 14;
    const f = fit(ctx, c.headline, w, one ? 1 : 2, max.stacked, 64, 800, DISPLAY);
    if (c.lead) {
      const ls = Math.round(Math.min(96, Math.max(60, f.size * 0.42)));
      cy += ls * 0.7;
      if (draw) {
        ctx.font = font(800, ls, DISPLAY);
        ctx.fillStyle = skin.accent;
        ctx.fillText(c.lead, x + 2, cy);
        // Eğimli vurgu şeridi: logodaki okun devamı
        slab(ctx, x + ctx.measureText(c.lead).width + 24, cy - ls * 0.44, 132, ls * 0.2);
        ctx.fill();
      }
      cy += f.size * 0.2 + 12;
    }
    ctx.fillStyle = skin.text;
    f.lines.forEach((line, i) => {
      cy += f.size * (i === 0 ? 0.7 : 1);
      if (draw) {
        ctx.font = font(800, f.size, DISPLAY);
        ctx.fillText(line, x - f.size * 0.03, cy);
      }
    });
    cy += tail(f.lines[f.lines.length - 1], f.size);
  }
  if (c.subtitle) {
    const s = fit(ctx, c.subtitle, w, 1, 50, 32, 600, DISPLAY);
    cy += s.size * 0.7 + 24;
    if (draw) {
      ctx.font = font(600, s.size, DISPLAY);
      ctx.fillStyle = skin.muted;
      ctx.fillText(s.lines[0], x, cy);
    }
  }
  return cy - y;
}

/** Özellikler: "18 m kaldırma yüksekliği / Maks. 4 ton kapasite"; sığmazsa ikinci satıra iner. */
function specRow(ctx: Ctx, c: AdContent, x: number, y: number, w: number, skin: Skin, draw: boolean): number {
  if (c.specs.length === 0) return 0;
  const GAP = 30;
  type Item = { v: string; l: string; vw: number; w: number };
  let size = 54;
  let rows: Item[][] = [];
  const layout = () => {
    rows = [];
    let used = 0;
    for (const s of c.specs) {
      ctx.font = font(700, size, DISPLAY);
      const v = ellipsize(ctx, s.value, w * 0.62);
      const vw = ctx.measureText(v).width;
      ctx.font = font(500, size * 0.64, BODY);
      const l = s.label ? ellipsize(ctx, s.label, w - vw - 14) : '';
      const item = { v, l, vw, w: l ? vw + 14 + ctx.measureText(l).width : vw };
      if (rows.length && used + GAP * 2 + item.w <= w) {
        rows[rows.length - 1].push(item);
        used += GAP * 2 + item.w;
      } else {
        rows.push([item]);
        used = item.w;
      }
    }
  };
  for (; size >= 38; size -= 2) {
    layout();
    if (rows.length === 1) break;
  }
  if (rows.length > 1) {
    size = 46;
    layout();
  }
  const lh = size * 1.12;
  if (draw) {
    rows.forEach((row, r) => {
      let cx = x;
      const base = y + size * 0.72 + r * lh;
      row.forEach((it, i) => {
        if (i > 0) {
          ctx.strokeStyle = skin.accent;
          ctx.lineWidth = 5;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(cx + GAP + 7, base - size * 0.72);
          ctx.lineTo(cx + GAP - 7, base + size * 0.06);
          ctx.stroke();
          cx += GAP * 2;
        }
        ctx.font = font(700, size, DISPLAY);
        ctx.fillStyle = skin.text;
        ctx.fillText(it.v, cx, base);
        ctx.font = font(500, size * 0.64, BODY);
        ctx.fillStyle = skin.muted;
        ctx.fillText(it.l, cx + it.vw + 14, base);
        cx += it.w;
      });
    });
  }
  return size * 0.76 + (rows.length - 1) * lh;
}

/** Fiyat, dahil olanlar ve QR yan yana. */
function offer(
  ctx: Ctx, c: AdContent, o: AdOptions, x: number, y: number, w: number, skin: Skin, draw: boolean, post: boolean
): number {
  const qrSize = post ? 185 : 222;
  const cap = 30;
  const colW = w - qrSize - 36;
  const lines: [IconName, string][] = [];
  if (o.showPrice && c.price && c.priceNote) lines.push(['info', c.priceNote]);
  if (c.included) lines.push(['check', c.included]);
  if (c.transport) lines.push(['truck', c.transport]);

  const priced = o.showPrice && c.price;
  const amount = fit(ctx, priced ? c.price!.amount : NO_PRICE_TEXT, colW, 1, priced ? (post ? 136 : 164) : 112, 64, 800, DISPLAY);
  const labelH = priced ? 48 : 0;
  const rows = lines.map(([ic, t]) => ({ ic, f: fit(ctx, t, colW - 50, 2, 36, 32, 500, BODY) }));
  const rowsH = rows.reduce((a, r) => a + 9 + r.f.lines.length * r.f.size * 1.18, rows.length ? 14 : 0);
  const leftH = labelH + amount.size * 0.72 + rowsH;
  const h = Math.max(leftH, qrSize + cap + 14);
  if (!draw) return h;

  let cy = y + (h - leftH) / 2;
  if (priced) {
    ctx.font = font(700, 46, DISPLAY);
    ctx.fillStyle = skin.accentText;
    ctx.fillText(c.price!.label.toLocaleUpperCase('tr-TR'), x + 2, cy + 33);
    cy += labelH;
  }
  ctx.font = font(800, amount.size, DISPLAY);
  ctx.fillStyle = skin.text;
  ctx.fillText(amount.lines[0], x - amount.size * 0.02, cy + amount.size * 0.7);
  cy += amount.size * 0.72 + (rows.length ? 14 : 0);
  for (const r of rows) {
    cy += 9;
    icon(ctx, r.ic, x, cy + r.f.size * 0.6 - 18, 36, skin.accent, 2.8);
    ctx.font = font(500, r.f.size, BODY);
    ctx.fillStyle = skin.text;
    r.f.lines.forEach((line, i) => ctx.fillText(line, x + 50, cy + r.f.size * (0.95 + i * 1.18)));
    cy += r.f.lines.length * r.f.size * 1.18;
  }

  const qx = x + w - qrSize;
  const qy = y + (h - qrSize - cap - 14) / 2;
  ctx.fillStyle = WHITE;
  roundRect(ctx, qx, qy, qrSize, qrSize, 18);
  ctx.fill();
  if (skin === ON_LIGHT) {
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 4;
    roundRect(ctx, qx, qy, qrSize, qrSize, 18);
    ctx.stroke();
  }
  drawQr(ctx, o.qr, qx, qy, qrSize, NAVY_DEEP);
  ctx.font = font(700, 25, BODY);
  ctx.fillStyle = skin.muted;
  ctx.textAlign = 'center';
  ctx.fillText('Okut, ilana git', qx + qrSize / 2, qy + qrSize + cap + 4);
  ctx.textAlign = 'left';
  return h;
}

/** Turuncu çağrı şeridi + kısa bağlantı. */
function cta(ctx: Ctx, c: AdContent, o: AdOptions, y: number, skin: Skin, draw: boolean, post: boolean): number {
  const h = post ? 92 : 104;
  const linkH = 54;
  if (!draw) return h + linkH;
  const x = M;
  const w = 1080 - 2 * M;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#FF8A24');
  g.addColorStop(1, ORANGE);
  ctx.fillStyle = g;
  slab(ctx, x, y, w, h);
  ctx.fill();
  const arrow = 58;
  const f = fit(ctx, c.cta, w - 2 * h * SLANT - arrow - 90, 1, 62, 40, 800, DISPLAY);
  ctx.font = font(800, f.size, DISPLAY);
  const tw = ctx.measureText(f.lines[0]).width;
  const tx = x + (w - tw - arrow - 26) / 2;
  ctx.fillStyle = NAVY_DEEP;
  ctx.textBaseline = 'middle';
  ctx.fillText(f.lines[0], tx, y + h / 2 + 4);
  ctx.textBaseline = 'alphabetic';
  icon(ctx, 'arrow', tx + tw + 26, y + h / 2 - arrow / 2, arrow, NAVY_DEEP, 3.2);

  const [host, ...rest] = o.linkLabel.split('/');
  const tail = rest.length ? `/${rest.join('/')}` : '';
  ctx.font = font(700, 36, BODY);
  const hw = ctx.measureText(host).width;
  const aw = ctx.measureText(tail).width;
  const lx = 540 - (hw + aw) / 2;
  const ly = y + h + 46;
  ctx.fillStyle = skin.text;
  ctx.fillText(host, lx, ly);
  ctx.fillStyle = skin.accentText;
  ctx.fillText(tail, lx + hw, ly);
  return h + linkH;
}

function companyChip(ctx: Ctx, logo: HTMLImageElement | null, right: number, bottom: number) {
  if (!logo) return;
  const maxW = 220;
  const maxH = 84;
  const s = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight);
  const w = logo.naturalWidth * s;
  const h = logo.naturalHeight * s;
  const pad = 18;
  ctx.save();
  ctx.shadowColor = 'rgba(10,29,53,0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = WHITE;
  roundRect(ctx, right - w - 2 * pad, bottom - h - 2 * pad, w + 2 * pad, h + 2 * pad, 14);
  ctx.fill();
  ctx.restore();
  ctx.drawImage(logo, right - w - pad, bottom - h - pad, w, h);
}

function noPhotoBackdrop(ctx: Ctx, logoMark: HTMLImageElement | null, box: Placement, dark: boolean) {
  if (!dark) {
    ctx.fillStyle = '#EEF0F3';
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  if (!logoMark) return;
  const w = 620;
  const h = (w * logoMark.naturalHeight) / logoMark.naturalWidth;
  ctx.globalAlpha = 0.35;
  ctx.drawImage(logoMark, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

// ── Şablonlar ────────────────────────────────────────────────

/** Cep telefonuyla çekilmiş uzun (9:16) fotoğraflarda makine kadrajın altında durur: gökyüzünden kırpılır, tekerlek / palet görünür kalır. */
function groundY(im: AdImages, middle: number): number {
  if (!im.photo) return middle;
  const tall = im.photo.naturalHeight / im.photo.naturalWidth;
  return middle - 0.24 * Math.min(1, Math.max(0, (tall - 1.35) / 0.4));
}

function drawDark(ctx: Ctx, c: AdContent, im: AdImages, o: AdOptions, W: number, H: number) {
  const inset = INSET[o.format];
  const post = o.format === 'post';
  const w = W - 2 * M;
  const max = post ? { inline: 150, stacked: 112 } : { inline: 180, stacked: 138 };

  // Alt blok aşağıdan yukarı
  const ctaH = cta(ctx, c, o, 0, ON_DARK, false, post);
  const ctaY = H - inset.bottom - inset.sticker - ctaH;
  const offH = offer(ctx, c, o, M, 0, w, ON_DARK, false, post);
  const offY = ctaY - (post ? 24 : 34) - offH;

  // Üst blok yukarıdan aşağı
  const headY = inset.top + 66 + (post ? 36 : 54);
  const headH = headline(ctx, c, M, headY, w, ON_DARK, max, false);
  const specY = headY + headH + (post ? 24 : 32);
  const specH = specRow(ctx, c, M, specY, w, ON_DARK, false);
  const topEnd = specH ? specY + specH : headY + headH;

  ctx.fillStyle = NAVY_DEEP;
  ctx.fillRect(0, 0, W, H);

  // Fotoğraf iki bloğun altına doğru uzar ve laciverte erir
  const box: Placement = { x: 0, y: topEnd - (post ? 60 : 110), w: W, h: 0 };
  box.h = offY + (post ? 16 : 30) - box.y;
  if (!paintPhoto(ctx, im, box, o, 0.26, 0.5, groundY(im, 0.52))) noPhotoBackdrop(ctx, im.logoLight, box, true);
  const fadeTop = topEnd + (post ? 90 : 130) - box.y;
  ctx.fillStyle = vGradient(ctx, NAVY_DEEP, box.y, box.y + fadeTop, [[0, 1], [0.25, 0.92], [0.5, 0.62], [0.75, 0.22], [1, 0]]);
  ctx.fillRect(0, box.y - 1, W, fadeTop + 1);
  const fb = offY - (post ? 84 : 120);
  ctx.fillStyle = vGradient(ctx, NAVY_DEEP, fb, box.y + box.h, [[0, 0], [0.25, 0.26], [0.5, 0.74], [0.72, 0.95], [1, 1]]);
  ctx.fillRect(0, fb, W, box.y + box.h - fb + 1);

  // Başlığın arkasında ışık: düz renk yerine derinlik
  const gr = topEnd + 60;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
  glow.addColorStop(0, 'rgba(46,79,122,0.75)');
  glow.addColorStop(0.5, 'rgba(46,79,122,0.32)');
  glow.addColorStop(1, 'rgba(46,79,122,0)');
  ctx.save();
  ctx.scale(Math.max(1, (W * 1.1) / gr), 1);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, gr);
  ctx.restore();

  header(ctx, c, im.logoLight, inset.top, ON_DARK);
  headline(ctx, c, M, headY, w, ON_DARK, max, true);
  specRow(ctx, c, M, specY, w, ON_DARK, true);
  companyChip(ctx, im.companyLogo, W - M, offY - 28);
  offer(ctx, c, o, M, offY, w, ON_DARK, true, post);
  cta(ctx, c, o, ctaY, ON_DARK, true, post);
}

function drawLight(ctx: Ctx, c: AdContent, im: AdImages, o: AdOptions, W: number, H: number) {
  const inset = INSET[o.format];
  const post = o.format === 'post';
  const w = W - 2 * M;
  const max = post ? { inline: 146, stacked: 100 } : { inline: 172, stacked: 122 };

  const ctaH = cta(ctx, c, o, 0, ON_LIGHT, false, post);
  const ctaY = H - inset.bottom - inset.sticker - ctaH;
  const offH = offer(ctx, c, o, M, 0, w, ON_LIGHT, false, post);
  const offY = ctaY - (post ? 22 : 32) - offH;
  const specH = specRow(ctx, c, M, 0, w, ON_LIGHT, false);
  const specY = specH ? offY - (post ? 28 : 42) - specH : offY;
  const headH = headline(ctx, c, M, 0, w, ON_LIGHT, max, false);
  const headY = specY - (post ? 22 : 30) - headH;

  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, W, H);

  // Fotoğraf üst kenardan başlar, beyaz ışığa açılır; alt kenarı logonun açısıyla kesilir.
  const cut = post ? 46 : 64;
  const edge = headY - (post ? 34 : 46); // sağ tarafın alt kenarı
  const top = inset.top + 66;
  const box: Placement = { x: 0, y: 0, w: W, h: 0 };
  box.h = edge - box.y;
  const shape = (dy: number) => {
    ctx.beginPath();
    ctx.moveTo(0, box.y);
    ctx.lineTo(W, box.y);
    ctx.lineTo(W, edge - cut + dy);
    ctx.lineTo(W * 0.62 + cut * 0.75, edge - cut + dy);
    ctx.lineTo(W * 0.62, edge + dy);
    ctx.lineTo(0, edge + dy);
    ctx.closePath();
  };
  ctx.save();
  shape(14);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  shape(0);
  ctx.clip();
  if (!paintPhoto(ctx, im, box, o, 0.3, 0.5, groundY(im, (inset.top + 160 + edge) / 2 / edge - 0.06))) noPhotoBackdrop(ctx, im.logoDark, box, false);
  ctx.restore();
  const hazeEnd = top + (post ? 90 : 150);
  ctx.fillStyle = vGradient(ctx, WHITE, 0, hazeEnd, [
    [0, 1], [0.42, 0.97], [0.6, 0.84], [0.76, 0.52], [0.9, 0.16], [1, 0],
  ]);
  ctx.fillRect(0, 0, W, hazeEnd);

  header(ctx, c, im.logoDark, inset.top, ON_LIGHT);
  companyChip(ctx, im.companyLogo, W - M, edge - cut - 26);
  headline(ctx, c, M, headY, w, ON_LIGHT, max, true);
  specRow(ctx, c, M, specY, w, ON_LIGHT, true);
  offer(ctx, c, o, M, offY, w, ON_LIGHT, true, post);
  cta(ctx, c, o, ctaY, ON_LIGHT, true, post);
}

function drawPhoto(ctx: Ctx, c: AdContent, im: AdImages, o: AdOptions, W: number, H: number) {
  const inset = INSET[o.format];
  const post = o.format === 'post';
  const w = W - 2 * M;
  const long = c.headline.length > 14;
  const max = { inline: 0, stacked: post ? (long ? 116 : 180) : long ? 150 : 236 };

  const ctaH = cta(ctx, c, o, 0, ON_DARK, false, post);
  const ctaY = H - inset.bottom - inset.sticker - ctaH;
  const offH = offer(ctx, c, o, M, 0, w, ON_DARK, false, post);
  const offY = ctaY - (post ? 22 : 32) - offH;
  const specH = specRow(ctx, c, M, 0, w, ON_DARK, false);
  const specY = specH ? offY - (post ? 24 : 36) - specH : offY;
  const headH = headline(ctx, c, M, 0, w, ON_DARK, max, false);
  const headY = specY - (post ? 22 : 32) - headH;

  ctx.fillStyle = im.photo ? '#06121F' : NAVY_DEEP;
  ctx.fillRect(0, 0, W, H);
  // Fotoğraf fiyat bloğuna kadar iner; makine, başlığın üstünde kalan açık alana hizalanır.
  const box: Placement = { x: 0, y: 0, w: W, h: offY };
  if (!paintPhoto(ctx, im, box, o, post ? 0.2 : 0.22, 0.05, (headY * 0.62) / offY)) {
    noPhotoBackdrop(ctx, im.logoLight, { ...box, h: headY }, true);
  }

  ctx.fillStyle = vGradient(ctx, '#06121F', 0, inset.top + 170, [[0, 0.8], [0.5, 0.46], [1, 0]]);
  ctx.fillRect(0, 0, W, inset.top + 170);
  const start = headY - (post ? 170 : 260);
  const at = (y: number) => Math.min(0.99, Math.max(0, (y - start) / (H - start)));
  ctx.fillStyle = vGradient(ctx, '#06121F', start, H, [
    [0, 0], [at(headY - 60), 0.34], [at(headY + headH * 0.4), 0.66], [at(specY), 0.88], [at(offY - 2), 1], [1, 1],
  ]);
  ctx.fillRect(0, start, W, H - start);

  header(ctx, c, im.logoLight, inset.top, ON_DARK);
  companyChip(ctx, im.companyLogo, W - M, headY - 24);
  headline(ctx, c, M, headY, w, ON_DARK, max, true);
  specRow(ctx, c, M, specY, w, ON_DARK, true);
  offer(ctx, c, o, M, offY, w, ON_DARK, true, post);
  cta(ctx, c, o, ctaY, ON_DARK, true, post);
}

export function renderAd(canvas: HTMLCanvasElement, c: AdContent, im: AdImages, o: AdOptions): void {
  const { w, h } = AD_SIZES[o.format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.imageSmoothingQuality = 'high';
  if (o.template === 'dark') drawDark(ctx, c, im, o, w, h);
  else if (o.template === 'light') drawLight(ctx, c, im, o, w, h);
  else drawPhoto(ctx, c, im, o, w, h);
}
