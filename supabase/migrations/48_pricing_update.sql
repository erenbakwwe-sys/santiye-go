-- ==============================================================================
-- ŞANTİYE GO – 48: PAKET VE TEKLİF KREDİSİ FİYAT GÜNCELLEMESİ (Aralık 2026)
-- Fiyatlar KDV hariçtir. Ödeme sistemi hâlâ kapalıdır (ödemesiz mod); bu dosya yalnızca
-- açıldığında gösterilecek rakamları günceller. Kod tarafı: membership-service.ts, credit-service.ts.
--   Ücretsiz   : 3 ilan, ayda 3 teklif
--   Profesyonel: 1.990 ₺/ay, 19.900 ₺/yıl, 15 ilan, ayda 20 teklif
--   Filo       : 4.990 ₺/ay, 49.900 ₺/yıl, sınırsız ilan ve teklif
--   Teklif kredisi (1 kredi = 1 teklif, birim 150 ₺): 5 / 15 / 40 / 100 kredi
-- ==============================================================================

update public.membership_plans set monthly_quote_limit = 3 where id = 'free';
update public.membership_plans
   set name = 'Profesyonel', price_monthly_cents = 199000, price_yearly_cents = 1990000,
       listing_limit = 15, monthly_quote_limit = 20
 where id = 'pro';
update public.membership_plans
   set name = 'Filo', price_monthly_cents = 499000, price_yearly_cents = 4990000
 where id = 'premium';

update public.credit_packages set credits = 5,   price = 750,  discount_percentage = 0  where sort_order = 1;
update public.credit_packages set name = 'Standart Paket',  credits = 15,  price = 1990, discount_percentage = 12 where sort_order = 2;
update public.credit_packages set credits = 40,  price = 4490, discount_percentage = 25 where sort_order = 3;
update public.credit_packages set name = 'Kurumsal Paket',  credits = 100, price = 9990, discount_percentage = 33 where sort_order = 4;
