-- ==============================================================================
-- ŞANTİYE GO – 50: ŞANTİYEGO EXPRESS (STANDART / EXPRESS TALEP AYRIMI)
--
-- Standart talep : Müteahhit teklif ister; talep bölgedeki en fazla 10 firmaya gider,
--                  firmalar teklif verir, müteahhit seçer.
-- Express talep  : "Siz halledin." Talep HİÇBİR tedarikçiye gitmez; yalnızca ŞantiyeGO
--                  Tedarik platform hesabına düşer. Ekip makineyi bulur, fiyatı
--                  (hizmet bedeli dahil) platform hesabından teklif olarak iletir.
--
-- Kural: Bir talep ya Standart ya Express olur. Standart talep, hiçbir firma teklif
-- vermemişse müteahhidin (veya onun onayıyla yöneticinin) isteğiyle Express'e
-- devredilebilir; o anda tedarikçilerden geri çekilir. Express'ten Standart'a dönüş yok.
--
-- Express iş takibi (tedarikçi fiyatı, satış fiyatı, notlar) express_jobs tablosunda
-- tutulur. Bu tablo yalnızca yöneticiye açıktır: alıcı kendi talebinin tüm sütunlarını
-- okuyabildiği için bu bilgiler quote_requests tablosuna YAZILMAZ.
--
-- Tamamı idempotent.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1) Talep türü
-- ------------------------------------------------------------------------------
alter table public.quote_requests
  add column if not exists fulfillment varchar(10) not null default 'standard';
alter table public.quote_requests
  add column if not exists express_converted_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quote_requests_fulfillment_check') then
    alter table public.quote_requests
      add constraint quote_requests_fulfillment_check check (fulfillment in ('standard', 'express'));
  end if;
end $$;

create index if not exists quote_requests_fulfillment_idx
  on public.quote_requests (fulfillment, created_at desc);

-- ------------------------------------------------------------------------------
-- 2) Express iş takibi (yalnızca yönetici)
-- ------------------------------------------------------------------------------
create table if not exists public.express_jobs (
  request_id uuid primary key references public.quote_requests(id) on delete cascade,
  status varchar(20) not null default 'new'
    check (status in ('new', 'contacted', 'offered', 'won', 'lost')),
  source varchar(20) not null default 'form' check (source in ('form', 'converted')),
  note text,
  cost_total numeric(14, 2) check (cost_total is null or cost_total >= 0),
  sale_total numeric(14, 2) check (sale_total is null or sale_total >= 0),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.express_jobs enable row level security;
revoke all on public.express_jobs from anon;
drop policy if exists express_jobs_admin_all on public.express_jobs;
create policy express_jobs_admin_all on public.express_jobs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------------------
-- 3) Ayar: Express hangi ana kategorilerde açık?
--    Değiştirmek için: update system_settings set value = '{...}' where key = 'express_config';
-- ------------------------------------------------------------------------------
insert into public.system_settings (key, value, description)
values (
  'express_config',
  '{"enabled": true, "root_category_slugs": ["is-makineleri", "nakliye"]}'::jsonb,
  'ŞantiyeGO Express: açık mı ve hangi ana kategorilerde sunulur (malzeme şimdilik kapalı).'
)
on conflict (key) do nothing;

create or replace function public.express_category_allowed(p_category uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with cfg as (
    select coalesce((select value from public.system_settings where key = 'express_config'), '{}'::jsonb) as v
  ),
  root as (
    select coalesce(p.slug, c.slug)::text as slug
      from public.categories c
      left join public.categories p on p.id = c.parent_id
     where c.id = p_category
  )
  select coalesce((select (v ->> 'enabled')::boolean from cfg), false)
     and exists (
       select 1
         from root, cfg
        where root.slug in (select jsonb_array_elements_text(coalesce(cfg.v -> 'root_category_slugs', '[]'::jsonb)))
     );
$$;
revoke all on function public.express_category_allowed(uuid) from public;
grant execute on function public.express_category_allowed(uuid) to anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4) Express talebi platform hesabına yönlendir (iç yardımcı)
-- ------------------------------------------------------------------------------
create or replace function public.express_route_to_platform(p_request_id uuid, p_title text, p_source text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_platform uuid;
  v_admin record;
begin
  select id into v_platform from public.companies where is_platform limit 1;
  if v_platform is not null then
    insert into public.quote_request_recipients (request_id, company_id)
    values (p_request_id, v_platform)
    on conflict do nothing;
  end if;

  insert into public.express_jobs (request_id, source)
  values (p_request_id, case when p_source = 'converted' then 'converted' else 'form' end)
  on conflict (request_id) do nothing;

  for v_admin in select id from public.admin_users where is_active loop
    begin
      perform public.notify_user(
        v_admin.id, 'new_quote_request', 'Yeni ŞantiyeGO Express talebi',
        left(coalesce(p_title, 'Yeni talep'), 120)
          || case when p_source = 'converted' then ' — müşteri talebi Express''e devretti.'
                  else ' — müşteri işi bize bıraktı.' end
          || ' Müşteriyi arayın.',
        '/admin/talepler',
        jsonb_build_object('request_id', p_request_id, 'express', true));
    exception when others then
      raise warning 'express_route_to_platform notify: %', sqlerrm;
    end;
  end loop;
end;
$$;
revoke all on function public.express_route_to_platform(uuid, text, text) from public, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 5) Talep koruması: Express kuralları + türün sonradan değiştirilememesi
--    (34/41'deki quote_requests_guard'ın aynısı; işaretli satırlar yeni)
-- ------------------------------------------------------------------------------
create or replace function public.quote_requests_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_priv boolean := coalesce(auth.role(), '') = 'service_role'
                    or session_user in ('postgres', 'supabase_admin')
                    or current_setting('santiye.internal', true) = 'on';
begin
  if v_priv then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if v_uid is null or new.buyer_id is distinct from v_uid then
      raise exception 'Talep yalnızca oturumdaki kullanıcı adına oluşturulabilir.' using errcode = '42501';
    end if;
    if (select count(*) from public.quote_requests q
         where q.buyer_id = v_uid and q.created_at > now() - interval '1 hour') >= 10 then
      raise exception 'Kısa sürede çok fazla teklif talebi gönderdiniz. Lütfen daha sonra tekrar deneyin.'
        using errcode = 'check_violation';
    end if;
    if new.start_date < current_date - 1 then
      raise exception 'Başlangıç tarihi geçmişte olamaz.' using errcode = '22023';
    end if;
    if new.end_date is not null and new.end_date < new.start_date then
      raise exception 'Bitiş tarihi başlangıçtan önce olamaz.' using errcode = '22023';
    end if;
    -- [50] Express kuralları
    new.fulfillment := coalesce(new.fulfillment, 'standard');
    if new.fulfillment = 'express' then
      if new.request_type = 'single_listing' or new.listing_id is not null then
        raise exception 'ŞantiyeGO Express yalnızca genel talepler için kullanılabilir.' using errcode = '22023';
      end if;
      if not public.express_category_allowed(new.category_id) then
        raise exception 'ŞantiyeGO Express şu an bu kategoride sunulmuyor. Standart talep oluşturabilirsiniz.'
          using errcode = '22023';
      end if;
    end if;
    new.express_converted_at := null;
    -- [50] son
    new.status := 'sent';
    new.is_demo := false;
    new.max_recipients := least(greatest(coalesce(new.max_recipients, 10), 1), 20);
    new.search_radius_km := least(greatest(coalesce(new.search_radius_km, 50), 1), 500);
    new.quantity := least(greatest(coalesce(new.quantity, 1), 1), 100000);
    new.expires_at := now() + interval '7 days';
    new.used_quote_slots := 0;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.buyer_id is distinct from old.buyer_id
     or new.request_type is distinct from old.request_type
     or new.listing_id is distinct from old.listing_id
     or new.category_id is distinct from old.category_id
     or coalesce(new.used_quote_slots, 0) < coalesce(old.used_quote_slots, 0)
     or new.max_quote_slots is distinct from old.max_quote_slots
     or new.credit_cost is distinct from old.credit_cost
     or new.is_demo is distinct from old.is_demo
     or new.created_at is distinct from old.created_at
     -- [50] tür yalnızca convert_quote_request_to_express ile değişir
     or new.fulfillment is distinct from old.fulfillment
     or new.express_converted_at is distinct from old.express_converted_at then
    raise exception 'Talebin temel bilgileri değiştirilemez.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status
     and (new.status not in ('rejected', 'expired') or old.buyer_id is distinct from v_uid) then
    raise exception 'Talep durumu yalnızca teklif kabul edilerek ya da iptal edilerek değişir.'
      using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

-- ------------------------------------------------------------------------------
-- 6) Dağıtım: Express talepler tedarikçilere gitmez
-- ------------------------------------------------------------------------------
create or replace function public.quote_requests_distribute()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_count int;
  v_platform uuid;
  v_admin record;
begin
  -- [50] Express: yalnızca platform hesabı + yönetici bildirimi
  if new.fulfillment = 'express' then
    perform public.express_route_to_platform(new.id, new.title, 'form');
    return new;
  end if;

  if new.request_type = 'single_listing' and new.listing_id is not null then
    insert into public.quote_request_recipients (request_id, company_id)
    select new.id, l.company_id
      from public.listings l
      join public.companies co on co.id = l.company_id
     where l.id = new.listing_id
       and co.user_id <> new.buyer_id
    on conflict do nothing;
  else
    insert into public.quote_request_recipients (request_id, company_id, distance_km)
    select new.id, x.company_id, x.distance_km
      from (
        select l.company_id,
               min(case when new.location is not null and l.location is not null
                        then st_distance(l.location, new.location) / 1000.0 end) as distance_km,
               bool_or(l.district_id = new.district_id) as same_district
          from public.listings l
          join public.categories c on c.id = l.category_id
          join public.companies co on co.id = l.company_id
         where l.status = 'active'
           and co.user_id <> new.buyer_id
           and (c.id = new.category_id or c.parent_id = new.category_id
                or c.id = (select parent_id from public.categories where id = new.category_id))
           and (l.city_id = new.city_id
                or (new.location is not null and l.location is not null
                    and st_dwithin(l.location, new.location, coalesce(new.search_radius_km, 50) * 1000)))
         group by l.company_id
      ) x
     order by x.same_district desc nulls last, x.distance_km asc nulls last, x.company_id
     limit coalesce(new.max_recipients, 10)
    on conflict do nothing;
  end if;

  select count(*) into v_count from public.quote_request_recipients where request_id = new.id;

  if v_count = 0 then
    select id into v_platform from public.companies where is_platform limit 1;
    if v_platform is not null then
      insert into public.quote_request_recipients (request_id, company_id)
      values (new.id, v_platform)
      on conflict do nothing;
    end if;

    for v_admin in select id from public.admin_users where is_active loop
      begin
        perform public.notify_user(
          v_admin.id, 'new_quote_request', 'Firma bulunamayan teklif talebi',
          left(coalesce(new.title, 'Yeni talep'), 120)
            || ' — bölgede uygun firma yok. Müşteriyi arayıp tedarikçi bulun.',
          '/admin/talepler',
          jsonb_build_object('request_id', new.id));
      exception when others then
        raise warning 'quote_requests_distribute notify: %', sqlerrm;
      end;
    end loop;
  end if;

  return new;
end;
$function$;

-- ------------------------------------------------------------------------------
-- 7) Teklif koruması: Express talebe yalnızca platform hesabı teklif verir.
--    Talep satırı kilitlenir; böylece aynı anda "Express'e devret" ile tedarikçi teklifi
--    çakışamaz. (34'teki quotes_guard'ın aynısı; işaretli satırlar yeni)
-- ------------------------------------------------------------------------------
create or replace function public.quotes_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_priv boolean := coalesce(auth.role(), '') = 'service_role'
                    or session_user in ('postgres', 'supabase_admin');
  v_req record;
  v_is_company boolean;
begin
  if v_priv then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- [50] kilitli okuma (convert_quote_request_to_express ile yarışmasın)
    select * into v_req from public.quote_requests where id = new.request_id for no key update;
    if not found then
      raise exception 'Talep bulunamadı.' using errcode = '23503';
    end if;
    if not exists (
      select 1 from public.quote_request_recipients r
       where r.request_id = new.request_id and r.company_id = new.company_id
    ) then
      raise exception 'Bu talep firmanıza iletilmemiş.' using errcode = '42501';
    end if;
    -- [50] Express talebe tedarikçi teklif veremez
    if v_req.fulfillment = 'express'
       and not exists (select 1 from public.companies c where c.id = new.company_id and c.is_platform) then
      raise exception 'Bu talep ŞantiyeGO Express ile yürütülüyor; teklif verilemez.' using errcode = '42501';
    end if;
    if v_req.status not in ('sent', 'quotes_received') or v_req.expires_at < now() then
      raise exception 'Bu talep artık teklif kabul etmiyor.' using errcode = '22023';
    end if;
    if new.price_total is null or new.price_total <= 0 then
      raise exception 'Geçerli bir teklif tutarı giriniz.' using errcode = '22023';
    end if;
    new.status := 'submitted';
    new.is_demo := false;
    new.currency := coalesce(new.currency, 'TRY');
    if new.valid_until is null or new.valid_until > now() + interval '30 days' then
      new.valid_until := now() + interval '3 days';
    end if;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.request_id is distinct from old.request_id
     or new.company_id is distinct from old.company_id
     or new.is_demo is distinct from old.is_demo
     or new.created_at is distinct from old.created_at then
    raise exception 'Teklifin tarafları değiştirilemez.' using errcode = '42501';
  end if;

  v_is_company := exists (select 1 from public.companies c where c.id = old.company_id and c.user_id = v_uid);
  new.updated_at := now();

  if v_is_company then
    if old.status <> 'submitted' then
      raise exception 'Yanıtlanmış teklif değiştirilemez.' using errcode = '42501';
    end if;
    if new.status not in ('submitted', 'withdrawn') then
      raise exception 'Teklifi yalnızca alıcı kabul veya reddedebilir.' using errcode = '42501';
    end if;
    return new;
  end if;

  if exists (select 1 from public.quote_requests q where q.id = old.request_id and q.buyer_id = v_uid) then
    if new.price_total is distinct from old.price_total
       or new.price_unit is distinct from old.price_unit
       or new.listing_id is distinct from old.listing_id
       or new.notes is distinct from old.notes
       or new.valid_until is distinct from old.valid_until
       or new.is_operator_included is distinct from old.is_operator_included
       or new.is_fuel_included is distinct from old.is_fuel_included
       or new.is_transport_included is distinct from old.is_transport_included then
      raise exception 'Teklif içeriğini yalnızca firma değiştirebilir.' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if old.status <> 'submitted' or new.status not in ('accepted', 'rejected') then
        raise exception 'Bu teklif artık yanıtlanamaz.' using errcode = '42501';
      end if;
      if new.status = 'accepted' and old.valid_until < now() then
        raise exception 'Teklifin geçerlilik süresi dolmuş.' using errcode = '22023';
      end if;
    end if;
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;
  raise exception 'Bu teklif üzerinde yetkiniz yok.' using errcode = '42501';
end;
$function$;

-- ------------------------------------------------------------------------------
-- 8) Standart talebi Express'e devret (alıcı veya yönetici)
-- ------------------------------------------------------------------------------
create or replace function public.convert_quote_request_to_express(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_req record;
begin
  select * into v_req from public.quote_requests where id = p_request_id for update;
  if not found then
    raise exception 'Talep bulunamadı.' using errcode = 'P0002';
  end if;
  if v_uid is null or (v_req.buyer_id is distinct from v_uid and not public.is_admin()) then
    raise exception 'Bu talep üzerinde yetkiniz yok.' using errcode = '42501';
  end if;
  if v_req.fulfillment = 'express' then
    return;
  end if;
  if v_req.status not in ('sent', 'quotes_received') or v_req.expires_at < now() then
    raise exception 'Bu talep artık açık değil.' using errcode = '22023';
  end if;
  if v_req.request_type = 'single_listing' or v_req.listing_id is not null then
    raise exception 'ŞantiyeGO Express yalnızca genel talepler için kullanılabilir.' using errcode = '22023';
  end if;
  if not public.express_category_allowed(v_req.category_id) then
    raise exception 'ŞantiyeGO Express şu an bu kategoride sunulmuyor.' using errcode = '22023';
  end if;
  -- Bir firma teklif verdiyse (geri çekilmiş veya reddedilmiş olsa bile) talep artık
  -- o firmalarındır; Express'e alınmaz.
  if exists (
    select 1 from public.quotes q
      join public.companies c on c.id = q.company_id
     where q.request_id = p_request_id and not c.is_platform
  ) then
    raise exception 'Bu talebe firmalar teklif verdi; Express''e devredilemez. Gelen teklifleri değerlendirebilirsiniz.'
      using errcode = '22023';
  end if;

  perform set_config('santiye.internal', 'on', true);
  update public.quote_requests
     set fulfillment = 'express', express_converted_at = now(), updated_at = now()
   where id = p_request_id;
  perform set_config('santiye.internal', 'off', true);

  -- Tedarikçilerden geri çek
  delete from public.quote_request_recipients r
   using public.companies c
   where r.request_id = p_request_id
     and c.id = r.company_id
     and not c.is_platform;

  perform public.express_route_to_platform(p_request_id, v_req.title, 'converted');
end;
$$;
revoke all on function public.convert_quote_request_to_express(uuid) from public, anon;
grant execute on function public.convert_quote_request_to_express(uuid) to authenticated;
