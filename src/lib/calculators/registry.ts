/** Hesaplama araçlarının kısa listesi: menüler, iç bağlantılar ve site haritası buradan okur. */
export interface CalculatorInfo {
  slug: string;
  name: string;
  /** Kutucuklarda görünen tek cümle */
  blurb: string;
  group: 'Malzeme' | 'Maliyet' | 'Metraj';
  /** Teklif formuna ve ilgili ilanlara bağlanan alt kategori */
  category: string;
}

export const CALCULATORS: CalculatorInfo[] = [
  { slug: 'beton-metrekup-hesaplama', name: 'Beton Metreküp Hesaplama', blurb: 'Döşeme, temel ve kolon için kaç m³ beton ve kaç mikser gerektiğini bulun.', group: 'Metraj', category: 'hazir-beton' },
  { slug: 'demir-metraj-hesaplama', name: 'Demir Ağırlığı ve Metraj Hesaplama', blurb: 'Çap ve boy sayısından inşaat demirinin kilosunu ve tonunu hesaplayın.', group: 'Metraj', category: 'demir-donati' },
  { slug: 'hafriyat-hesaplama', name: 'Hafriyat Hesaplama', blurb: 'Kazı hacmini, kabarmış hacmi ve kamyon sefer sayısını bulun.', group: 'Metraj', category: 'hafriyat-hizmetleri' },
  { slug: 'kalip-metraj-hesaplama', name: 'Kalıp Metraj Hesaplama', blurb: 'Temel, kolon, kiriş, döşeme ve perde için kalıp yüzeyini m² olarak bulun.', group: 'Metraj', category: 'beton-kaliplari' },
  { slug: 'tugla-hesaplama', name: 'Tuğla Hesaplama', blurb: 'Duvar ölçüsünden kaç adet tuğla ve ne kadar harç gerektiğini bulun.', group: 'Malzeme', category: 'tugla-bims' },
  { slug: 'cimento-hesaplama', name: 'Çimento Hesaplama', blurb: 'Harç ya da beton hacminden kaç torba çimento gerektiğini bulun.', group: 'Malzeme', category: 'cimento' },
  { slug: 'kum-hesaplama', name: 'Kum ve Çakıl Hesaplama', blurb: 'Serilecek alan ve kalınlıktan kaç m³ ve kaç ton kum gerektiğini bulun.', group: 'Malzeme', category: 'kum-cakil' },
  { slug: 'siva-hesaplama', name: 'Sıva Hesaplama', blurb: 'Duvar alanı ve sıva kalınlığından hazır sıva torba sayısını bulun.', group: 'Malzeme', category: 'alci-siva' },
  { slug: 'boya-hesaplama', name: 'Boya Hesaplama', blurb: 'Oda ya da cephe için kaç litre ve kaç kutu boya gerektiğini bulun.', group: 'Malzeme', category: 'insaat-boyasi' },
  { slug: 'fayans-hesaplama', name: 'Fayans Hesaplama', blurb: 'Zemin veya duvar için fayans adedi, kutu, yapıştırıcı ve derz miktarını bulun.', group: 'Malzeme', category: 'seramik-fayans' },
  { slug: 'parke-hesaplama', name: 'Parke Hesaplama', blurb: 'Oda ölçüsünden parke paketi ve süpürgelik miktarını bulun.', group: 'Malzeme', category: 'parke-zemin' },
  { slug: 'vinc-kiralama-maliyeti', name: 'Vinç Kiralama Maliyeti Hesaplama', blurb: 'Aldığınız teklifi gün, yol, yakıt ve KDV ile toplam maliyete çevirin.', group: 'Maliyet', category: 'vinc' },
  { slug: 'kamyon-sefer-maliyeti', name: 'Kamyon Sefer Maliyeti Hesaplama', blurb: 'Mesafe, yakıt ve yüke göre sefer sayısını ve sefer maliyetini bulun.', group: 'Maliyet', category: 'kamyon-kiralama' },
  { slug: 'is-makinesi-yakit-maliyeti', name: 'İş Makinesi Yakıt Maliyeti Hesaplama', blurb: 'Saatlik tüketim ve çalışma süresinden yakıt giderini bulun.', group: 'Maliyet', category: 'ekskavator' },
  { slug: 'insaat-maliyeti', name: 'İnşaat Maliyeti Hesaplama', blurb: 'Kendi m² maliyetinizle toplam inşaat bütçesini çıkarın.', group: 'Maliyet', category: 'anahtar-teslim-insaat' },
];

export const getCalculatorInfo = (slug: string) => CALCULATORS.find((c) => c.slug === slug);
