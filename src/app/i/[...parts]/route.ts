import { after, NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServiceRoleClient, hasServiceRoleKey } from '@/lib/supabase/service-role';
import { isSupabaseConfigured } from '@/lib/config/runtime';
import { clientKey } from '@/lib/security/otp-token';
import { checkRateLimit } from '@/lib/security/rate-limiter';
import { visitorHash } from '@/lib/share/visitor';
import { channelFromSuffix, inferChannel, isBot, SHARE_CODE_RE, shareTarget } from '@/lib/share/links';

export const dynamic = 'force-dynamic';

/** Kısa ilan bağlantısı: /i/AB12CD, /i/AB12CD/ig, /i/AB12CD/wa, /i/AB12CD/qr */
export async function GET(req: NextRequest, { params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;
  const code = (parts[0] || '').toUpperCase();
  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, req.url), 302);
    // Her açılış sunucuya gelsin (sayım) ve kısa adres ayrı sayfa gibi dizine girmesin
    res.headers.set('Cache-Control', 'no-store');
    res.headers.set('X-Robots-Tag', 'noindex');
    return res;
  };
  if (!SHARE_CODE_RE.test(code) || !isSupabaseConfigured()) return go('/ilanlar');

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data } = await db.rpc('resolve_share_code', { p_code: code });
  const row = (Array.isArray(data) ? data[0] : data) as { listing_id: string; slug: string } | null | undefined;
  if (!row?.slug) return go('/ilanlar');

  const ua = req.headers.get('user-agent') || '';
  let channel = channelFromSuffix(parts[1]);
  if (channel === 'direct') channel = inferChannel(ua, req.headers.get('referer') || '');

  const prefetch = /prefetch|preview/i.test(`${req.headers.get('purpose') || ''} ${req.headers.get('sec-purpose') || ''}`);
  const ip = clientKey(req);
  if (
    req.method === 'GET' && !prefetch && !isBot(ua) && hasServiceRoleKey() &&
    checkRateLimit(`share-visit:${ip}`, 40, 60_000).allowed
  ) {
    const hash = visitorHash(ip, ua);
    // Sayım yönlendirmeyi bekletmez; hata olursa ziyaretçi etkilenmez.
    after(async () => {
      const { error } = await createServiceRoleClient().rpc('record_listing_share_event', {
        p_listing_id: row.listing_id,
        p_event: 'visit',
        p_channel: channel,
        p_visitor_hash: hash,
      });
      if (error) console.error('[paylasim] ziyaret kaydedilemedi:', error.message);
    });
  }
  return go(shareTarget(row.slug, channel));
}
