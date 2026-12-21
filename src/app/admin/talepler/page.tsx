'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Phone, MessageCircle, AlertTriangle, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { convertRequestToExpress } from '@/lib/services/quote-service';
import {
  canConvertToExpress,
  expressGrossProfit,
  parseTryAmount,
  EXPRESS_STATUSES,
  EXPRESS_STATUS_LABEL,
  type ExpressJobStatus,
} from '@/lib/express';

type Row = {
  id: string;
  title: string;
  description: string;
  status: string;
  quantity: number | null;
  start_date: string;
  created_at: string;
  buyer_id: string;
  need_operator: boolean | null;
  need_fuel: boolean | null;
  need_transport: boolean | null;
  address_detail: string | null;
  fulfillment: 'standard' | 'express' | null;
  express_converted_at: string | null;
  request_type: string | null;
  listing_id: string | null;
  category_id: string | null;
  expires_at: string | null;
  category: { name: string } | null;
  city: { name: string } | null;
  district: { name: string } | null;
};

type ExpressJob = {
  request_id: string;
  status: ExpressJobStatus;
  source: 'form' | 'converted';
  note: string | null;
  cost_total: number | null;
  sale_total: number | null;
  updated_at: string;
};

type QuoteCompany = { request_id: string; company: { is_platform: boolean | null } | null };

type Enriched = Row & {
  buyerName: string;
  buyerPhone: string;
  recipientNames: string[];
  onlyPlatform: boolean;
  quoteCount: number;
  quotes: QuoteCompany[];
  job: ExpressJob | null;
};

const isExpressRow = (r: Row) => r.fulfillment === 'express';
const OPEN_STATUSES = ['sent', 'quotes_received'];
const isOpenExpress = (r: Enriched) =>
  isExpressRow(r) && r.job?.status !== 'won' && r.job?.status !== 'lost' && r.status !== 'expired';

const STATUS_LABEL: Record<string, string> = {
  sent: 'Teklif bekliyor',
  quotes_received: 'Teklif geldi',
  accepted: 'Anlaşıldı',
  rejected: 'İptal edildi',
  expired: 'Süresi doldu',
  draft: 'Taslak',
};

type Filter = 'express' | 'unmatched' | 'waiting' | 'all';

function waNumber(raw: string) {
  const d = raw.replace(/\D/g, '');
  if (d.startsWith('90')) return d;
  if (d.startsWith('0')) return `9${d}`;
  return `90${d}`;
}

/**
 * Tüm teklif talepleri. Bölgede uygun firma bulunamayan talepler otomatik olarak
 * "ŞantiyeGO Tedarik" platform hesabına düşer; burada müşteriyi arayıp tedarikçi bulursunuz.
 */
export default function AdminQuoteRequestsPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<Enriched[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('express');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: qErr } = await supabase
        .from('quote_requests')
        .select(
          'id, title, description, status, quantity, start_date, created_at, buyer_id, need_operator, need_fuel, need_transport, address_detail, fulfillment, express_converted_at, request_type, listing_id, category_id, expires_at, category:categories(name), city:cities(name), district:districts(name)'
        )
        .order('created_at', { ascending: false })
        .limit(300);
      if (qErr) throw qErr;
      const reqs = (data as unknown as Row[]) || [];
      const ids = reqs.map((r) => r.id);
      const buyerIds = Array.from(new Set(reqs.map((r) => r.buyer_id)));

      const [recRes, quoteRes, profRes, jobRes] = await Promise.all([
        ids.length
          ? supabase
              .from('quote_request_recipients')
              .select('request_id, company:companies(name, is_platform)')
              .in('request_id', ids)
          : Promise.resolve({ data: [] as unknown[] }),
        ids.length
          ? supabase.from('quotes').select('request_id, company:companies(is_platform)').in('request_id', ids)
          : Promise.resolve({ data: [] as unknown[] }),
        buyerIds.length
          ? supabase.from('profiles').select('id, full_name, phone').in('id', buyerIds)
          : Promise.resolve({ data: [] as unknown[] }),
        ids.length
          ? supabase
              .from('express_jobs')
              .select('request_id, status, source, note, cost_total, sale_total, updated_at')
              .in('request_id', ids)
          : Promise.resolve({ data: [] as unknown[] }),
      ]);

      const recipients = new Map<string, { name: string; is_platform: boolean }[]>();
      for (const r of (recRes.data || []) as { request_id: string; company: { name: string; is_platform: boolean } | null }[]) {
        const list = recipients.get(r.request_id) || [];
        if (r.company) list.push(r.company);
        recipients.set(r.request_id, list);
      }
      const quotesByRequest = new Map<string, QuoteCompany[]>();
      for (const q of (quoteRes.data || []) as unknown as QuoteCompany[]) {
        const list = quotesByRequest.get(q.request_id) || [];
        list.push(q);
        quotesByRequest.set(q.request_id, list);
      }
      const jobs = new Map<string, ExpressJob>();
      for (const j of (jobRes.data || []) as ExpressJob[]) jobs.set(j.request_id, j);
      const profiles = new Map<string, { full_name: string | null; phone: string | null }>();
      for (const p of (profRes.data || []) as { id: string; full_name: string | null; phone: string | null }[]) {
        profiles.set(p.id, p);
      }

      setRows(
        reqs.map((r) => {
          const recs = recipients.get(r.id) || [];
          return {
            ...r,
            buyerName: profiles.get(r.buyer_id)?.full_name || 'Alıcı',
            buyerPhone: profiles.get(r.buyer_id)?.phone || '',
            recipientNames: recs.filter((c) => !c.is_platform).map((c) => c.name),
            onlyPlatform: recs.length === 0 || recs.every((c) => c.is_platform),
            quoteCount: (quotesByRequest.get(r.id) || []).length,
            quotes: quotesByRequest.get(r.id) || [],
            job: jobs.get(r.id) || null,
          };
        })
      );
    } catch {
      setError('Talepler yüklenemedi. Yönetici olarak giriş yaptığınızdan emin olun.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const lists = useMemo(() => {
    const standard = rows.filter((r) => !isExpressRow(r));
    return {
      // Açık Express işleri üstte, kapananlar (alındı/kaybedildi) altta
      express: rows
        .filter(isExpressRow)
        .sort((a, b) => Number(isOpenExpress(b)) - Number(isOpenExpress(a))),
      unmatched: standard.filter((r) => r.onlyPlatform && OPEN_STATUSES.includes(r.status)),
      waiting: standard.filter((r) => r.quoteCount === 0 && r.status === 'sent'),
      all: rows,
    };
  }, [rows]);

  const visible = lists[filter];
  const counts = {
    express: rows.filter(isOpenExpress).length,
    unmatched: lists.unmatched.length,
    waiting: lists.waiting.length,
    all: rows.length,
  };

  const tabs: [Filter, string][] = [
    ['express', 'ŞantiyeGO Express (açık)'],
    ['unmatched', 'Firma bulunamayanlar'],
    ['waiting', 'Hiç teklif almayanlar'],
    ['all', 'Tümü'],
  ];

  const [convertingId, setConvertingId] = useState<string | null>(null);
  const handleConvert = async (r: Enriched) => {
    const ok = window.confirm(
      `"${r.title}" talebi Express'e çevrilecek ve firmalardan geri çekilecek.\n\n` +
        'Müşteri telefonda Express\'e (ŞantiyeGO hizmet bedeli dahil fiyat) onay verdi mi?'
    );
    if (!ok) return;
    setConvertingId(r.id);
    const res = await convertRequestToExpress(r.id);
    setConvertingId(null);
    if (!res.success) {
      alert(res.error || "Talep Express'e çevrilemedi.");
      return;
    }
    setFilter('express');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy-900">Teklif talepleri</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          <strong>Express</strong> talepler hiçbir firmaya gitmez, yalnızca size düşer: müşteriyi arayın, makineyi bulun,
          aşağıya tedarikçi maliyetini ve satış fiyatını yazın. <strong>Standart</strong> talepler bölgedeki firmalara
          gider; firma bulunamazsa ŞantiyeGO Tedarik hesabına düşer. Her iki durumda da müşteriye fiyatı{' '}
          <Link href="/firma-paneli/talepler" className="underline font-medium">
            platform hesabının talepler sayfasından
          </Link>{' '}
          teklif olarak verin.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-4 py-2 rounded-md border text-sm font-medium transition-colors ${
              filter === key
                ? 'bg-navy-900 border-navy-900 text-white'
                : 'bg-white border-slate-300 text-navy-900 hover:border-slate-500'
            }`}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}

      {loading ? (
        <div className="p-8 text-center text-slate-500 bg-white border border-slate-200 rounded-md">Yükleniyor…</div>
      ) : visible.length === 0 ? (
        <div className="p-8 text-center text-slate-600 bg-white border border-slate-200 rounded-md">
          Bu listede talep yok.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div key={r.id} className="bg-white border border-slate-200 rounded-md p-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-navy-900">{r.title}</h2>
                    {isExpressRow(r) && (
                      <span className="px-2 py-0.5 rounded-sm bg-orange-500 text-white text-xs font-medium inline-flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5" />
                        Express{r.job?.source === 'converted' || r.express_converted_at ? ' (sonradan devredildi)' : ''}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-sm bg-slate-100 text-slate-700 text-xs font-medium">
                      {STATUS_LABEL[r.status] || r.status}
                    </span>
                    {!isExpressRow(r) && r.onlyPlatform && (
                      <span className="px-2 py-0.5 rounded-sm bg-amber-100 text-amber-900 text-xs font-medium inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Bölgede firma yok
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-1">
                    {[r.category?.name, [r.city?.name, r.district?.name].filter(Boolean).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                    {' · '}Başlangıç: {new Date(r.start_date).toLocaleDateString('tr-TR')}
                    {r.quantity ? ` · Miktar: ${r.quantity}` : ''}
                  </p>
                  <p className="text-sm text-slate-800 mt-2 whitespace-pre-line line-clamp-4">{r.description}</p>
                  {(r.need_operator || r.need_fuel || r.need_transport) && (
                    <p className="text-sm text-slate-600 mt-1.5">
                      Fiyata dahil olsun:{' '}
                      {[r.need_operator && 'operatör', r.need_fuel && 'yakıt', r.need_transport && 'nakliye']
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    {new Date(r.created_at).toLocaleString('tr-TR')} ·{' '}
                    {isExpressRow(r)
                      ? 'Firmalara gönderilmedi (Express)'
                      : r.recipientNames.length > 0
                      ? `İletilen firmalar: ${r.recipientNames.join(', ')}`
                      : 'Hiçbir firmaya iletilemedi'}{' '}
                    · {r.quoteCount} teklif
                  </p>

                  {isExpressRow(r) && <ExpressJobEditor requestId={r.id} job={r.job} onSaved={load} />}

                  {!isExpressRow(r) && canConvertToExpress(r, r.quotes) && (
                    <button
                      type="button"
                      onClick={() => handleConvert(r)}
                      disabled={convertingId === r.id}
                      className="mt-3 px-3 py-2 rounded-md border border-orange-300 bg-orange-50 text-orange-900 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-orange-100 disabled:opacity-50"
                    >
                      <Zap className="w-4 h-4" />
                      {convertingId === r.id ? 'Çevriliyor…' : "Express'e çevir"}
                    </button>
                  )}
                </div>

                <div className="shrink-0 lg:w-64 bg-slate-50 border border-slate-200 rounded-md p-4">
                  <div className="text-xs text-slate-500">Müşteri</div>
                  <div className="font-medium text-navy-900">{r.buyerName}</div>
                  {r.buyerPhone ? (
                    <div className="mt-3 flex flex-col gap-2">
                      <a href={`tel:${r.buyerPhone.replace(/\s/g, '')}`} className="btn-primary !min-h-[42px] text-sm">
                        <Phone className="w-4 h-4" />
                        {r.buyerPhone}
                      </a>
                      <a
                        href={`https://wa.me/${waNumber(r.buyerPhone)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary !min-h-[42px] text-sm"
                      >
                        <MessageCircle className="w-4 h-4" />
                        WhatsApp
                      </a>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 mt-2">Telefon numarası yok.</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Express iş takibi: durum, not, tedarikçi maliyeti, satış fiyatı ve brüt kâr. Yalnızca yönetici görür. */
function ExpressJobEditor({
  requestId,
  job,
  onSaved,
}: {
  requestId: string;
  job: ExpressJob | null;
  onSaved: () => void;
}) {
  const supabase = createClient();
  const [status, setStatus] = useState<ExpressJobStatus>(job?.status ?? 'new');
  const [note, setNote] = useState(job?.note ?? '');
  const [cost, setCost] = useState(job?.cost_total != null ? String(job.cost_total) : '');
  const [sale, setSale] = useState(job?.sale_total != null ? String(job.sale_total) : '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const costN = parseTryAmount(cost);
  const saleN = parseTryAmount(sale);
  const invalid = Number.isNaN(costN) || Number.isNaN(saleN);
  const profit = invalid ? null : expressGrossProfit(saleN, costN);

  const save = async () => {
    if (invalid) {
      setMsg('Tutarları yalnızca rakamla yazın (ör. 45000).');
      return;
    }
    setSaving(true);
    setMsg('');
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from('express_jobs').upsert(
      {
        request_id: requestId,
        status,
        note: note.trim() || null,
        cost_total: costN,
        sale_total: saleN,
        updated_by: auth.user?.id ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'request_id' }
    );
    setSaving(false);
    if (error) {
      setMsg('Kaydedilemedi. Yönetici olarak giriş yaptığınızdan emin olun.');
      return;
    }
    setMsg('Kaydedildi.');
    onSaved();
  };

  const fmt = (n: number) => `${n.toLocaleString('tr-TR')} ₺`;

  return (
    <div className="mt-3 p-4 rounded-md border border-orange-200 bg-orange-50/60 space-y-3">
      <div className="text-xs font-semibold text-orange-900">Express iş takibi (yalnızca yönetici görür)</div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="text-xs text-slate-700">
          Durum
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ExpressJobStatus)}
            className="mt-1 w-full px-2.5 py-2 rounded-md border border-slate-300 text-sm bg-white"
          >
            {EXPRESS_STATUSES.map((s) => (
              <option key={s} value={s}>
                {EXPRESS_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-700">
          Tedarikçi maliyeti (₺, KDV hariç)
          <input
            inputMode="decimal"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="ör. 40000"
            className="mt-1 w-full px-2.5 py-2 rounded-md border border-slate-300 text-sm bg-white"
          />
        </label>
        <label className="text-xs text-slate-700">
          Müşteriye satış fiyatı (₺, KDV hariç)
          <input
            inputMode="decimal"
            value={sale}
            onChange={(e) => setSale(e.target.value)}
            placeholder="ör. 46000"
            className="mt-1 w-full px-2.5 py-2 rounded-md border border-slate-300 text-sm bg-white"
          />
        </label>
      </div>
      <label className="block text-xs text-slate-700">
        Not (kiminle konuşuldu, hangi makine, avans, sözleşme…)
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full px-2.5 py-2 rounded-md border border-slate-300 text-sm bg-white"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="px-4 py-2 rounded-md bg-navy-900 text-white text-sm font-medium disabled:opacity-50"
        >
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
        {profit != null && (
          <span className={`text-sm font-semibold ${profit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            Brüt kâr: {fmt(profit)}
            {saleN ? ` (%${Math.round((profit / saleN) * 100)})` : ''}
          </span>
        )}
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
    </div>
  );
}
