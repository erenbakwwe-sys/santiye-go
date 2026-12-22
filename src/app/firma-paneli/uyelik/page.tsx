'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Check,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Coins,
} from 'lucide-react';
import {
  MEMBERSHIP_PLANS,
  getCompanySubscription,
  checkCompanyLimits,
} from '@/lib/services/membership-service';
import { getCreditPackages } from '@/lib/services/credit-service';
import {
  getMyBankTransfers,
  getMyQuoteAllowance,
  type QuoteAllowance,
} from '@/lib/services/bank-transfer-service';
import { BANK_TRANSFER_STATUS_LABEL, formatKurus, type BankTransferRequest } from '@/lib/bank-transfer';
import BankTransferBox, { type BankTransferSelection } from '@/components/payments/BankTransferBox';
import { MembershipPlan, CompanySubscription, CreditPackage } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { showRenewal } from '@/lib/utils/panel-helpers';

export default function CompanyMembershipPage() {
  const [companyId, setCompanyId] = useState<string>('');
  const [currentPlan, setCurrentPlan] = useState<MembershipPlan>(MEMBERSHIP_PLANS[0]);
  const [subscription, setSubscription] = useState<CompanySubscription | null>(null);
  const [limits, setLimits] = useState<any>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);

  // Havale / EFT: seçilen paket veya kredi paketi. Paket yalnızca yönetici onayıyla açılır.
  const [selection, setSelection] = useState<BankTransferSelection | null>(null);
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>([]);
  const [transfers, setTransfers] = useState<BankTransferRequest[]>([]);
  const [allowance, setAllowance] = useState<QuoteAllowance | null>(null);
  const paymentRef = useRef<HTMLDivElement>(null);

  const supabase = createClient();

  const loadData = async (activeCompId?: string) => {
    const targetId = activeCompId || companyId;
    if (!targetId) return;

    const [{ subscription: s, plan: p }, l, t, a] = await Promise.all([
      getCompanySubscription(targetId),
      checkCompanyLimits(targetId),
      getMyBankTransfers(targetId),
      getMyQuoteAllowance(),
    ]);
    setSubscription(s);
    setCurrentPlan(p);
    setLimits(l);
    setTransfers(t);
    setAllowance(a);
    setLoading(false);
  };

  useEffect(() => {
    getCreditPackages(true).then(setCreditPackages);
  }, []);

  useEffect(() => {
    async function initUserCompany() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: comp } = await supabase
          .from('companies')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (comp?.id) {
          setCompanyId(comp.id);
          loadData(comp.id);
          return;
        }
      }
      // Firma kaydı yoksa veya oturum açılmamışsa
      setLoading(false);
    }
    initUserCompany();
  }, []);

  const scrollToPayment = () => {
    setTimeout(() => paymentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const selectPlan = (plan: MembershipPlan) => {
    setSelection({
      kind: 'plan',
      planId: plan.id,
      billingCycle,
      label: `${plan.name} – ${billingCycle === 'yearly' ? 'Yıllık' : 'Aylık'}`,
    });
    scrollToPayment();
  };

  const selectCredits = (pkg: CreditPackage) => {
    setSelection({ kind: 'credits', creditPackageId: pkg.id, label: `${pkg.name} (${pkg.credits} kredi)` });
    scrollToPayment();
  };

  // Aylık/yıllık değişince seçili paketin tutarı da değişsin
  useEffect(() => {
    setSelection((cur) => {
      if (!cur || cur.kind !== 'plan' || cur.billingCycle === billingCycle) return cur;
      const plan = MEMBERSHIP_PLANS.find((p) => p.id === cur.planId);
      return {
        ...cur,
        billingCycle,
        label: `${plan?.name ?? ''} – ${billingCycle === 'yearly' ? 'Yıllık' : 'Aylık'}`,
      };
    });
  }, [billingCycle]);

  const handleSubmitted = () => {
    setNoticeError(false);
    setNotice('Ödeme bildiriminiz alındı. Onaylanınca paketiniz açılır ve size bildirim gelir.');
    setTimeout(() => setNotice(''), 6000);
    loadData(companyId);
  };

  const formatPrice = (cents: number) => {
    return (cents / 100).toLocaleString('tr-TR') + ' ₺';
  };

  return (
    <div className="bg-slate-50 min-h-screen py-8 sm:py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/firma-paneli"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-900 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Firma Paneline Dön
          </Link>
          <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-1 rounded-md border border-orange-200">
            Firma Üyelik & Avantajlar
          </span>
        </div>

        {/* Current Plan Overview Header */}
        <div className="bg-navy-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-orange-500 text-white text-xs font-black">
                Mevcut Üyeliğiniz
              </span>
              {showRenewal(currentPlan) && (
                <>
                  <span className="text-slate-400">•</span>
                  <span className="text-xs text-slate-300 font-semibold">
                    Yenilenme: {subscription ? new Date(subscription.current_period_end).toLocaleDateString('tr-TR') : '-'}
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
              <span>{currentPlan.name}</span>
              {currentPlan.has_premium_badge && (
                <ShieldCheck className="w-6 h-6 text-orange-400" />
              )}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
              İlan limitlerinizi yönetin, daha fazla şantiyeye teklif verin ve indirimli komisyon oranlarından yararlanın.
            </p>
          </div>

          {/* Quota Progress Meter */}
          {limits && (
            <div className="bg-navy-950/80 p-5 rounded-2xl border border-navy-800 text-xs w-full md:w-72 space-y-3 shrink-0">
              <div className="flex items-center justify-between font-bold">
                <span className="text-slate-300">İlan kullanımı (onay bekleyenler dahil):</span>
                <span className="text-orange-400">
                  {limits.activeListingsCount} / {limits.listingLimit >= 999 ? 'Sınırsız' : limits.listingLimit}
                </span>
              </div>
              <div className="w-full bg-navy-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-orange-500 h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, (limits.activeListingsCount / limits.listingLimit) * 100)}%`,
                  }}
                />
              </div>
              <div className="text-xs text-slate-400">
                Fotoğraf Limiti: <strong>{currentPlan.photo_limit} adet / ilan</strong>
              </div>
              {allowance && !allowance.is_platform && (
                <div className="text-xs text-slate-400 pt-2 border-t border-navy-800 space-y-1">
                  <div>
                    Bu ay verilen teklif:{' '}
                    <strong className="text-white">
                      {allowance.used_this_month} / {allowance.unlimited ? 'Sınırsız' : allowance.monthly_limit}
                    </strong>
                  </div>
                  <div>
                    Teklif kredisi: <strong className="text-white">{allowance.credit_balance}</strong>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {notice && (
          <div
            className={`p-4 border-2 rounded-2xl flex items-center gap-3 text-xs sm:text-sm shadow-md ${
              noticeError
                ? 'bg-red-50 border-red-500 text-red-900'
                : 'bg-emerald-50 border-emerald-500 text-emerald-900'
            }`}
          >
            {noticeError ? (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span className="font-bold">{notice}</span>
          </div>
        )}

        {/* Billing Cycle Switcher */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <span
            className={`text-xs font-bold ${billingCycle === 'monthly' ? 'text-navy-900' : 'text-slate-400'}`}
          >
            Aylık Ödeme
          </span>
          <button
            type="button"
            onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
            className="w-14 h-7 rounded-full bg-navy-900 p-1 relative transition"
          >
            <div
              className={`w-5 h-5 rounded-full bg-orange-500 transition-transform ${
                billingCycle === 'yearly' ? 'translate-x-7' : 'translate-x-0'
              }`}
            />
          </button>
          <span
            className={`text-xs font-bold flex items-center gap-1.5 ${
              billingCycle === 'yearly' ? 'text-navy-900' : 'text-slate-400'
            }`}
          >
            <span>Yıllık Ödeme</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
              2 Ay Bedava!
            </span>
          </span>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {MEMBERSHIP_PLANS.map((plan) => {
            const isCurrent = currentPlan.id === plan.id;
            const isSelected = selection?.kind === 'plan' && selection.planId === plan.id;
            const price =
              billingCycle === 'yearly' ? plan.price_yearly_cents : plan.price_monthly_cents;

            return (
              <div
                key={plan.id}
                className={`bg-white rounded-2xl border p-6 shadow-sm flex flex-col justify-between transition-all ${
                  isCurrent
                    ? 'border-2 border-orange-500 ring-2 ring-orange-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-400">
                      {plan.id === 'premium' ? 'Tavsiye Edilen' : 'Plan'}
                    </span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 text-xs font-black">
                        Aktif paketiniz
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xl font-black text-navy-900">{plan.name}</h3>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-3xl font-black text-navy-900">
                        {formatPrice(price)}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">
                        /{billingCycle === 'yearly' ? 'yıl' : 'ay'}
                      </span>
                    </div>
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-3 text-xs text-slate-600 border-t border-slate-100 pt-4">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        <strong>{plan.listing_limit === 999 ? 'Sınırsız' : plan.listing_limit}</strong> Aktif İlan Hakkı
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>İlan başı <strong>{plan.photo_limit} Fotoğraf</strong></span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Aylık <strong>{plan.monthly_quote_limit === 9999 ? 'Sınırsız' : plan.monthly_quote_limit}</strong> Teklif Verme
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Komisyon İndirimi: <strong>%{plan.commission_discount_percent} Ek İndirim</strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {plan.has_premium_badge ? 'Öncelikli Rozet & Doğrulanmış Firma' : 'Standart Tedarikçi Rozeti'}
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6">
                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-xl bg-slate-100 text-slate-400 font-bold text-xs cursor-default"
                    >
                      Mevcut Planınız
                    </button>
                  ) : plan.id === 'free' ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-xl border border-slate-200 text-slate-500 font-bold text-xs"
                    >
                      Ücretsiz Plan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectPlan(plan)}
                      className={`w-full py-3 rounded-xl font-black text-xs shadow-md transition flex items-center justify-center gap-1.5 ${
                        isSelected
                          ? 'bg-navy-900 hover:bg-navy-800 text-white'
                          : 'bg-orange-500 hover:bg-orange-600 text-white'
                      }`}
                    >
                      {isSelected ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                      <span>{isSelected ? 'Seçildi – aşağıdan ödeyin' : 'Bu Pakete Yükselt'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Ek teklif kredisi (paket yükseltmeden) */}
        {creditPackages.length > 0 && (
          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-black text-navy-900 flex items-center gap-2">
                <Coins className="w-5 h-5 text-orange-500" />
                Ek teklif kredisi
              </h2>
              <p className="text-xs text-slate-500">
                Paketinizin aylık teklif hakkı bitince her teklif için 1 kredi kullanılır. Paket yükseltmeden kredi alabilirsiniz.
              </p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {creditPackages.map((pkg) => {
                const isSelected = selection?.kind === 'credits' && selection.creditPackageId === pkg.id;
                return (
                  <button
                    type="button"
                    key={pkg.id}
                    onClick={() => selectCredits(pkg)}
                    className={`text-left bg-white rounded-2xl border p-4 shadow-sm transition ${
                      isSelected
                        ? 'border-2 border-orange-500 ring-2 ring-orange-100'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-500">{pkg.name}</div>
                    <div className="mt-1 text-2xl font-black text-navy-900">
                      {pkg.credits} <span className="text-xs font-bold text-slate-500">kredi</span>
                    </div>
                    <div className="mt-1 text-sm font-black text-orange-600">
                      {formatKurus(Math.round(Number(pkg.price) * 100))}
                    </div>
                    {isSelected && <div className="mt-1 text-xs font-bold text-navy-900">Seçildi – aşağıdan ödeyin</div>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Havale / EFT */}
        <div ref={paymentRef} className="scroll-mt-24">
          <BankTransferBox selection={selection} onSubmitted={handleSubmitted} />
        </div>

        {/* Ödeme bildirimlerim */}
        {transfers.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="text-base font-black text-navy-900">Ödeme bildirimlerim</h2>
            <ul className="divide-y divide-slate-100 text-xs sm:text-sm">
              {transfers.map((t) => (
                <li key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-navy-900">{t.item_name}</div>
                    <div className="text-slate-500">
                      {formatKurus(t.amount_kurus)} · Kod: {t.reference_code} ·{' '}
                      {new Date(t.paid_marked_at || t.created_at).toLocaleDateString('tr-TR')}
                    </div>
                    {t.status === 'rejected' && t.admin_note && (
                      <div className="text-red-700 mt-0.5">Not: {t.admin_note}</div>
                    )}
                  </div>
                  <span
                    className={`self-start sm:self-auto px-2.5 py-1 rounded-full text-xs font-black ${
                      t.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : t.status === 'rejected'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {BANK_TRANSFER_STATUS_LABEL[t.status]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Graceful Downgrade Assurance Banner */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm text-xs text-slate-600 flex items-start gap-3">
          <HelpCircle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-navy-900">
              Abonelik Süresi Bittiğinde İlanlarıma Ne Olur?
            </div>
            <p className="text-slate-500 leading-relaxed">
              ŞantiyeGO politikasında ilanlarınız asla silinmez. Üyeliğiniz sona ererse hesabınız otomatik olarak Ücretsiz Başlangıç paketine geçer. Limit üzerindeki eski ilanlarınız pasife alınır ve dilediğiniz an paketinizi yenileyerek tek tıkla tekrar yayına alabilirsiniz.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
