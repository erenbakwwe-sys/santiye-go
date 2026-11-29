export type CompanyStatusKey = 'approved' | 'pending' | 'rejected' | 'unverified';

const LABELS: Record<CompanyStatusKey, string> = {
  approved: 'Doğrulanmış firma',
  pending: 'Onay bekliyor',
  rejected: 'Reddedildi',
  unverified: 'Doğrulanmadı',
};

/** Firma doğrulama durumunu tek yerden belirler. is_verified true ise her zaman approved. */
export function companyStatus(c: {
  is_verified?: boolean | null;
  verification_status?: string | null;
}): { key: CompanyStatusKey; label: string } {
  let key: CompanyStatusKey = 'unverified';
  if (c.is_verified === true || c.verification_status === 'approved') key = 'approved';
  else if (c.verification_status === 'pending') key = 'pending';
  else if (c.verification_status === 'rejected') key = 'rejected';
  return { key, label: LABELS[key] };
}
