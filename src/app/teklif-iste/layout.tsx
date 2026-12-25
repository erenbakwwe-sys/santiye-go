import { PageBreadcrumb } from '@/components/seo/Breadcrumbs';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata({
  title: 'İş Makinesi, Malzeme ve Nakliye İçin Teklif İste',
  description: 'İş makinesi, yapı malzemesi veya nakliye ihtiyacınızı bir kez yazın, bölgenizdeki firmalardan ücretsiz fiyat teklifi alın.',
  path: '/teklif-iste',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageBreadcrumb name="Teklif iste" path="/teklif-iste" />
      {children}
    </>
  );
}
