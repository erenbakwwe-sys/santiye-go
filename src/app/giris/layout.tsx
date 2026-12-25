import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/giris' },
  robots: { index: false, follow: true },
  title: 'Giriş yap',
  description: 'ŞantiyeGO hesabınıza giriş yapın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
