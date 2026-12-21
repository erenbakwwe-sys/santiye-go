'use client';

import { useCallback, useEffect, useState } from 'react';
import { Award, Search, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { FOUNDER_DISCOUNT_PERCENT, FOUNDER_LOCK_MONTHS, FOUNDER_SEATS, founderErrorMessage } from '@/lib/founder';

type MemberRow = {
  company_id: string;
  seat_no: number;
  discount_percent: number;
  price_locked_until: string;
  note: string | null;
  created_at: string;
  company: { name: string; phone: string | null } | null;
};

type CompanyHit = { id: string; name: string; phone: string | null };

/**
 * Kurucu üye programı: ilk 50 firma yıllık paketlerde %50 indirim alır, fiyatı 2 yıl sabit kalır.
 * Kurucu üyelik buradan verilir; ödeme sistemi kapalıyken de yer ayrılır.
 */
export default function FounderMembersPage() {
  const supabase = createClient();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CompanyHit[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('founder_members')
      .select('company_id, seat_no, discount_percent, price_locked_until, note, created_at, company:companies(name, phone)')
      .order('seat_no', { ascending: true });
    if (error) {
      setTableMissing(error.code === '42P01' || /founder_members/.test(error.message));
      setMembers([]);
    } else {
      setTableMissing(false);
      setMembers((data as unknown as MemberRow[]) ?? []);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const search = async () => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    const { data } = await supabase
      .from('companies')
      .select('id, name, phone')
      .ilike('name', `%${q.replace(/[%_]/g, '')}%`)
      .eq('is_demo', false)
      .eq('is_platform', false)
      .order('name')
      .limit(10);
    setHits((data as CompanyHit[]) ?? []);
  };

  const grant = async (company: CompanyHit) => {
    setBusy(true);
    setMessage(null);
    const { data, error } = await supabase.rpc('grant_founder_seat', {
      p_company_id: company.id,
      p_note: note || null,
    });
    setBusy(false);
    if (error) {
      setMessage({ text: founderErrorMessage(error.message), error: true });
      return;
    }
    setMessage({ text: `${company.name} kurucu üye oldu (No: ${data}).`, error: false });
    setHits([]);
    setQuery('');
    setNote('');
    load();
  };

  const revoke = async (row: MemberRow) => {
    const name = row.company?.name ?? 'Bu firma';
    if (!window.confirm(`${name} kurucu üyelikten çıkarılsın mı? Yeri boşalır.`)) return;
    setBusy(true);
    const { error } = await supabase.from('founder_members').delete().eq('company_id', row.company_id);
    setBusy(false);
    setMessage(
      error
        ? { text: 'Kurucu üyelik kaldırılamadı.', error: true }
        : { text: `${name} kurucu üyelikten çıkarıldı.`, error: false }
    );
    load();
  };

  const memberIds = new Set(members.map((m) => m.company_id));
  const remaining = Math.max(0, FOUNDER_SEATS - members.length);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <Award className="w-8 h-8 text-amber-500 shrink-0" aria-hidden />
        <div>
          <h1 className="text-2xl font-black text-navy-900">Kurucu Üyeler</h1>
          <p className="text-sm text-slate-600">
            İlk {FOUNDER_SEATS} firma yıllık paketleri %{FOUNDER_DISCOUNT_PERCENT} indirimli alır, fiyatı{' '}
            {FOUNDER_LOCK_MONTHS / 12} yıl sabit kalır. Ödeme sistemi kapalıyken de yer ayırabilirsiniz; indirim
            ödeme açıldığında yıllık fiyata otomatik uygulanır.
          </p>
        </div>
      </div>

      {tableMissing && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-sm text-amber-900">
          Kurucu üye tablosu bulunamadı. <code>supabase/migrations/49_founder_members.sql</code> dosyasını çalıştırın.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200">
          <div className="text-sm font-bold text-slate-500">Dolu yer</div>
          <div className="text-3xl font-black text-navy-900">
            {members.length} / {FOUNDER_SEATS}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-white border border-slate-200">
          <div className="text-sm font-bold text-slate-500">Kalan yer</div>
          <div className="text-3xl font-black text-amber-600">{remaining}</div>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
        <h2 className="text-lg font-extrabold text-navy-900">Kurucu üye ekle</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search()}
            placeholder="Firma adı yazın"
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-base"
          />
          <button type="button" onClick={search} className="btn-primary inline-flex items-center gap-2 justify-center">
            <Search className="w-4 h-4" /> Ara
          </button>
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Not (isteğe bağlı): kim görüştü, ne konuşuldu"
          className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
        />
        {hits.length > 0 && (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {hits.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 p-3">
                <div>
                  <div className="font-bold text-navy-900">{c.name}</div>
                  {c.phone && <div className="text-sm text-slate-500">{c.phone}</div>}
                </div>
                {memberIds.has(c.id) ? (
                  <span className="text-sm font-bold text-amber-700">Zaten kurucu üye</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy || remaining === 0}
                    onClick={() => grant(c)}
                    className="btn-primary disabled:opacity-40"
                  >
                    Kurucu üye yap
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {message && (
          <p className={`text-sm font-bold ${message.error ? 'text-red-700' : 'text-emerald-700'}`}>{message.text}</p>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="p-3">No</th>
              <th className="p-3">Firma</th>
              <th className="p-3">İndirim</th>
              <th className="p-3">Fiyat sabit</th>
              <th className="p-3">Not</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-4 text-slate-500">Yükleniyor…</td>
              </tr>
            ) : members.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4 text-slate-500">Henüz kurucu üye yok.</td>
              </tr>
            ) : (
              members.map((m) => (
                <tr key={m.company_id}>
                  <td className="p-3 font-black">{m.seat_no}</td>
                  <td className="p-3">
                    <div className="font-bold text-navy-900">{m.company?.name ?? '—'}</div>
                    {m.company?.phone && <div className="text-slate-500">{m.company.phone}</div>}
                  </td>
                  <td className="p-3">%{m.discount_percent}</td>
                  <td className="p-3">{new Date(m.price_locked_until).toLocaleDateString('tr-TR')} tarihine kadar</td>
                  <td className="p-3 text-slate-600">{m.note ?? ''}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => revoke(m)}
                      disabled={busy}
                      className="inline-flex items-center gap-1 text-red-700 font-bold"
                    >
                      <Trash2 className="w-4 h-4" /> Çıkar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
