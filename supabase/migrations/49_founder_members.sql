-- ==============================================================================
-- ŞANTİYE GO – 49: KURUCU ÜYE PROGRAMI
-- İlk 50 firma "kurucu üye" olur: yıllık paketler %50 indirimli, fiyat 2 yıl sabit.
-- Kurucu üyeliği yalnızca yönetici verir (admin → Kurucu Üyeler). Ödeme sistemi kapalı olsa da
-- yer şimdiden ayrılır; ödeme açıldığında indirim yıllık fiyata uygulanır.
-- Kod tarafı: src/lib/founder.ts (aynı sabitler).
-- Tamamı idempotent.
-- ==============================================================================

create table if not exists public.founder_members (
  company_id uuid primary key references public.companies(id) on delete cascade,
  seat_no integer not null unique check (seat_no between 1 and 50),
  discount_percent integer not null default 50 check (discount_percent between 0 and 100),
  price_locked_until timestamptz not null,
  note text,
  granted_by uuid,
  created_at timestamptz not null default now()
);

alter table public.founder_members enable row level security;
revoke all on public.founder_members from anon;

drop policy if exists founder_members_admin_all on public.founder_members;
create policy founder_members_admin_all on public.founder_members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Firma sahibi kendi kurucu kaydını görebilir (yalnızca okuma).
drop policy if exists founder_members_owner_read on public.founder_members;
create policy founder_members_owner_read on public.founder_members
  for select to authenticated
  using (exists (select 1 from public.companies c where c.id = company_id and c.user_id = auth.uid()));

-- Kalan yer sayısı (herkese açık; yalnızca bir sayı döner).
create or replace function public.founder_seats_remaining()
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select greatest(0, 50 - (select count(*)::int from public.founder_members));
$$;
revoke all on function public.founder_seats_remaining() from public;
grant execute on function public.founder_seats_remaining() to anon, authenticated, service_role;

-- Kurucu üyelik ver (yalnızca yönetici). Sıradaki boş koltuğu atar.
create or replace function public.grant_founder_seat(p_company_id uuid, p_note text default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_seat integer;
begin
  if not public.is_admin() then
    raise exception 'FOUNDER_NOT_ADMIN' using errcode = '42501';
  end if;
  if not exists (select 1 from public.companies where id = p_company_id) then
    raise exception 'FOUNDER_NO_COMPANY' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.companies where id = p_company_id and (is_platform or is_demo)) then
    raise exception 'FOUNDER_NOT_ELIGIBLE' using errcode = 'P0001';
  end if;

  -- Aynı anda iki yöneticinin aynı koltuğu vermesini engelle.
  perform pg_advisory_xact_lock(hashtext('founder_members'));

  select seat_no into v_seat from public.founder_members where company_id = p_company_id;
  if v_seat is not null then
    return v_seat;
  end if;

  select s into v_seat
    from generate_series(1, 50) s
   where not exists (select 1 from public.founder_members f where f.seat_no = s)
   order by s
   limit 1;
  if v_seat is null then
    raise exception 'FOUNDER_FULL' using errcode = 'P0001';
  end if;

  insert into public.founder_members (company_id, seat_no, discount_percent, price_locked_until, note, granted_by)
  values (p_company_id, v_seat, 50, now() + interval '24 months', nullif(trim(p_note), ''), auth.uid());

  return v_seat;
end;
$$;
revoke all on function public.grant_founder_seat(uuid, text) from public, anon;
grant execute on function public.grant_founder_seat(uuid, text) to authenticated;
