# ŞantiyeGO SEO Raporu – 25 Aralık 2026

**Durum:** Migration 56 canlı veritabanına uygulandı (5 ilan adresi düzeldi, diğer ilan ve firma verileri değişmedi). Kod PR 68 ile yayına alınır.

Ölçümler `npm run audit:seo` ile alındı. "Önce" = canlı site (santiyego.com). "Sonra" = bu kodun üretim derlemesi, canlı veriyi salt okunur kullanarak.

## 1. Tespit edilen SEO sorunları

| Sorun | Kanıt |
|---|---|
| İçinde ilan olmayan 82 kategori sayfası Google'a açıktı | Denetim: "Boş kategori / lokasyon sayfası dizine açık" |
| Bozuk Türkçe adresler (`/ilan/i-zmir-…`, `i-stanbul-…`) | Haritada 4 adres; veritabanında ayrıca kelime içinde aynı hata var (toplam 5 düzeltilecek) |
| Aynı ilanı gösteren il / ilçe / ana kategori sayfaları ayrı ayrı listeleniyordu | Tek ilanlı ilçeler |
| Yönetim paneli `robots.txt` ile kapalıydı, bu yüzden Google `noindex` işaretini okuyamıyordu | `/admin` adresinin geçmişte Google'da görünmesi |
| 57 uzun başlık, 53 uzun açıklama, 1 tekrar eden açıklama | Denetim |
| 1 yetim sayfa (`/kullanim-kosullari`) | Denetim |
| Kiralık ilanlar satılık ürün (Product) olarak işaretleniyordu | Yapısal veri |
| Her sayfaya kullanılmayan yaklaşık 125 KB JavaScript iniyordu | Kaynak: SMS servisindeki Node `crypto` importu |
| Hızlı hesaplayıcıda tuğla sayısı yaklaşık 2 kat, dış cephe boyası yaklaşık 11 kat fazlaydı | 19×19 tuğla 25 adet/m² olmalı, 52 kullanılıyordu |

Search Console'daki 25 Kasım–22 Aralık rakamları (105 gösterim, 6 tıklama, ortalama konum 15,79) sizin verdiğiniz değerlerdir; bu oturumda Search Console'a erişim yoktu.

## 2. Düzeltilenler

- Boş kategori ve lokasyon sayfaları `noindex, follow`; ilan gelince kendiliğinden açılır. Operatör ve artan malzeme sayfaları da aynı kurala bağlı.
- Tek slug üretici (`slugifyTR`): yeni ilan, WhatsApp botu ve kategori yönetimi aynı fonksiyonu kullanır.
- Eski ilan adresleri yeni adrese tek adımda 308 ile gider; `utm` parametreleri korunur.
- Panel sayfaları ve bunların yönlendirme yanıtları `X-Robots-Tag: noindex, nofollow` gönderir.
- Başlık, açıklama, kanonik, Open Graph ve Twitter etiketleri tek yerden üretilir (`pageMetadata`).
- Taslak hukuki metinler `noindex`.
- Hızlı hesaplayıcıdaki tuğla, bims, gazbeton, harç ve boya katsayıları düzeltildi; "TS 500 uyumlu" iddiası kaldırıldı.

## 3. Değiştirilen başlıca dosyalar

- Sayfalar: `[city]/[...slug]`, `ilan/[id]`, `ilanlar`, `ilanlar/[id]`, `rehber`, `hesaplayici`, `teklif-iste`, `firma-paneli/profil`, `firma-paneli/yeni-ilan`, hukuki sayfalar
- Altyapı: `src/app/sitemap.ts`, `src/app/robots.ts`, `src/lib/supabase/middleware.ts`, `src/app/layout.tsx`, `next.config.ts`
- SEO: `src/lib/seo/{active-listings,jsonld,landing,site,slug}.ts`
- Bileşenler: `ListingCard`, `ListingActionBox`, `QuoteRequestModal`, `Footer`
- Diğer: `src/lib/services/sms-service.ts` (yalnız yükleme zamanı), `src/lib/utils/constructionCalculators.ts`

Yeni bağımlılık eklenmedi.

## 4. Yeni dosyalar

- `src/lib/calculators/*`, `src/components/calculators/CalculatorForm.tsx`, `src/app/hesaplayici/[slug]` – 15 hesaplayıcı
- `src/app/fiyatlar/*`, `src/lib/seo/{prices,price-data,price-pages}.ts` – fiyat sayfaları
- `src/app/firma/[slug]`, `src/lib/seo/companies.ts` – firma profilleri
- `src/app/rehber/{blocks,guides-machines,guides-site}` – 15 rehber
- `src/lib/seo/{metadata,listing-seo,location-facts,category-advice,related,topics,turkish,directory-filled}.ts`, `src/components/seo/*`
- `src/lib/analytics/track.ts`, `src/components/analytics/*`
- `scripts/seo-audit.mjs`, `tests/{seo-core,calculators}.test.ts`
- `supabase/migrations/56_seo_slugs_and_company_profiles.sql`

## 5. Adres yapısı

| Adres | İçerik | Google'a açılma koşulu |
|---|---|---|
| `/ilanlar?category=…` | Kategori | En az 1 ilan |
| `/{il}/{kategori}` | İl + kategori ya da konu | En az 1 ilan ve kopya olmaması |
| `/{il}/{ilçe}/{kategori}` | İlçe | En az 2 ilan ve il sayfasından farklı ilan kümesi |
| `/ilan/{slug}` | İlan | Yayında |
| `/firma/{slug}` | Firma | Doğrulanmış ve en az 1 yayında ilan |
| `/hesaplayici/{araç}` | 15 araç | Her zaman |
| `/fiyatlar/{konu}` | 8 fiyat sayfası | Fiyatı yazılı en az 3 ilan |
| `/rehber/{konu}` | 16 rehber | Her zaman |

`sepetli-vinc`, `manitou` ve `hafriyat` gerçek ilan metninden tanınan konulardır. 81 il için toplu boş sayfa üretilmez.
Şu an hiçbir fiyat sayfasında 3 fiyatlı ilan yok; 8 sayfa açılıyor ama Google'a kapalı. En düşük / medyan / en yüksek fiyat için aynı birim ve kapsamda en az 5 ilan ve 3 firma gerekir.

## 6. Site haritası

- Adres aynı: `/sitemap.xml`. 42 adresten 69 adrese çıktı; hepsi 200, kanonik ve dolu.
- `lastmod` yalnız gerçek ilan güncellemesi ya da rehber tarihinden gelir; sabit sayfalarda yazılmaz.
- 10 dakikada bir yenilenir; ilan onaylanınca hemen temizlenir.
- 45.000 ilana kadar tek dosya. O sınıra yaklaşınca bölünmesi gerekir.

## 7. Kanonik stratejisi

- Her sayfa kendini, sıralama / şehir / utm parametreli adresler temiz kategori sayfasını gösterir.
- Aynı ilan kümesini gösteren sayfalardan yalnız biri asıldır: önce il, sonra ilçe; önce alt kategori, sonra ana kategori, sonra konu.
- Kanonik hedefler zincirlenmez (testle korunur).

## 8. Yapısal veri

| Sayfa | Türler |
|---|---|
| Ana sayfa | Organization, WebSite |
| Kategori / lokasyon / fiyat | CollectionPage (ItemList), BreadcrumbList |
| Satılık ve fiyatlı ilan | Product + Offer, BreadcrumbList |
| Kiralık ilan ve hizmet | Service, BreadcrumbList |
| Firma | Organization, BreadcrumbList |
| Rehber | Article, BreadcrumbList |
| Hesaplayıcı | WebApplication, BreadcrumbList |

Denetim: 69 sayfada geçersiz JSON-LD, eksik zorunlu alan, 0 TL fiyat ve dayanaksız puan sayısı **0**.
Bu kontrol kendi aracımızladır; Google Zengin Sonuçlar Testi yayından sonra yapılmalıdır.
Firma için LocalBusiness kullanılmadı, çünkü açık adres yayımlamıyoruz.

## 9. Performans

Laboratuvar ölçümü: 390 px telefon, 4 kat yavaş işlemci, 1,6 Mbps, 3 ölçümün ortancası.
"Önce" canlı sunucudan, "sonra" yerel sunucudan alındı; ağ mesafesi farklı olduğu için **LCP farkının tamamı kazanım sayılmamalı**. İndirilen boyutlar daha güvenilir karşılaştırmadır.

| Sayfa | LCP önce → sonra | JavaScript | Görsel | CLS |
|---|---|---|---|---|
| Ana sayfa | 1,06 → 1,03 sn | 403 → 247 KB | 185 → 94 KB | 0 → 0 |
| /ilanlar | 4,22 → 2,96 sn | 403 → 281 KB | 387 → 206 KB | 0 → 0 |
| Manitou ilanı | 3,72 → 2,30 sn | 449 → 311 KB | 209 → 87 KB | 0 → 0 |
| /istanbul/vinc | 4,68 → 2,74 sn | 379 → 242 KB | 344 → 176 KB | 0 → 0 |
| Beton hesaplayıcı | yeni → 1,08 sn | 251 KB | 28 KB | 0 |
| Rehber | yeni → 1,02 sn | 241 KB | 28 KB | 0 |

`/ilanlar` ve `/istanbul/vinc` bu yavaş bağlantı benzetiminde 2,5 sn hedefinin hâlâ biraz üstünde. INP gerçek kullanıcı verisi ister, **ölçülmedi**.

Yapılanlar: Node `crypto` paketi sayfalardan çıkarıldı, teklif / rezervasyon / yorum pencereleri açılınca yükleniyor, AVIF ve WebP açıldı, ilk ilan fotoğrafına öncelik verildi, ikincil yazı tipinin ön yüklemesi kapatıldı.

## 10. Önce ve sonra

| Ölçüt | Önce (canlı) | Sonra |
|---|---|---|
| Kritik bulgu | 0 | 0 |
| Yüksek bulgu | 87 | 4 (migration 56 öncesi; düzelttiği bozuk adresler) |
| Orta bulgu | 103 | 0 |
| Düşük bulgu | 111 | 0 |
| Boş ama dizine açık sayfa | 82 | 0 |
| Site haritasındaki adres | 42 | 69 |
| Hesaplayıcı sayfası | 1 | 16 |
| Rehber | 1 | 16 |

Sıralama ve trafik artışı garanti edilemez; etkisi yayından sonra Search Console'da haftalar içinde görülür.

### Testler

- `tests/` altındaki 70 test dosyası geçti; veritabanı isteyen `credit-race` ve `escrow-lifecycle` çalıştırılmadı.
- `attributes-services.test.ts` içindeki 2 hata ana dalda da var, bu işten kaynaklanmıyor.
- `tsc`, `next lint` (0 hata) ve üretim derlemesi geçti.
- Tarayıcıda denendi: hesaplayıcı → teklif formu (48 m³ doğru aktarıldı), ilan sayfasındaki teklif ve yorum pencereleri, 9 mobil ve 6 masaüstü sayfada taşma ve JavaScript hatası yok.
- Migration 56 yerel PostgreSQL 16'da iki kez çalıştırılarak denendi.
- Girişli akışlar (ödeme, üyelik, ilan verme) bu turda tarayıcıda baştan sona denenmedi.

### Ölçüm (GA4)

`NEXT_PUBLIC_GA_ID` tanımlanana kadar hiçbir veri gönderilmez. Tanımlanınca yalnız çerez onayı verenlerde 12 olay çalışır; telefon, ad, e-posta ve mesaj metni gönderilmez.
GA4'te "geçmiş değişikliğine göre sayfa görüntüleme" seçeneğini kapatın, yoksa görüntülemeler çift sayılır.

### Yayın sonrası yapılacaklar

1. `npm run audit:seo` ile canlıyı yeniden denetleyin.
2. Search Console'da `/sitemap.xml` adresini yeniden gönderin.
3. Google Zengin Sonuçlar Testi'nde bir ilan, bir rehber ve bir hesaplayıcı deneyin.
4. Fiyat sayfalarının açılması için firmaları ilana fiyat yazmaya teşvik edin.
