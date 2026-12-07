import Link from 'next/link';

/** Ödemesiz modda, satın alma ekranlarının yerine gösterilen kısa açıklama. */
export default function PaymentlessNotice({ title }: { title: string }) {
  return (
    <div
      data-testid="paymentless-notice"
      className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3"
    >
      <h2 className="text-lg font-extrabold text-navy-900">{title}</h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        ŞantiyeGO şu an ücretsiz kullanılıyor: paket, kredi veya reklam satın alma kapalı. İlanlarınızı
        firma panelinden ücretsiz ekleyebilirsiniz.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/firma-paneli/yeni-ilan" className="btn-primary">
          Ücretsiz ilan ver
        </Link>
        <Link
          href="/firma-paneli"
          className="inline-flex items-center px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-navy-900"
        >
          Firma paneline dön
        </Link>
      </div>
    </div>
  );
}
