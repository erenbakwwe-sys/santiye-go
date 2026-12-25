import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/operatorler' },
  title: 'Operatör bul',
  description: 'Ekskavatör, vinç, forklift ve diğer iş makineleri için operatör arayın ya da operatör olarak kendinizi tanıtın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
