/**
 * Teklif vermeden önce firmaya ne düşeceğini göstermek için ön izleme.
 * Asıl karar veritabanındadır (quote_charge_on_insert, migration 51); burası yalnızca bilgi verir.
 */

export type AllowanceLike = {
  mode: string;
  is_platform: boolean;
  monthly_limit: number;
  unlimited: boolean;
  used_this_month: number;
  credit_balance: number;
  default_credit_cost: number;
  exempt_single_listing: boolean;
};

export type QuoteChargePreview =
  | { kind: 'plan'; text: string }
  | { kind: 'credit'; text: string; cost: number }
  | { kind: 'blocked'; text: string; cost: number };

/** Gösterilecek bir şey yoksa (ücretsiz, deneme modu, platform hesabı) null döner. */
export function previewQuoteCharge(
  a: AllowanceLike | null,
  req: { request_type?: string | null; credit_cost?: number | null }
): QuoteChargePreview | null {
  if (!a || a.mode !== 'ACTIVE' || a.is_platform) return null;
  if (req.request_type === 'single_listing' && a.exempt_single_listing) return null;

  if (a.unlimited) {
    return { kind: 'plan', text: 'Paketinizde teklif hakkı sınırsız.' };
  }
  if (a.used_this_month < a.monthly_limit) {
    return {
      kind: 'plan',
      text: `Bu teklif paketinizin aylık hakkından kullanılır (bu ay ${a.used_this_month + 1}/${a.monthly_limit}).`,
    };
  }

  const cost = Math.max(0, req.credit_cost ?? a.default_credit_cost ?? 1);
  if (cost === 0) return null;
  if (a.credit_balance >= cost) {
    return {
      kind: 'credit',
      cost,
      text: `Bu ayki ${a.monthly_limit} teklif hakkınız doldu. Bu teklif için ${cost} kredi düşülecek (bakiyeniz: ${a.credit_balance}).`,
    };
  }
  return {
    kind: 'blocked',
    cost,
    text: `Bu ayki ${a.monthly_limit} teklif hakkınız doldu ve krediniz yetersiz. Teklif vermek için paketinizi yükseltin veya kredi alın.`,
  };
}
