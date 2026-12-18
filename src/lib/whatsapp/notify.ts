/**
 * Yönetici ilanı onaylayınca WhatsApp satıcısına haber verir. Yalnızca 24 saatlik müşteri hizmetleri
 * penceresi açıksa (kullanıcı son 24 saatte yazdıysa) gönderilir; şablon mesaj kullanılmaz.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { getWhatsappConfig, missingWhatsappEnv } from './config';
import { createGraphClient } from './graph';
import { WINDOW_MS } from './processor';
import { absoluteUrl } from '../seo/site';

export async function notifyWhatsappSellerApproved(db: SupabaseClient, listingId: string): Promise<boolean> {
  const cfg = getWhatsappConfig();
  if (missingWhatsappEnv(cfg).length > 0) return false;
  const { data: meta } = await db.from('whatsapp_listing_meta').select('wa_id').eq('listing_id', listingId).maybeSingle();
  if (!meta?.wa_id) return false;
  const { data: session } = await db.from('whatsapp_sessions').select('last_inbound_at').eq('wa_id', meta.wa_id).maybeSingle();
  const last = session?.last_inbound_at ? Date.parse(session.last_inbound_at) : 0;
  if (!last || Date.now() - last > WINDOW_MS) return false;
  const { data: listing } = await db.from('listings').select('title, slug').eq('id', listingId).maybeSingle();
  if (!listing) return false;
  const body = `İyi haber: "${listing.title}" ilanınız onaylandı ve yayında.\n${absoluteUrl(`/ilan/${listing.slug || listingId}`)}`;
  const sent = await createGraphClient(cfg).send(meta.wa_id, { type: 'text', body });
  await db.from('whatsapp_messages').insert({
    wamid: sent.wamid || `local:${crypto.randomUUID()}`,
    wa_id: meta.wa_id,
    direction: 'out',
    msg_type: 'text',
    content: body,
    status: sent.wamid ? 'sent' : 'failed',
  });
  return !!sent.wamid;
}
