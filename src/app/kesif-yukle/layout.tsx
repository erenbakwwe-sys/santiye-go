import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/kesif-yukle' },
  title: 'Keşif listesi yükle',
  description: 'Excel veya PDF keşif listenizi yükleyin, kalemler için teklif alın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
