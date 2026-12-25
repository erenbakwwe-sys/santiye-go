import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/hesaplayici' },
  title: 'Metraj hesaplayıcı',
  description: 'Beton, demir, duvar ve iskele için ne kadar malzeme gerektiğini ücretsiz hesaplayın, sonucu doğrudan teklif talebine aktarın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
