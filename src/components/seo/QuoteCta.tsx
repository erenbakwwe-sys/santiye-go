import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/** Teklif formuna, sayfadaki şehir ve kategori seçili olarak götürür. */
export function quoteHref(p: { category?: string; city?: number | null; district?: number | null }) {
  const q = new URLSearchParams();
  if (p.category) q.set('category', p.category);
  if (p.city) q.set('city', String(p.city));
  if (p.district) q.set('district', String(p.district));
  const s = q.toString();
  return s ? `/teklif-iste?${s}` : '/teklif-iste';
}

export default function QuoteCta({ title, text, href }: { title: string; text: string; href: string }) {
  return (
    <section className="bg-navy-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-slate-300 mt-1">{text}</p>
      </div>
      <Link href={href} rel="nofollow" className="btn-primary shrink-0">
        Ücretsiz teklif al <ArrowRight className="w-5 h-5" />
      </Link>
    </section>
  );
}
