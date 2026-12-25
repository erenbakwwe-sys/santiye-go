/** Görünür soru-cevap listesi; metin ilk HTML içindedir (details etiketi JavaScript istemez). */
export default function Faq({ items, title = 'Sık sorulan sorular' }: { items: { q: string; a: string }[]; title?: string }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <div className="mt-4 divide-y divide-slate-200 bg-white rounded-2xl border border-slate-200">
        {items.map((f) => (
          <details key={f.q} className="group p-4 sm:p-5">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-3">
              <h3 className="text-base font-medium text-navy-900">{f.q}</h3>
              <span aria-hidden="true" className="text-xl text-slate-400 group-open:rotate-45 transition-transform">
                +
              </span>
            </summary>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
