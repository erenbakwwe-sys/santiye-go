'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, AlertTriangle, Info } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatPhone, formatWhen as when } from '@/lib/whatsapp/format';

type DraftRow = {
  id: string;
  title: string;
  status: string;
  listing_type: string;
  created_at: string;
  images: string[] | null;
  category: { name: string } | null;
  city: { name: string } | null;
  district: { name: string } | null;
  meta: { wa_id: string; flags: Record<string, boolean> | null } | null;
};

type SessionRow = {
  wa_id: string;
  state: string;
  profile_name: string | null;
  handed_off: boolean;
  handoff_reason: string | null;
  handed_off_at: string | null;
  last_message_at: string | null;
  data: { handoff_note?: string } | null;
};

const STATUS_LABEL: Record<string, string> = {
  pending_approval: 'Onay bekliyor',
  active: 'Yayında',
  rejected: 'Reddedildi',
  inactive: 'Yayında değil',
  deleted: 'Silindi',
};

const STATE_LABEL: Record<string, string> = {
  greeting: 'Karşılama',
  info: 'Soru bekleniyor',
  category_group: 'Kategori',
  category: 'Alt kategori',
  listing_type: 'İlan tipi',
  details: 'Detaylar',
  photos: 'Fotoğraflar',
  company_name: 'Firma adı',
  contact_name: 'Yetkili adı',
  summary: 'Özet / onay',
  edit_select: 'Düzenleme',
  completed: 'Tamamlandı',
  handed_off: 'Yetkiliye aktarıldı',
  closed: 'Kapatıldı',
};

const REASON_LABEL: Record<string, string> = {
  kullanici_istegi: 'Yetkili istedi',
  soru: 'Bot cevaplayamadı',
};

type Tab = 'drafts' | 'handoff' | 'all';

/**
 * WhatsApp ilan botu yönetimi: bottan gelen ilan taslakları (onay bekleyen ilanlar),
 * yetkiliye aktarılan konuşmalar ve tüm konuşmalar.
 */
export default function AdminWhatsappPage() {
  const supabase = createClient();
  const [tab, setTab] = useState<Tab>('drafts');
  const [statusFilter, setStatusFilter] = useState('pending_approval');
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [handoffCount, setHandoffCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { count } = await supabase
        .from('whatsapp_sessions')
        .select('wa_id', { count: 'exact', head: true })
        .eq('handed_off', true);
      setHandoffCount(count ?? 0);

      if (tab === 'drafts') {
        let q = supabase
          .from('listings')
          .select(
            'id, title, status, listing_type, created_at, images, category:categories(name), city:cities(name), district:districts(name), meta:whatsapp_listing_meta(wa_id, flags)'
          )
          .eq('source', 'whatsapp')
          .order('created_at', { ascending: false })
          .limit(200);
        if (statusFilter !== 'all') q = q.eq('status', statusFilter);
        const { data, error: e } = await q;
        if (e) throw e;
        setDrafts((data || []) as unknown as DraftRow[]);
      } else {
        let q = supabase
          .from('whatsapp_sessions')
          .select('wa_id, state, profile_name, handed_off, handoff_reason, handed_off_at, last_message_at, data')
          .order('last_message_at', { ascending: false, nullsFirst: false })
          .limit(200);
        if (tab === 'handoff') q = q.eq('handed_off', true);
        const { data, error: e } = await q;
        if (e) throw e;
        setSessions((data || []) as SessionRow[]);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message || e);
      setError(
        /whatsapp_|source/.test(msg)
          ? 'WhatsApp tabloları bulunamadı. supabase/migrations/47_whatsapp_listing_bot.sql dosyasını çalıştırın.'
          : `Veriler yüklenemedi: ${msg}`
      );
    } finally {
      setLoading(false);
    }
  }, [supabase, tab, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <MessageCircle className="w-7 h-7 text-orange-500 mt-1" />
        <div>
          <h1 className="text-2xl font-semibold text-navy-900">WhatsApp İlanları</h1>
          <p className="text-slate-600 mt-1">
            Tedarikçilerin WhatsApp asistanıyla verdiği ilanlar burada onay bekler. Onayladığınızda ilan sitedeki normal
            yayın akışına girer.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {(
          [
            ['drafts', 'İlan taslakları'],
            ['handoff', `Yetkiliye aktarılanlar${handoffCount ? ` (${handoffCount})` : ''}`],
            ['all', 'Tüm konuşmalar'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px ${
              tab === key ? 'border-orange-500 text-navy-900' : 'border-transparent text-slate-500 hover:text-navy-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-md px-4 py-3 flex gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" /> {error}
        </div>
      )}

      {tab === 'drafts' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <label htmlFor="wa-status" className="text-slate-600">
              Durum:
            </label>
            <select
              id="wa-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-md px-3 py-2 bg-white"
            >
              <option value="pending_approval">Onay bekleyenler</option>
              <option value="active">Yayında</option>
              <option value="rejected">Reddedilenler</option>
              <option value="all">Tümü</option>
            </select>
          </div>
          {loading ? (
            <p className="text-slate-500">Yükleniyor…</p>
          ) : drafts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-md p-6 text-slate-600 flex gap-2">
              <Info className="w-5 h-5 shrink-0 text-slate-400" /> Bu filtrede WhatsApp ilanı yok.
            </div>
          ) : (
            <ul className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
              {drafts.map((d) => {
                const meta = Array.isArray(d.meta) ? d.meta[0] : d.meta;
                const flags = meta?.flags || {};
                return (
                  <li key={d.id}>
                    <Link href={`/admin/whatsapp/ilan/${d.id}`} className="flex gap-4 p-4 hover:bg-slate-50">
                      <div className="w-20 h-16 bg-slate-100 rounded overflow-hidden shrink-0">
                        {d.images?.[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={d.images[0]} alt="" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-navy-900 truncate">{d.title}</div>
                        <div className="text-sm text-slate-600">
                          {d.category?.name} · {d.listing_type === 'sale' ? 'Satılık' : 'Kiralık'} · {d.city?.name}
                          {d.district?.name ? ` / ${d.district.name}` : ''}
                        </div>
                        <div className="text-sm text-slate-500 mt-0.5">
                          {meta?.wa_id ? formatPhone(meta.wa_id) : ''} · {when(d.created_at)}
                        </div>
                        {(flags.contact_removed || flags.district_guessed) && (
                          <div className="text-xs text-amber-700 mt-1">
                            {flags.contact_removed && 'Metinden iletişim bilgisi çıkarıldı. '}
                            {flags.district_guessed && 'İlçe tahmin edildi.'}
                          </div>
                        )}
                      </div>
                      <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 text-slate-700 h-fit">
                        {STATUS_LABEL[d.status] || d.status}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab !== 'drafts' &&
        (loading ? (
          <p className="text-slate-500">Yükleniyor…</p>
        ) : sessions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-md p-6 text-slate-600 flex gap-2">
            <Info className="w-5 h-5 shrink-0 text-slate-400" />
            {tab === 'handoff' ? 'Yetkili bekleyen konuşma yok.' : 'Henüz WhatsApp konuşması yok.'}
          </div>
        ) : (
          <ul className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
            {sessions.map((s) => (
              <li key={s.wa_id}>
                <Link href={`/admin/whatsapp/konusma/${s.wa_id}`} className="flex gap-4 p-4 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-navy-900">
                      {s.profile_name || 'İsimsiz'} <span className="font-normal text-slate-500">{formatPhone(s.wa_id)}</span>
                    </div>
                    {s.handed_off && (
                      <div className="text-sm text-orange-700">
                        {REASON_LABEL[s.handoff_reason || ''] || 'Aktarıldı'}
                        {s.data?.handoff_note ? `: “${s.data.handoff_note.slice(0, 140)}”` : ''}
                      </div>
                    )}
                    <div className="text-sm text-slate-500">Son mesaj: {when(s.last_message_at)}</div>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded h-fit ${
                      s.handed_off ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {STATE_LABEL[s.state] || s.state}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
