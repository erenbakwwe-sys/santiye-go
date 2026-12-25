'use client';

import { useState, useEffect, Suspense } from 'react';
import { QUOTE_REQUEST_FALLBACK, quoteRequestErrorMessage } from '@/lib/utils/quote-request-error';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Send,
  Building2,
  Calendar,
  MapPin,
  Wrench,
  Fuel,
  Truck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Info,
  Clock,
  Layers,
  Calculator,
  Users,
  Zap,
} from 'lucide-react';
import { CATEGORIES, CITIES, DISTRICTS } from '@/lib/mock-data';
import { createQuoteRequest } from '@/lib/services/quote-service';
import { getActiveProfile } from '@/lib/services/auth-service';
import { sortByTurkishName } from '@/lib/utils/city-sort';
import { serializeDraft, parseDraft } from '@/lib/utils/form-draft';
import { track } from '@/lib/analytics/track';
import { isExpressMainCategory, type Fulfillment } from '@/lib/express';

const DRAFT_KEY = 'santiyego_teklif_taslak';
const DRAFT_FIELDS = [
  'selectedMainCat', 'selectedSubCat', 'title', 'description', 'quantity', 'startDate', 'endDate',
  'cityId', 'districtId', 'addressDetail', 'searchRadiusKm', 'needOperator', 'needFuel', 'needTransport',
  'fulfillment',
] as const;

const MAX_TITLE_LEN = 250; // quote_requests.title VARCHAR(250)
const MAX_DESC_LEN = 5000;
const MAX_QTY = 1_000_000; // quote_requests.quantity INT; makul üst sınır

function clampQty(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(Math.floor(n), 1), MAX_QTY);
}

/** Hesaplayıcının gönderdiği kategori slug'ını (alt kategori) form kategorisine çevirir. */
function resolveCategoryBySlug(slug: string | null): { mainId: string; subId: string } | null {
  if (!slug) return null;
  for (const cat of CATEGORIES) {
    if (cat.slug === slug && cat.subcategories?.[0]) return { mainId: cat.id, subId: cat.subcategories[0].id };
    const sub = cat.subcategories?.find((sc) => sc.slug === slug);
    if (sub) return { mainId: cat.id, subId: sub.id };
  }
  return null;
}

const STEPS = ['Ne lazım?', 'Ayrıntılar', 'Nerede?', 'Fiyata neler dahil?'];

function MultiVendorQuoteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // ── Hesaplayıcıdan gelen parametreler (from_calc=1) ──────
  // searchParams.get() değeri zaten çözer; ikinci kez decodeURIComponent çağrılmaz
  // (kalan '%' karakterinde URIError fırlatıp sayfayı çökertirdi).
  const fromCalc = searchParams.get('from_calc') === '1';
  const calcTitle = fromCalc ? (searchParams.get('title') ?? '').slice(0, MAX_TITLE_LEN) : '';
  const calcDescription = fromCalc ? (searchParams.get('description') ?? '').slice(0, MAX_DESC_LEN) : '';
  const calcQty = fromCalc ? clampQty(parseInt(searchParams.get('qty') ?? '1', 10)) : 1;
  // Şehir/kategori sayfalarından gelen ön seçim: ?category=vinc&city=34&district=2012
  const calcCat = resolveCategoryBySlug(searchParams.get(fromCalc ? 'cat' : 'category'));
  const presetCity = CITIES.find((c) => c.id === Number(searchParams.get('city')));
  const presetDistrict = presetCity
    ? DISTRICTS.find((d) => d.id === Number(searchParams.get('district')) && d.city_id === presetCity.id) ||
      DISTRICTS.find((d) => d.city_id === presetCity.id)
    : undefined;

  const [selectedMainCat, setSelectedMainCat] = useState(calcCat?.mainId ?? CATEGORIES[0].id);
  const currentCategory = CATEGORIES.find((c) => c.id === selectedMainCat) || CATEGORIES[0];
  const [selectedSubCat, setSelectedSubCat] = useState(
    calcCat?.subId ?? currentCategory.subcategories?.[0]?.id ?? ''
  );

  const [title, setTitle] = useState(calcTitle || '');
  const [description, setDescription] = useState(calcDescription || '');
  const [quantity, setQuantity] = useState(calcQty || 1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [cityId, setCityId] = useState<number>(presetCity?.id ?? 34); // İstanbul default
  const [districtId, setDistrictId] = useState<number>(presetDistrict?.id ?? 104); // Tuzla default
  const [addressDetail, setAddressDetail] = useState('');
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(50);

  const [needOperator, setNeedOperator] = useState(false);
  // Standart: firmalar teklif verir. Express: ŞantiyeGO halleder (?express=1 ile önceden seçilir).
  const [fulfillment, setFulfillment] = useState<Fulfillment>(
    searchParams.get('express') === '1' ? 'express' : 'standard'
  );
  const expressAvailable = isExpressMainCategory(selectedMainCat);
  const isExpress = fulfillment === 'express' && expressAvailable;
  // Express'te iş makinesi her zaman operatörüyle gelir
  const operatorLocked = isExpress && currentCategory.slug === 'is-makineleri';
  const [needFuel, setNeedFuel] = useState(false);
  const [needTransport, setNeedTransport] = useState(false);

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);

  useEffect(() => {
    track('quote_request_start', { source: fromCalc ? 'calculator' : 'form' });
  }, [fromCalc]);

  // Giriş durumunu sayfa açılışında öğren (yalnız bilgi satırı için)
  useEffect(() => {
    let cancelled = false;
    getActiveProfile()
      .then((p) => {
        if (!cancelled && !p) setLoggedOut(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Girişten dönünce taslağı geri yükle (adres parametresinden gelen değerler öncelikli)
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(DRAFT_KEY);
    } catch {}
    const d = parseDraft(raw, DRAFT_FIELDS);
    // parseDraft geçerli alan yoksa null verir; boş taslakta "geri yüklendi" satırı çıkmaz.
    if (!d || Object.keys(d).length === 0) return;
    const str = (k: string) => (typeof d[k] === 'string' ? (d[k] as string) : null);
    const bool = (k: string) => (typeof d[k] === 'boolean' ? (d[k] as boolean) : null);

    if (!calcCat) {
      const main = CATEGORIES.find((c) => c.id === str('selectedMainCat'));
      if (main) {
        setSelectedMainCat(main.id);
        const sub = main.subcategories?.find((sc) => sc.id === str('selectedSubCat'));
        if (sub) setSelectedSubCat(sub.id);
        else if (main.subcategories?.[0]) setSelectedSubCat(main.subcategories[0].id);
      }
    }
    if (!calcTitle && str('title') !== null) setTitle(str('title')!.slice(0, MAX_TITLE_LEN));
    if (!calcDescription && str('description') !== null) setDescription(str('description')!.slice(0, MAX_DESC_LEN));
    if (!fromCalc && typeof d.quantity === 'number') setQuantity(clampQty(d.quantity));
    if (str('startDate') !== null) setStartDate(str('startDate')!);
    if (str('endDate') !== null) setEndDate(str('endDate')!);
    const city = CITIES.find((c) => c.id === Number(d.cityId));
    if (city && !presetCity) {
      setCityId(city.id);
      const dist = DISTRICTS.find((x) => x.id === Number(d.districtId) && x.city_id === city.id);
      if (dist) setDistrictId(dist.id);
      else {
        const first = DISTRICTS.find((x) => x.city_id === city.id);
        if (first) setDistrictId(first.id);
      }
    }
    if (str('addressDetail') !== null) setAddressDetail(str('addressDetail')!);
    if (typeof d.searchRadiusKm === 'number' && [5, 10, 25, 50, 100, 500].includes(d.searchRadiusKm)) {
      setSearchRadiusKm(d.searchRadiusKm);
    }
    if (bool('needOperator') !== null) setNeedOperator(bool('needOperator')!);
    if (bool('needFuel') !== null) setNeedFuel(bool('needFuel')!);
    if (bool('needTransport') !== null) setNeedTransport(bool('needTransport')!);
    if (str('fulfillment') === 'express' || str('fulfillment') === 'standard') {
      setFulfillment(str('fulfillment') as Fulfillment);
    }
    setDraftRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availableDistricts = sortByTurkishName(DISTRICTS.filter((d) => d.city_id === Number(cityId)));

  const handleCityChange = (newCityId: number) => {
    setCityId(newCityId);
    const firstDistrict = DISTRICTS.find((d) => d.city_id === newCityId);
    if (firstDistrict) {
      setDistrictId(firstDistrict.id);
    }
  };

  const handleMainCatChange = (catId: string) => {
    setSelectedMainCat(catId);
    const cat = CATEGORIES.find((c) => c.id === catId);
    if (cat?.subcategories?.[0]) {
      setSelectedSubCat(cat.subcategories[0].id);
    }
    if (cat?.slug === 'is-makinesi-yedek-parca') {
      setNeedOperator(false);
      setNeedFuel(false);
    }
    if (fulfillment === 'express' && cat?.slug === 'is-makineleri') setNeedOperator(true);
  };

  const chooseFulfillment = (value: Fulfillment) => {
    setFulfillment(value);
    // Express'te makineler operatörlü gelir
    if (value === 'express' && currentCategory.slug === 'is-makineleri') setNeedOperator(true);
  };

  const [step, setStep] = useState(0);

  const validateStep = (i: number): string => {
    if (i === 1) {
      if (!title.trim()) return 'Lütfen neye ihtiyacınız olduğunu kısaca yazın (başlık).';
      if (!description.trim()) return 'Lütfen işi birkaç cümleyle anlatın (açıklama).';
      if (title.trim().length > MAX_TITLE_LEN) return `Başlık en fazla ${MAX_TITLE_LEN} karakter olabilir.`;
      if (description.trim().length > MAX_DESC_LEN) return `Açıklama en fazla ${MAX_DESC_LEN} karakter olabilir.`;
    }
    return '';
  };

  const scrollToForm = () => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMessage(err);
      return;
    }
    setErrorMessage('');
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    scrollToForm();
  };

  const goBack = () => {
    setErrorMessage('');
    setStep((s) => Math.max(s - 1, 0));
    scrollToForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter tuşu son adımdan önce formu göndermesin; bir sonraki adıma geçsin.
    if (step < STEPS.length - 1) {
      goNext();
      return;
    }
    if (!title.trim() || !description.trim()) {
      setErrorMessage('Lütfen talep başlığı ve açıklama alanlarını doldurun.');
      setStep(1);
      return;
    }
    if (title.trim().length > MAX_TITLE_LEN) {
      setErrorMessage(`Talep başlığı en fazla ${MAX_TITLE_LEN} karakter olabilir.`);
      return;
    }
    if (description.trim().length > MAX_DESC_LEN) {
      setErrorMessage(`İş açıklaması en fazla ${MAX_DESC_LEN} karakter olabilir.`);
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const profile = await getActiveProfile();
      if (!profile) {
        setErrorMessage('Teklif talebi oluşturabilmek için lütfen giriş yapınız.');
        // Yazılanlar girişten sonra korunsun (yalnız form alanları, sekme kapanınca silinir)
        try {
          sessionStorage.setItem(
            DRAFT_KEY,
            serializeDraft({
              selectedMainCat, selectedSubCat, title, description, quantity, startDate, endDate,
              cityId, districtId, addressDetail, searchRadiusKm, needOperator, needFuel, needTransport,
              fulfillment,
            }),
          );
        } catch {}
        // Hesaplayıcıdan gelen parametreler giriş sonrası kaybolmasın
        const qs = searchParams.toString();
        router.push(`/giris?redirect=${encodeURIComponent(qs ? `/teklif-iste?${qs}` : '/teklif-iste')}`);
        return;
      }

      const targetCity = CITIES.find((c) => c.id === Number(cityId));
      const targetDistrict = DISTRICTS.find((d) => d.id === Number(districtId));

      const res = await createQuoteRequest({
        buyer_id: profile.id,
        request_type: 'multi_vendor',
        listing_id: null,
        category_id: selectedSubCat || selectedMainCat,
        title: title.trim(),
        description: description.trim(),
        quantity: clampQty(Number(quantity)),
        start_date: startDate || new Date().toISOString().split('T')[0],
        end_date: endDate || null,
        city_id: Number(cityId),
        district_id: Number(districtId),
        address_detail: addressDetail.trim() || `${targetDistrict?.name || ''}, ${targetCity?.name || ''}`,
        lat: targetDistrict?.lat || targetCity?.lat || 41.0,
        lng: targetDistrict?.lng || targetCity?.lng || 29.0,
        need_operator: needOperator || operatorLocked,
        need_fuel: needFuel,
        need_transport: needTransport,
        search_radius_km: Number(searchRadiusKm),
        max_recipients: 10,
        fulfillment: isExpress ? 'express' : 'standard',
      });

      if (res.success) {
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {}
        track('quote_request_submit', { source: fromCalc ? 'calculator' : 'form' });
        setSuccess(true);
        setTimeout(() => {
          router.push('/alici-paneli/taleplerim');
        }, 2000);
      } else {
        setErrorMessage(res.error || QUOTE_REQUEST_FALLBACK);
      }
    } catch (err) {
      // Beklenmeyen hata düğmeyi "gönderiliyor"da bırakmasın
      console.error('Teklif talebi gönderilemedi:', err);
      setErrorMessage(quoteRequestErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-8 sm:py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {/* Navigation Breadcrumb */}
        <div className="mb-6">
          <Link
            href="/ilanlar"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-900 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            İlan aramaya dön
          </Link>
        </div>

        {/* Hesaplayıcıdan Geldi Bildirimi */}
        <Link href="/kesif-yukle" className="mb-6 block rounded-2xl border border-orange-300 bg-orange-50 p-4 text-sm font-bold text-navy-900 hover:border-orange-500">
          Elinizde 10’dan fazla kalemlik Excel veya malzeme listesi mi var? Tek tek yazmayın; listenizi yükleyin, biz firmalara dağıtalım. →
        </Link>
        {fromCalc && (
          <div className="mb-6 p-4 bg-orange-50 border border-orange-300 rounded-2xl flex items-start gap-3">
            <Calculator className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-black text-navy-900">
                Metraj hesaplayıcıdan otomatik dolduruldu
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Başlık, açıklama ve miktar alanları hesaplama sonucunuzdan aktarıldı.
                Konumunuzu belirleyip doğrudan gönderebilirsiniz.
              </p>
            </div>
          </div>
        )}

        {draftRestored && (
          <div role="status" className="mb-6 p-4 bg-orange-50 border border-orange-300 rounded-2xl flex items-start gap-3 text-sm font-bold text-navy-900">
            <Info className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
            <span>Yazdıklarınız geri yüklendi.</span>
          </div>
        )}
        {loggedOut && (
          <div className="mb-6 p-4 bg-orange-50 border border-orange-300 rounded-2xl flex items-start gap-3 text-sm font-bold text-navy-900">
            <Info className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
            <span>Talep göndermek için giriş yapmanız gerekir. Formu doldurabilirsiniz; yazdıklarınız girişten sonra korunur.</span>
          </div>
        )}

        {/* Header Hero Banner */}
        <div className="bg-navy-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl mb-8 relative overflow-hidden">
          <div className="relative z-10 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-snug">
              İhtiyacınızı bir kez yazın, gerisini kolaylaştıralım
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              İş makinesi, yapı malzemesi veya nakliye ihtiyacınızı belirtin. İsterseniz bölgenizdeki
              firmalardan teklif toplayın, isterseniz işi ŞantiyeGO Express ile bize bırakın.
            </p>
            <Link href="/operatorler" className="mt-3 inline-block font-bold text-orange-400 hover:underline">Makineniz için operatör bulun →</Link>
          </div>
        </div>

        {/* Success Alert */}
        {success && (
          <div className="p-6 bg-emerald-50 border-2 border-emerald-500 text-emerald-900 rounded-2xl mb-8 shadow-sm flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-base">Talebiniz alındı!</h3>
              <p className="text-xs text-emerald-700 mt-1">
                {isExpress
                  ? 'ŞantiyeGO ekibi en kısa sürede sizi arayacak. Taleplerim sayfasına yönlendiriliyorsunuz...'
                  : 'Talebiniz bölgenizdeki tedarikçilere iletildi. Firmaların yanıtlarını karşılaştırmak üzere Taleplerim sayfasına yönlendiriliyorsunuz...'}
              </p>
            </div>
          </div>
        )}

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="bg-white rounded-md border border-slate-200 p-5 sm:p-8 space-y-6">
          {/* Adım göstergesi */}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-semibold text-navy-900">
                Adım {step + 1} / {STEPS.length}: {STEPS[step]}
              </span>
            </div>
            <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-label="Adımlar">
              {STEPS.map((label, i) => (
                <li key={label}>
                  <span
                    className={`block h-2 rounded-full ${i <= step ? 'bg-orange-500' : 'bg-slate-200'}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`hidden sm:block mt-1.5 text-sm ${i === step ? 'text-navy-900 font-medium' : 'text-slate-500'}`}
                  >
                    {label}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Kategori Seçimi */}
          {step === 0 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-orange-500" />
                Neye ihtiyacınız var?
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Aşağıdan size uyan türü seçin, sonra nasıl ilerlemek istediğinizi belirleyin.
              </p>
            </div>

            {/* Main Categories Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => handleMainCatChange(cat.id)}
                  className={`p-4 rounded-xl border text-left font-bold transition flex items-center justify-between ${
                    selectedMainCat === cat.id
                      ? 'border-orange-500 bg-orange-50/50 text-navy-900 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                  }`}
                >
                  <span className="text-sm">{cat.name}</span>
                  {selectedMainCat === cat.id && (
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                  )}
                </button>
              ))}
            </div>

            {/* Subcategories Dropdown */}
            {currentCategory.subcategories && (
              <div>
                <label htmlFor="teklif-alt-kategori" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Alt kategori / makine / hizmet türü *
                </label>
                <select
                  id="teklif-alt-kategori"
                  value={selectedSubCat}
                  onChange={(e) => setSelectedSubCat(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-slate-50"
                  required
                >
                  {currentCategory.subcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Standart mı Express mi? */}
            <fieldset className="pt-2">
              <legend className="block text-sm font-extrabold text-navy-900 mb-2">
                Nasıl ilerleyelim?
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={!isExpress}
                  onClick={() => chooseFulfillment('standard')}
                  className={`p-4 rounded-xl border text-left transition ${
                    !isExpress
                      ? 'border-orange-500 bg-orange-50/50 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                    <Users className="w-5 h-5 text-orange-500" />
                    Teklifleri ben karşılaştırayım
                  </span>
                  <span className="block text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Talebiniz bölgenizdeki en fazla 10 firmaya gider. Gelen fiyatları siz karşılaştırır,
                    firmayla doğrudan anlaşırsınız. <strong>Ücretsiz.</strong>
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={isExpress}
                  disabled={!expressAvailable}
                  onClick={() => chooseFulfillment('express')}
                  className={`p-4 rounded-xl border text-left transition disabled:opacity-60 disabled:cursor-not-allowed ${
                    isExpress
                      ? 'border-orange-500 bg-orange-50/50 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                    <Zap className="w-5 h-5 text-orange-500" />
                    ŞantiyeGO Express: siz halledin
                  </span>
                  <span className="block text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {expressAvailable
                      ? 'Firma aramakla uğraşmayın. Ekibimiz sizi arar, uygun makineyi veya aracı bulur, size tek bir fiyat verir.'
                      : 'Şu an yalnızca iş makinesi ve nakliye için sunuluyor.'}
                  </span>
                </button>
              </div>
              {isExpress && (
                <p className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  Talebiniz firmalara gönderilmez, doğrudan ŞantiyeGO ekibine gelir. Size ileteceğimiz fiyata
                  ŞantiyeGO hizmet bedeli dahildir. Fiyatı onaylamadan hiçbir yükümlülüğünüz yoktur.
                  {currentCategory.slug === 'is-makineleri' && ' İş makineleri operatörüyle birlikte gelir.'}
                </p>
              )}
            </fieldset>
          </div>
          )}

          {/* 2. Talep Detayları */}
          {step === 1 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-orange-500" />
                İhtiyacınızı anlatın
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ne kadar, ne zaman lazım? Doğru fiyat verilebilsin diye birkaç cümleyle anlatın.
              </p>
            </div>

            <div>
              <label htmlFor="teklif-baslik" className="block text-xs font-bold text-slate-700 mb-1.5">
                Talep başlığı * (Örn: 30 Günlük 22 Ton Ekskavatör Kiralama)
              </label>
              <input
                id="teklif-baslik"
                type="text"
                value={title}
                maxLength={MAX_TITLE_LEN}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="İhtiyacınızı özetleyen net bir başlık yazın"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="teklif-miktar" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Adet / miktar / tonaj
                </label>
                <input
                  id="teklif-miktar"
                  type="number"
                  min="1"
                  max={MAX_QTY}
                  value={quantity}
                  onChange={(e) => setQuantity(clampQty(parseInt(e.target.value, 10)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  required
                />
              </div>

              <div>
                <label htmlFor="teklif-baslangic" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Başlangıç / ihtiyaç tarihi *
                </label>
                <input
                  id="teklif-baslangic"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  required
                />
              </div>

              <div>
                <label htmlFor="teklif-bitis" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Bitiş tarihi (opsiyonel)
                </label>
                <input
                  id="teklif-bitis"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="teklif-aciklama" className="block text-xs font-bold text-slate-700 mb-1.5">
                İş açıklaması ve özel şartlar *
              </label>
              <textarea
                id="teklif-aciklama"
                rows={4}
                value={description}
                maxLength={MAX_DESC_LEN}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Zemin yapısı, çalışma koşulları, varsa şantiye kural ve gereksinimlerinizi detaylandırın..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                required
              />
            </div>
          </div>
          )}

          {/* 3. Konum ve Dağıtım Yarıçapı */}
          {step === 2 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-orange-500" />
                İş nerede yapılacak?
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isExpress
                  ? 'Şantiyenizin il ve ilçesini seçin. Makineyi veya aracı bu konuma göre ayarlarız.'
                  : 'Şantiyenizin il ve ilçesini seçin. Talebiniz bu bölgedeki firmalara iletilir.'}
              </p>
            </div>

            <div className={`grid grid-cols-1 gap-4 ${isExpress ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
              <div>
                <label htmlFor="teklif-il" className="block text-xs font-bold text-slate-700 mb-1.5">İl *</label>
                <select
                  id="teklif-il"
                  value={cityId}
                  onChange={(e) => handleCityChange(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {sortByTurkishName(CITIES).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="teklif-ilce" className="block text-xs font-bold text-slate-700 mb-1.5">İlçe *</label>
                <select
                  id="teklif-ilce"
                  value={districtId}
                  onChange={(e) => setDistrictId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {availableDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {!isExpress && (
              <div>
                <label htmlFor="teklif-yaricap" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Firma arama yarıçapı
                </label>
                <select
                  id="teklif-yaricap"
                  value={searchRadiusKm}
                  onChange={(e) => setSearchRadiusKm(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-orange-50 font-bold text-orange-900"
                >
                  <option value={5}>5 km (en yakın)</option>
                  <option value={10}>10 km</option>
                  <option value={25}>25 km</option>
                  <option value={50}>50 km (önerilen)</option>
                  <option value={100}>100 km (bölgesel)</option>
                  <option value={500}>Tüm bölge (500 km)</option>
                </select>
              </div>
              )}
            </div>

            <div>
              <label htmlFor="teklif-adres" className="block text-xs font-bold text-slate-700 mb-1.5">
                Şantiye / teslimat adres detayı
              </label>
              <input
                id="teklif-adres"
                type="text"
                value={addressDetail}
                onChange={(e) => setAddressDetail(e.target.value)}
                placeholder="Örn: Organize Sanayi Bölgesi 4. Cadde No: 12"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>
          )}

          {/* 4. Fiyata Dahil Edilmesi İstenen Hizmetler */}
          {step === 3 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-orange-500" />
                Fiyata neler dahil olsun?
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isExpress
                  ? 'İstediklerinizi işaretleyin. Emin değilseniz boş bırakın; ekibimiz arayınca birlikte netleştiririz.'
                  : 'İstediklerinizi işaretleyin. Emin değilseniz boş bırakabilirsiniz; firmalar tekliflerinde belirtir.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {currentCategory.slug !== 'is-makinesi-yedek-parca' && (<>
              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer select-none transition">
                <input
                  type="checkbox"
                  checked={needOperator || operatorLocked}
                  disabled={operatorLocked}
                  onChange={(e) => setNeedOperator(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-800">
                  Operatör dahil olsun
                  {operatorLocked && (
                    <span className="block font-normal text-slate-500">Express&apos;te makine operatörüyle gelir</span>
                  )}
                </span>
              </label>

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer select-none transition">
                <input
                  type="checkbox"
                  checked={needFuel}
                  onChange={(e) => setNeedFuel(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-800">Mazot / yakıt dahil olsun</span>
              </label>
              </>)}

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer select-none transition">
                <input
                  type="checkbox"
                  checked={needTransport}
                  onChange={(e) => setNeedTransport(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-800">{currentCategory.slug === 'is-makinesi-yedek-parca' ? 'Kargo / nakliye dahil' : 'Şantiye nakliyesi dahil'}</span>
              </label>
            </div>
          </div>
          )}

          {/* Adım düğmeleri */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            {step === STEPS.length - 1 && (
              <div className="flex items-start gap-2 text-sm text-slate-600">
                <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  {isExpress
                    ? 'Talebiniz ŞantiyeGO Express ekibine gider ve sizi telefonla ararız. Fiyatı onaylamadan hiçbir yükümlülüğünüz yoktur.'
                    : 'Talebiniz bölgenizdeki en fazla 10 uygun firmaya iletilir. Teklif istemek ücretsizdir ve sizi hiçbir firmayla anlaşmaya zorlamaz.'}
                </span>
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-between">
              {step > 0 ? (
                <button type="button" onClick={goBack} className="btn-secondary">
                  <ArrowLeft className="w-5 h-5" />
                  Geri
                </button>
              ) : (
                <span />
              )}
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={goNext} className="btn-primary sm:min-w-[200px]">
                  İleri: {STEPS[step + 1]}
                  <ArrowRight className="w-5 h-5" />
                </button>
              ) : (
                <button type="submit" disabled={loading || success} className="btn-primary sm:min-w-[240px] disabled:opacity-50">
                  <Send className="w-5 h-5" />
                  {loading ? 'Gönderiliyor...' : isExpress ? 'Express talebimi gönder' : 'Teklif talebimi gönder'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MultiVendorQuotePage() {
  return (
    <Suspense fallback={<div className="bg-slate-50 min-h-screen py-12 px-4 flex flex-col items-center gap-3 text-center"><h1 className="text-2xl font-black text-navy-900">İhtiyacınızı bir kez yazın, gerisini kolaylaştıralım</h1><p className="text-slate-600 text-sm">Yükleniyor…</p></div>}>
      <MultiVendorQuoteForm />
    </Suspense>
  );
}
