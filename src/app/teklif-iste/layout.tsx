import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/teklif-iste' },
  title: 'Teklif iste',
  description: 'İhtiyacınızı bir kez yazın, bölgenizdeki firmalardan fiyat alın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
