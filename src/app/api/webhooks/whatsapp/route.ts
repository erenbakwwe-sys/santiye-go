import { NextRequest, NextResponse, after } from 'next/server';
import { safeEqual } from '@/lib/security/safe-equal';
import { getWhatsappConfig, missingWhatsappEnv } from '@/lib/whatsapp/config';
import { verifySignature } from '@/lib/whatsapp/signature';
import { processWebhookPayload } from '@/lib/whatsapp/processor';
import { createProductionDeps } from '@/lib/whatsapp/runtime';
import { hasServiceRoleKey } from '@/lib/supabase/service-role';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * WhatsApp Cloud API webhook.
 * GET  – Meta abonelik doğrulaması (hub.mode=subscribe, hub.verify_token, hub.challenge)
 * POST – Gelen mesajlar. X-Hub-Signature-256 imzası APP_SECRET ile doğrulanır; hemen 200 dönülür,
 *        işleme yanıttan sonra (after) devam eder. Meta 200 alamazsa aynı mesajı tekrar yollar;
 *        tekrarlar wamid ile ayıklanır.
 */
export async function GET(req: NextRequest) {
  const cfg = getWhatsappConfig();
  const p = req.nextUrl.searchParams;
  const mode = p.get('hub.mode');
  const token = p.get('hub.verify_token') || '';
  const challenge = p.get('hub.challenge') || '';
  if (mode === 'subscribe' && cfg.verifyToken && safeEqual(token, cfg.verifyToken)) {
    return new NextResponse(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }
  return new NextResponse('Forbidden', { status: 403 });
}

export async function POST(req: NextRequest) {
  const cfg = getWhatsappConfig();
  const missing = missingWhatsappEnv(cfg);
  if (missing.length > 0 || !hasServiceRoleKey()) {
    console.error('[whatsapp webhook] yapılandırma eksik:', [...missing, ...(hasServiceRoleKey() ? [] : ['SUPABASE_SERVICE_ROLE_KEY'])].join(', '));
    return NextResponse.json({ error: 'not configured' }, { status: 503 });
  }

  const raw = await req.text();
  if (raw.length > 1_000_000) return NextResponse.json({ error: 'too large' }, { status: 413 });
  if (!verifySignature(raw, req.headers.get('x-hub-signature-256'), cfg.appSecret)) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'bad json' }, { status: 400 });
  }

  after(async () => {
    try {
      await processWebhookPayload(body, createProductionDeps());
    } catch (e) {
      console.error('[whatsapp webhook] işleme hatası:', e instanceof Error ? e.message : 'unknown');
    }
  });

  return NextResponse.json({ ok: true });
}
