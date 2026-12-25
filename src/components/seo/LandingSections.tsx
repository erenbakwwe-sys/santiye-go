import Link from 'next/link';
import type { Listing } from '@/types/database';
import type { CategoryAdvice } from '@/lib/seo/category-advice';
import type { SpecTable } from '@/lib/seo/location-facts';
import Panel from './Panel';

const th = 'text-left font-medium text-slate-500 py-2 pr-4 whitespace-nowrap';
const td = 'py-2.5 pr-4 align-top';

export function SpecsPanel({ table }: { table: SpecTable }) {
  return (
    <Panel title="Teknik özellikler">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200">
            <tr>
              <th scope="col" className={th}>İlan</th>
              {table.columns.map((c) => (
                <th key={c} scope="col" className={th}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.rows.map((r) => (
              <tr key={r.href}>
                <td className={`${td} min-w-[200px]`}>
                  <Link href={r.href} className="text-navy-900 underline underline-offset-2 hover:text-orange-700">{r.name}</Link>
                </td>
                {r.values.map((v, i) => (
                  <td key={table.columns[i]} className={td}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function PricesPanel({ rows, title = 'İlanlarda yazan fiyatlar' }: { rows: { href: string; name: string; place: string; price: string; scope: string }[]; title?: string }) {
  if (rows.length === 0) return null;
  return (
    <Panel title={title}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200">
            <tr>
              <th scope="col" className={th}>İlan</th>
              <th scope="col" className={th}>Yer</th>
              <th scope="col" className={th}>Fiyat</th>
              <th scope="col" className={th}>Kapsam</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => (
              <tr key={`${r.href}-${i}`}>
                <td className={`${td} min-w-[200px]`}>
                  <Link href={r.href} className="text-navy-900 underline underline-offset-2 hover:text-orange-700">{r.name}</Link>
                </td>
                <td className={td}>{r.place}</td>
                <td className={`${td} font-semibold text-navy-900 whitespace-nowrap`}>{r.price}</td>
                <td className={td}>{r.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Rakamlar firmaların ilana yazdığı fiyatlardır, ŞantiyeGO tahmini değildir. KDV’nin dahil olup olmadığını teklif alırken sorun.
      </p>
    </Panel>
  );
}

export function AdvicePanels({ advice, sale }: { advice: CategoryAdvice; sale?: boolean }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Panel title={sale ? 'Satın almadan önce' : 'Anlaşmadan önce netleştirin'}>
        <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 leading-relaxed">
          {advice.conditions.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </Panel>
      <Panel title="Fiyatı ne belirler?">
        <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 leading-relaxed">
          {advice.factors.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </Panel>
    </div>
  );
}

/** İlan veren firmalar; profil adresi bilinmeyen firma bağlantısız yazılır. */
export function SuppliersPanel({ listings, paths }: { listings: Listing[]; paths: Record<string, string> }) {
  const seen = new Map<string, { name: string; count: number }>();
  for (const l of listings) {
    const name = (l.company?.name || l.company_name || '').trim();
    if (!name || !l.company_id) continue;
    const cur = seen.get(l.company_id);
    seen.set(l.company_id, { name, count: (cur?.count || 0) + 1 });
  }
  if (seen.size === 0) return null;
  return (
    <Panel title="Tedarikçiler">
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {[...seen].map(([id, s]) => (
          <li key={id}>
            {paths[id] ? (
              <Link href={paths[id]} className="font-medium text-navy-900 underline underline-offset-2 hover:text-orange-700">{s.name}</Link>
            ) : (
              <span className="font-medium text-navy-900">{s.name}</span>
            )}{' '}
            <span className="text-slate-500">({s.count} ilan)</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
