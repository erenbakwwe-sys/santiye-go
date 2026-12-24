'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, Check, CheckCircle2, Copy, Download, Instagram, Link2, Loader2, MessageCircle, Move, RotateCcw,
  Share2, Smartphone, X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/config/runtime';
import { getListingBySlugOrId } from '@/lib/services/listing-service';
import { SITE_URL } from '@/lib/seo/site';
import { generateQRMatrix } from '@/lib/utils/qr';
import { buildAdContent, buildShareText, type AdListing } from '@/lib/share/ad-content';
import { loadAdFonts, loadLocal, loadRemote, photoFocus } from '@/lib/share/ad-assets';
import {
  AD_SIZES, NO_ADJUST, renderAd, stickerZone,
  type AdFormat, type AdImages, type AdTemplate, type PhotoAdjust,
} from '@/lib/share/ad-renderer';
import { shareLabel, shareUrl, type ShareChannel } from '@/lib/share/links';
import { copyText, downloadFile, isTouchDevice, shareFile } from '@/lib/share/device';
import { trackShare } from '@/lib/share/track';

interface Props {
  listingId: string;
  /** İlan sahibinin kendi ilanı: paylaşım metni "hizmetimizle" diye yazılır. */
  owner?: boolean;
  /** İlan yeni yayına girdi: kutlama başlığı gösterilir. */
  celebrate?: boolean;
  onClose: () => void;
}

const FORMATS: { id: AdFormat; label: string; size: string }[] = [
  { id: 'story', label: 'Instagram Hikâyesi', size: '9:16' },
  { id: 'whatsapp', label: 'WhatsApp Durumu', size: '9:16' },
  { id: 'post', label: 'Instagram Gönderisi', size: '4:5' },
];
const TEMPLATES: { id: AdTemplate; label: string }[] = [
  { id: 'dark', label: 'Premium Dark' },
  { id: 'light', label: 'Modern Light' },
  { id: 'photo', label: 'Full Photo' },
];
const FILE_SUFFIX: Record<AdFormat, string> = { story: 'hikaye', whatsapp: 'whatsapp-durum', post: 'gonderi' };

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
/** "İzmir KİRALIK MANITOU" → "izmir-kiralik-manitou" */
function fileSlug(text: string): string {
  const parts = text
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (c) => TR[c])
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ');
  return parts.slice(0, 7).join('-').slice(0, 60) || 'ilan';
}

type Notice = { tone: 'ok' | 'info' | 'error'; title: string; steps?: string[] };

export default function ShareListingModal({ listingId, owner = false, celebrate = false, onClose }: Props) {
  const [listing, setListing] = useState<AdListing | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [images, setImages] = useState<AdImages | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  const [format, setFormat] = useState<AdFormat>('story');
  const [template, setTemplate] = useState<AdTemplate>('dark');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showPrice, setShowPrice] = useState(true);
  const [showLogo, setShowLogo] = useState(true);
  const [adjust, setAdjust] = useState<PhotoAdjust>(NO_ADJUST);
  const [moving, setMoving] = useState(false);
  const [thumbs, setThumbs] = useState<Partial<Record<AdTemplate, string>>>({});

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [copied, setCopied] = useState<'link' | 'text' | null>(null);
  const [mounted, setMounted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const files = useRef<Map<AdFormat, Promise<File>>>(new Map());
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // ── İlan ve kısa bağlantı ────────────────────────────────
  useEffect(() => {
    let alive = true;
    (async () => {
      const row = (await getListingBySlugOrId(listingId)) as AdListing | null;
      if (!alive) return;
      if (!row) {
        setLoadError('İlan şu anda yayında görünmüyor. Yayına alındığında reklam görseli hazırlanabilir.');
        return;
      }
      let shareCode: string | null = null;
      if (isSupabaseConfigured()) {
        const { data } = await createClient().rpc('get_listing_share_code', { p_listing_id: row.id });
        if (typeof data === 'string') shareCode = data;
      }
      if (!alive) return;
      setCode(shareCode);
      setListing(row);
    })().catch(() => alive && setLoadError('İlan bilgileri alınamadı. Lütfen tekrar deneyin.'));
    return () => {
      alive = false;
    };
  }, [listingId]);

  const content = useMemo(() => (listing ? buildAdContent(listing) : null), [listing]);
  const photoUrl = content?.photos[photoIndex] ?? null;
  const logoUrl = showLogo ? content?.companyLogo ?? null : null;

  // ── Yazı tipi, fotoğraf, logo ────────────────────────────
  useEffect(() => {
    if (!content) return;
    let alive = true;
    (async () => {
      const [, logoDark, logoLight, photo, companyLogo] = await Promise.all([
        loadAdFonts(),
        loadLocal('/brand/logo.png'),
        loadLocal('/brand/logo-light.png'),
        photoUrl ? loadRemote(photoUrl).catch(() => null) : null,
        logoUrl ? loadRemote(logoUrl, 640).catch(() => null) : null,
      ]);
      if (!alive) return;
      setPhotoFailed(!!photoUrl && !photo);
      setImages({ photo, focus: photo ? photoFocus(photo) : { x: 0.5, y: 0.5 }, logoDark, logoLight, companyLogo });
    })().catch(() => alive && setLoadError('Görsel hazırlanamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.'));
    return () => {
      alive = false;
    };
  }, [content, photoUrl, logoUrl]);

  const linkId = listing ? (code ? listing.slug || listing.id : listing.id) : '';
  const url = useCallback((ch: ShareChannel) => shareUrl(SITE_URL, code, linkId, ch), [code, linkId]);
  const qr = useMemo(() => (linkId ? generateQRMatrix(url('qr')) : null), [linkId, url]);
  const label = shareLabel(SITE_URL, code);

  const draw = useCallback(
    (canvas: HTMLCanvasElement, f: AdFormat, t: AdTemplate) => {
      if (!content || !images || !qr) return false;
      renderAd(canvas, content, images, { format: f, template: t, showPrice, adjust, linkLabel: label, qr });
      return true;
    },
    [content, images, qr, showPrice, adjust, label]
  );

  // ── Canlı önizleme ───────────────────────────────────────
  useEffect(() => {
    const id = requestAnimationFrame(() => canvasRef.current && draw(canvasRef.current, format, template));
    return () => cancelAnimationFrame(id);
  }, [draw, format, template]);

  // ── Dosyalar: dokunuş anında hazır olsun diye önceden üretilir ─
  const makeFile = useCallback(
    (f: AdFormat): Promise<File> => {
      const existing = files.current.get(f);
      if (existing) return existing;
      const p = new Promise<File>((resolve, reject) => {
        const c = document.createElement('canvas');
        if (!draw(c, f, template)) return reject(new Error('hazır değil'));
        c.toBlob((blob) => {
          c.width = c.height = 0; // iOS tuval belleğini hemen bırak
          if (!blob) return reject(new Error('PNG üretilemedi'));
          const base = fileSlug(content ? [listing?.city_name, content.lead, content.headline].filter(Boolean).join(' ') : 'ilan');
          resolve(new File([blob], `santiyego-${base}-${FILE_SUFFIX[f]}.png`, { type: 'image/png' }));
        }, 'image/png');
      });
      p.catch(() => files.current.delete(f));
      files.current.set(f, p);
      return p;
    },
    [draw, template, content, listing?.city_name]
  );

  useEffect(() => {
    files.current = new Map();
    if (!content || !images || !qr) return;
    let alive = true;
    const id = setTimeout(async () => {
      for (const f of [format, ...FORMATS.map((x) => x.id).filter((x) => x !== format)]) {
        if (!alive) return;
        await makeFile(f).catch(() => {});
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(id);
    };
    // format değişince yeniden üretmeye gerek yok: üç boy da aynı ayarla hazırlanır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [makeFile, content, images, qr]);

  // Şablon küçük resimleri gerçek ilanla çizilir
  useEffect(() => {
    if (!content || !images || !qr) return;
    const id = setTimeout(() => {
      const next: Partial<Record<AdTemplate, string>> = {};
      for (const t of TEMPLATES) {
        const big = document.createElement('canvas');
        if (!draw(big, 'post', t.id)) return;
        const small = document.createElement('canvas');
        small.width = 216;
        small.height = 270;
        const sctx = small.getContext('2d')!;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(big, 0, 0, 216, 270);
        next[t.id] = small.toDataURL('image/jpeg', 0.85);
        big.width = big.height = 0;
      }
      setThumbs(next);
    }, 250);
    return () => clearTimeout(id);
  }, [content, images, qr, draw]);

  // ── Pencere davranışı ────────────────────────────────────
  useEffect(() => {
    setMounted(true);
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const nodes = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),input,textarea,a[href]')]
        .filter((n) => n.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);
  useEffect(() => {
    if (mounted) dialogRef.current?.focus();
  }, [mounted]);

  // Telefonda sonuç ve sonraki adımlar düğmelerin altında kalıyor; görünür yap
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [notice]);

  // ── İşlemler ─────────────────────────────────────────────
  const shareText = listing
    ? buildShareText(listing, { voice: owner ? 'owner' : 'neutral', link: url('whatsapp').replace(/^https?:\/\//, ''), showPrice })
    : '';
  const postText = listing
    ? buildShareText(listing, { voice: owner ? 'owner' : 'neutral', link: label, showPrice })
    : '';

  const saveFile = (file: File, f: AdFormat) => {
    downloadFile(file);
    trackShare(listingId, 'image_download', { format: f, template });
  };

  const run = async (kind: 'instagram' | 'whatsapp' | 'post' | 'menu') => {
    if (!listing || busy) return;
    const f: AdFormat = kind === 'instagram' ? 'story' : kind === 'whatsapp' ? 'whatsapp' : kind === 'post' ? 'post' : format;
    const channel: ShareChannel = kind === 'whatsapp' ? 'whatsapp' : kind === 'menu' ? 'share_menu' : 'instagram';
    setFormat(f);
    setMoving(false);
    setNotice(null);
    setBusy(kind);
    trackShare(listingId, 'share_click', { channel, format: f, template });

    // Yapıştırılacak metin paylaşım menüsünden ÖNCE panoya alınır; menü açılınca sayfa arka planda kalır.
    const clip = kind === 'instagram' ? url('instagram') : kind === 'post' ? postText : kind === 'whatsapp' ? shareText : null;
    const copying = clip ? copyText(clip) : Promise.resolve(false);
    try {
      const file = await makeFile(f);
      const menuText = kind === 'whatsapp' ? shareText : kind === 'menu'
        ? buildShareText(listing, { voice: owner ? 'owner' : 'neutral', link: url('share_menu').replace(/^https?:\/\//, ''), showPrice })
        : undefined;
      const phone = isTouchDevice();
      const result = phone || kind === 'menu' ? await shareFile(file, menuText) : 'unsupported';
      const hasClip = await copying;

      if (result === 'cancelled') {
        setNotice({ tone: 'info', title: 'Paylaşım menüsü kapatıldı. Hazır olduğunuzda tekrar dokunabilirsiniz.' });
      } else if (result === 'blocked') {
        setNotice({ tone: 'info', title: 'Görsel hazır. Paylaşım menüsünü açmak için düğmeye bir kez daha dokunun.' });
      } else {
        const downloaded = result === 'unsupported';
        if (downloaded) saveFile(file, f);
        setNotice(buildNotice(kind, downloaded, hasClip, phone));
      }
    } catch {
      setNotice({ tone: 'error', title: 'Görsel hazırlanamadı. Sayfayı yenileyip tekrar deneyin.' });
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    if (busy) return;
    setBusy('download');
    try {
      saveFile(await makeFile(format), format);
      const { w, h } = AD_SIZES[format];
      setNotice({ tone: 'ok', title: `Görsel indirildi (PNG, ${w}×${h}).` });
    } catch {
      setNotice({ tone: 'error', title: 'Görsel hazırlanamadı. Sayfayı yenileyip tekrar deneyin.' });
    } finally {
      setBusy(null);
    }
  };

  const copy = async (what: 'link' | 'text') => {
    const ok = await copyText(what === 'link' ? url('direct') : shareText);
    if (!ok) {
      setNotice({ tone: 'error', title: 'Kopyalanamadı. Metni basılı tutup elle kopyalayabilirsiniz.' });
      return;
    }
    trackShare(listingId, what === 'link' ? 'link_copy' : 'text_copy');
    setCopied(what);
    setTimeout(() => setCopied(null), 2200);
  };

  // Fotoğrafı sürükleyerek konumlandırma
  const drag = useRef<{ x: number; y: number; a: PhotoAdjust } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!moving) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, a: adjust };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    setAdjust({
      ...d.a,
      x: clamp(d.a.x + ((e.clientX - d.x) / r.width) * 2),
      y: clamp(d.a.y + ((e.clientY - d.y) / r.height) * 2),
    });
  };

  if (!mounted) return null;

  const ready = !!images && !!content && !!qr;
  const size = AD_SIZES[format];
  const zone = stickerZone(format);
  const spin = <Loader2 className="w-5 h-5 animate-spin" aria-hidden />;

  return createPortal(
    <div className="fixed inset-0 z-[80] bg-navy-950/75 sm:p-4 flex items-stretch sm:items-center justify-center" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="İlanı paylaş"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[94vh] sm:rounded-xl overflow-y-auto overscroll-contain !outline-none"
      >
        <div className={`sticky top-0 z-20 px-5 py-4 flex items-start justify-between gap-4 border-b ${celebrate ? 'bg-navy-900 text-white border-navy-800' : 'bg-white text-navy-900 border-slate-200'}`}>
          {celebrate ? (
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">İlanınız yayında! 🎉</h2>
              <p className="text-sm text-slate-200 mt-1">
                Size özel ücretsiz reklam görselinizi hazırladık. Şimdi paylaşın, daha fazla müşteriye ulaşın.
              </p>
            </div>
          ) : (
            <div>
              <h2 className="text-xl font-bold">İlanı Paylaş</h2>
              <p className="text-sm text-slate-600">Reklam görseli hazır; şablonu seçin ve paylaşın.</p>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className={`shrink-0 w-11 h-11 -mr-2 -mt-1 rounded-md inline-flex items-center justify-center ${celebrate ? 'hover:bg-navy-800' : 'hover:bg-slate-100'}`}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {loadError ? (
          <div className="p-8 text-center text-slate-700" role="alert">
            <AlertTriangle className="w-8 h-8 mx-auto text-orange-600 mb-3" />
            {loadError}
          </div>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
            {/* Önizleme */}
            <div className="bg-slate-100 p-4 sm:p-6 md:sticky md:top-[89px] md:self-start md:min-h-full">
              <div className="grid grid-cols-3 gap-1 p-1 bg-white rounded-md border border-slate-200 mb-4" role="group" aria-label="Görsel boyutu">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={format === f.id}
                    onClick={() => setFormat(f.id)}
                    className={`min-h-[52px] px-1 rounded text-[13px] leading-tight font-semibold transition-colors ${format === f.id ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
                  >
                    {f.label}
                    <span className={`block text-xs font-normal ${format === f.id ? 'text-slate-300' : 'text-slate-500'}`}>{f.size}</span>
                  </button>
                ))}
              </div>
              <div
                data-testid="share-preview"
                className={`relative mx-auto shadow-xl rounded-md overflow-hidden bg-navy-900 ${moving ? 'cursor-grab active:cursor-grabbing touch-none ring-4 ring-orange-500' : ''}`}
                style={{ aspectRatio: `${size.w} / ${size.h}`, width: `min(100%, calc(56vh * ${size.w / size.h}))` }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                <canvas
                  ref={canvasRef}
                  role="img"
                  aria-label={content ? `Reklam görseli: ${content.lead ?? ''} ${content.headline}` : 'Reklam görseli hazırlanıyor'}
                  className="block w-full h-full"
                />
                {!ready && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white text-sm">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    Görseliniz hazırlanıyor…
                  </div>
                )}
                {ready && zone && !moving && (
                  <div
                    aria-hidden
                    className="absolute inset-x-[12%] border border-dashed border-orange-500 rounded flex items-center justify-center text-center text-[10px] leading-tight text-orange-600 bg-white/85"
                    style={{ top: `${(zone.y / size.h) * 100}%`, height: `${(zone.h / size.h) * 100}%` }}
                  >
                    Instagram bağlantı etiketi buraya
                    <br />
                    (bu kutu görselde çıkmaz)
                  </div>
                )}
              </div>
              {photoFailed && (
                <p className="mt-3 text-sm text-orange-800 text-center" role="status">
                  Fotoğraf yüklenemedi; görsel fotoğrafsız hazırlandı. Başka bir fotoğraf seçebilirsiniz.
                </p>
              )}
              {photoUrl && !photoFailed && (
                <div className="mt-3 space-y-2">
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      aria-pressed={moving}
                      onClick={() => setMoving((v) => !v)}
                      className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-md text-sm font-semibold text-navy-900 bg-white border border-slate-300 hover:border-slate-400"
                    >
                      {moving ? <Check className="w-4 h-4" /> : <Move className="w-4 h-4" />}
                      {moving ? 'Tamam' : 'Fotoğrafı konumlandır'}
                    </button>
                    {(adjust.zoom !== 1 || adjust.x !== 0 || adjust.y !== 0) && (
                      <button
                        type="button"
                        onClick={() => setAdjust(NO_ADJUST)}
                        className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-md text-sm font-semibold text-slate-700 hover:bg-white"
                      >
                        <RotateCcw className="w-4 h-4" /> Sıfırla
                      </button>
                    )}
                  </div>
                  {moving && (
                    <label className="block text-sm text-slate-700">
                      Görselin üzerinde sürükleyin. Yakınlık:
                      <input
                        type="range"
                        min={0.7}
                        max={1.8}
                        step={0.02}
                        value={adjust.zoom}
                        onChange={(e) => setAdjust((a) => ({ ...a, zoom: Number(e.target.value) }))}
                        className="w-full accent-orange-500 min-h-[44px]"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* Paylaşım ve ayarlar */}
            <div className="p-4 sm:p-6 space-y-7">
              <section aria-label="Paylaşım seçenekleri" className="space-y-3">
                <div className="grid sm:grid-cols-3 gap-2">
                  <button type="button" disabled={!ready || !!busy} onClick={() => run('instagram')} className="btn-primary !px-3 disabled:opacity-60">
                    {busy === 'instagram' ? spin : <Instagram className="w-5 h-5" />} Instagram Hikâyesi
                  </button>
                  <button type="button" disabled={!ready || !!busy} onClick={() => run('whatsapp')} className="btn-dark !px-3 disabled:opacity-60">
                    {busy === 'whatsapp' ? spin : <MessageCircle className="w-5 h-5" />} WhatsApp Durumu
                  </button>
                  <button type="button" disabled={!ready || !!busy} onClick={() => run('post')} className="btn-dark !px-3 disabled:opacity-60">
                    {busy === 'post' ? spin : <Instagram className="w-5 h-5" />} Instagram Gönderisi
                  </button>
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  <button type="button" disabled={!ready || !!busy} onClick={download} className="btn-secondary !px-3 !text-sm disabled:opacity-60">
                    {busy === 'download' ? spin : <Download className="w-5 h-5" />} Görseli İndir
                  </button>
                  <button type="button" disabled={!listing} onClick={() => copy('link')} className="btn-secondary !px-3 !text-sm disabled:opacity-60">
                    {copied === 'link' ? <Check className="w-5 h-5 text-emerald-700" /> : <Link2 className="w-5 h-5" />}
                    {copied === 'link' ? 'Kopyalandı' : 'Bağlantıyı Kopyala'}
                  </button>
                  <button type="button" disabled={!ready || !!busy} onClick={() => run('menu')} className="btn-secondary !px-3 !text-sm disabled:opacity-60">
                    {busy === 'menu' ? spin : <Smartphone className="w-5 h-5" />} Paylaşım Menüsü
                  </button>
                </div>
                <div aria-live="polite" ref={noticeRef} className="scroll-mt-28">
                  {notice && (
                    <div
                      className={`rounded-md border p-4 text-sm ${notice.tone === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-orange-50 border-orange-200 text-navy-900'}`}
                    >
                      <p className="font-semibold flex gap-2">
                        {notice.tone === 'error' ? <AlertTriangle className="w-5 h-5 shrink-0" /> : <CheckCircle2 className="w-5 h-5 shrink-0 text-orange-600" />}
                        {notice.title}
                      </p>
                      {notice.steps && (
                        <ol className="mt-2 ml-7 list-decimal space-y-1">
                          {notice.steps.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </div>
              </section>

              <section aria-labelledby="share-template">
                <h3 id="share-template" className="font-semibold text-navy-900 mb-2">Şablon</h3>
                <div className="grid grid-cols-3 gap-3 max-w-md">
                  {TEMPLATES.map((t) => (
                    <button key={t.id} type="button" aria-pressed={template === t.id} onClick={() => setTemplate(t.id)} className="text-left group">
                      <span className={`block aspect-[4/5] rounded-md overflow-hidden bg-slate-200 border-2 ${template === t.id ? 'border-orange-500 ring-2 ring-orange-200' : 'border-slate-200 group-hover:border-slate-400'}`}>
                        {thumbs[t.id] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumbs[t.id]} alt="" className="w-full h-full object-cover" />
                        )}
                      </span>
                      <span className={`block mt-1.5 text-[13px] ${template === t.id ? 'font-semibold text-navy-900' : 'text-slate-600'}`}>{t.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              {content && content.photos.length > 1 && (
                <section aria-labelledby="share-photo">
                  <h3 id="share-photo" className="font-semibold text-navy-900 mb-2">Fotoğraf</h3>
                  <div className="flex gap-2 overflow-x-auto p-1 -m-1">
                    {content.photos.map((p, i) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={photoIndex === i}
                        aria-label={`${i + 1}. fotoğraf`}
                        onClick={() => {
                          setPhotoIndex(i);
                          setAdjust(NO_ADJUST);
                        }}
                        className={`shrink-0 w-20 h-16 rounded-md overflow-hidden border-2 ${photoIndex === i ? 'border-orange-500 ring-2 ring-orange-200' : 'border-slate-200'}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.startsWith('/') ? p : `/_next/image?url=${encodeURIComponent(p)}&w=256&q=75`} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {content && (content.price || content.companyLogo) && (
                <section aria-label="Görsel ayarları" className="flex flex-wrap gap-x-6 gap-y-1">
                  {content.price && (
                    <label className="inline-flex items-center gap-3 min-h-[44px] text-navy-900">
                      <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="accent-orange-500" />
                      Fiyatı göster
                    </label>
                  )}
                  {content.companyLogo && (
                    <label className="inline-flex items-center gap-3 min-h-[44px] text-navy-900">
                      <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} className="accent-orange-500" />
                      Firma logosunu ekle
                    </label>
                  )}
                </section>
              )}

              {listing && (
                <section aria-labelledby="share-text">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <h3 id="share-text" className="font-semibold text-navy-900">Paylaşım metni</h3>
                    <button type="button" onClick={() => copy('text')} className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-md text-sm font-semibold text-navy-900 hover:bg-slate-100">
                      {copied === 'text' ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                      {copied === 'text' ? 'Kopyalandı' : 'Metni kopyala'}
                    </button>
                  </div>
                  <p data-testid="share-text" className="whitespace-pre-line [overflow-wrap:anywhere] text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 select-text">
                    {shareText}
                  </p>
                </section>
              )}

              <p className="text-sm text-slate-600 flex gap-2">
                <Share2 className="w-4 h-4 mt-0.5 shrink-0" />
                Instagram ve WhatsApp, sitelerin sizin adınıza paylaşım yapmasına izin vermez. Biz görseli ve metni
                hazırlarız, son dokunuşu siz yaparsınız. Görselde telefon numaranız yer almaz; talepler ŞantiyeGO
                üzerinden gelir.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

function buildNotice(kind: 'instagram' | 'whatsapp' | 'post' | 'menu', downloaded: boolean, hasClip: boolean, phone: boolean): Notice {
  const got = downloaded ? 'Görsel indirildi.' : 'Paylaşım menüsü açıldı.';
  const send = downloaded && !phone ? ['İndirilen görseli telefonunuza gönderin.'] : [];
  if (kind === 'instagram') {
    return {
      tone: 'ok',
      title: hasClip ? `${got} İlan bağlantınız da kopyalandı.` : got,
      steps: [
        ...send,
        downloaded ? 'Instagram’da yeni hikâye açıp görseli seçin.' : 'Menüden Instagram’ı ve Hikâye’yi seçin.',
        hasClip
          ? 'Çıkartma simgesinden “Bağlantı”yı seçip kopyalanan adresi yapıştırın.'
          : 'Çıkartma simgesinden “Bağlantı”yı seçip ilan adresinizi yazın.',
        'Etiketi görselin altındaki boş alana yerleştirip paylaşın.',
      ],
    };
  }
  if (kind === 'whatsapp') {
    return {
      tone: 'ok',
      title: hasClip ? `${got} Paylaşım metni de kopyalandı.` : got,
      steps: [
        ...send,
        downloaded ? 'WhatsApp’ta Güncellemeler > Durumum’a dokunup görseli seçin.' : 'Menüden WhatsApp’ı, sonra “Durumum”u seçin.',
        'Açıklama boşsa kopyalanan metni yapıştırın; içindeki bağlantı tıklanabilir olur.',
      ],
    };
  }
  if (kind === 'post') {
    return {
      tone: 'ok',
      title: hasClip ? `${got} Gönderi metni de kopyalandı.` : got,
      steps: [
        ...send,
        downloaded ? 'Instagram’da yeni gönderi açıp görseli seçin.' : 'Menüden Instagram’ı ve Gönderi’yi seçin.',
        'Açıklamaya kopyalanan metni yapıştırın. Instagram açıklamadaki bağlantıları tıklanabilir yapmaz; müşteri QR kodu okutabilir ya da kısa adresi yazabilir.',
      ],
    };
  }
  return {
    tone: 'ok',
    title: downloaded ? 'Bu cihaz paylaşım menüsünü desteklemiyor; görsel indirildi.' : 'Paylaşım menüsü açıldı.',
    steps: downloaded ? ['“Bağlantıyı Kopyala” ile ilan adresini de gönderebilirsiniz.'] : undefined,
  };
}
