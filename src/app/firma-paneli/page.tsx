'use client';

import { isPaymentlessMode } from '@/lib/paymentless-mode';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Building2,
  PlusCircle,
  Layers,
  CheckCircle,
  Eye,
  Edit,
  Trash2,
  Power,
  MapPin,
  Clock,
  Send,
  Calendar,
  AlertCircle,
  ShieldCheck,
  FileCheck2,
  Copy,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import ShareListingButton from '@/components/share/ShareListingButton';
import { markSharePrompted, pickListingToCelebrate } from '@/lib/share/prompt';
import { Listing } from '@/types/database';
import { companyStatus } from '@/lib/utils/company-status';
import { countUnansweredRequests } from '@/lib/utils/quote-count';
import { getCompanyQuoteRequests } from '@/lib/services/quote-service';
import { listingTypeLabel, panelPriceText } from '@/lib/utils/listing-price';
import { statusChangeResult } from '@/lib/utils/listing-status';
import { canOpenPublicListing } from '@/lib/utils/listing-form-hints';

const ShareListingModal = dynamic(() => import('@/components/share/ShareListingModal'), { ssr: false });

export default function CompanyDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<{
    id: string;
    name: string;
    phone: string;
    address: string;
    cityName: string;
    districtName: string;
    statusKey: 'approved' | 'pending' | 'rejected' | 'unverified';
    statusLabel: string;
  } | null>(null);

  const [listings, setListings] = useState<Listing[]>([]);
  // Yeni onaylanan ilan için bir kez açılan "İlanınız yayında!" ekranı
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  const [stats, setStats] = useState({
    activeCount: 0,
    totalCount: 0,
    pendingQuotes: 0,
    pendingBookings: 0,
  });

  const supabase = createClient();

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.push('/giris?redirect=/firma-paneli');
          return;
        }

        // 1. Firma Bilgilerini Getir
        let { data: comp } = await supabase
          .from('companies')
          .select('*, city:cities(name), district:districts(name)')
          .eq('user_id', user.id)
          .maybeSingle();

        // Eğer veritabanında henüz firma kaydı yoksa meta verilerden oluştur
        if (!comp) {
          const meta = user.user_metadata || {};
          const { data: newComp } = await supabase
            .from('companies')
            .insert({
              user_id: user.id,
              name: meta.company_name || meta.full_name || 'Firma Hesabı',
              phone: meta.phone || '',
              tax_number: meta.tax_number || null,
              tax_office: meta.tax_office || null,
              city_id: meta.city_id ? Number(meta.city_id) : null,
              district_id: meta.district_id ? Number(meta.district_id) : null,
              is_verified: false,
              is_demo: false,
            })
            .select('*, city:cities(name), district:districts(name)')
            .maybeSingle();

          comp = newComp;
        }

        if (comp) {
          const status = companyStatus(comp);

          const compData = {
            id: comp.id,
            name: comp.name || 'Firma Hesabı',
            phone: comp.phone || '',
            address: comp.address || '',
            cityName: comp.city?.name || 'Türkiye',
            districtName: comp.district?.name || '',
            statusKey: status.key,
            statusLabel: status.label,
          };
          setCompany(compData);

          // 2. Firmanın Gerçek İlanlarını Getir (Silinmişler hariç)
          const { data: dbListings } = await supabase
            .from('listings')
            .select(`
              *,
              category:categories(name),
              city:cities(name),
              district:districts(name)
            `)
            .eq('company_id', comp.id)
            .neq('status', 'deleted')
            .order('created_at', { ascending: false });

          let combinedListings: Listing[] = [];
          if (dbListings) {
            combinedListings = dbListings.map((l: any) => ({
              ...l,
              city_name: l.city?.name || '',
              district_name: l.district?.name || '',
              category: l.category ? { id: l.category_id, name: l.category.name, slug: '' } : undefined,
            }));
          }

          // Eski yerel demo artıklarını temizle
          try {
            localStorage.removeItem('santiyego_my_listings');
          } catch {}

          setListings(combinedListings);
          const toShare = pickListingToCelebrate(combinedListings, window.location.search);
          if (toShare) {
            markSharePrompted(toShare);
            setCelebrateId(toShare);
            if (window.location.search) window.history.replaceState(null, '', '/firma-paneli');
          }

          // 3. Gelen Teklif Talepleri & Rezervasyon Sayıları
          // Talepler sayfasıyla aynı kaynak: yalnız bu firmaya iletilen, yanıt bekleyen talepler
          const quoteCount = countUnansweredRequests(await getCompanyQuoteRequests(comp.id));

          const { count: bookingCount } = await supabase
            .from('bookings')
            .select('*', { count: 'exact', head: true })
            .eq('company_id', comp.id)
            // Yalnız onay bekleyenler: karttaki sayı "yapılacak iş" demek
            .eq('status', 'pending');

          const activeListings = combinedListings.filter((l: any) => l.status === 'active').length;
          setStats({
            activeCount: activeListings,
            totalCount: combinedListings.length,
            pendingQuotes: quoteCount || 0,
            pendingBookings: bookingCount || 0,
          });
        }
      } catch (err) {
        console.error('Firma paneli yüklenirken hata:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, [router]);

  // İlan Durumunu Yayında / Yayından Kaldır Yap (Supabase Canlı Güncelleme)
  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    setListings((prev) =>
      prev.map((l) => (l.id === id ? { ...l, status: newStatus as any } : l))
    );

    const revert = () =>
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status: currentStatus as any } : l))
      );
    try {
      const res = await supabase.from('listings').update({ status: newStatus }).eq('id', id).select('id');
      const result = statusChangeResult(newStatus, res);
      if (!result.ok) {
        revert();
        alert(result.message);
      }
    } catch (err) {
      revert();
      console.error('İlan durumu güncellenemedi:', err);
      alert('İlan durumu güncellenemedi. Lütfen tekrar deneyin.');
    }
  };

  // İlanı Sil (Güvenli Soft Delete)
  const handleDeleteListing = async (id: string) => {
    if (!confirm('Bu ilanı yayından kaldırmak ve silmek istediğinize emin misiniz?')) return;

    // Silme başarısız olursa ilan listeye geri döner; yoksa firma silindi sanıp ilan yayında kalırdı.
    const snapshot = listings;
    setListings((prev) => prev.filter((l) => l.id !== id));
    try {
      const res = await supabase.from('listings').update({ status: 'deleted' }).eq('id', id).select('id');
      const result = statusChangeResult('deleted', res);
      if (!result.ok) {
        setListings(snapshot);
        alert(result.message);
      }
    } catch (err) {
      console.error('İlan silinemedi:', err);
      setListings(snapshot);
      alert('İlan silinemedi. Lütfen sayfayı yenileyip tekrar deneyin.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-10 h-10 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-500">Firma Bilgileriniz Yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Dashboard Top Header */}
      <div className="bg-navy-900 rounded-2xl p-6 sm:p-8 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-orange-500 text-white flex items-center justify-center font-black text-2xl shadow-lg shrink-0">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {company?.name || 'Firma Hesabı'}
              </h1>
              <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-orange-500 text-white">
                Firma
              </span>
              {company?.statusKey === 'approved' ? (
                <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-emerald-500 text-white flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> {company.statusLabel}
                </span>
              ) : company ? (
                <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {company.statusLabel}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-300 font-medium mt-1">
              {[company?.districtName, company?.cityName].filter(Boolean).join(', ') || 'Türkiye'}
              {company?.phone ? ` • Tel: ${company.phone}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <Link
            href="/firma-paneli/profil"
            className="flex-1 md:flex-none text-center px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 text-xs font-bold border border-slate-700 transition"
          >
            Firma Profilini Düzenle
          </Link>
          <Link
            href="/firma-paneli/yeni-ilan"
            className="flex-1 md:flex-none text-center px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-lg flex items-center justify-center gap-2 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Yeni İlan Ekle</span>
          </Link>
        </div>
      </div>

      {/* Metric Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">Yayındaki İlanlar</div>
            <div className="text-3xl font-black text-navy-900 mt-1">
              {stats.activeCount}
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">Toplam İlan Sayısı</div>
            <div className="text-3xl font-black text-navy-900 mt-1">{stats.totalCount}</div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Quick Navigation Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link
          href="/firma-paneli/talepler"
          className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-md transition group space-y-2"
        >
          <div className="text-orange-600 font-black text-sm">
            Gelen Talepler
          </div>
          <h3 className="font-extrabold text-navy-900 text-base group-hover:text-orange-600 transition">
            Teklif Talepleri {stats.pendingQuotes > 0 ? `(${stats.pendingQuotes} bekliyor)` : ''}
          </h3>
          <p className="text-xs text-slate-500">
            Şantiyelerden gelen iş teklifi taleplerine tek tıkla fiyat verin.
          </p>
        </Link>

        <Link
          href="/firma-paneli/rezervasyonlar"
          className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-md transition group space-y-2"
        >
          <div className="text-blue-600 font-black text-sm">
            Rezervasyonlar
          </div>
          <h3 className="font-extrabold text-navy-900 text-base group-hover:text-orange-600 transition">
            Kiralama Rezervasyonları {stats.pendingBookings > 0 ? `(${stats.pendingBookings} bekliyor)` : ''}
          </h3>
          <p className="text-xs text-slate-500">
            Tarihli rezervasyonları 48 saat içinde onaylayın veya reddedin.
          </p>
        </Link>

        <Link
          href="/firma-paneli/takvim"
          className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-md transition group space-y-2"
        >
          <div className="text-emerald-600 font-black text-sm">
            Müsaitlik
          </div>
          <h3 className="font-extrabold text-navy-900 text-base group-hover:text-orange-600 transition">
            Makine Takvimi
          </h3>
          <p className="text-xs text-slate-500">
            Makinelerinizin kirada, müsait ve bakımda olduğu günleri yönetin.
          </p>
        </Link>

        {!isPaymentlessMode() && (
        <Link
          href="/firma-paneli/kazanclarim"
          className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-md transition group space-y-2"
        >
          <div className="text-emerald-700 font-black text-sm">
            iyzico Finans
          </div>
          <h3 className="font-extrabold text-navy-900 text-base group-hover:text-orange-600 transition">
            Kazançlarım & Hakediş
          </h3>
          <p className="text-xs text-slate-500">
            Kazanç ve ödeme takibi yakında açılacak.
          </p>
        </Link>
        )}

        {/* Paket Havale / EFT ile alınır; ödemesiz moddan bağımsız */}
        <Link
          href="/firma-paneli/uyelik"
          className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-md transition group space-y-2"
        >
          <div className="text-amber-600 font-black text-sm">
            Paket & Limitler
          </div>
          <h3 className="font-extrabold text-navy-900 text-base group-hover:text-orange-600 transition">
            Firma Üyeliğim
          </h3>
          <p className="text-xs text-slate-500">
            İlan limitinizi, fotoğraf haklarınızı ve komisyon oranlarınızı yönetin.
          </p>
        </Link>

        <Link
          href="/mesajlar"
          className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-md transition group space-y-2"
        >
          <div className="text-purple-600 font-black text-sm">
            Canlı İletişim
          </div>
          <h3 className="font-extrabold text-navy-900 text-base group-hover:text-orange-600 transition">
            Mesaj Kutusu
          </h3>
          <p className="text-xs text-slate-500">
            Müteahhitlerden gelen soruları ve teklif detaylarını yanıtlayın.
          </p>
        </Link>
      </div>

      {/* Listing Management Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-navy-900">
            Firma İlanlarım ({listings.length})
          </h2>
          <Link
            href="/firma-paneli/yeni-ilan"
            className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Yeni İlan Ver
          </Link>
        </div>

        {listings.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="inline-flex w-16 h-16 rounded-2xl bg-orange-50 text-orange-500 items-center justify-center">
              <Layers className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-navy-900">Henüz Yayında Bir İlanınız Bulunmuyor</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Firmanıza ait iş makinelerini, yapı malzemelerini veya nakliye araçlarınızı ekleyerek
                müteahhitlerden ve şantiyelerden doğrudan teklif almaya başlayın.
              </p>
            </div>
            <Link
              href="/firma-paneli/yeni-ilan"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-lg transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>İlk İlanınızı Ekleyin</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Telefonda tablo yerine alt alta kart: başlık üstte, işlemler altta, yana kaydırma yok */}
            <table className="w-full text-left text-xs max-md:block max-md:[&_tbody]:block max-md:[&_tr]:grid max-md:[&_tr]:grid-cols-2 max-md:[&_tr]:py-2 max-md:[&_td]:py-1.5 max-md:[&_td:first-child]:col-span-2 max-md:[&_td:last-child]:col-span-2 max-md:[&_td:last-child]:flex max-md:[&_td:last-child]:justify-end max-md:[&_td:last-child]:items-center max-md:[&_td:last-child>*]:p-2.5">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 max-md:hidden">
                <tr>
                  <th className="py-3 px-4">Görsel & Başlık</th>
                  <th className="py-3 px-4">Kategori / Tür</th>
                  <th className="py-3 px-4">Fiyat Tarifesi</th>
                  <th className="py-3 px-4">Konum</th>
                  <th className="py-3 px-4">Durum</th>
                  <th className="py-3 px-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listings.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/80 transition">
                    {/* Photo & Title */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-14 h-11 rounded-lg overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center">
                          {l.images?.[0] ? (
                            <Image
                              src={l.images[0]}
                              alt={l.title}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-slate-400 text-center px-1">Foto Yok</span>
                          )}
                        </div>
                        <div className="max-w-xs">
                          <Link
                            href={canOpenPublicListing(l.status) ? `/ilan/${l.slug || l.id}` : `/firma-paneli/yeni-ilan?edit=${l.id}`}
                            className="font-bold text-navy-900 hover:text-orange-600 line-clamp-1"
                          >
                            {l.title}
                          </Link>
                          <span className="text-xs text-slate-400">
                            {new Date(l.created_at).toLocaleDateString('tr-TR')}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                        {l.category?.name || 'Genel'}
                      </span>
                      <div className="text-xs text-slate-400 font-bold mt-0.5">
                        {listingTypeLabel(l.listing_type)}
                      </div>
                    </td>

                    {/* Price */}
                    <td className="py-3 px-4 font-bold text-navy-900">
                      {panelPriceText(l)}
                    </td>

                    {/* Location */}
                    <td className="py-3 px-4 text-slate-600 font-medium">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-orange-500" />
                        <span>
                          {[l.district_name, l.city_name].filter(Boolean).join(', ') || 'Belirtilmedi'}
                        </span>
                      </div>
                    </td>

                    {/* Status Toggle & Badge */}
                    <td className="py-3 px-4">
                      {l.status === 'pending_approval' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" />
                          Onay Bekliyor
                        </span>
                      ) : l.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800">
                          <AlertCircle className="w-3 h-3" />
                          Reddedildi
                        </span>
                      ) : (
                        <button
                          onClick={() => handleToggleStatus(l.id, l.status)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold transition ${
                            l.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                          }`}
                          title="Durumu Değiştir"
                        >
                          <Power className="w-3 h-3" />
                          {l.status === 'active' ? 'Yayında' : 'Yayından Kaldırıldı'}
                        </button>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right space-x-2">
                      {l.status === 'active' && (
                        <ShareListingButton
                          listingId={l.id}
                          owner
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-orange-50 text-orange-800 hover:bg-orange-100 font-bold whitespace-nowrap"
                        />
                      )}
                      {canOpenPublicListing(l.status) && (
                        <Link
                          href={`/ilan/${l.slug || l.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-slate-100 inline-block"
                          title="Görüntüle"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                      )}
                      <Link
                        href={`/firma-paneli/yeni-ilan?edit=${l.id}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-slate-100 inline-block"
                        title="Düzenle"
                      >
                        <Edit className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/firma-paneli/yeni-ilan?copy=${l.id}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-slate-100 inline-block"
                        title="Kopyala (benzer ilan ekle)"
                      >
                        <Copy className="w-4 h-4" />
                      </Link>
                      <button
                        onClick={() => handleDeleteListing(l.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 inline-block"
                        title="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {celebrateId && (
        <ShareListingModal listingId={celebrateId} owner celebrate onClose={() => setCelebrateId(null)} />
      )}
    </div>
  );
}
