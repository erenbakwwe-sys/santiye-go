'use client';

import { useEffect, useState } from 'react';
import { Landmark, Copy, Check, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  BANK_TRANSFER_ACCOUNT,
  ibanForCopy,
  formatKurus,
  type BankTransferKind,
  type BankTransferRequest,
} from '@/lib/bank-transfer';
import { startBankTransfer, markBankTransferPaid } from '@/lib/services/bank-transfer-service';

export type BankTransferSelection = {
  kind: BankTransferKind;
  planId?: string;
  billingCycle?: 'monthly' | 'yearly';
  creditPackageId?: string;
  /** Ekranda gösterilecek ad (sunucu yanıtı gelene kadar) */
  label: string;
};

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // aşağıdaki yönteme düş
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(value);
        setState(ok ? 'ok' : 'fail');
        setTimeout(() => setState('idle'), 2000);
      }}
      aria-label={label}
      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-black transition ${
        state === 'ok'
          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
          : 'border-slate-300 bg-white text-navy-900 hover:border-navy-900'
      }`}
    >
      {state === 'ok' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {state === 'ok' ? 'Kopyalandı' : state === 'fail' ? 'Kopyalanamadı' : 'Kopyala'}
    </button>
  );
}

/**
 * Havale / EFT ödeme kutusu. Seçim değişince sunucudan bu firmaya özel referans kodu ve tutar alınır.
 * "Ödemeyi yaptım" yalnızca talebi "Onay bekliyor" yapar; paket/kredi yönetici onayıyla açılır.
 */
export default function BankTransferBox({
  selection,
  onSubmitted,
}: {
  selection: BankTransferSelection | null;
  onSubmitted?: (req: BankTransferRequest) => void;
}) {
  const [req, setReq] = useState<BankTransferRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selKey = selection
    ? [selection.kind, selection.planId, selection.billingCycle, selection.creditPackageId].join('|')
    : '';

  useEffect(() => {
    let cancelled = false;
    setReq(null);
    setError('');
    if (!selection) return;
    setLoading(true);
    startBankTransfer(selection).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.success) setReq(res.data);
      else setError(res.error);
    });
    return () => {
      cancelled = true;
    };
    // selKey seçimi temsil eder
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey]);

  const handlePaid = async () => {
    if (!req) return;
    setSubmitting(true);
    setError('');
    const res = await markBankTransferPaid(req.id);
    setSubmitting(false);
    if (res.success) {
      setReq(res.data);
      onSubmitted?.(res.data);
    } else {
      setError(res.error);
    }
  };

  const pending = req?.status === 'pending';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
          <Landmark className="w-5 h-5 text-orange-600" />
        </span>
        <div>
          <h2 className="text-lg font-black text-navy-900">Havale / EFT ile ödeme</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {selection
              ? <>Seçilen: <strong className="text-navy-900">{req?.item_name || selection.label}</strong></>
              : 'Yukarıdan bir paket seçin; tutar ve açıklama kodu burada görünecek.'}
          </p>
        </div>
      </div>

      <dl className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-sm">
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50/60">
          <dt className="text-slate-500 font-bold text-xs w-24 shrink-0">Alıcı</dt>
          <dd className="flex-1 font-black text-navy-900">{BANK_TRANSFER_ACCOUNT.recipient}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <dt className="text-slate-500 font-bold text-xs w-24 shrink-0">IBAN</dt>
          <dd className="flex-1 font-black text-navy-900 tracking-wide break-all">{BANK_TRANSFER_ACCOUNT.iban}</dd>
          <CopyButton value={ibanForCopy(BANK_TRANSFER_ACCOUNT.iban)} label="IBAN'ı kopyala" />
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50/60">
          <dt className="text-slate-500 font-bold text-xs w-24 shrink-0">Tutar</dt>
          <dd className="flex-1 font-black text-navy-900 text-base">
            {req ? formatKurus(req.amount_kurus) : loading ? 'Hesaplanıyor…' : '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <dt className="text-slate-500 font-bold text-xs w-24 shrink-0">Açıklama</dt>
          <dd className="flex-1 font-black text-orange-600 text-base tracking-wider">
            {req ? req.reference_code : loading ? 'Hazırlanıyor…' : '—'}
          </dd>
          {req && <CopyButton value={req.reference_code} label="Açıklama kodunu kopyala" />}
        </div>
      </dl>

      {req && !pending && (
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Havale açıklamasına yalnızca <strong className="text-navy-900">{req.reference_code}</strong> kodunu yazın; ödemenizi
          bu kodla eşleştiriyoruz. Ödemeyi yaptıktan sonra aşağıdaki düğmeye basın. Paketiniz, ödeme hesabımıza geçtiği
          kontrol edilip onaylandığında açılır.
        </p>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs sm:text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {pending ? (
        <div className="p-4 bg-amber-50 border-2 border-amber-400 text-amber-900 rounded-xl flex items-start gap-3">
          <Clock className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <div className="font-black">Onay bekliyor</div>
            <p className="mt-0.5 leading-relaxed">
              Ödeme bildiriminiz alındı ({req?.reference_code}). Ödemeniz kontrol edilip onaylanınca paketiniz otomatik
              açılır ve size bildirim gelir.
            </p>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!req || submitting}
          onClick={handlePaid}
          className="w-full py-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-black text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-orange-500"
        >
          <CheckCircle2 className="w-5 h-5" />
          {submitting ? 'Gönderiliyor…' : 'Ödemeyi yaptım'}
        </button>
      )}
    </div>
  );
}
