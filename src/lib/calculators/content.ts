/** Hesaplayıcı sayfalarının metinleri (yalnız sunucuda kullanılır). */
export interface CalculatorContent {
  title: string;
  description: string;
  intro: string;
  formula: string[];
  assumptions: string[];
  faq: { q: string; a: string }[];
  related: string[];
}

export const CALCULATOR_CONTENT: Record<string, CalculatorContent> = {
  'beton-metrekup-hesaplama': {
    title: 'Beton Metreküp Hesaplama (m³) – Döşeme, Temel, Kolon',
    description: 'Döşeme, temel, kolon ve kazık için kaç m³ beton gerektiğini, fire payını ve mikser sayısını anında hesaplayın. Ücretsiz, üyelik gerekmez.',
    intro: 'Kalıbın iç ölçülerini yazın; siparişe esas beton hacmini ve kaç mikser geleceğini görün.',
    formula: ['Dikdörtgen: uzunluk × genişlik × kalınlık × adet', 'Yuvarlak kolon/kazık: π × (çap ÷ 2)² × yükseklik × adet', 'Sipariş = net hacim × (1 + fire ÷ 100)', 'Mikser = sipariş ÷ mikser kapasitesi (yukarı yuvarlanır)'],
    assumptions: ['Kalıp ölçüleri iç ölçüdür.', 'Donatının kapladığı hacim çıkarılmaz; etkisi genelde küçüktür.', 'Beton sınıfı ve döşeme kalınlığı statik projeden alınır, bu araç belirlemez.'],
    faq: [
      { q: '100 m² yere 15 cm beton kaç m³ eder?', a: '100 × 0,15 = 15 m³ net hacim. %5 fire ile 15,75 m³ sipariş edilir.' },
      { q: 'Beton siparişinde fire payı ne kadar olmalı?', a: 'Düzgün kalıpta %3–5 yaygındır. Zemine doğrudan dökülen temelde kazı düzgün değilse daha fazla gerekir; gerçek kazı ölçüsünü alın.' },
      { q: 'Eksik kalırsa ne olur?', a: 'Döküme ara verilmesi istenmeyen soğuk derz oluşturabilir. Son mikser için santralle önceden konuşup kalan miktarı döküm sonunda bildirmek yaygın bir yoldur.' },
    ],
    related: ['kalip-metraj-hesaplama', 'demir-metraj-hesaplama', 'cimento-hesaplama'],
  },
  'demir-metraj-hesaplama': {
    title: 'Demir Ağırlığı Hesaplama – İnşaat Demiri kg ve Ton',
    description: 'Ø8’den Ø32’ye inşaat demirinin metre ağırlığını, bir çubuğun kilosunu ve toplam tonajı fire payıyla birlikte anında hesaplayın.',
    intro: 'Çapı seçin, çubuk sayısını yazın; toplam kilo ve ton karşılığını görün.',
    formula: ['Metre ağırlığı (kg/m) = π × çap² ÷ 4 × 7850 (çap metre)', 'Kısa yol: çap² ÷ 162 (çap mm) aynı sonucu verir', 'Toplam = metre ağırlığı × çubuk boyu × adet × (1 + fire ÷ 100)'],
    assumptions: ['Çeliğin yoğunluğu 7850 kg/m³ alınır.', 'Sonuç teorik ağırlıktır; üretim toleransı nedeniyle kantar farklı gösterebilir.', 'Hangi çaptan kaç adet gerektiğini statik proje belirler.'],
    faq: [
      { q: '12’lik demirin metresi kaç kilo?', a: '12² ÷ 162 = 0,889 kg/m. 12 metrelik bir çubuk yaklaşık 10,7 kg gelir.' },
      { q: 'Bir ton 12’lik demir kaç çubuk eder?', a: 'Bir çubuk yaklaşık 10,65 kg olduğundan 1000 ÷ 10,65 ≈ 94 çubuk (12 m).' },
      { q: 'Metrekareye kaç kilo demir gider?', a: 'Sabit bir rakam yoktur; açıklığa, zemine, kat sayısına ve deprem bölgesine göre değişir. Doğru miktar yalnız statik projenin metraj tablosundan alınır.' },
    ],
    related: ['beton-metrekup-hesaplama', 'kalip-metraj-hesaplama', 'insaat-maliyeti'],
  },
  'hafriyat-hesaplama': {
    title: 'Hafriyat Hesaplama – Kazı m³ ve Kamyon Sefer Sayısı',
    description: 'Kazı ölçülerinden yerindeki hacmi, kabarmış hacmi ve kaç kamyon sefer gerektiğini hesaplayın. Zemin cinsine göre kabarma oranı hazır gelir.',
    intro: 'Toprak kazılınca kabarır. Bu araç hem yerindeki hacmi hem kamyona yüklenecek hacmi ayrı gösterir.',
    formula: ['Yerindeki hacim = uzunluk × genişlik × derinlik', 'Kabarmış hacim = yerindeki hacim × (1 + kabarma ÷ 100)', 'Sefer = kabarmış hacim ÷ kamyon kasası (yukarı yuvarlanır)'],
    assumptions: ['Kazı kenarları dik kabul edilir. Şevli (eğimli) kazıda hacim artar.', 'Kabarma oranları tipik değerlerdir; aynı zemin nemine göre farklı kabarabilir.', 'Kazı güvenliği, şev ve iksa kararı bu aracın konusu değildir; yetkili mühendis belirler.'],
    faq: [
      { q: 'Kabarma oranı neden önemli?', a: 'Nakliye kabarmış hacme göre yapılır. 100 m³ toprak kazdığınızda kamyona yaklaşık 125 m³ yüklenir; teklifte hangisinin esas alındığını sorun.' },
      { q: 'Bir kamyon kaç m³ hafriyat alır?', a: 'Kasaya göre değişir. Kamyonun ruhsatındaki taşıma sınırı da geçilemez; ağır zeminde kasa dolmadan ağırlık sınırına gelinebilir.' },
    ],
    related: ['kamyon-sefer-maliyeti', 'is-makinesi-yakit-maliyeti', 'beton-metrekup-hesaplama'],
  },
  'vinc-kiralama-maliyeti': {
    title: 'Vinç Kiralama Maliyeti Hesaplama',
    description: 'Günlük kira, nakliye, operatör, yakıt ve KDV’yi girin; vinç kiralamanın gerçek toplam maliyetini ve günlük karşılığını görün.',
    intro: 'Aldığınız teklifleri aynı şekilde yazın; hangisinin gerçekten ucuz olduğu ortaya çıkar.',
    formula: ['Ara toplam = gün × (kira + operatör + yakıt) + getirme–götürme', 'KDV = ara toplam × KDV ÷ 100', 'Günlük gerçek maliyet = genel toplam ÷ gün'],
    assumptions: ['Bütün fiyatları siz yazarsınız; sistem piyasa fiyatı kullanmaz.', 'KDV oranı örnek olarak %20 gelir; teklifinizdeki oranı yazın.', 'Fazla mesai, yol izni ve bekleme ücreti varsa getirme–götürme kutusuna ekleyin.'],
    faq: [
      { q: 'Kısa süreli kiralama neden günlük daha pahalı?', a: 'Getirme–götürme ücreti gün sayısına bölünür. Bir günlük işte tamamı o güne yazılır, on günlük işte onda biri.' },
      { q: 'Teklifte neyi mutlaka sormalıyım?', a: 'Kiranın kaç saati kapsadığını, operatör ve yakıtın dahil olup olmadığını, KDV’yi ve bekleme ücretini.' },
    ],
    related: ['is-makinesi-yakit-maliyeti', 'kamyon-sefer-maliyeti', 'insaat-maliyeti'],
  },
  'kamyon-sefer-maliyeti': {
    title: 'Kamyon Sefer Maliyeti Hesaplama – Yakıt ve Sefer Sayısı',
    description: 'Yük, mesafe, yakıt tüketimi ve yakıt fiyatını girin; sefer sayısını, sefer başı ve ton başı nakliye maliyetini hesaplayın.',
    intro: 'Kendi kamyonunuzun maliyetini bulun ya da aldığınız nakliye teklifinin mantıklı olup olmadığını görün.',
    formula: ['Sefer = toplam yük ÷ kapasite (yukarı yuvarlanır)', 'Yol = sefer × tek yön mesafe × 2', 'Yakıt = yol × tüketim ÷ 100', 'Toplam = yakıt × litre fiyatı + sefer × diğer gider'],
    assumptions: ['Kamyonun boş döndüğü ve boş/dolu tüketimin ortalamasını yazdığınız kabul edilir.', 'Lastik, bakım, amortisman ve kâr dahil değildir; sefer başı diğer gidere ekleyebilirsiniz.', 'Kapasite, ruhsattaki yasal taşıma sınırını aşmamalıdır.'],
    faq: [
      { q: 'Neden mesafe ikiyle çarpılıyor?', a: 'Kamyon yükü bırakıp döner. Dönüşte de yük bulunuyorsa gerçek maliyet daha düşük olur.' },
      { q: 'Nakliyeci fiyatı neden bu rakamdan yüksek?', a: 'Hesap yalnız yolun maliyetidir. Teklifte şoför, bakım, sigorta, bekleme ve firmanın kârı da vardır.' },
    ],
    related: ['hafriyat-hesaplama', 'kum-hesaplama', 'is-makinesi-yakit-maliyeti'],
  },
  'tugla-hesaplama': {
    title: 'Tuğla Hesaplama – 1 m² Duvara Kaç Tuğla Gider?',
    description: 'Duvar ölçüsünü ve tuğla tipini seçin; kapı–pencere boşluğunu düşerek kaç adet tuğla ve ne kadar harç gerektiğini hesaplayın.',
    intro: 'Tuğla, briket ya da bims fark etmez: ürünün görünen boyunu ve yüksekliğini yazmanız yeterli.',
    formula: ['Net alan = uzunluk × yükseklik − boşluklar', 'm² başına adet = 1 ÷ [(boy + derz) × (yükseklik + derz)]', 'Tuğla = net alan × m² başına adet × (1 + fire ÷ 100)', 'Harç = net alan × kalınlık × derzlerin alan payı'],
    assumptions: ['Yatay ve düşey derzin tamamen harçla dolduğu kabul edilir.', 'Harç miktarı yaklaşıktır; delikli tuğlada deliklere giren harç hesaba katılmaz.', 'Taşıyıcı duvar tasarımı bu aracın konusu değildir.'],
    faq: [
      { q: '1 m² duvara 19 × 19 tuğladan kaç adet gider?', a: '1 cm derzle 1 ÷ (0,20 × 0,20) = 25 adet. %5 fire ile yaklaşık 26–27 adet alın.' },
      { q: 'Tuğla kalınlığı adedi değiştirir mi?', a: 'Hayır. 8,5’luk ve 13,5’luk tuğla aynı görünen yüze sahipse adet aynıdır, yalnız harç miktarı değişir.' },
    ],
    related: ['siva-hesaplama', 'cimento-hesaplama', 'boya-hesaplama'],
  },
  'cimento-hesaplama': {
    title: 'Çimento Hesaplama – Kaç Torba Çimento Gerekir?',
    description: 'Şap, duvar harcı ya da grobeton için hacim ve dozaja göre kaç kilo ve kaç torba çimento gerektiğini anında hesaplayın.',
    intro: 'Harcın veya betonun hacmini yazın, kullanım yerini seçin; torba sayısını görün.',
    formula: ['Çimento (kg) = hacim (m³) × dozaj (kg/m³) × (1 + fire ÷ 100)', 'Torba = çimento ÷ torba ağırlığı (yukarı yuvarlanır)'],
    assumptions: ['Dozajlar yaygın başlangıç değerleridir; şartname veya proje farklı isteyebilir.', 'Taşıyıcı elemanlarda (kolon, kiriş, döşeme) şantiyede elle karışım yerine projedeki sınıfta hazır beton kullanılır.'],
    faq: [
      { q: '1 m³ şap için kaç torba çimento gider?', a: '350 kg/m³ dozajda 350 ÷ 50 = 7 torba (50 kg). Fire eklerseniz 8 torba alın.' },
      { q: 'Dozaj ne demek?', a: '1 m³ harç ya da betonun içindeki çimento ağırlığıdır. Çok çimento her zaman daha iyi değildir; fazla dozaj çatlamayı artırabilir.' },
    ],
    related: ['kum-hesaplama', 'beton-metrekup-hesaplama', 'siva-hesaplama'],
  },
  'insaat-maliyeti': {
    title: 'İnşaat Maliyeti Hesaplama – m² Maliyetinden Toplam Bütçe',
    description: 'Kat alanı, kat sayısı ve kendi m² maliyetinizle toplam inşaat bütçesini, beklenmeyen gider payını ve KDV’yi hesaplayın.',
    intro: 'Hazır bir piyasa rakamı vermiyoruz, çünkü maliyet şehre, projeye ve malzemeye göre çok değişir. Elinizdeki teklif ya da keşif rakamını yazın.',
    formula: ['Toplam alan = kat alanı × kat sayısı', 'İşler = toplam alan × m² maliyeti', 'Ara toplam = (işler + ek giderler) × (1 + beklenmeyen gider ÷ 100)', 'Genel toplam = ara toplam + KDV'],
    assumptions: ['m² maliyetinin kaba inşaat mı anahtar teslim mi olduğunu siz belirlersiniz.', 'Arsa bedeli dahil değildir.', 'KDV oranı işin türüne göre değişebilir; mali müşavirinize sorun.'],
    faq: [
      { q: 'm² maliyetini nereden bulurum?', a: 'En doğrusu projenize göre yapılmış keşif ve birden fazla müteahhitten alınan tekliftir. Çevre ve Şehircilik Bakanlığının her yıl yayımladığı yapı yaklaşık birim maliyetleri resmî işlemler içindir, piyasa fiyatı değildir.' },
      { q: 'Beklenmeyen gider payı neden gerekli?', a: 'Zemin sorunu, malzeme zammı ve proje değişikliği hemen her inşaatta çıkar. Payı baştan ayırmak işin yarım kalmasını önler.' },
    ],
    related: ['beton-metrekup-hesaplama', 'demir-metraj-hesaplama', 'tugla-hesaplama'],
  },
  'boya-hesaplama': {
    title: 'Boya Hesaplama – Kaç Litre Boya Gerekir?',
    description: 'Duvar alanı, kat sayısı ve boyanın kaplama gücüne göre kaç litre ve kaç kutu boya gerektiğini hesaplayın. İç ve dış cephe için.',
    intro: 'Boyanacak alanı ve kutunun üzerindeki kaplama değerini yazın; litre ve kutu sayısını görün.',
    formula: ['Net alan = yüzey − kapı ve pencereler', 'Litre = net alan × kat ÷ kaplama (m²/L) × (1 + fire ÷ 100)', 'Kutu = litre ÷ kutu boyu (yukarı yuvarlanır)'],
    assumptions: ['Kaplama değeri düzgün ve astarlanmış yüzey içindir. Pürüzlü ya da emici yüzeyde daha çok boya gider.', 'Astar ayrıca hesaplanır; kat sayısını 1 yazıp aynı araçla bulabilirsiniz.'],
    faq: [
      { q: 'Odanın duvar alanını nasıl bulurum?', a: '(Uzunluk + genişlik) × 2 × tavan yüksekliği. 4 × 3 m, 2,6 m yüksek odada (4 + 3) × 2 × 2,6 = 36,4 m².' },
      { q: 'Kaç kat boya yeterli?', a: 'Genelde iki kat. Koyu renkten açığa geçerken üçüncü kat ya da renk örtücü astar gerekebilir.' },
    ],
    related: ['siva-hesaplama', 'tugla-hesaplama', 'fayans-hesaplama'],
  },
  'fayans-hesaplama': {
    title: 'Fayans Hesaplama – Kaç Adet, Kaç Kutu Fayans Gerekir?',
    description: 'Zemin veya duvar için fayans adedini, kutu sayısını, yapıştırıcı ve derz dolgu miktarını ölçü ve fire payıyla hesaplayın.',
    intro: 'Banyo, mutfak ya da salon: alanı ve fayans ölçüsünü yazın, kaç adet alacağınızı görün.',
    formula: ['Alan = uzunluk × genişlik', 'Adet = alan ÷ [(boy + derz) × (en + derz)] × (1 + fire ÷ 100)', 'Yapıştırıcı = alan × tüketim (kg/m²)', 'Derz dolgusu (kg/m²) = (boy + en) ÷ (boy × en) × kalınlık × derz × 1,6 (ölçüler mm)'],
    assumptions: ['Düz döşeme için %10 fire yaygındır; çapraz döşemede ve küçük, girintili alanlarda artırın.', 'Derz dolgusunun yoğunluğu 1,6 kg/dm³ alınır; ürünün üzerindeki tabloyla karşılaştırın.'],
    faq: [
      { q: 'Kapı ve pencereyi düşmeli miyim?', a: 'Büyük boşlukları alandan düşün. Küçük boşluklarda kesim firesi zaten boşluğu kapatır.' },
      { q: 'Neden birkaç kutu fazla almalıyım?', a: 'Aynı ürünün farklı üretim partilerinde ton farkı olabilir. Sonradan kırılan parçayı değiştirmek için aynı partiden saklamak iyi olur.' },
    ],
    related: ['parke-hesaplama', 'boya-hesaplama', 'siva-hesaplama'],
  },
  'parke-hesaplama': {
    title: 'Parke Hesaplama – Kaç Paket Parke ve Süpürgelik Gerekir?',
    description: 'Oda ölçüsünü yazın; fire payıyla kaç m² ve kaç paket parke, kaç metre süpürgelik gerektiğini hemen görün.',
    intro: 'Laminat, lamine ya da ahşap parke için paket sayısını ve süpürgelik uzunluğunu hesaplayın.',
    formula: ['Alan = uzunluk × genişlik', 'Alınacak = alan × (1 + fire ÷ 100)', 'Paket = alınacak ÷ paketteki m² (yukarı yuvarlanır)', 'Süpürgelik = 2 × (uzunluk + genişlik) − kapı genişlikleri'],
    assumptions: ['Oda dikdörtgen kabul edilir. L şeklindeki odayı iki parça halinde hesaplayıp toplayın.', 'Şilte (altlık) miktarı oda alanı kadardır.'],
    faq: [
      { q: 'Parkede fire neden %8?', a: 'Düz döşemede sıra sonlarında kalan parçalar için %5–10 yaygındır. Çapraz döşemede %15’e kadar çıkabilir.' },
      { q: 'Duvar kenarında boşluk bırakılır mı?', a: 'Evet, parke nemle genleşir. Bırakılacak boşluk ürünün döşeme kılavuzunda yazar; süpürgelik bu boşluğu kapatır.' },
    ],
    related: ['fayans-hesaplama', 'boya-hesaplama'],
  },
  'siva-hesaplama': {
    title: 'Sıva Hesaplama – Kaç Torba Hazır Sıva Gerekir?',
    description: 'Duvar alanı ve sıva kalınlığına göre kaç kilo ve kaç torba hazır sıva gerektiğini hesaplayın. Torbadaki tüketim değerini kullanır.',
    intro: 'Alanı ve kalınlığı yazın. Tüketim değerini torbanın üzerinden alırsanız sonuç daha doğru olur.',
    formula: ['Kuru sıva (kg) = alan × kalınlık (cm) × tüketim (kg/m²/cm) × (1 + fire ÷ 100)', 'Torba = kuru sıva ÷ torba ağırlığı (yukarı yuvarlanır)', 'Duvardaki hacim = alan × kalınlık'],
    assumptions: ['Kalınlık ortalama kabul edilir; eğri duvarda en az üç noktadan ölçüp ortalamasını yazın.', '14 kg/m²/cm çimento esaslı hazır sıva için yaygın bir değerdir; alçı sıvada daha düşüktür.'],
    faq: [
      { q: 'Alçı sıva için ne yazmalıyım?', a: 'Alçı sıvalar genelde 1 cm kalınlıkta m²’ye 8–10 kg civarı gider. Kesin değer torbanın üzerindedir.' },
      { q: 'Pencere boşluklarını düşmeli miyim?', a: 'Büyük boşlukları düşün, ama pencere kenarları (söveler) da sıvanır; onları ekleyin.' },
    ],
    related: ['boya-hesaplama', 'tugla-hesaplama', 'cimento-hesaplama'],
  },
  'kum-hesaplama': {
    title: 'Kum Hesaplama – Kaç Ton, Kaç m³ Kum veya Çakıl Gerekir?',
    description: 'Serilecek alan ve kalınlığa göre kaç m³ ve kaç ton kum, çakıl ya da mıcır gerektiğini sıkışma payıyla hesaplayın.',
    intro: 'Kum bazı yerlerde ton, bazı yerlerde m³ ile satılır. İkisini birden görüp teklifleri karşılaştırabilirsiniz.',
    formula: ['Net hacim = uzunluk × genişlik × kalınlık', 'Gevşek hacim = net hacim × (1 + sıkışma ÷ 100)', 'Ton = gevşek hacim × yoğunluk (t/m³)'],
    assumptions: ['Yoğunluk neme ve tane boyutuna göre değişir; satıcının verdiği değeri yazın.', 'Yol ve temel altı dolguda tabaka kalınlığı ve sıkıştırma şartını proje belirler.'],
    faq: [
      { q: '1 m³ kum kaç ton?', a: 'Kuru ve gevşek kum yaklaşık 1,4–1,6 ton, nemli kum 1,8 tona kadar çıkabilir.' },
      { q: 'Neden hesaptan fazla kum almalıyım?', a: 'Serilen kum sıkıştırılınca incelir. 10 cm bitmiş kalınlık için daha fazla gevşek kum sermek gerekir.' },
    ],
    related: ['cimento-hesaplama', 'kamyon-sefer-maliyeti', 'beton-metrekup-hesaplama'],
  },
  'kalip-metraj-hesaplama': {
    title: 'Kalıp Metraj Hesaplama – Kolon, Kiriş, Döşeme, Perde m²',
    description: 'Kolon, kiriş, döşeme, perde ve temel için betona değen kalıp yüzeyini m² olarak hesaplayın, fire payını ekleyin.',
    intro: 'Kalıp, betona değen yüzey üzerinden m² ile ölçülür. Elemanı seçip ölçülerini yazın.',
    formula: ['Kolon ve perde: 2 × (en + boy) × yükseklik', 'Kiriş: (2 × yükseklik + en) × uzunluk', 'Döşeme: en × boy + 2 × (en + boy) × kalınlık', 'Temel: 2 × (en + boy) × yükseklik'],
    assumptions: ['Kolon–kiriş birleşimleri düşülmez; keşifte küçük bir fazlalık verir.', 'Kiriş yüksekliği döşemenin altında kalan kısımdır.', 'Kalıp taşıyıcı hesabı ve söküm süresi projeye ve şartnameye göre belirlenir.'],
    faq: [
      { q: 'Kalıp kaç kez kullanılabilir?', a: 'Malzemeye ve bakıma göre değişir. Satın alacağınız miktarı bulmak için yüzeyi kullanım sayısına bölebilirsiniz.' },
      { q: 'Kalıpçı metrajı nasıl ölçer?', a: 'Sözleşmede yazan yönteme göre. Boşlukların düşülüp düşülmeyeceğini işe başlamadan yazılı hale getirin.' },
    ],
    related: ['beton-metrekup-hesaplama', 'demir-metraj-hesaplama', 'insaat-maliyeti'],
  },
  'is-makinesi-yakit-maliyeti': {
    title: 'İş Makinesi Yakıt Maliyeti Hesaplama – Saatlik ve Aylık',
    description: 'Saatlik yakıt tüketimi, çalışma saati ve litre fiyatından iş makinesinin günlük ve toplam yakıt giderini hesaplayın.',
    intro: 'Yakıt dahil ve hariç teklifleri karşılaştırmanın en kolay yolu: yakıtın size kaça geleceğini bilmek.',
    formula: ['Toplam saat = günlük saat × gün', 'Yakıt = toplam saat × saatlik tüketim', 'Gider = yakıt × litre fiyatı'],
    assumptions: ['Tüketim işin ağırlığına göre değişir; rölantide az, sert zeminde çok yakar.', 'Litre fiyatını siz yazarsınız; sistem fiyat tahmini yapmaz.'],
    faq: [
      { q: 'Makinemin saatlik tüketimini nasıl öğrenirim?', a: 'Depoyu doldurun, saat göstergesini not edin, iş sonunda yeniden doldurun. Alınan litreyi çalışılan saate bölün.' },
      { q: 'Yakıt dahil kiralama daha mı iyi?', a: 'Kısa işlerde kolaylık sağlar. Uzun işlerde bu araçla yakıtı hesaplayıp iki teklifin farkıyla karşılaştırın.' },
    ],
    related: ['vinc-kiralama-maliyeti', 'kamyon-sefer-maliyeti', 'hafriyat-hesaplama'],
  },
};
