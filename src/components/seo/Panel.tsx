import type { ReactNode } from 'react';

/** İçerik sayfalarındaki beyaz bölüm kutusu. */
export default function Panel({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 ${className}`}>
      {title && <h2 className="text-lg font-semibold text-navy-900 mb-3">{title}</h2>}
      {children}
    </section>
  );
}
