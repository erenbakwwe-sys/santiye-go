'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Share2 } from 'lucide-react';

// Çizim motoru yalnız paylaşım ekranı açılınca indirilir; ilan sayfası ağırlaşmaz.
const ShareListingModal = dynamic(() => import('./ShareListingModal'), { ssr: false });

interface Props {
  listingId: string;
  owner?: boolean;
  className?: string;
  iconOnly?: boolean;
}

export default function ShareListingButton({ listingId, owner, className = 'btn-secondary', iconOnly }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} title="İlanı Paylaş" aria-label={iconOnly ? 'İlanı Paylaş' : undefined}>
        <Share2 className="w-4 h-4" />
        {!iconOnly && 'İlanı Paylaş'}
      </button>
      {open && <ShareListingModal listingId={listingId} owner={owner} onClose={() => setOpen(false)} />}
    </>
  );
}
