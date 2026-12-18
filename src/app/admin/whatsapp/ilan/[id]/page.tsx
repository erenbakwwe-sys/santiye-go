'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, AlertTriangle, CheckCircle2, XCircle, Trash2, MessageCircle, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { moderateListing } from '@/lib/services/admin-service';
import { sanitizeContent } from '@/lib/security/contact-masker';
import { formatPhone, formatWhen } from '@/lib/whatsapp/format';

type Listing = {
  id: string;
  title: string;
  slug: string | null;
  description: string;
  status: string;
  listing_type: 'sale' | 'rental' | 'service';
  category_id: string;
  price_daily: number | null;
  price_weekly: number | null;
  price_monthly: number | null;
  price_sale: number | null;
  pricing_type: string | null;
  price_unit: string | null;
  images: string[] | null;
  technical_specs: Record<string, unknown> | null;
  created_at: string;
  company: { name: string; is_platform: boolean } | null;
  city: { name: string } | null;
  district: { name: string } | null;
};

type Meta = {
  wa_id: string;
  flags: Record<string, boolean> | null;
  seller: { contact_name: string | null; company_name: string | null; profile_name: string | null } | null;
};

type Cat = { id: string; name: string; parent_id: string | null };

const STATUS_LABEL: Record<string, string> = {
  pending_approval: 'Onay bekliyor',
  active: 'Yayında',
  rejected: 'Reddedildi',
  inactive: 'Yayında değil',
};

const numOrNull = (v: string) => {
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  return v.trim() === '' || !Number.isFinite(n) || n <= 0 ? null : n;
};

export default function WhatsappDraftPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = createClient();
  const [listing, setListing] = useState<Listing | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Düzenlenebilir alanlar
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [listingType, setListingType] = useState<'sale' | 'rental'>('sale');
  const [categoryId, setCategoryId] = useState('');
  const [quote, setQuote] = useState(false);
  const [priceSale, setPriceSale] = useState('');
  const [priceDaily, setPriceDaily] = useState('');
  const [priceWeekly, setPriceWeekly] = useState('');
  const [priceMonthly, setPriceMonthly] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: l }, { data: m }, { data: c }] = await Promise.all([
      supabase
        .from('listings')
        .select('*, company:companies(name, is_platform), city:cities(name), district:districts(name)')
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('whatsapp_listing_meta')
        .select('wa_id, flags, seller:whatsapp_sellers(contact_name, company_name, profile_name)')
        .eq('listing_id', id)
        .maybeSingle(),
      supabase.from('categories').select('id, name, parent_id').order('order_index'),
    ]);
    const L = l as Listing | null;
    setListing(L);
    setMeta(m as unknown as Meta | null);
    setCats((c || []) as Cat[]);
    if (L) {
      setTitle(L.title);
      setDescription(L.description);
      setListingType(L.listing_type === 'rental' ? 'rental' : 'sale');
      setCategoryId(L.category_id);
      setQuote(L.pricing_type === 'custom_quote');
      setPriceSale(L.price_sale ? String(L.price_sale) : '');
      setPriceDaily(L.price_daily ? String(L.price_daily) : '');
      setPriceWeekly(L.price_weekly ? String(L.price_weekly) : '');
      setPriceMonthly(L.price_monthly ? String(L.price_monthly) : '');
      setImages(L.images || []);
    }
    setLoading(false);
  }, [id, supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const contactWarning = useMemo(() => {
    const r = sanitizeContent(`${title}\n${description}`);
    return r.isMasked ? r.detectedTypes : [];
  }, [title, description]);

  const save = async (): Promise<boolean> => {
    if (!listing) return false;
    if (!title.trim() || !description.trim()) {
      setNotice({ ok: false, text: 'Başlık ve açıklama boş olamaz.' });
      return false;
    }
    const isUnit = listing.pricing_type === 'unit_rate';
    const update: Record<string, unknown> = {
      title: title.trim().slice(0, 200),
      description: description.trim(),
      listing_type: listingType,
      category_id: categoryId,
      images,
      pricing_type: quote ? 'custom_quote' : isUnit ? 'unit_rate' : 'fixed',
      price_sale: quote ? null : listingType === 'sale' ? numOrNull(priceSale) : null,
      price_daily: quote ? null : listingType === 'rental' ? numOrNull(priceDaily) : null,
      price_weekly: quote ? null : listingType === 'rental' ? numOrNull(priceWeekly) : null,
      price_monthly: quote ? null : listingType === 'rental' ? numOrNull(priceMonthly) : null,
      technical_specs: { ...(listing.technical_specs || {}), pricing_type: quote ? 'custom_quote' : isUnit ? 'unit_rate' : 'fixed' },
    };
    const { error } = await supabase.from('listings').update(update).eq('id', listing.id);
    if (error) {
      setNotice({ ok: false, text: `Kaydedilemedi: ${error.message}` });
      return false;
    }
    return true;
  };

  const onSave = async () => {
    setBusy(true);
    if (await save()) {
      setNotice({ ok: true, text: 'Değişiklikler kaydedildi.' });
      await load();
    }
    setBusy(false);
  };

  const onApprove = async () => {
    if (contactWarning.length > 0) {
      setNotice({ ok: false, text: 'Başlık veya açıklamada iletişim bilgisi var. Onaylamadan önce temizleyin.' });
      return;
    }
    if (images.length === 0) {
      setNotice({ ok: false, text: 'İlanda en az bir fotoğraf olmalı.' });
      return;
    }
    setBusy(true);
    if (await save()) {
      const res = await moderateListing(listing!.id, 'approve', 'whatsapp');
      if (res.success) {
        setNotice({ ok: true, text: 'İlan onaylandı ve yayına alındı. Ana sayfada ve kategori listesinde görünür.' });
        await load();
      } else {
        setNotice({ ok: false, text: res.error || 'Onaylanamadı.' });
      }
    }
    setBusy(false);
  };

  const onReject = async () => {
    setBusy(true);
    const res = await moderateListing(listing!.id, 'reject', rejectReason || 'whatsapp');
    setNotice(res.success ? { ok: true, text: 'İlan reddedildi.' } : { ok: false, text: res.error || 'Reddedilemedi.' });
    if (res.success) await load();
    setBusy(false);
  };

  if (loading) return <p className="text-slate-500">Yükleniyor…</p>;
  if (!listing) {
    return (
      <div className="space-y-4">
        <p className="text-slate-700">İlan bulunamadı.</p>
        <button onClick={() => router.push('/admin/whatsapp')} className="btn-secondary">
          Listeye dön
        </button>
      </div>
    );
  }

  const flags = meta?.flags || {};
  const seller = Array.isArray(meta?.seller) ? meta?.seller[0] : meta?.seller;
  const parents = cats.filter((c) => !c.parent_id);
  const inputCls = 'w-full border border-slate-300 rounded-md px-3 py-2.5 bg-white';

  return (
    <div className="space-y-6 max-w-4xl">
      <Link href="/admin/whatsapp" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy-900">
        <ArrowLeft className="w-4 h-4" /> WhatsApp ilanları
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy-900">{listing.title}</h1>
          <p className="text-slate-600 mt-1">
            {STATUS_LABEL[listing.status] || listing.status} · {formatWhen(listing.created_at)} · {listing.city?.name}
            {listing.district?.name ? ` / ${listing.district.name}` : ''}
          </p>
        </div>
        {listing.status === 'active' && listing.slug && (
          <Link href={`/ilan/${listing.slug}`} target="_blank" className="btn-secondary">
            Sitede gör <ExternalLink className="w-4 h-4" />
          </Link>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-md px-4 py-3 border ${notice.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}
        >
          {notice.text}
        </div>
      )}

      {(flags.contact_removed || flags.district_guessed || contactWarning.length > 0) && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-md px-4 py-3 space-y-1">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-5 h-5" /> Kontrol edin
          </div>
          {contactWarning.length > 0 && <p>Başlık/açıklamada iletişim bilgisi var ({contactWarning.join(', ')}). Yayından önce silin.</p>}
          {flags.contact_removed && <p>Bot, satıcının yazdığı metinden iletişim bilgisi çıkardı. Fotoğraflarda numara/IBAN olmadığını kontrol edin.</p>}
          {flags.district_guessed && <p>Satıcının ilçesi bulunamadı, il merkezi seçildi. Gerekirse satıcıyı arayıp düzeltin.</p>}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
        <h2 className="font-semibold text-navy-900">Satıcı (yalnız yöneticiler görür)</h2>
        <p className="text-slate-700">
          <strong>Telefon:</strong> {meta?.wa_id ? <a className="underline" href={`tel:+${meta.wa_id}`}>{formatPhone(meta.wa_id)}</a> : '-'}
        </p>
        <p className="text-slate-700">
          <strong>Yetkili:</strong> {seller?.contact_name || seller?.profile_name || '-'} · <strong>Firma:</strong>{' '}
          {seller?.company_name || 'Firması yok'}
        </p>
        <p className="text-slate-700">
          <strong>Yayınlanacağı hesap:</strong> {listing.company?.name}
          {listing.company?.is_platform ? ' (platform hesabı – talepler size düşer)' : ' (numarası eşleşen kayıtlı firma)'}
        </p>
        {meta?.wa_id && (
          <Link href={`/admin/whatsapp/konusma/${meta.wa_id}`} className="inline-flex items-center gap-1 text-orange-700 font-semibold">
            <MessageCircle className="w-4 h-4" /> Konuşma geçmişi
          </Link>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
        <h2 className="font-semibold text-navy-900">İlan bilgileri</h2>
        <label className="block">
          <span className="text-sm text-slate-700">Başlık</span>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </label>
        <label className="block">
          <span className="text-sm text-slate-700">Açıklama</span>
          <textarea className={`${inputCls} min-h-[120px]`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm text-slate-700">Kategori</span>
            <select className={inputCls} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {parents.map((p) => (
                <optgroup key={p.id} label={p.name}>
                  {cats
                    .filter((c) => c.parent_id === p.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm text-slate-700">İlan tipi</span>
            <select className={inputCls} value={listingType} onChange={(e) => setListingType(e.target.value as 'sale' | 'rental')}>
              <option value="sale">Satılık</option>
              <option value="rental">Kiralık</option>
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={quote} onChange={(e) => setQuote(e.target.checked)} className="w-5 h-5" />
          <span className="text-slate-700">Fiyat yok, teklif alınır</span>
        </label>
        {!quote &&
          (listingType === 'sale' ? (
            <label className="block">
              <span className="text-sm text-slate-700">
                Satış fiyatı (TL){listing.pricing_type === 'unit_rate' && listing.price_unit ? ` / ${listing.price_unit}` : ''}
              </span>
              <input className={inputCls} inputMode="decimal" value={priceSale} onChange={(e) => setPriceSale(e.target.value)} />
            </label>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              {(
                [
                  ['Günlük (TL)', priceDaily, setPriceDaily],
                  ['Haftalık (TL)', priceWeekly, setPriceWeekly],
                  ['Aylık (TL)', priceMonthly, setPriceMonthly],
                ] as [string, string, (v: string) => void][]
              ).map(([label, v, set]) => (
                <label key={label} className="block">
                  <span className="text-sm text-slate-700">{label}</span>
                  <input className={inputCls} inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} />
                </label>
              ))}
            </div>
          ))}
      </section>

      <section className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
        <h2 className="font-semibold text-navy-900">Fotoğraflar ({images.length})</h2>
        {images.length === 0 && <p className="text-slate-600">Fotoğraf yok.</p>}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {images.map((src) => (
            <div key={src} className="relative group">
              <a href={src} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="w-full h-32 object-cover rounded border border-slate-200" />
              </a>
              <button
                onClick={() => setImages(images.filter((x) => x !== src))}
                className="absolute top-1 right-1 bg-white/90 border border-slate-300 rounded p-1.5"
                aria-label="Fotoğrafı kaldır"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button onClick={onSave} disabled={busy} className="btn-secondary">
          Kaydet
        </button>
        {listing.status !== 'active' && (
          <button onClick={onApprove} disabled={busy} className="btn-primary">
            <CheckCircle2 className="w-5 h-5" /> Onayla ve yayınla
          </button>
        )}
      </div>

      {listing.status !== 'rejected' && (
        <section className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
          <h2 className="font-semibold text-navy-900">Reddet</h2>
          <input
            className={inputCls}
            placeholder="Ret nedeni (isteğe bağlı, kayıtlara işlenir)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <button onClick={onReject} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border-2 border-red-300 text-red-700 font-semibold hover:bg-red-50">
            <XCircle className="w-5 h-5" /> Reddet
          </button>
        </section>
      )}
    </div>
  );
}
