import { isDirectoryFilled } from '@/lib/seo/directory-filled';
import { PageBreadcrumb } from '@/components/seo/Breadcrumbs';
import { pageMetadata } from '@/lib/seo/metadata';

export const revalidate = 600;

export async function generateMetadata() {
  return pageMetadata({
    title: 'Artan İnşaat Malzemesi ve Boş Dönüş Kamyonu İlanları',
    description: 'Şantiyelerde artan malzeme ve ekipmanı indirimli alın, boş dönen kamyon ve lowbed araçlarıyla güzergah bazlı ucuz nakliye bulun.',
    path: '/santiyeden-santiyeye',
    index: await isDirectoryFilled('circular_market'),
  });
}

export default function CircularMarketLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageBreadcrumb name="Şantiyeden şantiyeye" path="/santiyeden-santiyeye" />
      {children}
    </>
  );
}
