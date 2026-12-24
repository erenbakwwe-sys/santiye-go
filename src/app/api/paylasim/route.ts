import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient, hasServiceRoleKey } from '@/lib/supabase/service-role';
import { clientKey } from '@/lib/security/otp-token';
import { checkRateLimit } from '@/lib/security/rate-limiter';
import { visitorHash } from '@/lib/share/visitor';
import { parseShareEvent } from '@/lib/share/event-input';
import { isBot } from '@/lib/share/links';

/** Paylaşım ekranındaki düğme, indirme ve dönüşüm olaylarını kaydeder. */
export async function POST(req: NextRequest) {
  // Yalnız kendi sayfalarımızdan
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try {
    sameOrigin = !!origin && new URL(origin).host === req.headers.get('host');
  } catch {}
  if (!sameOrigin) return NextResponse.json({ ok: false }, { status: 403 });

  const ip = clientKey(req);
  if (!checkRateLimit(`share-event:${ip}`, 40, 60_000).allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const input = parseShareEvent(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ ok: false }, { status: 400 });

  const ua = req.headers.get('user-agent') || '';
  if (isBot(ua) || !hasServiceRoleKey()) return NextResponse.json({ ok: false });

  const { data, error } = await createServiceRoleClient().rpc('record_listing_share_event', {
    p_listing_id: input.listingId,
    p_event: input.event,
    p_channel: input.channel,
    p_visitor_hash: visitorHash(ip, ua),
    p_format: input.format,
    p_template: input.template,
    p_ref_id: input.refId,
  });
  if (error) {
    console.error('[paylasim] olay kaydedilemedi:', error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: data === true });
}
