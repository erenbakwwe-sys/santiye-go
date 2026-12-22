import { createClient } from '@/lib/supabase/client';
import type { BankTransferKind, BankTransferRequest, BankTransferStatus } from '@/lib/bank-transfer';

/**
 * Havale / EFT talepleri. Bütün yazma işlemleri veritabanı fonksiyonlarıyla yapılır;
 * tutar ve kod sunucuda üretilir, paket/kredi yalnızca yönetici onayıyla tanımlanır.
 */

const FALLBACK = 'İşlem şu anda yapılamadı. Lütfen daha sonra tekrar deneyin.';

function errorText(message: string | undefined): string {
  // Veritabanının Türkçe kural mesajları kullanıcıya olduğu gibi gösterilir.
  if (message && /[ğüşıöçĞÜŞİÖÇ]/.test(message)) return message;
  return FALLBACK;
}

type Result<T> = { success: true; data: T } | { success: false; error: string };

export async function startBankTransfer(item: {
  kind: BankTransferKind;
  planId?: string;
  billingCycle?: 'monthly' | 'yearly';
  creditPackageId?: string;
}): Promise<Result<BankTransferRequest>> {
  try {
    const { data, error } = await createClient().rpc('bank_transfer_start', {
      p_kind: item.kind,
      p_plan_id: item.planId ?? null,
      p_billing_cycle: item.billingCycle ?? null,
      p_credit_package_id: item.creditPackageId ?? null,
    });
    if (error || !data) return { success: false, error: errorText(error?.message) };
    return { success: true, data: data as BankTransferRequest };
  } catch {
    return { success: false, error: FALLBACK };
  }
}

export async function markBankTransferPaid(id: string): Promise<Result<BankTransferRequest>> {
  try {
    const { data, error } = await createClient().rpc('bank_transfer_mark_paid', { p_id: id });
    if (error || !data) return { success: false, error: errorText(error?.message) };
    return { success: true, data: data as BankTransferRequest };
  } catch {
    return { success: false, error: FALLBACK };
  }
}

/** Firmanın kendi ödeme bildirimleri (ödeme bekleyen kodlar hariç). */
export async function getMyBankTransfers(companyId: string): Promise<BankTransferRequest[]> {
  if (!companyId) return [];
  try {
    const { data, error } = await createClient()
      .from('bank_transfer_requests')
      .select('*')
      .eq('company_id', companyId)
      .in('status', ['pending', 'approved', 'rejected'])
      .order('created_at', { ascending: false })
      .limit(10);
    if (error || !data) return [];
    return data as BankTransferRequest[];
  } catch {
    return [];
  }
}

export type AdminBankTransfer = BankTransferRequest & {
  company: { name: string; phone: string | null } | null;
};

export async function listBankTransfersForAdmin(
  statuses: BankTransferStatus[]
): Promise<{ data: AdminBankTransfer[]; error?: string }> {
  try {
    const { data, error } = await createClient()
      .from('bank_transfer_requests')
      .select('*, company:companies(name, phone)')
      .in('status', statuses)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return { data: [], error: 'Ödeme bildirimleri yüklenemedi. Yönetici olarak giriş yaptığınızdan emin olun.' };
    return { data: (data || []) as unknown as AdminBankTransfer[] };
  } catch {
    return { data: [], error: 'Ödeme bildirimleri yüklenemedi.' };
  }
}

export async function reviewBankTransfer(
  id: string,
  approve: boolean,
  note?: string
): Promise<Result<BankTransferRequest>> {
  try {
    const { data, error } = await createClient().rpc('bank_transfer_review', {
      p_id: id,
      p_approve: approve,
      p_note: note?.trim() || null,
    });
    if (error || !data) return { success: false, error: errorText(error?.message) };
    return { success: true, data: data as BankTransferRequest };
  } catch {
    return { success: false, error: FALLBACK };
  }
}

export interface QuoteAllowance {
  mode: 'OFF' | 'SHADOW' | 'ACTIVE';
  is_platform: boolean;
  plan_id: string;
  plan_name: string;
  monthly_limit: number;
  unlimited: boolean;
  used_this_month: number;
  credit_balance: number;
  default_credit_cost: number;
  exempt_single_listing: boolean;
}

/** Oturumdaki firmanın bu ayki teklif hakkı ve kredi bakiyesi (sunucudan). */
export async function getMyQuoteAllowance(): Promise<QuoteAllowance | null> {
  try {
    const { data, error } = await createClient().rpc('get_my_quote_allowance');
    if (error || !data) return null;
    return data as QuoteAllowance;
  } catch {
    return null;
  }
}
