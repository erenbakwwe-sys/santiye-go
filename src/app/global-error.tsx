'use client';

import type { CSSProperties } from 'react';

const screen: CSSProperties = {
  minHeight: '100vh',
  display: 'grid',
  placeItems: 'center',
  padding: '1.25rem',
  boxSizing: 'border-box',
  backgroundColor: '#f8fafc',
  color: '#0f2846',
  fontFamily: 'system-ui, sans-serif',
  lineHeight: 1.55,
};

const action: CSSProperties = {
  color: '#0f2846',
  backgroundColor: '#fff',
  border: '1px solid #64748b',
  borderRadius: '0.5rem',
  padding: '0.55rem 0.8rem',
  font: 'inherit',
  boxSizing: 'border-box',
};

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="tr">
      <body style={{ margin: 0 }}>
        <main style={screen}>
          <section aria-labelledby="global-error-title" style={{ width: '100%', maxWidth: '28rem' }}>
            <h1 id="global-error-title">ŞantiyeGO şu anda açılmadı</h1>
            <p>Tekrar deneyebilir veya ana sayfaya dönebilirsin.</p>
            {error.digest && <p>Hata kodu: <code>{error.digest}</code></p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <button type="button" style={action} onClick={reset}>Tekrar dene</button>
              {/* Force a fresh document request rather than using the failed App Router. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a style={action} href="/">Ana sayfayı aç</a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
