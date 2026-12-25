import type { ReactNode } from 'react';
import Link from 'next/link';

/** Rehber metni: düz paragraf; "## " başlık, "### " alt başlık; dizi = madde listesi; { head, rows } = tablo. */
export type Block = string | string[] | { head: string[]; rows: string[][] } | { steps: string[] };

/** [metin](/adres) biçimindeki site içi bağlantıları gerçek bağlantıya çevirir. */
function inline(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\(\/[^)]*\))/g).map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
    return m ? (
      <Link key={i} href={m[2]} className="text-orange-700 underline underline-offset-2">
        {m[1]}
      </Link>
    ) : (
      part
    );
  });
}

export function renderBlocks(blocks: Block[]): ReactNode {
  return blocks.map((b, i) => {
    if (typeof b === 'string') {
      if (b.startsWith('### ')) return <h3 key={i} className="text-base font-semibold text-navy-900 mt-4">{b.slice(4)}</h3>;
      if (b.startsWith('## ')) return <h2 key={i} className="text-lg sm:text-xl font-semibold text-navy-900 mt-8 mb-2">{b.slice(3)}</h2>;
      return <p key={i}>{inline(b)}</p>;
    }
    if (Array.isArray(b)) {
      return (
        <ul key={i} className="list-disc pl-5 space-y-1.5">
          {b.map((x) => <li key={x}>{inline(x)}</li>)}
        </ul>
      );
    }
    if ('steps' in b) {
      return (
        <ol key={i} className="list-decimal pl-5 space-y-1.5">
          {b.steps.map((x) => <li key={x}>{inline(x)}</li>)}
        </ol>
      );
    }
    return (
      <div key={i} className="overflow-x-auto">
        <table className="w-full text-sm border border-slate-200">
          <thead className="bg-slate-50 text-left">
            <tr>{b.head.map((h) => <th key={h} scope="col" className="p-2.5 font-semibold text-navy-900 border-b border-slate-200">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {b.rows.map((r) => (
              <tr key={r[0]}>{r.map((c, j) => <td key={j} className="p-2.5 align-top">{inline(c)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  });
}
