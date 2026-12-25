-- 56: Türkçe adres (slug) düzeltmesi + firma profil adresleri.
-- YIKICI DEĞİL: hiçbir ilan/firma silinmez, id'ler değişmez. Eski ilan adresleri listing_slug_history
-- tablosunda saklanır; site eski adresi yeni adrese kalıcı olarak yönlendirir.
-- Tekrar çalıştırılabilir.

begin;

-- 1) Türkçe metinden adres. src/lib/seo/slug.ts → slugifyTR ile aynı kural.
create or replace function public.slugify_tr(p_text text)
returns text
language sql
immutable
set search_path to ''
as $$
  select trim(both '-' from regexp_replace(
    lower(translate(normalize(coalesce(p_text, ''), NFC),
      'İIıŞşÇçĞğÜüÖöÂâÎîÛû',
      'iiissccgguuooaaiiuu')),
    '[^a-z0-9]+', '-', 'g'));
$$;

-- 2) Eski ilan adresleri. Yalnız sunucu fonksiyonu okur; dışarıya kapalıdır.
create table if not exists public.listing_slug_history (
  old_slug   text primary key,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists listing_slug_history_listing_idx on public.listing_slug_history (listing_id);
alter table public.listing_slug_history enable row level security;
revoke all on public.listing_slug_history from anon, authenticated;

-- Adres değiştiğinde eskisi kendiliğinden kaydedilir. Eski kayıt hep ilan kimliğine bağlıdır:
-- zincirleme yönlendirme oluşmaz. Yeni adres geçmişten silinir: döngü oluşmaz.
create or replace function public.listings_slug_history_trg()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.slug is distinct from old.slug then
    delete from public.listing_slug_history where old_slug = new.slug;
    if coalesce(old.slug, '') <> '' then
      insert into public.listing_slug_history (old_slug, listing_id)
      values (old.slug, new.id)
      on conflict (old_slug) do update set listing_id = excluded.listing_id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.listings_slug_history_trg() from public, anon, authenticated;

drop trigger if exists listings_slug_history on public.listings;
create trigger listings_slug_history
  after update of slug on public.listings
  for each row execute function public.listings_slug_history_trg();

-- 3) "İ" harfi yüzünden bozulan adresler: i-stanbul → istanbul. Yalnız hatanın birebir ürettiği
-- adresler değişir (başlıktan yeniden hesaplanıp karşılaştırılır); diğerlerine dokunulmaz.
update public.listings l
   set slug = public.slugify_tr(l.title) || '-' || substring(l.slug from '[^-]+$')
 where position('İ' in l.title) > 0
   and l.slug = public.slugify_tr(replace(l.title, 'İ', 'i ')) || '-' || substring(l.slug from '[^-]+$')
   and l.slug <> public.slugify_tr(l.title) || '-' || substring(l.slug from '[^-]+$');

-- 4) İlan okuma: eski adres de ilanı bulur; dönen "slug" güncel adrestir.
-- Fiyat türü ve hizmet bölgesi de döner (birim fiyatlı ilan "günlük kira" gibi görünmesin).
create or replace function public.get_public_listing_by_id_or_slug(p_id_or_slug text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_id uuid;
  v_result jsonb;
begin
  select l.id into v_id from public.listings l
   where l.slug = p_id_or_slug or l.id::text = p_id_or_slug
   limit 1;
  if v_id is null then
    select h.listing_id into v_id from public.listing_slug_history h where h.old_slug = p_id_or_slug;
  end if;
  if v_id is null then
    return null;
  end if;

  select jsonb_build_object(
      'id', l.id,
      'company_id', l.company_id,
      'category_id', l.category_id,
      'title', l.title,
      'slug', l.slug,
      'description', l.description,
      'listing_type', l.listing_type,
      'price_daily', l.price_daily,
      'price_weekly', l.price_weekly,
      'price_monthly', l.price_monthly,
      'price_sale', l.price_sale,
      'currency', l.currency,
      'pricing_type', l.pricing_type,
      'price_unit', l.price_unit,
      'is_operator_included', l.is_operator_included,
      'is_fuel_included', l.is_fuel_included,
      'is_transport_included', l.is_transport_included,
      'status', l.status,
      'city_id', l.city_id,
      'district_id', l.district_id,
      'address_detail', l.address_detail,
      'lat', st_y(l.location::geometry),
      'lng', st_x(l.location::geometry),
      'technical_specs', l.technical_specs,
      'images', l.images,
      'is_demo', l.is_demo,
      'created_at', l.created_at,
      'updated_at', l.updated_at,
      'city_name', ci.name,
      'district_name', di.name,
      'category_name', cat.name,
      'category_slug', cat.slug,
      'company_name', c.name,
      'company_logo', c.logo_url,
      'company_is_verified', c.is_verified,
      'company_verification_status', c.verification_status
  ) into v_result
  from public.listings l
  join public.companies c on l.company_id = c.id
  left join public.categories cat on l.category_id = cat.id
  left join public.cities ci on l.city_id = ci.id
  left join public.districts di on l.district_id = di.id
  where l.id = v_id
    and (l.status = 'active'
         or auth.uid() = c.user_id
         or public.is_admin()
         or auth.role() = 'service_role');
  return v_result;
end;
$$;

-- 5) Firma profil sayfası: kalıcı adres + firmanın kendi yazdığı tanıtım metni.
alter table public.companies add column if not exists slug text;
alter table public.companies add column if not exists public_description text;
do $$ begin
  alter table public.companies add constraint companies_public_description_len
    check (public_description is null or char_length(public_description) <= 2000);
exception when duplicate_object then null; end $$;

create or replace function public.companies_slug_trg()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_base text;
begin
  -- Adres bir kez verilir; firma adı değişse de aynı kalır (paylaşılan bağlantı bozulmasın).
  if tg_op = 'UPDATE' and coalesce(old.slug, '') <> '' then
    new.slug := old.slug;
    return new;
  end if;
  v_base := coalesce(nullif(left(public.slugify_tr(new.name), 60), ''), 'firma');
  new.slug := trim(both '-' from v_base);
  if exists (select 1 from public.companies c where c.slug = new.slug and c.id <> new.id) then
    new.slug := new.slug || '-' || left(replace(new.id::text, '-', ''), 8);
  end if;
  return new;
end;
$$;
revoke all on function public.companies_slug_trg() from public, anon, authenticated;

drop trigger if exists companies_slug on public.companies;
create trigger companies_slug
  before insert or update on public.companies
  for each row execute function public.companies_slug_trg();

do $$
declare r record;
begin
  for r in select id from public.companies where coalesce(slug, '') = '' order by created_at, id loop
    update public.companies set slug = null where id = r.id;
  end loop;
end $$;
create unique index if not exists companies_slug_key on public.companies (slug);

-- Herkese açık firma görünümü: telefon, vergi, adres YOK. Yeni sütunlar sona eklenir.
create or replace view public.public_companies with (security_invoker = false) as
  select id, user_id, name, logo_url, city_id, district_id, is_verified, verification_status,
         created_at, is_platform, slug, public_description
    from public.companies c;

notify pgrst, 'reload schema';

commit;
