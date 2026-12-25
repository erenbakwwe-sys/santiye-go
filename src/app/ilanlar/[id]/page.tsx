import { permanentRedirect } from 'next/navigation';
import { getListingBySlugOrId } from '@/lib/services/listing-service';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function IlanlarDetailPageRedirect({ params }: Props) {
  const { id } = await params;
  // Doğrudan güncel adrese gider; /ilan/<eski> → /ilan/<yeni> diye ikinci bir yönlendirme oluşmaz.
  const listing = await getListingBySlugOrId(id).catch(() => null);
  permanentRedirect(`/ilan/${encodeURIComponent(listing?.slug || id)}`);
}
