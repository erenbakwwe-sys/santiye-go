import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/teklif-iste' },
  title: 'İş Makinesi, Malzeme ve Nakliye İçin Teklif İste',
  description: 'İş makinesi, yapı malzemesi veya nakliye ihtiyacınızı bir kez yazın, bölgenizdeki firmalardan ücretsiz fiyat teklifi alın.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
