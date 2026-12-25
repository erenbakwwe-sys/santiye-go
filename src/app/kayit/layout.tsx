import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/kayit' },
  robots: { index: false, follow: true },
  title: 'Üye ol',
  description: 'Alıcı ya da firma hesabı açın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
