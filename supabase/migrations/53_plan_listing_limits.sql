-- 53: Paketlerdeki ilan sınırı (membership_plans.listing_limit) veritabanında uygulanır.
-- Ücretsiz 3, Pro 15, Filo sınırsız (>= 999). Sınır paket tablosundan okunur; burada sayı yazmaz.
-- Sayılan: yayında, onay bekleyen, rezerve, bakımda. Pasif / taslak / reddedilen / silinen sayılmaz.
-- Paketi biten firmanın ilanları kapanmaz; yalnızca sınırın altına inene kadar yeni ilan ekleyemez.
-- Muaf: yönetici, servis rolü (WhatsApp botu) ve ŞantiyeGO Tedarik (is_platform).
-- Migration 46'nın (canlıya uygulanmamış tek sayılı kota) yerine geçer.

drop trigger if exists listings_quota_guard on public.listings;
drop function if exists public.enforce_free_listing_quota();
delete from public.system_settings where key = 'free_listing_quota';

create or replace function public.listing_allowance(p_company_id uuid, p_exclude uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare v_plan record; v_used int;
begin
  select p.id, p.name, p.listing_limit into v_plan
    from public.company_subscriptions s
    join public.membership_plans p on p.id = s.plan_id
   where s.company_id = p_company_id and s.status = 'active' and s.current_period_end > now()
   order by s.current_period_start desc nulls last, s.created_at desc
   limit 1;
  if v_plan.id is null then
    select id, name, listing_limit into v_plan from public.membership_plans where id = 'free';
  end if;
  select count(*) into v_used from public.listings l
   where l.company_id = p_company_id
     and l.status in ('active', 'pending_approval', 'reserved', 'maintenance')
     and l.id is distinct from p_exclude;
  return jsonb_build_object(
    'plan_name', v_plan.name,
    'limit', coalesce(v_plan.listing_limit, 3),
    'unlimited', coalesce(v_plan.listing_limit, 3) >= 999
                 or coalesce((select is_platform from public.companies where id = p_company_id), false),
    'used', v_used);
end $f$;
revoke all on function public.listing_allowance(uuid, uuid) from public, anon, authenticated;

create or replace function public.get_my_listing_allowance()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_company uuid;
begin
  select id into v_company from public.companies where user_id = auth.uid() order by created_at limit 1;
  if v_company is null then return null; end if;
  return public.listing_allowance(v_company);
end $f$;
revoke all on function public.get_my_listing_allowance() from public, anon;
grant execute on function public.get_my_listing_allowance() to authenticated;

create or replace function public.listings_quota_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
declare
  v_counted text[] := array['active', 'pending_approval', 'reserved', 'maintenance'];
  v jsonb;
begin
  if not (new.status::text = any (v_counted)) then return new; end if;
  -- Zaten sayılan bir ilanın düzenlenmesi serbest
  if tg_op = 'UPDATE' and old.status::text = any (v_counted) and old.company_id = new.company_id then
    return new;
  end if;
  if session_user in ('postgres', 'supabase_admin') or coalesce(auth.role(), '') = 'service_role' or public.is_admin() then
    return new;
  end if;
  -- Aynı firmanın eşzamanlı eklemeleri sırayla sayılsın
  perform pg_advisory_xact_lock(hashtext('listing_quota:' || new.company_id::text));
  v := public.listing_allowance(new.company_id, new.id);
  if not (v->>'unlimited')::boolean and (v->>'used')::int >= (v->>'limit')::int then
    raise exception 'Paketinizin ilan hakkı doldu (%/%). Bir ilanınızı yayından kaldırın ya da Üyelik sayfasından paketinizi yükseltin.',
      v->>'used', v->>'limit' using errcode = 'P0001';
  end if;
  return new;
end $f$;
revoke all on function public.listings_quota_guard() from public, anon, authenticated;

-- Ada göre sıra: listings_moderation_guard (durumu belirler) önce, bu kural sonra çalışır.
create trigger listings_quota_guard
  before insert or update of status, company_id on public.listings
  for each row execute function public.listings_quota_guard();
