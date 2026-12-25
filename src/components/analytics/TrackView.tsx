'use client';

import { useEffect } from 'react';
import { track, type AnalyticsEvent, type AnalyticsParams } from '@/lib/analytics/track';

/** Sunucuda çizilen sayfalardan "görüntülendi" olayı gönderir; ekranda bir şey çizmez. */
export default function TrackView({ event, params }: { event: AnalyticsEvent; params?: AnalyticsParams }) {
  const key = JSON.stringify(params || {});
  useEffect(() => {
    track(event, JSON.parse(key));
  }, [event, key]);
  return null;
}
