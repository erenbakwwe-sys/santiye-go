/**
 * WhatsApp botunun Supabase katmanı (yalnız sunucu, service_role). Tablolar: migration 47.
 */
import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createGeoResolver } from './geo';
import type { MediaStore, StoredSession, SubmitInput, SubmitResult, WhatsappStore } from './processor';
import type { CategoryInfo, GeoResolver, SessionSnapshot } from './types';

function phoneTail(s: string | null | undefined): string {
  return String(s || '').replace(/\D/g, '').slice(-10);
}

export function createSupabaseStore(db: SupabaseClient): WhatsappStore {
  return {
    async recordInbound(m) {
      const { error } = await db.from('whatsapp_messages').insert({
        wamid: m.wamid,
        wa_id: m.waId,
        direction: 'in',
        msg_type: m.type,
        content: m.content.slice(0, 4000),
        media_ref: m.mediaRef ?? null,
      });
      if (!error) return true;
      if (error.code === '23505') return false;
      throw new Error(`whatsapp_messages insert: ${error.message}`);
    },

    async updateMessageContent(wamid, content, mediaRef) {
      await db.from('whatsapp_messages').update({ content: content.slice(0, 4000), media_ref: mediaRef ?? null }).eq('wamid', wamid);
    },

    async recordOutbound(m) {
      await db.from('whatsapp_messages').insert({
        wamid: m.wamid || `local:${crypto.randomUUID()}`,
        wa_id: m.waId,
        direction: 'out',
        msg_type: m.type,
        content: m.content.slice(0, 4000),
        status: m.status,
      });
    },

    async isBlocked(waId) {
      const { data } = await db.from('whatsapp_blocklist').select('wa_id').eq('wa_id', waId).maybeSingle();
      return !!data;
    },

    async countInboundSince(waId, since) {
      const { count } = await db
        .from('whatsapp_messages')
        .select('id', { count: 'exact', head: true })
        .eq('wa_id', waId)
        .eq('direction', 'in')
        .gte('created_at', since.toISOString());
      return count ?? 0;
    },

    async hasDuplicateText(waId, text, since, excludeWamid) {
      const { count } = await db
        .from('whatsapp_messages')
        .select('id', { count: 'exact', head: true })
        .eq('wa_id', waId)
        .eq('direction', 'in')
        .eq('content', text.slice(0, 4000))
        .neq('wamid', excludeWamid)
        .gte('created_at', since.toISOString());
      return (count ?? 0) > 0;
    },

    async loadSession(waId): Promise<StoredSession | null> {
      const { data, error } = await db.from('whatsapp_sessions').select('*').eq('wa_id', waId).maybeSingle();
      if (error) throw new Error(`whatsapp_sessions select: ${error.message}`);
      if (!data) return null;
      const snapshot: SessionSnapshot = {
        waId,
        state: data.state,
        data: data.data || {},
        handedOff: !!data.handed_off,
        handoffReason: data.handoff_reason,
        strikes: data.strikes || 0,
        profileName: data.profile_name,
        lastInboundAt: data.last_inbound_at,
      };
      return { snapshot, version: data.version || 0, exists: true };
    },

    async saveSession(s, expectedVersion, isNew, inboundAt) {
      const row = {
        wa_id: s.waId,
        state: s.state,
        data: s.data,
        profile_name: s.profileName || null,
        handed_off: s.handedOff,
        handoff_reason: s.handedOff ? s.handoffReason || null : null,
        strikes: s.strikes,
        last_inbound_at: inboundAt.toISOString(),
        last_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (isNew) {
        const { error } = await db.from('whatsapp_sessions').insert({ ...row, version: 1, handed_off_at: s.handedOff ? new Date().toISOString() : null });
        if (!error) return true;
        if (error.code === '23505') return false;
        throw new Error(`whatsapp_sessions insert: ${error.message}`);
      }
      const { data, error } = await db
        .from('whatsapp_sessions')
        .update({ ...row, version: expectedVersion + 1, ...(s.handedOff ? {} : { handed_off_at: null }) })
        .eq('wa_id', s.waId)
        .eq('version', expectedVersion)
        .select('wa_id');
      if (error) throw new Error(`whatsapp_sessions update: ${error.message}`);
      if (data && data.length > 0 && s.handedOff) {
        await db.from('whatsapp_sessions').update({ handed_off_at: new Date().toISOString() }).eq('wa_id', s.waId).is('handed_off_at', null);
      }
      return !!data && data.length > 0;
    },

    async getSeller(waId) {
      const { data } = await db.from('whatsapp_sellers').select('contact_name, company_name').eq('wa_id', waId).maybeSingle();
      return data ? { contactName: data.contact_name, companyName: data.company_name } : null;
    },

    async countRecentListings(waId, since) {
      const { count } = await db
        .from('whatsapp_listing_meta')
        .select('listing_id', { count: 'exact', head: true })
        .eq('wa_id', waId)
        .gte('created_at', since.toISOString());
      return count ?? 0;
    },

    async submitListing(input: SubmitInput): Promise<SubmitResult> {
      const { waId, data, record } = input;
      // Satıcı: aynı numarayla kayıtlı firma varsa ona bağla (numara WhatsApp tarafından doğrulanmıştır)
      const tail = phoneTail(waId);
      let companyId: string | null = null;
      const { data: companies } = await db.from('companies').select('id, phone, whatsapp, is_platform, is_demo').eq('is_demo', false);
      const match = (companies || []).find(
        (c) => !c.is_platform && tail.length === 10 && (phoneTail(c.phone) === tail || phoneTail(c.whatsapp) === tail)
      );
      if (match) companyId = match.id;

      const { data: seller, error: sellerErr } = await db
        .from('whatsapp_sellers')
        .upsert(
          {
            wa_id: waId,
            profile_name: input.profileName,
            contact_name: data.contact_name || null,
            company_name: data.company_name || null,
            company_id: companyId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'wa_id' }
        )
        .select('id')
        .single();
      if (sellerErr || !seller) {
        console.error('[whatsapp] satıcı kaydı:', sellerErr?.message);
        return { ok: false, reason: 'error' };
      }

      if (!companyId) {
        // Kayıtlı firması yoksa ilan "ŞantiyeGO Tedarik" platform hesabıyla, açık etiketle yayınlanır;
        // gelen talepler yöneticiye düşer, satıcı WhatsApp numarasından aranır (migration 42).
        const { data: pc } = await db.rpc('get_platform_company');
        companyId = Array.isArray(pc) && pc[0]?.id ? pc[0].id : null;
      }
      if (!companyId) {
        console.error('[whatsapp] platform firması bulunamadı (migration 42)');
        return { ok: false, reason: 'error' };
      }

      const { data: listingId, error } = await db.rpc('whatsapp_submit_listing', {
        p_wa_id: waId,
        p_seller_id: seller.id,
        p_company_id: companyId,
        p_category_id: record.categoryId,
        p_listing_type: record.listingType,
        p_title: record.title,
        p_slug: record.slug,
        p_description: record.description,
        p_city_id: record.cityId,
        p_district_id: record.districtId,
        p_lat: record.lat,
        p_lng: record.lng,
        p_price_daily: record.priceDaily,
        p_price_weekly: record.priceWeekly,
        p_price_monthly: record.priceMonthly,
        p_price_sale: record.priceSale,
        p_pricing_type: record.pricingType,
        p_price_unit: record.priceUnit,
        p_stock_quantity: record.stockQuantity,
        p_technical_specs: record.technicalSpecs,
        p_images: record.images,
        p_flags: { ...(data.flags || {}), matched_company: !!match },
        p_collected: data,
        p_daily_limit: input.dailyLimit,
      });
      if (error) {
        if (/WHATSAPP_DAILY_LIMIT/.test(error.message)) return { ok: false, reason: 'daily_limit' };
        console.error('[whatsapp] ilan kaydı:', error.message);
        return { ok: false, reason: 'error' };
      }
      return { ok: true, listingId: String(listingId) };
    },

    async notifyAdmins(kind, waId, text, listingId) {
      const ids = new Set<string>();
      const { data: pc } = await db.from('companies').select('user_id').eq('is_platform', true).limit(1);
      pc?.forEach((r) => r.user_id && ids.add(r.user_id));
      const { data: admins } = await db.from('profiles').select('id').in('role', ['admin', 'super_admin']);
      admins?.forEach((r) => ids.add(r.id));
      const title = kind === 'new_listing' ? 'WhatsApp\'tan yeni ilan' : 'WhatsApp: yetkili bekleniyor';
      const content =
        kind === 'new_listing'
          ? `"${text.slice(0, 80)}" onay bekliyor.`
          : `+${waId} numaralı kullanıcı yetkiliyle görüşmek istiyor: ${text.slice(0, 120)}`;
      const link = kind === 'new_listing' && listingId ? `/admin/whatsapp/ilan/${listingId}` : `/admin/whatsapp/konusma/${waId}`;
      for (const id of ids) {
        await db.rpc('notify_user', { p_user: id, p_type: `whatsapp_${kind}`, p_title: title, p_content: content, p_link: link, p_data: { wa_id: waId, listing_id: listingId ?? null } });
      }
    },
  };
}

function extFor(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime.startsWith('audio/ogg')) return 'ogg';
  if (mime.includes('mpeg')) return 'mp3';
  if (mime.includes('mp4') || mime.includes('aac')) return 'm4a';
  if (mime.includes('amr')) return 'amr';
  return 'jpg';
}

export function createSupabaseMediaStore(db: SupabaseClient): MediaStore {
  const folder = (waId: string) => crypto.createHash('sha256').update(waId).digest('hex').slice(0, 16);
  return {
    async savePhoto(waId, file) {
      const path = `whatsapp/${folder(waId)}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extFor(file.mimeType)}`;
      const { error } = await db.storage.from('listing-photos').upload(path, file.data, { contentType: file.mimeType, upsert: false });
      if (error) {
        console.error('[whatsapp] fotoğraf yüklenemedi:', error.message);
        return null;
      }
      return db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
    },
    async saveAudio(waId, file) {
      const path = `${folder(waId)}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extFor(file.mimeType)}`;
      const { error } = await db.storage.from('whatsapp-media').upload(path, file.data, { contentType: file.mimeType, upsert: false });
      return error ? null : path;
    },
  };
}

let categoryCache: { at: number; value: CategoryInfo[] } | null = null;

export async function loadCategories(db: SupabaseClient): Promise<CategoryInfo[]> {
  if (categoryCache && Date.now() - categoryCache.at < 10 * 60 * 1000) return categoryCache.value;
  const { data, error } = await db.from('categories').select('id, slug, name, parent_id, is_active, order_index, allowed_listing_types').order('order_index');
  if (error || !data) throw new Error(`categories: ${error?.message}`);
  // Bot yalnız satılık/kiralık ilan alır; sadece hizmet verilen kategoriler (İnşaat Hizmetleri) sitedeki formdan girilir.
  const active = data.filter(
    (c) => c.is_active !== false && (c.parent_id || !c.allowed_listing_types || c.allowed_listing_types.some((t: string) => t !== 'service'))
  );
  const slugById = new Map(active.map((c) => [c.id, c.slug]));
  const value: CategoryInfo[] = active
    .filter((c) => !c.parent_id || slugById.has(c.parent_id))
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name, parentSlug: c.parent_id ? slugById.get(c.parent_id) || null : null }));
  categoryCache = { at: Date.now(), value };
  return value;
}

export function createSupabaseGeo(db: SupabaseClient): GeoResolver {
  return createGeoResolver(
    async () => {
      const [{ data: cities }, { data: districts }] = await Promise.all([
        db.from('cities').select('id, name'),
        db.from('districts').select('id, city_id, name').range(0, 4999),
      ]);
      return {
        cities: (cities || []).map((c) => ({ id: c.id, name: c.name })),
        districts: (districts || []).map((d) => ({ id: d.id, cityId: d.city_id, name: d.name })),
      };
    },
    async (lat, lng) => {
      const { data } = await db.rpc('whatsapp_nearest_district', { p_lat: lat, p_lng: lng });
      const r = Array.isArray(data) ? data[0] : null;
      return r ? { cityId: r.city_id, cityName: r.city_name, districtId: r.district_id, districtName: r.district_name } : null;
    }
  );
}
