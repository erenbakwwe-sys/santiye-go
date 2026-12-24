'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronDown, ExternalLink, Info, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { SITE_URL } from '@/lib/seo/site';
import { shareLabel } from '@/lib/share/links';
import { conversionRate, sumStats, type ShareStatsRow } from '@/lib/share/stats';
import ShareListingButton from '@/components/share/ShareListingButton';

const RANGES = [
  { days: 7, label: 'Son 7 gün' },
  { days: 30, label: 'Son 30 gün' },
  { days: 90, label: 'Son 90 gün' },
  { days: 0, label: 'Tümü' },
];

const n = (v: number) => v.toLocaleString('tr-TR');

export default function ShareStatsPage() {
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState<ShareStatsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: err } = await createClient().rpc('admin_listing_share_stats', { p_days: days });
    if (err) setError('İstatistikler alınamadı. Veritabanı güncellemesinin (54) uygulandığından emin olun ve tekrar deneyin.');
    setRows((data as ShareStatsRow[] | null) ?? []);
    setLoading(false);
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const total = useMemo(() => sumStats(rows), [rows]);
  const conv = (r: Parameters<typeof conversionRate>[0]) => {
    const c = conversionRate(r);
    return c === null ? '–' : `%${c.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
  };

  const cards: [string, string, string?][] = [
    ['Görsel indirme', n(total.image_downloads)],
    ['Paylaşım düğmesi', n(total.share_clicks), 'Düğmeye basma sayısı'],
    ['Bağlantı ziyareti', n(total.visits)],
    ['Tekil ziyaretçi', n(total.unique_visitors), 'Gün bazında tekil'],
    ['Teklif + rezervasyon', n(total.share_quotes + total.share_bookings), 'Paylaşımdan gelen'],
    ['Dönüşüm', conv(total), 'Talep / tekil ziyaretçi'],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Paylaşım İstatistikleri</h1>
          <p className="text-slate-600">İlanların sosyal medyada paylaşılmasından gelen ilgi.</p>
        </div>
        <div className="flex flex-wrap gap-1 p-1 bg-white border border-slate-200 rounded-md" role="group" aria-label="Zaman aralığı">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              aria-pressed={days === r.days}
              onClick={() => setDays(r.days)}
              className={`px-3 min-h-[40px] rounded text-sm font-semibold ${days === r.days ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 flex gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" /> {error}
        </div>
      )}

      <dl className="grid grid-cols-2 lg:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        {cards.map(([label, value, hint]) => (
          <div key={label} className="bg-white p-4 flex flex-col">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="text-2xl font-bold text-navy-900 tabular">{loading ? '…' : value}</dd>
            {hint && <dd className="text-xs text-slate-500">{hint}</dd>}
          </div>
        ))}
      </dl>

      <div className="flex gap-2 p-4 rounded-md bg-white border border-slate-200 text-sm text-slate-700">
        <Info className="w-5 h-5 shrink-0 text-navy-700" />
        <p>
          Instagram ve WhatsApp, bir hikâyenin gerçekten paylaşılıp paylaşılmadığını ve kaç kişinin gördüğünü sitelere
          bildirmez; bu yüzden burada yer almaz. Bir ziyaretçi farklı günlerde gelirse her gün için bir kez sayılır (IP
          adresi saklanmaz). Teklif ve rezervasyonlar, müşteri paylaşım bağlantısından gelip aynı sekmede talep
          gönderdiğinde paylaşıma yazılır; gerçek sayı biraz daha yüksek olabilir.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        {loading ? (
          <div className="p-10 flex justify-center text-slate-500"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : rows.length === 0 ? (
          !error && <p className="p-8 text-center text-slate-600">Henüz yayında ilan yok.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-4 py-3 font-semibold">İlan</th>
                <th className="px-3 py-3 font-semibold text-right hidden md:table-cell">İndirme</th>
                <th className="px-3 py-3 font-semibold text-right hidden md:table-cell">Paylaşım tıkı</th>
                <th className="px-3 py-3 font-semibold text-right">Ziyaret</th>
                <th className="px-3 py-3 font-semibold text-right hidden md:table-cell">Tekil</th>
                <th className="px-3 py-3 font-semibold text-right">Talep</th>
                <th className="px-3 py-3 font-semibold text-right hidden sm:table-cell">Dönüşüm</th>
                <th className="px-2 py-3"><span className="sr-only">Ayrıntı</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <Fragment key={r.listing_id}>
                  <tr>
                    <td className="px-4 py-3 min-w-[180px]">
                      <div className="font-semibold text-navy-900">{r.title}</div>
                      <div className="text-slate-600">
                        {r.company_name}
                        {r.status !== 'active' && ' · yayında değil'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular hidden md:table-cell">{n(r.image_downloads)}</td>
                    <td className="px-3 py-3 text-right tabular hidden md:table-cell">{n(r.share_clicks)}</td>
                    <td className="px-3 py-3 text-right tabular">{n(r.visits)}</td>
                    <td className="px-3 py-3 text-right tabular hidden md:table-cell">{n(r.unique_visitors)}</td>
                    <td className="px-3 py-3 text-right tabular">{n(r.share_quotes + r.share_bookings)}</td>
                    <td className="px-3 py-3 text-right tabular hidden sm:table-cell">{conv(r)}</td>
                    <td className="px-2 py-3">
                      <button
                        type="button"
                        aria-expanded={open === r.listing_id}
                        aria-label={`${r.title} ayrıntıları`}
                        onClick={() => setOpen(open === r.listing_id ? null : r.listing_id)}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-md hover:bg-slate-100"
                      >
                        <ChevronDown className={`w-5 h-5 transition-transform ${open === r.listing_id ? 'rotate-180' : ''}`} />
                      </button>
                    </td>
                  </tr>
                  {open === r.listing_id && (
                    <tr className="bg-slate-50">
                      <td colSpan={8} className="px-4 py-4">
                        <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3">
                          {(
                            [
                              ['Reklam görseli indirme', n(r.image_downloads)],
                              ['Paylaşım düğmesi tıklaması', n(r.share_clicks)],
                              ['Bağlantı / metin kopyalama', n(r.copies)],
                              ['Bağlantı ziyareti', n(r.visits)],
                              ['Tekil ziyaretçi', n(r.unique_visitors)],
                              ['QR kodla gelen kişi', n(r.qr_visitors)],
                              ['Instagram ziyareti', n(r.instagram_visits)],
                              ['WhatsApp ziyareti', n(r.whatsapp_visits)],
                              ['Diğer ziyaret (QR dahil)', n(r.other_visits)],
                              ['Paylaşımdan teklif talebi', n(r.share_quotes)],
                              ['Paylaşımdan rezervasyon', n(r.share_bookings)],
                              ['Dönüşüm oranı', conv(r)],
                              ['Tüm teklif talepleri', n(r.total_quotes)],
                              ['Tüm rezervasyonlar', n(r.total_bookings)],
                            ] as const
                          ).map(([k, v]) => (
                            <div key={k}>
                              <dt className="text-slate-600">{k}</dt>
                              <dd className="font-semibold text-navy-900 tabular">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        <div className="flex flex-wrap items-center gap-3 mt-4">
                          {r.status === 'active' && <ShareListingButton listingId={r.listing_id} className="btn-secondary !min-h-0 !py-2 !px-3 text-sm" />}
                          <Link href={`/ilan/${r.slug}`} className="inline-flex items-center gap-1.5 text-navy-900 underline underline-offset-2">
                            {r.code ? shareLabel(SITE_URL, r.code) : 'İlana git'} <ExternalLink className="w-4 h-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
