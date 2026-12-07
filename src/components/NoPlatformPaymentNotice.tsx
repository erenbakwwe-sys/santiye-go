import Link from 'next/link';

/** Ödeme altyapısı yokken, platform ödemesi anlatan ekranların yerine gösterilen kısa açıklama. */
export default function NoPlatformPaymentNotice({
  title,
  backHref = '/',
  backLabel = 'Ana sayfaya dön',
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div
        data-testid="no-platform-payment-notice"
        className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3"
      >
        <h1 className="text-lg font-extrabold text-navy-900">{title}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          ŞantiyeGO şu an ödeme almıyor ve para tutmuyor. Fiyatı, ödeme şeklini ve teslimatı firmayla doğrudan
          kararlaştırırsınız. Ürünü veya hizmeti görmeden peşin para göndermeyin.
        </p>
        <Link
          href={backHref}
          className="inline-flex items-center px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-navy-900"
        >
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
