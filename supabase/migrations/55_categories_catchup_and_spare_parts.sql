-- 55: Formda olup veritabanında olmayan kategoriler + "İş Makinesi Yedek Parçaları"
--
-- İlan ve teklif formları src/lib/mock-data.ts CATEGORIES listesini kullanır. Bu listedeki
-- 4 ana kategori ve bazı yapı malzemesi alt kategorileri canlı tabloda yoktu; seçen firmanın
-- ilanı (listings.category_id) ve alıcının talebi (quote_requests.category_id) kaydedilemiyordu.
--
-- Yalnız eksik satırları ekler; var olan kategorilere (adminin düzenledikleri dahil) dokunmaz.
-- Tekrar çalıştırılabilir. Kimlikler koddakiyle aynıdır (tests/categories.test.ts denetler).

insert into public.categories (id, parent_id, name, slug, icon, order_index, allowed_listing_types)
values
  ('a0000000-0000-0000-0000-000000000004', null, 'İskele ve Kalıp Sistemleri', 'iskele-kalip', 'Layers', 4, array['rental','sale','service']::text[]),
  ('a0000000-0000-0000-0000-000000000005', null, 'Asansör ve Kaldırma Sistemleri', 'asansor-platform', 'ChevronsUp', 5, array['rental','sale','service']::text[]),
  ('a0000000-0000-0000-0000-000000000006', null, 'Şantiye Ekipmanları', 'santiye-ekipmanlari', 'HardHat', 6, array['rental','sale']::text[]),
  ('a0000000-0000-0000-0000-000000000007', null, 'İnşaat Hizmetleri', 'insaat-hizmetleri', 'Hammer', 7, array['service']::text[]),
  ('a0000000-0000-0000-0000-000000000008', null, 'İş Makinesi Yedek Parçaları', 'is-makinesi-yedek-parca', 'Cog', 8, array['sale']::text[])
on conflict do nothing;

insert into public.categories (id, parent_id, name, slug, icon, order_index, allowed_listing_types)
values
  ('c0000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000002', 'Parke & Ahşap Zemin', 'parke-zemin', null, 11, array['sale']::text[]),
  ('c0000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000002', 'Çatı Malzemeleri & Kiremit', 'cati-malzemeleri', null, 12, array['sale']::text[]),
  ('c0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000002', 'Boru & Sıhhi Tesisat', 'boru-tesisat', null, 13, array['sale']::text[]),
  ('c0000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000002', 'Elektrik & Altyapı Malzemeleri', 'elektrik-malzemeleri', null, 14, array['sale']::text[]),
  ('e4000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'Cephe İskelesi (Flanşlı / Güvenlikli)', 'cephe-iskelesi', null, 1, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000004', 'Mobil & Tekerlekli İskele', 'mobil-iskele', null, 2, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004', 'Kule İskele & Yük İskelesi', 'kule-iskele', null, 3, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000004', 'Endüstriyel Kalıp Sistemleri', 'kalip-sistemleri', null, 4, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004', 'Betonarme Perde & Kolon Kalıpları', 'beton-kaliplari', null, 5, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000004', 'Güvenlik Ağları & Koruma Bariyerleri', 'guvenlik-sistemleri', null, 6, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000004', 'İskele Aksesuarları & Kelepçeler', 'iskele-aksesuarlari', null, 7, array['rental','sale','service']::text[]),
  ('e4000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000004', 'İskele Kurulum ve Söküm Hizmeti', 'kurulum-sokum-hizmetleri', null, 8, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 'İnşaat Dış Cephe Asansörleri', 'insaat-asansorleri', null, 1, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 'Personel ve Malzeme Asansörleri', 'personel-asansorleri', null, 2, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000005', 'Yük Asansörleri & Halatlı Vinçler', 'yuk-asansorleri', null, 3, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005', 'Hareketli Mastlı Cephe Platformları', 'cephe-platformlari', null, 4, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000005', 'Makaslı Platformlar (Akülü / Dizel)', 'makasli-platformlar', null, 5, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000005', 'Eklemli & Teleskopik Platformlar (Manlift)', 'eklemli-platformlar', null, 6, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000005', 'Telehandler (Teleskopik Yükleyici)', 'telehandler', null, 7, array['rental','sale','service']::text[]),
  ('e5000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000005', 'Sepetli Vinç & Yük Kaldırma Sistemleri', 'yuk-kaldirma-sistemleri', null, 8, array['rental','sale','service']::text[]),
  ('e6000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', 'Şantiye Yaşam Konteynerleri', 'santiye-konteynerleri', null, 1, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000006', 'WC ve Duş Konteynerleri', 'wc-dus-konteynerleri', null, 2, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000006', 'Şantiye Ofis Konteynerleri', 'ofis-konteynerleri', null, 3, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000006', 'Dizel Jeneratörler & Güç Sistemleri', 'santiye-jeneratorleri', null, 4, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000006', 'Aydınlatma Kuleleri & Projektörler', 'aydinlatma-sistemleri', null, 5, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000006', 'Şantiye Güvenlik Kameraları & Alarm', 'guvenlik-kameralari', null, 6, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000006', 'Şantiye Çit Sistemleri & Paneller', 'cit-sistemleri', null, 7, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000006', 'Trafik & Güvenlik Bariyerleri', 'bariyerler', null, 8, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000006', 'Yangın Güvenliği & Söndürme Sistemleri', 'yangin-guvenligi', null, 9, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000006', 'İş Güvenliği (İSG) Ekipmanları', 'is-guvenligi-ekipmanlari', null, 10, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000006', 'İnşaat El Aletleri & Hırdavat', 'el-aletleri', null, 11, array['rental','sale']::text[]),
  ('e6000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000006', 'Elektrikli El Aletleri (Kırıcı / Delici)', 'elektrikli-el-aletleri', null, 12, array['rental','sale']::text[]),
  ('e7000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000007', 'Hafriyat & Kazı İşleri', 'hafriyat-hizmetleri', null, 1, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000007', 'Bina Yıkımı & Enkaz Kaldırma', 'yikim-hizmetleri', null, 2, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000007', 'Temel Kazısı & İksa / Fore Kazık', 'temel-kazisi', null, 3, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000007', 'Hazır Beton Döküm İşçiliği', 'beton-dokumu', null, 4, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000007', 'Demir Bağlama & Donatı İşleri', 'demir-isleri', null, 5, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000007', 'Kalıp Çakımı & Betonarme İşçiliği', 'kalip-isleri', null, 6, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000007', 'İskele Kurulum & Söküm Ekibi', 'iskele-kurulumu', null, 7, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000007', 'Çatı İmalatı & İzolasyon İşleri', 'cati-isleri', null, 8, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000007', 'Dış Cephe Sistemleri & Giydirme', 'cephe-sistemleri', null, 9, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000007', 'Dış Cephe Mantolama & Söve', 'mantolama', null, 10, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000007', 'Su ve Isı İzolasyon Uygulamaları', 'izolasyon-uygulamalari', null, 11, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000007', 'Peyzaj & Şantiye Çevre Düzenleme', 'peyzaj-duzenleme', null, 12, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000007', 'Anahtar Teslim İnşaat Müteahhitliği', 'anahtar-teslim-insaat', null, 13, array['service']::text[]),
  ('e7000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000007', 'Mimari, Statik Proje & Danışmanlık', 'mimarlik-muhendislik-proje', null, 14, array['service']::text[]),
  ('e8000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000008', 'Motor Parçaları', 'motor-parcalari', null, 1, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000008', 'Hidrolik Pompa, Silindir ve Hortum', 'hidrolik-parcalar', null, 2, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000008', 'Yürüyüş Takımı ve Palet', 'yuruyus-takimi-palet', null, 3, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000008', 'Kova, Tırnak ve Bıçak', 'kova-tirnak-bicak', null, 4, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000008', 'Kırıcı ve Ataşmanlar', 'kirici-atasman', null, 5, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000008', 'Şanzıman ve Aktarma', 'sanziman-aktarma', null, 6, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000008', 'Elektrik ve Elektronik Parçalar', 'elektrik-elektronik-parcalar', null, 7, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000008', 'Filtre, Yağ ve Bakım', 'filtre-yag-bakim', null, 8, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000008', 'Lastik ve Jant', 'lastik-jant', null, 9, array['sale']::text[]),
  ('e8000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000008', 'Kabin, Cam ve Kaporta', 'kabin-cam-kaporta', null, 10, array['sale']::text[])
on conflict do nothing;

-- Aynı kısa ad başka bir kimlikle kayıtlıysa form yine çalışmaz; sessizce geçme.
do $$
declare
  v_count int;
begin
  select count(*) into v_count from public.categories
   where id::text ~ '^a0000000-0000-0000-0000-00000000000[4-8]$'
      or id::text ~ '^e[4-8]000000-0000-0000-0000-0000000000[0-9]{2}$'
      or id::text ~ '^c0000000-0000-0000-0000-0000000000(11|12|13|14)$';
  if v_count <> 61 then
    raise exception 'Kategori eklenemedi: beklenen 61, bulunan %', v_count;
  end if;
end $$;
