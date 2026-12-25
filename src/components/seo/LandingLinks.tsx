import Link from 'next/link';

/** Site içi bağlantı kutusu: ziyaretçi ve arama motorları ilgili ilan sayfalarına buradan ulaşır. */
export default function LandingLinks({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-block px-3 py-2 rounded-md border border-slate-300 bg-white text-sm text-slate-700 hover:border-slate-500 hover:text-navy-900 transition-colors"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
