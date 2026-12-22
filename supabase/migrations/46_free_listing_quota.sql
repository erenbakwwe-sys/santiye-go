-- YERİNE GEÇEN: 53_plan_listing_limits.sql (bu dosya canlıya uygulanmadı).
-- 46: Ücretsiz ilan kotası (varsayılan KAPALI)
--
-- Ne yapar: bir firma en çok N tane "yayında / onay bekleyen / rezerve / bakımda" ilan tutabilir.
-- Yeni ilan eklerken ve pasif bir ilanı yeniden yayına alırken kontrol edilir.
--
-- Açma/kapama: system_settings tablosunda 'free_listing_quota' anahtarı.
--   Kayıt yoksa veya enabled=false ise HİÇBİR sınır uygulanmaz (bu dosya kaydı kapalı oluşturur).
--   Açmak için (örnek, sayı Kaan/Eren kararı):
--     update system_settings set value = '{"enabled": true, "limit": 3}' where key = 'free_listing_quota';
--
-- Muaf: yönetici / servis rolü ve platform hesabı (companies.is_platform).
-- Ücretli paketler (membership_plans) ve teklif kredileri bu kuraldan etkilenmez.
-- Arayüzdeki eşi: src/lib/listing-quota.ts (NEXT_PUBLIC_FREE_LISTING_QUOTA).

insert into public.system_settings (key, value, description)
values (
  'free_listing_quota',
  '{"enabled": false, "limit": null}'::jsonb,
  'Ücretsiz ilan kotası. enabled=true ve limit>0 iken her firma en çok limit kadar yayında/onay bekleyen ilan tutar.'
)
on conflict (key) do nothing;

create or replace function public.enforce_free_listing_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_counted text[] := array['active', 'pending_approval', 'reserved', 'maintenance'];
  v_cfg jsonb;
  v_limit int;
  v_used int;
begin
  -- Yalnız kotaya sayılan bir duruma GİRİŞTE bak (aynı sayılan durumda kalan güncellemeler serbest)
  if not (new.status::text = any (v_counted)) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status::text = any (v_counted) and old.company_id = new.company_id then
    return new;
  end if;

  if session_user in ('postgres', 'supabase_admin')
     or coalesce(auth.role(), '') = 'service_role'
     or public.is_admin() then
    return new;
  end if;

  select value into v_cfg from public.system_settings where key = 'free_listing_quota';
  if v_cfg is null or coalesce((v_cfg ->> 'enabled')::boolean, false) = false then
    return new;
  end if;
  v_limit := nullif(v_cfg ->> 'limit', '')::int;
  if v_limit is null or v_limit <= 0 then
    return new;
  end if;

  if exists (select 1 from public.companies c where c.id = new.company_id and c.is_platform) then
    return new;
  end if;

  -- Aynı firmanın eşzamanlı eklemeleri sırayla sayılsın
  perform pg_advisory_xact_lock(hashtext('free_listing_quota:' || new.company_id::text));

  select count(*) into v_used
  from public.listings l
  where l.company_id = new.company_id
    and l.status::text = any (v_counted)
    and l.id is distinct from new.id;

  if v_used >= v_limit then
    raise exception 'Ücretsiz ilan hakkınız doldu (%/%). Yeni ilan için yayındaki bir ilanınızı pasife alın.', v_used, v_limit
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;
revoke all on function public.enforce_free_listing_quota() from public, anon, authenticated;

-- Ad bilerek "listings_quota_guard": tetikleyiciler ada göre sırayla çalışır, bu kural
-- listings_moderation_guard (INSERT'te durumu pending_approval yapar) SONRASINDA çalışmalı.
drop trigger if exists listings_quota_guard on public.listings;
create trigger listings_quota_guard
  before insert or update of status, company_id on public.listings
  for each row execute function public.enforce_free_listing_quota();
