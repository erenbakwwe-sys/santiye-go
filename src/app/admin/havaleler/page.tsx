'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, X, Search, Phone } from 'lucide-react';
import {
  listBankTransfersForAdmin,
  reviewBankTransfer,
  type AdminBankTransfer,
} from '@/lib/services/bank-transfer-service';
import {
  BANK_TRANSFER_ACCOUNT,
  BANK_TRANSFER_STATUS_LABEL,
  formatKurus,
  type BankTransferStatus,
} from '@/lib/bank-transfer';

type Tab = 'pending' | 'awaiting_payment' | 'done';

const TAB_STATUSES: Record<Tab, BankTransferStatus[]> = {
  pending: ['pending'],
  awaiting_payment: ['awaiting_payment'],
  done: ['approved', 'rejected'],
};

const TAB_LABEL: Record<Tab, string> = {
  pending: 'Onay bekleyenler',
  awaiting_payment: 'Ödeme bildirilmemiş kodlar',
  done: 'Sonuçlananlar',
};

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * Havale / EFT ödeme bildirimleri. Liste doğrudan veritabanından gelir (bank_transfer_requests).
 * Onay ve red veritabanı fonksiyonuyla yapılır; paket veya kredi yalnızca burada açılır.
 */
export default function AdminBankTransfersPage() {
  const [tab, setTab] = useState<Tab>('pending');
  const [rows, setRows] = useState<AdminBankTransfer[]>([]);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [res, pend] = await Promise.all([
      listBankTransfersForAdmin(TAB_STATUSES[tab]),
      tab === 'pending' ? Promise.resolve(null) : listBankTransfersForAdmin(['pending']),
    ]);
    setRows(res.data);
    setPendingCount(tab === 'pending' ? res.data.length : pend?.data.length ?? null);
    if (res.error) setError(res.error);
    setLoading(false);
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleUpperCase('tr-TR');
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.reference_code.toLocaleUpperCase('tr-TR').includes(q) ||
        (r.company?.name || '').toLocaleUpperCase('tr-TR').includes(q)
    );
  }, [rows, query]);

  const approve = async (r: AdminBankTransfer) => {
    const ok = window.confirm(
      `${r.reference_code} kodlu ${formatKurus(r.amount_kurus)} ödeme hesabınıza geçti mi?\n\n` +
        `Onaylarsanız ${r.company?.name || 'firma'} için "${r.item_name}" hemen açılır.`
    );
    if (!ok) return;
    setBusyId(r.id);
    const res = await reviewBankTransfer(r.id, true);
    setBusyId(null);
    if (!res.success) {
      alert(res.error);
      return;
    }
    setMessage(`${r.reference_code} onaylandı: ${r.item_name} açıldı.`);
    setTimeout(() => setMessage(''), 5000);
    load();
  };

  const reject = async (r: AdminBankTransfer) => {
    const note = window.prompt(
      `${r.reference_code} kodlu bildirimi reddediyorsunuz. Firmaya iletilecek kısa bir not yazın (isteğe bağlı):`,
      'Ödeme hesabımızda görülmedi.'
    );
    if (note === null) return;
    setBusyId(r.id);
    const res = await reviewBankTransfer(r.id, false, note);
    setBusyId(null);
    if (!res.success) {
      alert(res.error);
      return;
    }
    setMessage(`${r.reference_code} reddedildi.`);
    setTimeout(() => setMessage(''), 5000);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy-900">Havale / EFT ödemeleri</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Firmaların &quot;Ödemeyi yaptım&quot; dediği bildirimler. {BANK_TRANSFER_ACCOUNT.recipient} hesabına (
          {BANK_TRANSFER_ACCOUNT.iban}) gelen havalede <strong>tutarı</strong> ve açıklamadaki <strong>kodu</strong>{' '}
          kontrol edin. Para hesaba geçtiyse <strong>Onayla</strong>&apos;ya basın: paket veya kredi o anda açılır.
          Onaylamadığınız hiçbir paket açılmaz.
        </p>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TAB_LABEL) as Tab[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-md border text-sm font-medium transition-colors ${
                tab === key
                  ? 'bg-navy-900 border-navy-900 text-white'
                  : 'bg-white border-slate-300 text-navy-900 hover:border-slate-500'
              }`}
            >
              {TAB_LABEL[key]}
              {key === 'pending' && pendingCount !== null ? ` (${pendingCount})` : ''}
            </button>
          ))}
        </div>
        <label className="relative block lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kod veya firma ara (ör. SG-12345)"
            className="w-full pl-9 pr-3 py-2 rounded-md border border-slate-300 text-sm bg-white"
          />
        </label>
      </div>

      {tab === 'awaiting_payment' && (
        <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
          Bu kodlar firmaya gösterildi ama firma henüz &quot;Ödemeyi yaptım&quot; demedi. Hesabınıza bu kodla para geldiyse
          buradan da onaylayabilirsiniz.
        </p>
      )}

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md text-sm">{message}</div>}
      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}

      {loading ? (
        <div className="p-8 text-center text-slate-500 bg-white border border-slate-200 rounded-md">Yükleniyor…</div>
      ) : visible.length === 0 ? (
        <div className="p-8 text-center text-slate-600 bg-white border border-slate-200 rounded-md">
          Bu listede ödeme bildirimi yok.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Firma</th>
                <th className="px-4 py-3">Paket</th>
                <th className="px-4 py-3 text-right">Tutar</th>
                <th className="px-4 py-3">Kod</th>
                <th className="px-4 py-3">Tarih</th>
                <th className="px-4 py-3 text-right">{tab === 'done' ? 'Sonuç' : 'İşlem'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3">
                    <div className="font-medium text-navy-900">{r.company?.name || 'Firma'}</div>
                    {r.company?.phone && (
                      <a
                        href={`tel:${r.company.phone.replace(/\s/g, '')}`}
                        className="text-xs text-slate-500 inline-flex items-center gap-1 hover:underline"
                      >
                        <Phone className="w-3 h-3" />
                        {r.company.phone}
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3 text-navy-900">
                    {r.item_name}
                    <div className="text-xs text-slate-500">{r.kind === 'plan' ? 'Üyelik paketi' : 'Teklif kredisi'}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-navy-900 whitespace-nowrap">
                    {formatKurus(r.amount_kurus)}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-orange-700 whitespace-nowrap">{r.reference_code}</td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {fmtDate(r.paid_marked_at || r.created_at)}
                    {r.paid_marked_at && <div className="text-xs text-slate-400">ödeme bildirimi</div>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {tab === 'done' ? (
                      <div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-sm text-xs font-medium ${
                            r.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {BANK_TRANSFER_STATUS_LABEL[r.status]}
                        </span>
                        <div className="text-xs text-slate-400 mt-1">{fmtDate(r.reviewed_at)}</div>
                        {r.admin_note && <div className="text-xs text-slate-500 mt-0.5 max-w-[16rem] ml-auto">{r.admin_note}</div>}
                      </div>
                    ) : (
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => approve(r)}
                          className="px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-4 h-4" />
                          Onayla
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => reject(r)}
                          className="px-3 py-2 rounded-md border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-medium inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <X className="w-4 h-4" />
                          Reddet
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
