'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { COOKIE_CHOICE_EVENT } from '@/components/help/IntroGuide';
import { GA_ID, hasAnalyticsConsent, initGtag, safePageLocation, track } from '@/lib/analytics/track';

/** GA4: yalnız NEXT_PUBLIC_GA_ID tanımlıysa ve ziyaretçi "Tümünü kabul et" dediyse yüklenir. */
export default function Analytics() {
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!GA_ID) return;
    const read = () => setAllowed(hasAnalyticsConsent());
    read();
    window.addEventListener(COOKIE_CHOICE_EVENT, read);
    return () => window.removeEventListener(COOKIE_CHOICE_EVENT, read);
  }, []);

  useEffect(() => {
    if (!allowed) return;
    initGtag();
    window.gtag?.('event', 'page_view', { page_location: safePageLocation(window.location.href), page_title: document.title });
  }, [allowed, pathname]);

  // Telefon ve WhatsApp bağlantıları tek yerden ölçülür; numara gönderilmez.
  useEffect(() => {
    if (!allowed) return;
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.('a')?.getAttribute('href') || '';
      if (href.startsWith('tel:')) track('phone_click', { page_path: window.location.pathname });
      else if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) track('whatsapp_click', { page_path: window.location.pathname });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [allowed]);

  if (!allowed) return null;
  return <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="lazyOnload" />;
}
