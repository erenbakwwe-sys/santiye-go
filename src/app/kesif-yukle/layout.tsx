import { PageBreadcrumb } from '@/components/seo/Breadcrumbs';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata({
  title: 'Keşif listesi yükle',
  description: 'Excel veya PDF keşif listenizi yükleyin, kalemler için teklif alın.',
  path: '/kesif-yukle',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageBreadcrumb name="Keşif listesi yükle" path="/kesif-yukle" />
      {children}
    </>
  );
}
