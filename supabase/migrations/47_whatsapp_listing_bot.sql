-- ==============================================================================
-- ŞANTİYE GO – 47: WHATSAPP İLAN BOTU + YAYIN AKIŞI SIRALAMA DÜZELTMESİ
-- Tamamı idempotent; Supabase SQL Editor'de tek seferde çalıştırılabilir.
--
-- 1) WhatsApp tabloları (yalnızca yönetici ve sunucu erişir):
--      whatsapp_sellers       telefon numarasına göre hafif satıcı kaydı
--      whatsapp_sessions      numara başına konuşma durumu (durum makinesi)
--      whatsapp_messages      gelen/giden her mesaj; wamid benzersiz (tekrar işleme yok)
--      whatsapp_blocklist     engellenen numaralar
--      whatsapp_listing_meta  bot ilanının özel bilgileri (satıcı, uyarılar) – ilan tablosu
--                             herkese açık okunduğu için telefon burada, ilanda DEĞİL
-- 2) listings.source ('web' | 'whatsapp' | 'admin')
-- 3) whatsapp_submit_listing(): bot ilanını "onay bekliyor" olarak ekler; günlük limit ve
--    konum (WhatsApp konumu > ilçe merkezi > il merkezi) burada uygulanır.
-- 4) whatsapp_nearest_district(): WhatsApp konum mesajından il/ilçe bulur.
-- 5) search_listings_advanced: konum yokken sıralama rastgele UUID'ye düşüyordu; ilanlar
--    sayfalar arasında yer değiştirip "kaybolmuş / çift" görünüyordu. Artık en yeni önce.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1) Tablolar
-- ------------------------------------------------------------------------------
create table if not exists public.whatsapp_sellers (
  id uuid primary key default gen_random_uuid(),
  wa_id text not null unique,
  profile_name text,
  contact_name text,
  company_name text,
  company_id uuid references public.companies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.whatsapp_sessions (
  wa_id text primary key,
  seller_id uuid references public.whatsapp_sellers(id) on delete set null,
  state text not null default 'greeting',
  data jsonb not null default '{}'::jsonb,
  profile_name text,
  handed_off boolean not null default false,
  handoff_reason text,
  handed_off_at timestamptz,
  strikes integer not null default 0,
  version integer not null default 0,
  last_inbound_at timestamptz,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists whatsapp_sessions_handed_off_idx
  on public.whatsapp_sessions (handed_off, last_message_at desc);

create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  wamid text not null unique,
  wa_id text not null,
  direction text not null check (direction in ('in', 'out')),
  msg_type text not null,
  content text,
  media_ref text,
  status text,
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_messages_wa_id_idx
  on public.whatsapp_messages (wa_id, created_at desc);

create table if not exists public.whatsapp_blocklist (
  wa_id text primary key,
  reason text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.whatsapp_listing_meta (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  seller_id uuid references public.whatsapp_sellers(id) on delete set null,
  wa_id text not null,
  flags jsonb not null default '{}'::jsonb,
  collected jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_listing_meta_wa_idx
  on public.whatsapp_listing_meta (wa_id, created_at desc);

-- RLS: yalnızca yönetici (sunucu service_role ile RLS'i zaten atlar)
do $$
declare t text;
begin
  foreach t in array array['whatsapp_sellers','whatsapp_sessions','whatsapp_messages','whatsapp_blocklist','whatsapp_listing_meta']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_all', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_all', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ------------------------------------------------------------------------------
-- 2) İlan kaynağı
-- ------------------------------------------------------------------------------
alter table public.listings add column if not exists source varchar(20) not null default 'web';
create index if not exists listings_source_status_idx on public.listings (source, status, created_at desc);

-- ------------------------------------------------------------------------------
-- 3) Bot ilanını ekle
-- ------------------------------------------------------------------------------
create or replace function public.whatsapp_submit_listing(
  p_wa_id text,
  p_seller_id uuid,
  p_company_id uuid,
  p_category_id uuid,
  p_listing_type listing_type,
  p_title text,
  p_slug text,
  p_description text,
  p_city_id integer,
  p_district_id integer,
  p_lat double precision,
  p_lng double precision,
  p_price_daily numeric,
  p_price_weekly numeric,
  p_price_monthly numeric,
  p_price_sale numeric,
  p_pricing_type text,
  p_price_unit text,
  p_stock_quantity integer,
  p_technical_specs jsonb,
  p_images text[],
  p_flags jsonb,
  p_collected jsonb,
  p_daily_limit integer default 5
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
  v_location geography;
  v_id uuid;
begin
  select count(*) into v_count
    from public.whatsapp_listing_meta
   where wa_id = p_wa_id and created_at > now() - interval '24 hours';
  if v_count >= coalesce(p_daily_limit, 5) then
    raise exception 'WHATSAPP_DAILY_LIMIT' using errcode = 'P0001';
  end if;

  if p_lat is not null and p_lng is not null then
    v_location := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  else
    select d.location into v_location from public.districts d where d.id = p_district_id;
    if v_location is null then
      select c.location into v_location from public.cities c where c.id = p_city_id;
    end if;
  end if;
  if v_location is null then
    raise exception 'WHATSAPP_NO_LOCATION' using errcode = 'P0001';
  end if;

  insert into public.listings (
    company_id, category_id, title, slug, description, listing_type,
    price_daily, price_weekly, price_monthly, price_sale, currency,
    status, city_id, district_id, location, technical_specs, images, is_demo,
    pricing_type, price_unit, stock_quantity, source
  ) values (
    p_company_id, p_category_id, left(p_title, 200), p_slug, p_description, p_listing_type,
    p_price_daily, p_price_weekly, p_price_monthly, p_price_sale, 'TRY',
    'pending_approval', p_city_id, p_district_id, v_location, coalesce(p_technical_specs, '{}'::jsonb),
    coalesce(p_images, '{}'::text[]), false,
    coalesce(p_pricing_type, 'fixed'), p_price_unit, coalesce(p_stock_quantity, 1), 'whatsapp'
  ) returning id into v_id;

  insert into public.whatsapp_listing_meta (listing_id, seller_id, wa_id, flags, collected)
  values (v_id, p_seller_id, p_wa_id, coalesce(p_flags, '{}'::jsonb), coalesce(p_collected, '{}'::jsonb));

  return v_id;
end;
$$;
revoke all on function public.whatsapp_submit_listing(text, uuid, uuid, uuid, listing_type, text, text, text, integer, integer, double precision, double precision, numeric, numeric, numeric, numeric, text, text, integer, jsonb, text[], jsonb, jsonb, integer) from public, anon, authenticated;
grant execute on function public.whatsapp_submit_listing(text, uuid, uuid, uuid, listing_type, text, text, text, integer, integer, double precision, double precision, numeric, numeric, numeric, numeric, text, text, integer, jsonb, text[], jsonb, jsonb, integer) to service_role;

-- ------------------------------------------------------------------------------
-- 4) Konumdan en yakın ilçe
-- ------------------------------------------------------------------------------
create or replace function public.whatsapp_nearest_district(p_lat double precision, p_lng double precision)
returns table (district_id integer, district_name text, city_id integer, city_name text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id, d.name::text, c.id, c.name::text
    from public.districts d
    join public.cities c on c.id = d.city_id
   where d.location is not null
   order by d.location <-> st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
   limit 1;
$$;
revoke all on function public.whatsapp_nearest_district(double precision, double precision) from public, anon, authenticated;
grant execute on function public.whatsapp_nearest_district(double precision, double precision) to service_role;

-- ------------------------------------------------------------------------------
-- 5) Arama sıralaması: eşitlikte / konum yokken en yeni önce (kararlı sayfalama)
-- ------------------------------------------------------------------------------
create or replace function public.search_listings_advanced(
  p_user_lat double precision,
  p_user_lng double precision,
  p_radius_km double precision default 25.0,
  p_category_id uuid default null,
  p_subcategory_slug text default null,
  p_keyword text default null,
  p_city_id integer default null,
  p_district_id integer default null,
  p_neighborhood_id integer default null,
  p_postal_code character varying default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_listing_type listing_type default null,
  p_operator_included boolean default null,
  p_fuel_included boolean default null,
  p_transport_included boolean default null,
  p_status listing_status default 'active',
  p_sort_by text default 'distance',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid, company_id uuid, company_name character varying, company_logo text,
  company_phone character varying, company_whatsapp character varying,
  category_id uuid, category_name character varying, category_slug character varying,
  title character varying, slug character varying, description text, listing_type listing_type,
  price_daily numeric, price_weekly numeric, price_monthly numeric, price_sale numeric,
  currency character varying, is_operator_included boolean, is_fuel_included boolean,
  is_transport_included boolean, status listing_status, city_name character varying,
  district_name character varying, neighborhood_name character varying, postal_code character varying,
  lat double precision, lng double precision, technical_specs jsonb, images text[],
  distance_km double precision, is_demo boolean, created_at timestamp with time zone, total_count bigint
)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  user_geo geography;
begin
  if p_user_lat is not null and p_user_lng is not null then
    user_geo := st_setsrid(st_makepoint(p_user_lng, p_user_lat), 4326)::geography;
  end if;

  return query
  with filtered as (
    select
      l.id, l.company_id, c.name as company_name, c.logo_url as company_logo,
      ''::varchar as company_phone, ''::varchar as company_whatsapp,
      l.category_id, cat.name as category_name, cat.slug as category_slug,
      l.title, l.slug, l.description, l.listing_type,
      l.price_daily, l.price_weekly, l.price_monthly, l.price_sale, l.currency,
      l.is_operator_included, l.is_fuel_included, l.is_transport_included, l.status,
      ci.name as city_name, di.name as district_name,
      ''::varchar as neighborhood_name, ''::varchar as postal_code,
      st_y(l.location::geometry) as lat, st_x(l.location::geometry) as lng,
      l.technical_specs, l.images,
      case when user_geo is not null
        then round((st_distance(l.location, user_geo) / 1000.0)::numeric, 1)::double precision
        else null end as distance_km_val,
      l.is_demo, l.created_at,
      count(*) over() as total_count
    from public.listings l
    join public.companies c on l.company_id = c.id
    left join public.categories cat on l.category_id = cat.id
    left join public.cities ci on l.city_id = ci.id
    left join public.districts di on l.district_id = di.id
    where (p_status is null or l.status = p_status)
      and (l.status != 'deleted')
      and (p_radius_km is null or p_radius_km <= 0 or user_geo is null
           or st_dwithin(l.location, user_geo, p_radius_km * 1000.0))
      and (p_category_id is null or l.category_id = p_category_id or cat.parent_id = p_category_id)
      and (p_subcategory_slug is null or cat.slug = p_subcategory_slug)
      and (p_city_id is null or l.city_id = p_city_id)
      and (p_district_id is null or l.district_id = p_district_id)
      and (p_keyword is null
           or l.title ilike '%' || p_keyword || '%'
           or l.description ilike '%' || p_keyword || '%'
           or c.name ilike '%' || p_keyword || '%')
      and (p_listing_type is null or l.listing_type = p_listing_type)
      and (p_min_price is null or coalesce(l.price_daily, l.price_sale, 0) >= p_min_price)
      and (p_max_price is null or coalesce(l.price_daily, l.price_sale, 99999999) <= p_max_price)
      and (p_operator_included is null or l.is_operator_included = p_operator_included)
      and (p_fuel_included is null or l.is_fuel_included = p_fuel_included)
      and (p_transport_included is null or l.is_transport_included = p_transport_included)
  )
  select
    f.id, f.company_id, f.company_name, f.company_logo, f.company_phone, f.company_whatsapp,
    f.category_id, f.category_name, f.category_slug, f.title, f.slug, f.description, f.listing_type,
    f.price_daily, f.price_weekly, f.price_monthly, f.price_sale, f.currency,
    f.is_operator_included, f.is_fuel_included, f.is_transport_included, f.status,
    f.city_name, f.district_name, f.neighborhood_name, f.postal_code, f.lat, f.lng,
    f.technical_specs, f.images, f.distance_km_val as distance_km, f.is_demo, f.created_at, f.total_count
  from filtered f
  order by
    case when p_sort_by = 'distance' and user_geo is not null then f.distance_km_val end asc,
    case when p_sort_by = 'price_asc' then coalesce(f.price_daily, f.price_sale) end asc,
    f.created_at desc,
    f.id desc
  limit p_limit
  offset p_offset;
end;
$function$;

-- ------------------------------------------------------------------------------
-- 6) Sesli mesajlar için özel depolama kovası (herkese kapalı; yalnız sunucu yazar)
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('whatsapp-media', 'whatsapp-media', false)
on conflict (id) do nothing;

drop policy if exists whatsapp_media_admin_read on storage.objects;
create policy whatsapp_media_admin_read on storage.objects
  for select to authenticated
  using (bucket_id = 'whatsapp-media' and public.is_admin());
