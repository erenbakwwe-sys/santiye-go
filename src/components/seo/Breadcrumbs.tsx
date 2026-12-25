import Link from 'next/link';
import { getBreadcrumbSchema } from '@/lib/seo/jsonld';
import JsonLd from './JsonLd';

export interface Crumb {
  name: string;
  url: string;
}

/** Görünen gezinme yolu ile BreadcrumbList verisi tek yerden üretilir; ikisi hiç ayrışmaz. */
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Sayfa yolu" className="text-sm text-slate-500">
      <JsonLd data={getBreadcrumbSchema(items)} />
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((c, i) => (
          <li key={c.url} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {i === items.length - 1 ? (
              <span aria-current="page" className="text-slate-700">
                {c.name}
              </span>
            ) : (
              <Link href={c.url} className="hover:text-navy-900 hover:underline underline-offset-2">
                {c.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Kendi üst boşluğu olan tek satırlık sayfa yolu; form ve bilgi sayfalarının üstünde durur. */
export function PageBreadcrumb({ name, path }: { name: string; path: string }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      <Breadcrumbs items={[{ name: 'Ana sayfa', url: '/' }, { name, url: path }]} />
    </div>
  );
}
