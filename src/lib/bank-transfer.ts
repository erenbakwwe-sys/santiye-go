/**
 * Havale / EFT ile paket ve kredi satın alma: ekranda gösterilen hesap bilgileri ve yardımcılar.
 *
 * Tutar ve referans kodu her zaman sunucuda üretilir (supabase/migrations/51_bank_transfer_and_quote_charging.sql,
 * bank_transfer_start). Paket veya kredi yalnızca yönetici onayıyla (bank_transfer_review) tanımlanır.
 */

/** Havalenin yapılacağı hesap. Değiştirmek için yalnızca burayı güncelleyin. */
export const BANK_TRANSFER_ACCOUNT = {
  recipient: 'Taha Eren Bal',
  iban: 'TR04 0001 0090 1071 3847 7050 01',
} as const;

export type BankTransferKind = 'plan' | 'credits';
export type BankTransferStatus = 'awaiting_payment' | 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface BankTransferRequest {
  id: string;
  reference_code: string;
  kind: BankTransferKind;
  plan_id: string | null;
  billing_cycle: 'monthly' | 'yearly' | null;
  credit_package_id: string | null;
  credits: number | null;
  item_name: string;
  amount_kurus: number;
  status: BankTransferStatus;
  paid_marked_at: string | null;
  reviewed_at: string | null;
  admin_note: string | null;
  created_at: string;
}

export const BANK_TRANSFER_STATUS_LABEL: Record<BankTransferStatus, string> = {
  awaiting_payment: 'Ödeme bekleniyor',
  pending: 'Onay bekliyor',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
  cancelled: 'İptal edildi',
};

/** IBAN'ı bankanın kabul ettiği biçimde, boşluksuz verir. */
export function ibanForCopy(iban: string): string {
  return iban.replace(/\s+/g, '').toUpperCase();
}

/** TR IBAN doğrulaması (26 karakter + mod 97 kontrolü). */
export function isValidTrIban(iban: string): boolean {
  const s = ibanForCopy(iban);
  if (!/^TR\d{24}$/.test(s)) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of rearranged) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}

/** Kuruş tutarını Türkçe biçimde yazar: 199000 → "1.990 ₺", 199050 → "1.990,50 ₺". */
export function formatKurus(kurus: number): string {
  const tl = kurus / 100;
  const whole = Number.isInteger(tl);
  return (
    tl.toLocaleString('tr-TR', {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }) + ' ₺'
  );
}
