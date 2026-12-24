-- 54: İlan paylaşım sistemi
--   * her ilana otomatik kısa kod (santiyego.com/i/AB12CD)
--   * paylaşım ekranı ve bağlantı ziyaretleri için olay kaydı (ham IP / kullanıcı bilgisi TUTULMAZ)
--   * yalnız yöneticinin okuyabildiği ilan bazlı istatistik
-- Tablolara istemciden doğrudan erişim yoktur; her şey aşağıdaki fonksiyonlardan geçer.

create table if not exists public.listing_share_links (
  code       text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  listing_id uuid not null unique references public.listings(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.listing_share_events (
  id           bigint generated always as identity primary key,
  listing_id   uuid not null references public.listings(id) on delete cascade,
  event_type   text not null check (event_type in
                 ('share_click','image_download','link_copy','text_copy','visit','quote_request','booking')),
  channel      text not null default 'direct' check (channel in ('instagram','whatsapp','qr','share_menu','direct')),
  -- Günlük değişen gizli tuzla üretilen özet: kişiye geri götürülemez, günler arasında eşleşmez.
  visitor_hash text check (visitor_hash is null or length(visitor_hash) = 32),
  format       text check (format is null or format in ('story','whatsapp','post')),
  template     text check (template is null or template in ('dark','light','photo')),
  ref_id       uuid,
  created_at   timestamptz not null default now()
);

create index if not exists listing_share_events_listing_idx
  on public.listing_share_events (listing_id, event_type, created_at);
create index if not exists listing_share_events_created_idx
  on public.listing_share_events (created_at);
-- Aynı teklif / rezervasyon iki kez sayılmaz.
create unique index if not exists listing_share_events_ref_idx
  on public.listing_share_events (event_type, ref_id) where ref_id is not null;

alter table public.listing_share_links  enable row level security;
alter table public.listing_share_events enable row level security;
revoke all on public.listing_share_links, public.listing_share_events from public, anon, authenticated;
grant select, insert, update, delete on public.listing_share_links, public.listing_share_events to service_role;

-- ── Kısa kod ────────────────────────────────────────────────
-- Karışan karakterler (0/O, 1/I/L) yoktur: görselden elle yazılabilir.
create or replace function public.assign_listing_share_code(p_listing_id uuid)
returns text language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare
  c_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
  v_found text;
begin
  select code into v_found from public.listing_share_links where listing_id = p_listing_id;
  if v_found is not null then return v_found; end if;
  for i in 1..20 loop
    select string_agg(substr(c_alpha, 1 + floor(random() * length(c_alpha))::int, 1), '')
      into v_code from generate_series(1, 6);
    insert into public.listing_share_links (code, listing_id) values (v_code, p_listing_id)
      on conflict do nothing;
    select code into v_found from public.listing_share_links where listing_id = p_listing_id;
    if v_found is not null then return v_found; end if;
  end loop;
  raise exception 'Kısa bağlantı üretilemedi.';
end $f$;
revoke all on function public.assign_listing_share_code(uuid) from public, anon, authenticated;

create or replace function public.listings_share_code_trg()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  perform public.assign_listing_share_code(new.id);
  return new;
exception when others then
  -- Kısa bağlantı sorunu ilan kaydını asla engellemez.
  raise warning 'listings_share_code_trg: %', sqlerrm;
  return new;
end $f$;
revoke all on function public.listings_share_code_trg() from public, anon, authenticated;

drop trigger if exists listings_share_code on public.listings;
create trigger listings_share_code after insert on public.listings
  for each row execute function public.listings_share_code_trg();

do $b$
begin
  perform public.assign_listing_share_code(id) from public.listings where status <> 'deleted';
end $b$;

-- Yalnız yayındaki ilanın kodu verilir (yayında olmayan ilanın varlığı sızdırılmaz).
create or replace function public.get_listing_share_code(p_listing_id uuid)
returns text language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select s.code from public.listing_share_links s
  join public.listings l on l.id = s.listing_id
  where s.listing_id = p_listing_id and l.status = 'active'
$f$;
revoke all on function public.get_listing_share_code(uuid) from public;
grant execute on function public.get_listing_share_code(uuid) to anon, authenticated, service_role;

create or replace function public.resolve_share_code(p_code text)
returns table (listing_id uuid, slug text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select l.id, coalesce(nullif(l.slug, ''), l.id::text)::text
  from public.listing_share_links s
  join public.listings l on l.id = s.listing_id
  where s.code = upper(p_code) and l.status = 'active'
$f$;
revoke all on function public.resolve_share_code(text) from public;
grant execute on function public.resolve_share_code(text) to anon, authenticated, service_role;

-- ── Olay kaydı (yalnız sunucu / service_role) ───────────────
create or replace function public.record_listing_share_event(
  p_listing_id uuid, p_event text, p_channel text default 'direct', p_visitor_hash text default null,
  p_format text default null, p_template text default null, p_ref_id uuid default null)
returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if not exists (select 1 from public.listings where id = p_listing_id and status = 'active') then
    return false;
  end if;

  if p_event in ('quote_request', 'booking') then
    -- Dönüşüm yalnız gerçekten oluşmuş, bu ilana ait ve yeni bir kayıt için sayılır.
    if p_ref_id is null then return false; end if;
    if p_event = 'quote_request' and not exists (
         select 1 from public.quote_requests q
         where q.id = p_ref_id and q.listing_id = p_listing_id and q.created_at > now() - interval '1 hour') then
      return false;
    end if;
    if p_event = 'booking' and not exists (
         select 1 from public.bookings b
         where b.id = p_ref_id and b.listing_id = p_listing_id and b.created_at > now() - interval '1 hour') then
      return false;
    end if;
  elsif p_visitor_hash is not null then
    -- Aynı kişinin sayfa yenilemesi / çift dokunması sayıyı şişirmesin.
    if exists (
      select 1 from public.listing_share_events e
      where e.listing_id = p_listing_id and e.event_type = p_event and e.channel = p_channel
        and e.visitor_hash = p_visitor_hash
        and e.format is not distinct from p_format
        and e.created_at > now() - interval '10 seconds') then
      return false;
    end if;
  end if;

  insert into public.listing_share_events
    (listing_id, event_type, channel, visitor_hash, format, template, ref_id)
  values (p_listing_id, p_event, coalesce(p_channel, 'direct'), p_visitor_hash, p_format, p_template,
          case when p_event in ('quote_request', 'booking') then p_ref_id end)
  on conflict do nothing;
  return found;
end $f$;
revoke all on function public.record_listing_share_event(uuid, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.record_listing_share_event(uuid, text, text, text, text, text, uuid) to service_role;

-- ── Yönetici istatistiği ────────────────────────────────────
create or replace function public.admin_listing_share_stats(p_days int default 30)
returns table (
  listing_id uuid, title text, slug text, status text, company_name text, code text,
  image_downloads bigint, share_clicks bigint, copies bigint,
  visits bigint, unique_visitors bigint, qr_visitors bigint,
  instagram_visits bigint, whatsapp_visits bigint, other_visits bigint,
  share_quotes bigint, share_bookings bigint, total_quotes bigint, total_bookings bigint)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare v_since timestamptz := case when coalesce(p_days, 0) <= 0 then '-infinity'::timestamptz
                                    else now() - make_interval(days => least(p_days, 3650)) end;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekir.' using errcode = '42501';
  end if;
  return query
  with ev as (
    select e.listing_id lid,
      count(*) filter (where event_type = 'image_download') dl,
      count(*) filter (where event_type = 'share_click') sc,
      count(*) filter (where event_type in ('link_copy', 'text_copy')) cp,
      count(*) filter (where event_type = 'visit') vi,
      count(distinct visitor_hash) filter (where event_type = 'visit') uv,
      count(distinct visitor_hash) filter (where event_type = 'visit' and channel = 'qr') qr,
      count(*) filter (where event_type = 'visit' and channel = 'instagram') ig,
      count(*) filter (where event_type = 'visit' and channel = 'whatsapp') wa,
      count(*) filter (where event_type = 'visit' and channel in ('direct', 'share_menu', 'qr')) ot,
      count(*) filter (where event_type = 'quote_request') sq,
      count(*) filter (where event_type = 'booking') sb
    from public.listing_share_events e where e.created_at >= v_since group by e.listing_id
  ), qt as (
    select q.listing_id lid, count(*) n from public.quote_requests q
    where q.listing_id is not null and q.created_at >= v_since group by q.listing_id
  ), bk as (
    select b.listing_id lid, count(*) n from public.bookings b
    where b.listing_id is not null and b.created_at >= v_since group by b.listing_id
  )
  select l.id, l.title::text, coalesce(nullif(l.slug, ''), l.id::text)::text, l.status::text, c.name::text, s.code,
    coalesce(ev.dl, 0), coalesce(ev.sc, 0), coalesce(ev.cp, 0),
    coalesce(ev.vi, 0), coalesce(ev.uv, 0), coalesce(ev.qr, 0),
    coalesce(ev.ig, 0), coalesce(ev.wa, 0), coalesce(ev.ot, 0),
    coalesce(ev.sq, 0), coalesce(ev.sb, 0), coalesce(qt.n, 0), coalesce(bk.n, 0)
  from public.listings l
  join public.companies c on c.id = l.company_id
  left join public.listing_share_links s on s.listing_id = l.id
  left join ev on ev.lid = l.id
  left join qt on qt.lid = l.id
  left join bk on bk.lid = l.id
  where l.status = 'active' or ev.lid is not null
  order by coalesce(ev.vi, 0) desc, coalesce(ev.sc, 0) + coalesce(ev.dl, 0) desc, l.created_at desc
  limit 1000;
end $f$;
revoke all on function public.admin_listing_share_stats(int) from public, anon;
grant execute on function public.admin_listing_share_stats(int) to authenticated, service_role;

-- ── Onay bildirimi paylaşım ekranını açar ───────────────────
create or replace function public.trg_notify_listing_moderation()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare v_owner uuid;
begin
  select c.user_id into v_owner from public.companies c where c.id = new.company_id;
  if new.status::text = 'active' then
    perform public.notify_user(v_owner, 'listing_approved', 'İlanınız Yayında',
      '"' || left(new.title, 80) || '" ilanınız yayına alındı. Ücretsiz reklam görseliniz hazır, şimdi paylaşın.',
      '/firma-paneli?paylas=' || new.id, jsonb_build_object('listing_id', new.id));
  elsif new.status::text = 'rejected' then
    perform public.notify_user(v_owner, 'listing_rejected', 'İlanınız Onaylanmadı',
      '"' || left(new.title, 80) || '" ilanınız yayın kurallarına uymadığı için onaylanmadı.',
      '/firma-paneli', jsonb_build_object('listing_id', new.id));
  end if;
  return new;
exception when others then
  raise warning 'trg_notify_listing_moderation: %', sqlerrm;
  return new;
end $f$;
