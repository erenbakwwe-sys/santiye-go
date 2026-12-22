-- ==============================================================================
-- ŞANTİYE GO – 51: HAVALE / EFT İLE PAKET VE KREDİ SATIN ALMA + TEKLİF ÜCRETLENDİRME
--
-- A) Havale / EFT
--    Firma bir paket (üyelik) veya kredi paketi seçer. Sunucu tutarı veritabanındaki
--    fiyattan hesaplar ve talebe özel bir referans kodu (SG-12345) üretir. Firma havaleyi
--    yapıp "Ödemeyi yaptım" der; talep "Onay bekliyor" olur. Paket veya kredi YALNIZCA
--    yönetici onayıyla tanımlanır. Firma kendi paketini/bakiyesini değiştiremez:
--    company_subscriptions yalnızca yöneticiye yazılabilir, bakiye tetikleyiciyle korunur,
--    bu tablonun da istemciye açık yazma yetkisi yoktur (her şey aşağıdaki RPC'lerle).
--
-- B) Teklif ücretlendirmesi (quotes_guard içinde, teklif kaydıyla aynı işlemde)
--    Firma genel bir talebe teklif verdiğinde önce paketinin aylık teklif hakkı kullanılır
--    (Ücretsiz 3, Profesyonel 20, Filo sınırsız). Hak bitince teklif başına kredi düşer.
--    Kredi de yoksa teklif reddedilir. Muaf: ŞantiyeGO Tedarik platform hesabı ve ilana özel
--    talepler (exempt_single_listing). Mod system_settings.quote_credit_config.mode ile
--    yönetilir: OFF (ücretsiz), SHADOW (yalnızca kayıt), ACTIVE (gerçek düşüm).
--
-- C) Temizlik
--    - Uygulamanın kullanmadığı eski kredi RPC'leri (spend_quote_credit,
--      spend_quote_request_credit) istemciye kapatılır.
--    - Kredi defteri herkese açık okunabiliyordu; artık yalnızca firma sahibi ve yönetici.
--
-- Tamamı idempotent.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- A1) Havale talepleri
-- ------------------------------------------------------------------------------
create table if not exists public.bank_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code varchar(16) not null unique,
  company_id uuid not null references public.companies(id) on delete cascade,
  kind varchar(10) not null check (kind in ('plan', 'credits')),
  plan_id varchar references public.membership_plans(id),
  billing_cycle varchar(10) check (billing_cycle in ('monthly', 'yearly')),
  credit_package_id uuid references public.credit_packages(id) on delete set null,
  credits integer check (credits is null or credits > 0),
  item_name text not null,
  amount_kurus bigint not null check (amount_kurus > 0),
  status varchar(20) not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'pending', 'approved', 'rejected', 'cancelled')),
  requested_by uuid,
  paid_marked_at timestamptz,
  reviewed_by uuid,
  reviewed_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bank_transfer_requests_item_check check (
    (kind = 'plan' and plan_id is not null and billing_cycle is not null)
    or (kind = 'credits' and credits is not null)
  )
);

create index if not exists bank_transfer_requests_company_idx
  on public.bank_transfer_requests (company_id, created_at desc);
create index if not exists bank_transfer_requests_status_idx
  on public.bank_transfer_requests (status, created_at desc);

alter table public.bank_transfer_requests enable row level security;
revoke all on public.bank_transfer_requests from anon;
revoke insert, update, delete on public.bank_transfer_requests from authenticated;
grant select on public.bank_transfer_requests to authenticated;

drop policy if exists bank_transfer_requests_read on public.bank_transfer_requests;
create policy bank_transfer_requests_read on public.bank_transfer_requests
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.companies c where c.id = company_id and c.user_id = auth.uid())
  );

-- Benzersiz referans kodu: SG-12345
create or replace function public.bank_transfer_new_code()
returns text
language plpgsql
volatile
set search_path = public, pg_temp
as $$
declare
  v_code text;
  i int;
begin
  for i in 1..30 loop
    v_code := 'SG-' || (10000 + floor(random() * 90000))::int::text;
    if not exists (select 1 from public.bank_transfer_requests where reference_code = v_code) then
      return v_code;
    end if;
  end loop;
  -- 5 haneli kodlar tükenmeye yaklaşırsa 7 haneye geç
  loop
    v_code := 'SG-' || (1000000 + floor(random() * 9000000))::int::text;
    exit when not exists (select 1 from public.bank_transfer_requests where reference_code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke all on function public.bank_transfer_new_code() from public, anon, authenticated;

create or replace function public.bank_transfer_json(r public.bank_transfer_requests)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', r.id,
    'reference_code', r.reference_code,
    'kind', r.kind,
    'plan_id', r.plan_id,
    'billing_cycle', r.billing_cycle,
    'credit_package_id', r.credit_package_id,
    'credits', r.credits,
    'item_name', r.item_name,
    'amount_kurus', r.amount_kurus,
    'status', r.status,
    'paid_marked_at', r.paid_marked_at,
    'reviewed_at', r.reviewed_at,
    'admin_note', r.admin_note,
    'created_at', r.created_at
  );
$$;
revoke all on function public.bank_transfer_json(public.bank_transfer_requests) from public, anon, authenticated;

-- A2) Firma: seçilen paket için havale bilgisi (kod + tutar) al.
-- Aynı paket için açık bir talep varsa onu döndürür (kod sayfa yenilense de değişmez).
create or replace function public.bank_transfer_start(
  p_kind text,
  p_plan_id text default null,
  p_billing_cycle text default null,
  p_credit_package_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_company record;
  v_plan record;
  v_pkg record;
  v_amount bigint;
  v_name text;
  v_credits int;
  v_existing public.bank_transfer_requests;
  v_row public.bank_transfer_requests;
  v_open int;
begin
  if v_uid is null then
    raise exception 'Bu işlem için giriş yapmalısınız.' using errcode = '42501';
  end if;

  select id, name, is_platform into v_company
    from public.companies where user_id = v_uid
    order by created_at limit 1;
  if not found then
    raise exception 'Önce firma kaydınızı tamamlayın.' using errcode = '42501';
  end if;
  if v_company.is_platform then
    raise exception 'ŞantiyeGO Tedarik hesabı paket satın almaz.' using errcode = '42501';
  end if;

  if p_kind = 'plan' then
    if p_billing_cycle not in ('monthly', 'yearly') then
      raise exception 'Ödeme dönemi geçersiz.' using errcode = '22023';
    end if;
    select * into v_plan from public.membership_plans
     where id = p_plan_id and is_active and id <> 'free';
    if not found then
      raise exception 'Seçilen paket bulunamadı.' using errcode = '22023';
    end if;
    v_amount := case when p_billing_cycle = 'yearly' then v_plan.price_yearly_cents else v_plan.price_monthly_cents end;
    v_name := v_plan.name || ' – ' || case when p_billing_cycle = 'yearly' then 'Yıllık' else 'Aylık' end;

    select * into v_existing from public.bank_transfer_requests
     where company_id = v_company.id and kind = 'plan' and plan_id = p_plan_id
       and billing_cycle = p_billing_cycle and status in ('awaiting_payment', 'pending')
     order by created_at desc limit 1;
  elsif p_kind = 'credits' then
    select * into v_pkg from public.credit_packages where id = p_credit_package_id and coalesce(is_active, true);
    if not found then
      raise exception 'Seçilen kredi paketi bulunamadı.' using errcode = '22023';
    end if;
    v_amount := round(v_pkg.price * 100)::bigint;
    v_credits := v_pkg.credits;
    v_name := v_pkg.name || ' (' || v_pkg.credits || ' kredi)';

    select * into v_existing from public.bank_transfer_requests
     where company_id = v_company.id and kind = 'credits' and credit_package_id = p_credit_package_id
       and status in ('awaiting_payment', 'pending')
     order by created_at desc limit 1;
  else
    raise exception 'Geçersiz satın alma türü.' using errcode = '22023';
  end if;

  if v_amount is null or v_amount <= 0 then
    raise exception 'Bu paket için ödeme alınmıyor.' using errcode = '22023';
  end if;

  if v_existing.id is not null then
    -- Onay bekleyen talep olduğu gibi gösterilir; fiyat değiştiyse ödenmemiş eski kod iptal edilir.
    if v_existing.status = 'pending' or v_existing.amount_kurus = v_amount then
      return public.bank_transfer_json(v_existing);
    end if;
    update public.bank_transfer_requests
       set status = 'cancelled', updated_at = now()
     where id = v_existing.id;
  end if;

  select count(*) into v_open from public.bank_transfer_requests
   where company_id = v_company.id and status in ('awaiting_payment', 'pending');
  if v_open >= 10 then
    raise exception 'Çok sayıda açık ödeme talebiniz var. Lütfen bekleyen talepleriniz sonuçlanınca tekrar deneyin.'
      using errcode = '22023';
  end if;

  insert into public.bank_transfer_requests (
    reference_code, company_id, kind, plan_id, billing_cycle, credit_package_id, credits,
    item_name, amount_kurus, requested_by
  ) values (
    public.bank_transfer_new_code(), v_company.id, p_kind,
    case when p_kind = 'plan' then p_plan_id end,
    case when p_kind = 'plan' then p_billing_cycle end,
    case when p_kind = 'credits' then p_credit_package_id end,
    v_credits,
    v_name, v_amount, v_uid
  ) returning * into v_row;

  return public.bank_transfer_json(v_row);
end;
$$;
revoke all on function public.bank_transfer_start(text, text, text, uuid) from public, anon;
grant execute on function public.bank_transfer_start(text, text, text, uuid) to authenticated;

-- A3) Firma: "Ödemeyi yaptım" → Onay bekliyor (paket/kredi DEĞİŞMEZ)
create or replace function public.bank_transfer_mark_paid(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.bank_transfer_requests;
  v_company_name text;
  v_admin record;
begin
  if v_uid is null then
    raise exception 'Bu işlem için giriş yapmalısınız.' using errcode = '42501';
  end if;

  select t.* into v_row
    from public.bank_transfer_requests t
    join public.companies c on c.id = t.company_id
   where t.id = p_id and c.user_id = v_uid
   for update of t;
  if not found then
    raise exception 'Ödeme talebi bulunamadı.' using errcode = '42501';
  end if;

  if v_row.status = 'pending' then
    return public.bank_transfer_json(v_row);
  end if;
  if v_row.status <> 'awaiting_payment' then
    raise exception 'Bu ödeme talebi artık güncellenemez.' using errcode = '22023';
  end if;

  update public.bank_transfer_requests
     set status = 'pending', paid_marked_at = now(), updated_at = now()
   where id = p_id
   returning * into v_row;

  select name into v_company_name from public.companies where id = v_row.company_id;
  for v_admin in select id from public.admin_users where is_active loop
    perform public.notify_user(
      v_admin.id, 'system', 'Yeni havale bildirimi',
      coalesce(v_company_name, 'Firma') || ' – ' || v_row.item_name || ' – '
        || translate(to_char(v_row.amount_kurus / 100.0, 'FM999,999,990.00'), ',.', '.,') || ' ₺ – Kod: ' || v_row.reference_code
        || '. Hesaba geçtiyse onaylayın.',
      '/admin/havaleler',
      jsonb_build_object('bank_transfer_id', v_row.id));
  end loop;

  return public.bank_transfer_json(v_row);
end;
$$;
revoke all on function public.bank_transfer_mark_paid(uuid) from public, anon;
grant execute on function public.bank_transfer_mark_paid(uuid) to authenticated;

-- A4) Yönetici: Onayla / Reddet. Paket ve kredi yalnızca burada tanımlanır.
create or replace function public.bank_transfer_review(p_id uuid, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.bank_transfer_requests;
  v_owner uuid;
  v_current record;
  v_interval interval;
  v_start timestamptz;
  v_end timestamptz;
  v_balance int;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Bu işlem yalnızca yönetici tarafından yapılabilir.' using errcode = '42501';
  end if;

  select * into v_row from public.bank_transfer_requests where id = p_id for update;
  if not found then
    raise exception 'Ödeme talebi bulunamadı.' using errcode = '22023';
  end if;
  if v_row.status not in ('pending', 'awaiting_payment') then
    raise exception 'Bu ödeme talebi zaten sonuçlandırılmış.' using errcode = '22023';
  end if;

  select user_id into v_owner from public.companies where id = v_row.company_id;

  if not p_approve then
    update public.bank_transfer_requests
       set status = 'rejected', reviewed_by = v_uid, reviewed_at = now(),
           admin_note = nullif(trim(coalesce(p_note, '')), ''), updated_at = now()
     where id = p_id
     returning * into v_row;
    perform public.notify_user(
      v_owner, 'system', 'Havale bildiriminiz onaylanmadı',
      v_row.item_name || ' (Kod: ' || v_row.reference_code || ') için ödemeniz hesabımızda görülmedi.'
        || coalesce(' Not: ' || rtrim(v_row.admin_note, '.!? ') || '.', '') || ' Sorunuz varsa bizimle iletişime geçin.',
      '/firma-paneli/uyelik', jsonb_build_object('bank_transfer_id', v_row.id));
    return public.bank_transfer_json(v_row);
  end if;

  if v_row.kind = 'plan' then
    v_interval := case when v_row.billing_cycle = 'yearly' then interval '365 days' else interval '30 days' end;
    select * into v_current from public.company_subscriptions
     where company_id = v_row.company_id and status = 'active' and current_period_end > now()
     order by current_period_start desc nulls last, created_at desc
     limit 1;
    v_start := now();
    -- Aynı paketi yenileyen firmanın kalan süresi korunur.
    if v_current.id is not null and v_current.plan_id = v_row.plan_id then
      v_end := v_current.current_period_end + v_interval;
    else
      v_end := now() + v_interval;
    end if;

    update public.company_subscriptions
       set status = 'replaced', updated_at = now()
     where company_id = v_row.company_id and status = 'active';

    insert into public.company_subscriptions (
      company_id, plan_id, billing_cycle, status, current_period_start, current_period_end,
      cancel_at_period_end, assigned_by_admin, is_demo
    ) values (
      v_row.company_id, v_row.plan_id, v_row.billing_cycle, 'active', v_start, v_end,
      false, v_uid, false
    );
  else
    select coalesce(credit_balance, 0) into v_balance
      from public.companies where id = v_row.company_id for update;
    v_balance := v_balance + v_row.credits;
    update public.companies set credit_balance = v_balance where id = v_row.company_id;
    insert into public.company_credit_ledgers (
      company_id, amount, balance_after, transaction_type, reference_id, idempotency_key, notes
    ) values (
      v_row.company_id, v_row.credits, v_balance, 'purchase', v_row.reference_code,
      'bank_transfer:' || v_row.id, 'Havale ile kredi paketi: ' || v_row.item_name
    );
  end if;

  update public.bank_transfer_requests
     set status = 'approved', reviewed_by = v_uid, reviewed_at = now(),
         admin_note = nullif(trim(coalesce(p_note, '')), ''), updated_at = now()
   where id = p_id
   returning * into v_row;

  perform public.notify_user(
    v_owner, 'system', 'Ödemeniz onaylandı',
    case when v_row.kind = 'plan'
      then v_row.item_name || ' paketiniz aktif. Bitiş: ' || to_char(v_end at time zone 'Europe/Istanbul', 'DD.MM.YYYY') || '.'
      else v_row.credits || ' teklif kredisi hesabınıza eklendi.'
    end,
    '/firma-paneli/uyelik', jsonb_build_object('bank_transfer_id', v_row.id));

  return public.bank_transfer_json(v_row);
end;
$$;
revoke all on function public.bank_transfer_review(uuid, boolean, text) from public, anon;
grant execute on function public.bank_transfer_review(uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------------------------
-- B1) Teklif hakkı: paket + bu ayki kullanım + kredi
-- ------------------------------------------------------------------------------
create or replace function public.quote_allowance(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg jsonb;
  v_mode text;
  v_plan record;
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  v_used int;
  v_balance int;
  v_is_platform boolean;
begin
  select value into v_cfg from public.system_settings where key = 'quote_credit_config';
  v_mode := upper(coalesce(v_cfg->>'mode', 'OFF'));

  select coalesce(credit_balance, 0), is_platform into v_balance, v_is_platform
    from public.companies where id = p_company_id;

  select p.id, p.name, p.monthly_quote_limit into v_plan
    from public.company_subscriptions s
    join public.membership_plans p on p.id = s.plan_id
   where s.company_id = p_company_id and s.status = 'active' and s.current_period_end > now()
   order by s.current_period_start desc nulls last, s.created_at desc
   limit 1;
  if v_plan.id is null then
    select id, name, monthly_quote_limit into v_plan from public.membership_plans where id = 'free';
  end if;

  select count(*) into v_used
    from public.quotes q
    join public.quote_requests r on r.id = q.request_id
   where q.company_id = p_company_id
     and q.created_at >= v_month_start
     and r.request_type <> 'single_listing';

  return jsonb_build_object(
    'mode', v_mode,
    'is_platform', coalesce(v_is_platform, false),
    'plan_id', coalesce(v_plan.id, 'free'),
    'plan_name', coalesce(v_plan.name, 'Başlangıç (Ücretsiz)'),
    'monthly_limit', coalesce(v_plan.monthly_quote_limit, 0),
    'unlimited', coalesce(v_plan.monthly_quote_limit, 0) >= 9999,
    'used_this_month', v_used,
    'credit_balance', coalesce(v_balance, 0),
    'default_credit_cost', greatest(coalesce((v_cfg->>'default_credit_cost')::int, 1), 0),
    'exempt_single_listing', coalesce((v_cfg->>'exempt_single_listing')::boolean, true)
  );
end;
$$;
revoke all on function public.quote_allowance(uuid) from public, anon, authenticated;

-- Firma paneli için: oturumdaki firmanın teklif hakkı
create or replace function public.get_my_quote_allowance()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_company uuid;
begin
  select id into v_company from public.companies where user_id = auth.uid() order by created_at limit 1;
  if v_company is null then
    return null;
  end if;
  return public.quote_allowance(v_company);
end;
$$;
revoke all on function public.get_my_quote_allowance() from public, anon;
grant execute on function public.get_my_quote_allowance() to authenticated;

-- B2) Teklif kaydı sırasında ücretlendirme (quotes_guard'dan çağrılır; aynı işlem)
create or replace function public.quote_charge_on_insert(
  p_quote_id uuid, p_company_id uuid, p_request public.quote_requests
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg jsonb;
  v_mode text;
  v_allow jsonb;
  v_cost int;
  v_balance int;
  v_limit int;
  v_used int;
begin
  select value into v_cfg from public.system_settings where key = 'quote_credit_config';
  v_mode := upper(coalesce(v_cfg->>'mode', 'OFF'));
  if v_mode = 'OFF' then
    return;
  end if;

  -- Platform hesabı (ŞantiyeGO Tedarik / Express) ve ilana özel talepler ücretsiz
  if exists (select 1 from public.companies where id = p_company_id and is_platform) then
    return;
  end if;
  if p_request.request_type = 'single_listing'
     and coalesce((v_cfg->>'exempt_single_listing')::boolean, true) then
    return;
  end if;

  -- Aynı firmanın eşzamanlı teklifleri sırayla işlensin (hak sayımı + bakiye)
  select coalesce(credit_balance, 0) into v_balance
    from public.companies where id = p_company_id for update;

  v_allow := public.quote_allowance(p_company_id);
  v_limit := (v_allow->>'monthly_limit')::int;
  v_used := (v_allow->>'used_this_month')::int;

  if (v_allow->>'unlimited')::boolean or v_used < v_limit then
    return; -- paketin aylık hakkından
  end if;

  v_cost := greatest(coalesce(
    (v_cfg->'category_costs'->>p_request.category_id::text)::int,
    p_request.credit_cost,
    (v_cfg->>'default_credit_cost')::int,
    1), 0);
  if v_cost = 0 then
    return;
  end if;

  if v_mode = 'SHADOW' then
    insert into public.company_credit_ledgers (
      company_id, amount, balance_after, transaction_type, reference_id, idempotency_key, notes
    ) values (
      p_company_id, 0, v_balance, 'shadow_spend', p_request.id::text, 'quote:' || p_quote_id,
      'Deneme modu: ' || v_cost || ' kredi düşecekti – ' || left(coalesce(p_request.title, 'Talep'), 80)
    );
    return;
  end if;

  if v_balance < v_cost then
    raise exception
      'Bu ayki % teklif hakkınızı kullandınız ve kredi bakiyeniz yetersiz (gereken: % kredi, bakiye: %). Teklif vermek için paketinizi yükseltin veya kredi alın.',
      v_limit, v_cost, v_balance
      using errcode = 'P0001';
  end if;

  v_balance := v_balance - v_cost;
  update public.companies set credit_balance = v_balance where id = p_company_id;
  insert into public.company_credit_ledgers (
    company_id, amount, balance_after, transaction_type, reference_id, idempotency_key, notes
  ) values (
    p_company_id, -v_cost, v_balance, 'spend', p_request.id::text, 'quote:' || p_quote_id,
    'Teklif: ' || left(coalesce(p_request.title, 'Talep'), 80)
  );
end;
$$;
revoke all on function public.quote_charge_on_insert(uuid, uuid, public.quote_requests) from public, anon, authenticated;

-- B3) quotes_guard: 50'deki hali + ücretlendirme
create or replace function public.quotes_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_priv boolean := coalesce(auth.role(), '') = 'service_role'
                    or session_user in ('postgres', 'supabase_admin');
  v_req public.quote_requests;
  v_is_company boolean;
begin
  if v_priv then
    return new;
  end if;

  if tg_op = 'INSERT' then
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
    if exists (select 1 from public.quotes q where q.request_id = new.request_id and q.company_id = new.company_id) then
      raise exception 'Bu talebe zaten bir teklif verdiniz.' using errcode = '23505';
    end if;

    -- Aylık paket hakkı / kredi (yetersizse burada reddedilir; teklif kaydıyla aynı işlem)
    perform public.quote_charge_on_insert(new.id, new.company_id, v_req);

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
$$;

-- ------------------------------------------------------------------------------
-- C) Temizlik
-- ------------------------------------------------------------------------------
-- Uygulamanın kullanmadığı eski kredi RPC'leri: istemciden çağrılamasın
-- (biri istemciden firma kimliği alıyordu, diğeri ilana özel taleplerde ücretsiz iletişim açıyordu).
do $$
begin
  if to_regprocedure('public.spend_quote_credit(uuid, uuid, character varying)') is not null then
    revoke all on function public.spend_quote_credit(uuid, uuid, character varying) from public, anon, authenticated;
  end if;
  if to_regprocedure('public.spend_quote_request_credit(uuid, character varying)') is not null then
    revoke all on function public.spend_quote_request_credit(uuid, character varying) from public, anon, authenticated;
  end if;
end $$;

-- Kredi defteri herkese açıktı: yalnızca firma sahibi ve yönetici okusun
drop policy if exists credit_ledger_read on public.company_credit_ledgers;
drop policy if exists company_credit_ledgers_owner_read on public.company_credit_ledgers;
create policy company_credit_ledgers_owner_read on public.company_credit_ledgers
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.companies c where c.id = company_id and c.user_id = auth.uid())
  );
revoke all on public.company_credit_ledgers from anon;
