import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/operatorler' },
  title: 'Operatör bul',
  description: 'İş makineniz için operatör bulun.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
