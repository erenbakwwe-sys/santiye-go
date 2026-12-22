-- 52: Güvenlik açıkları ve bozuk akışlar (canlı denetim, 2026-12-22)

-- 1) KRİTİK: public_companies görünümü sahibinin (postgres) yetkisiyle çalışır ve yazılabilirdi;
--    oturumsuz biri RLS'yi atlayıp firma kaydını değiştirebiliyor/silebiliyordu.
revoke all on public.public_companies from public, anon, authenticated;
create or replace view public.public_companies with (security_invoker = false) as
  select id, user_id, name, logo_url, city_id, district_id, is_verified, verification_status, created_at, is_platform
    from public.companies c;
revoke all on public.public_companies from public, anon, authenticated;
grant select on public.public_companies to anon, authenticated;

-- 2) PostGIS koordinat tablosu herkesçe yazılabiliyordu. Sahibi supabase_admin olduğundan
--    yetki geri alınamaz; istemci rollerinin yazması tetikleyiciyle engellenir.
create or replace function public.block_client_writes() returns trigger
language plpgsql set search_path = '' as $f$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'Bu tablo salt okunurdur.' using errcode = '42501';
  end if;
  return null;
end $f$;
drop trigger if exists spatial_ref_sys_readonly on public.spatial_ref_sys;
create trigger spatial_ref_sys_readonly before insert or update or delete on public.spatial_ref_sys
  for each statement execute function public.block_client_writes();

-- 3) Onaylanmamış ilanlar arama fonksiyonlarıyla okunabiliyordu; eski arama telefonu da döndürüyordu.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef((select oid from pg_proc where pronamespace = 'public'::regnamespace and proname = 'search_listings_advanced'));
  if position('public.is_admin()' in d) = 0 then
    n := replace(d, '(p_status is null or l.status = p_status)',
                    '(l.status = ''active'' or (public.is_admin() and (p_status is null or l.status = p_status)))');
    if n = d then raise exception 'search_listings_advanced beklenen kalıpta değil'; end if;
    -- yönetici belirli bir durum istediyse yalnızca o durum
    n := replace(n, 'and (l.status != ''deleted'')', 'and (l.status != ''deleted'') and (p_status is null or l.status = p_status)');
    execute n;
  end if;
  d := pg_get_functiondef((select oid from pg_proc where pronamespace = 'public'::regnamespace and proname = 'count_listings_by_radii'));
  if position('WHERE l.status = p_status' in d) > 0 then
    execute replace(d, 'WHERE l.status = p_status', 'WHERE l.status = ''active''');
  end if;
end $do$;
revoke all on function public.search_listings_by_distance(double precision, double precision, double precision, uuid, text, integer, integer, text)
  from public, anon, authenticated;
revoke all on function public.admin_get_reported_conversation(uuid) from public, anon, authenticated;

-- 4) Mesajlar yalnızca send_message_rpc ile yazılır. Doğrudan yazma, numara gizleme, hız sınırı ve
--    engellemeyi atlatıyor; alıcının karşı tarafın mesaj metnini değiştirmesine izin veriyordu.
revoke insert, update, delete on public.messages, public.conversations from anon, authenticated;

-- 5) İstemcinin yazmaması gereken para / reklam / defter / sözleşme tabloları
revoke insert, update, delete on public.payment_transactions, public.payment_disputes, public.payment_events,
  public.payment_webhook_events, public.ad_campaigns, public.company_credit_ledgers, public.analytics_events
  from anon, authenticated;
revoke insert, delete on public.contracts from anon, authenticated;

create or replace function public.contracts_guard_approvals() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_company boolean;
begin
  if coalesce(auth.role(), '') = 'service_role' or session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  v_company := exists (select 1 from public.companies c where c.id = old.company_id and c.user_id = auth.uid());
  if (new.buyer_approved_at is not null and new.buyer_approved_at is distinct from old.buyer_approved_at
      and old.buyer_id is distinct from auth.uid())
     or (new.company_approved_at is not null and new.company_approved_at is distinct from old.company_approved_at
      and not v_company) then
    raise exception 'Karşı taraf adına onay verilemez.' using errcode = '42501';
  end if;
  if new.status = 'mutual_approved' and old.status is distinct from 'mutual_approved'
     and (new.buyer_approved_at is null or new.company_approved_at is null) and new.signed_copy_url is null then
    raise exception 'Sözleşme iki taraf onaylamadan tamamlanamaz.' using errcode = '42501';
  end if;
  return new;
end $f$;
revoke all on function public.contracts_guard_approvals() from public, anon, authenticated;
drop trigger if exists contracts_guard_approvals on public.contracts;
create trigger contracts_guard_approvals before update on public.contracts
  for each row execute function public.contracts_guard_approvals();

-- 6) Kredi maliyeti ve teklif sınırı alıcı tarafından belirlenemez; yönetim ayarından gelir.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.quote_requests_guard()'::regprocedure);
  if position('new.credit_cost :=' in d) = 0 then
    n := replace(d, 'new.used_quote_slots := 0;',
      'new.used_quote_slots := 0;
    new.credit_cost := greatest(coalesce((select (value->>''default_credit_cost'')::int from public.system_settings where key = ''quote_credit_config''), 1), 0);
    new.max_quote_slots := greatest(coalesce((select (value->>''default_max_slots'')::int from public.system_settings where key = ''quote_credit_config''), 4), 1);');
    if n = d then raise exception 'quote_requests_guard beklenen kalıpta değil'; end if;
    execute n;
  end if;
  -- Firma kaydı başka kullanıcıya devredilemez
  d := pg_get_functiondef('public.companies_protect_trust_columns()'::regprocedure);
  if position('''user_id''' in d) = 0 then
    n := replace(d, '''verified_at'', ''verified_by'', ''is_demo''];', '''verified_at'', ''verified_by'', ''is_demo'', ''user_id''];');
    if n = d then raise exception 'companies_protect_trust_columns beklenen kalıpta değil'; end if;
    execute n;
  end if;
end $do$;

-- 7) Okundu işareti hiç çalışmıyordu: mark_messages_read olmayan bir sütuna yazıyordu.
alter table public.messages add column if not exists read_at timestamptz;

-- 8) Yönetici firma onaylayamıyordu ve kredi paketi kaydedemiyordu (RLS sessizce 0 satır).
drop policy if exists companies_admin_update on public.companies;
create policy companies_admin_update on public.companies for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists credit_packages_admin_write on public.credit_packages;
create policy credit_packages_admin_write on public.credit_packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.admin_adjust_credits(p_company_id uuid, p_amount integer, p_note text)
returns integer language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_old int; v_new int;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem yalnızca yöneticiler içindir.' using errcode = '42501';
  end if;
  if coalesce(p_amount, 0) = 0 or abs(p_amount) > 10000 then
    raise exception 'Kredi miktarı geçersiz.' using errcode = '22023';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'İşlem gerekçesi yazılmalıdır.' using errcode = '22023';
  end if;
  select coalesce(credit_balance, 0) into v_old from public.companies where id = p_company_id for update;
  if not found then raise exception 'Firma bulunamadı.' using errcode = '22023'; end if;
  v_new := v_old + p_amount;
  if v_new < 0 then
    raise exception 'Firmanın bakiyesi yetersiz (bakiye: %).', v_old using errcode = '22023';
  end if;
  update public.companies set credit_balance = v_new where id = p_company_id;
  insert into public.company_credit_ledgers (company_id, amount, balance_after, transaction_type, reference_id, idempotency_key, notes)
  values (p_company_id, p_amount, v_new, 'admin_adjustment', auth.uid()::text, 'adj:' || gen_random_uuid(),
          'Yönetici işlemi: ' || left(trim(p_note), 300));
  return v_new;
end $f$;
revoke all on function public.admin_adjust_credits(uuid, integer, text) from public, anon;
grant execute on function public.admin_adjust_credits(uuid, integer, text) to authenticated;

-- 9) Teklif/rezervasyon kabul edilince iletişim bilgisi açılmıyordu (firma kaydı alıcıya RLS ile kapalı).
--    Yalnızca contact_reveals kaydı olan iki taraf birbirinin bilgisini görür.
create or replace function public.get_revealed_contact(p_buyer_id uuid, p_company_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare v_rev record; v_owner uuid; v_out jsonb;
begin
  if auth.uid() is null then return null; end if;
  select user_id into v_owner from public.companies where id = p_company_id;
  if auth.uid() is distinct from p_buyer_id and auth.uid() is distinct from v_owner then return null; end if;
  select created_at, trigger_type into v_rev from public.contact_reveals
   where buyer_id = p_buyer_id and company_id = p_company_id order by created_at desc limit 1;
  if not found then return null; end if;
  if auth.uid() = p_buyer_id then
    select jsonb_build_object('side', 'company', 'name', c.name, 'phone', c.phone, 'whatsapp', c.whatsapp,
             'address', c.address, 'city_name', ci.name, 'district_name', di.name)
      into v_out from public.companies c
      left join public.cities ci on ci.id = c.city_id left join public.districts di on di.id = c.district_id
     where c.id = p_company_id;
  else
    select jsonb_build_object('side', 'buyer', 'name', p.full_name, 'phone', p.phone)
      into v_out from public.profiles p where p.id = p_buyer_id;
  end if;
  return v_out || jsonb_build_object('revealed_at', v_rev.created_at, 'trigger_type', v_rev.trigger_type);
end $f$;
revoke all on function public.get_revealed_contact(uuid, uuid) from public, anon;
grant execute on function public.get_revealed_contact(uuid, uuid) to authenticated;

-- 10) "Bu iletişim bilgisi değil" itirazı kaydedilmiyor ama başarılı deniyordu.
create or replace function public.report_mask_false_positive(p_message_id uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  update public.compliance_mask_logs l
     set is_false_positive_reported = true, false_positive_reason = left(p_reason, 500), review_status = 'pending'
    from public.messages m
   where m.id = p_message_id and m.sender_id = auth.uid()
     and l.user_id = auth.uid() and l.entity_type = 'message'
     and l.entity_id = m.conversation_id::text and l.created_at = m.created_at;
  return found;
end $f$;
revoke all on function public.report_mask_false_positive(uuid, text) from public, anon;
grant execute on function public.report_mask_false_positive(uuid, text) to authenticated;

-- 11) İtiraz sonuçlandırma: gerçek kaydı günceller, onayda 1 krediyi aynı işlemde iade eder.
create or replace function public.admin_resolve_quote_dispute(p_dispute_id uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_d public.quote_disputes; v_new int; v_ledger uuid;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem yalnızca yöneticiler içindir.' using errcode = '42501';
  end if;
  select * into v_d from public.quote_disputes where id = p_dispute_id for update;
  if not found then raise exception 'İtiraz kaydı bulunamadı.' using errcode = '22023'; end if;
  if v_d.status is distinct from 'pending' then
    raise exception 'Bu itiraz daha önce sonuçlandırılmış.' using errcode = '22023';
  end if;
  if p_approve then
    update public.companies set credit_balance = coalesce(credit_balance, 0) + 1
     where id = v_d.company_id returning credit_balance into v_new;
    insert into public.company_credit_ledgers (company_id, amount, balance_after, transaction_type, reference_id, idempotency_key, notes)
    values (v_d.company_id, 1, v_new, 'refund', v_d.request_id::text, 'dispute:' || v_d.id,
            'Sorunlu talep iadesi: ' || left(coalesce(nullif(trim(p_note), ''), 'Onaylandı'), 300))
    returning id into v_ledger;
  end if;
  update public.quote_disputes
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_notes = nullif(trim(p_note), ''), reviewed_by = auth.uid(), resolved_at = now(), refunded_ledger_id = v_ledger
   where id = p_dispute_id;
end $f$;
revoke all on function public.admin_resolve_quote_dispute(uuid, boolean, text) from public, anon;
grant execute on function public.admin_resolve_quote_dispute(uuid, boolean, text) to authenticated;
