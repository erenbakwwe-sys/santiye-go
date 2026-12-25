import { isDirectoryFilled } from '@/lib/seo/directory-filled';
import { PageBreadcrumb } from '@/components/seo/Breadcrumbs';
import { pageMetadata } from '@/lib/seo/metadata';

export const revalidate = 600;

export async function generateMetadata() {
  return pageMetadata({
    title: 'İş Makinesi Operatörü Bul',
    description: 'Ekskavatör, vinç, forklift ve diğer iş makineleri için operatör arayın ya da operatör olarak kendinizi tanıtın.',
    path: '/operatorler',
    index: await isDirectoryFilled('operator_directory'),
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageBreadcrumb name="Operatör bul" path="/operatorler" />
      {children}
    </>
  );
}
