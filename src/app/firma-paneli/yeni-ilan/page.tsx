'use client';

import PriceInput from '@/components/common/PriceInput';
import { useState, useEffect, useRef } from 'react';
import { validateListingStep, firstInvalidStep } from '@/lib/utils/listing-steps';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  PlusCircle,
  Building2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Wrench,
  Fuel,
  Truck,
  Image as ImageIcon,
  ShieldAlert,
  MapPin,
  Layers,
  FileCheck2,
  Briefcase,
  Users,
} from 'lucide-react';
import { priceColumns } from '@/lib/utils/listing-price';
import { CATEGORIES, CITIES, DISTRICTS } from '@/lib/mock-data';
import LocationPicker from '@/components/map/LocationPicker';
import { ListingStatus, ListingType, CategoryAttribute } from '@/types/database';
import { getCategoryAttributes } from '@/lib/services/attribute-service';
import { uploadListingPhoto, deleteListingPhoto } from '@/lib/services/storage-service';
import { uploadPhotoBatch } from '@/lib/utils/photo-upload';
import dynamic from 'next/dynamic';
import { markSharePrompted } from '@/lib/share/prompt';
import { createClient } from '@/lib/supabase/client';
import { sanitizeContent } from '@/lib/security/contact-masker';
import { getActiveProfile } from '@/lib/services/auth-service';
import { listingToFormValues, toCopyValues, toListingUpdate } from '@/lib/utils/listing-edit';
import { friendlyListingSaveError } from '@/lib/utils/listing-save-error';
import { LISTING_DRAFT_KEY, encodeListingDraft, decodeListingDraft } from '@/lib/utils/listing-draft';
import { describeListingQuota, type ListingQuotaNotice } from '@/lib/listing-quota';
import { getMyListingAllowance } from '@/lib/services/listing-quota-service';
import { attributePlaceholder, listingSubmitLabel, listingTitlePlaceholder } from '@/lib/utils/listing-form-hints';

const STEPS = ['Tür', 'Bilgiler', 'Fiyat', 'Konum', 'Fotoğraflar'];

const DEMO_COMPANY_ID = 'f0000000-0000-0000-0000-000000000001';

const ShareListingModal = dynamic(() => import('@/components/share/ShareListingModal'), { ssr: false });

export default function NewListingPage() {
  const router = useRouter();

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [listingType, setListingType] = useState<ListingType>('rental');

  // Dynamic Category Attributes
  const [categoryAttributes, setCategoryAttributes] = useState<CategoryAttribute[]>([]);
  const [dynamicSpecs, setDynamicSpecs] = useState<Record<string, any>>({});

  // Pricing
  const [pricingType, setPricingType] = useState<'fixed' | 'custom_quote' | 'unit_rate'>('fixed');
  const [priceDaily, setPriceDaily] = useState('');
  const [priceWeekly, setPriceWeekly] = useState('');
  const [priceMonthly, setPriceMonthly] = useState('');
  const [priceSale, setPriceSale] = useState('');
  const [priceUnitRate, setPriceUnitRate] = useState('');
  const [priceUnit, setPriceUnit] = useState('m² başına');

  // Material Specifics
  const [minOrderQty, setMinOrderQty] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [deliveryMaxDistance, setDeliveryMaxDistance] = useState('');

  // Service Specifics
  const [serviceAreaType, setServiceAreaType] = useState<'radius' | 'cities'>('radius');
  const [serviceRadiusKm, setServiceRadiusKm] = useState('100');
  const [serviceCityIds, setServiceCityIds] = useState<number[]>([34, 41]);
  const [scopeDescription, setScopeDescription] = useState('');
  const [teamSize, setTeamSize] = useState('8');
  const [experienceYears, setExperienceYears] = useState('10');
  const [hasLicenseDoc, setHasLicenseDoc] = useState(false);

  // Inclusions
  const [isOperatorIncluded, setIsOperatorIncluded] = useState(false);
  const [isFuelIncluded, setIsFuelIncluded] = useState(false);
  const [isTransportIncluded, setIsTransportIncluded] = useState(false);

  // Status (Varsayılan olarak moderasyon kuyruğuna 'pending_approval' ile gider)
  const [status, setStatus] = useState<ListingStatus>('pending_approval');

  // Location
  const [cityId, setCityId] = useState('34'); // Default Istanbul
  const [districtId, setDistrictId] = useState('104'); // Default Tuzla
  const [addressDetail, setAddressDetail] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 40.8167,
    lng: 29.3014,
  });

  // Images
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState('');

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  // Doğrudan yayına giren ilan (yönetici / ŞantiyeGO Tedarik): paylaşım ekranı hemen açılır
  const [publishedId, setPublishedId] = useState<string | null>(null);

  const supabase = createClient();

  // Yöneticinin firma kaydı "ŞantiyeGO Tedarik" platform hesabıysa ilan bu hesap adına,
  // doğrudan yayında açılır ve bu durum formda açıkça belirtilir.
  const [isPlatformAccount, setIsPlatformAccount] = useState(false);
  // Paketteki ilan hakkı (bilgi amaçlı; sınırı veritabanı uygular)
  const [quotaInfo, setQuotaInfo] = useState<ListingQuotaNotice | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data } = await supabase
            .from('companies')
            .select('id, is_platform')
            .eq('user_id', user.id)
            .maybeSingle();
          if (!cancelled && data?.is_platform) {
            setIsPlatformAccount(true);
            setStatus('active');
          }
        }
      } catch {
        // platform kontrolü başarısızsa normal firma akışı sürer
      }
      const allowance = await getMyListingAllowance();
      if (!cancelled) setQuotaInfo(describeListingQuota(allowance));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firma panelindeki "Düzenle" bu sayfayı ?edit=<ilan id> ile açar: kayıtlı ilan forma dolar.
  const [editId, setEditId] = useState<string | null>(null);
  const [editLoadError, setEditLoadError] = useState('');
  const [editOriginalStatus, setEditOriginalStatus] = useState('');
  const [isCopy, setIsCopy] = useState(false);
  const [loadedCoords, setLoadedCoords] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const editParam = params.get('edit');
    const id = editParam || params.get('copy');
    if (!id) return;
    const copying = !editParam;
    if (copying) setIsCopy(true);
    else setEditId(id);
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
      if (cancelled) return;
      if (error || !data) {
        setEditLoadError(`${copying ? 'Kopyalanacak' : 'Düzenlenecek'} ilan bulunamadı. Firma panelinize dönüp tekrar deneyin.`);
        return;
      }
      if (!copying) setEditOriginalStatus(String(data.status || ''));
      const v = copying ? toCopyValues(listingToFormValues(data)) : listingToFormValues(data);
      setTitle(v.title);
      setDescription(v.description);
      setCategoryId(v.categoryId);
      setListingType(v.listingType);
      setPriceDaily(v.priceDaily);
      setPriceWeekly(v.priceWeekly);
      setPriceMonthly(v.priceMonthly);
      setPriceSale(v.priceSale);
      setPricingType(v.pricingType);
      setPriceUnitRate(v.priceUnitRate);
      setPriceUnit(v.priceUnit);
      setMinOrderQty(v.minOrderQty);
      setServiceAreaType(v.serviceAreaType);
      setServiceRadiusKm(v.serviceRadiusKm);
      setIsOperatorIncluded(v.isOperatorIncluded);
      setIsFuelIncluded(v.isFuelIncluded);
      setIsTransportIncluded(v.isTransportIncluded);
      setCityId(v.cityId);
      setDistrictId(v.districtId);
      setAddressDetail(v.addressDetail);
      setImages(v.images);
      setDynamicSpecs(v.dynamicSpecs);
      const dist = DISTRICTS.find((d) => d.id === Number(v.districtId));
      if (dist) {
        const c = { lat: dist.lat, lng: dist.lng };
        setCoords(c);
        setLoadedCoords(c);
      }
      const cat = CATEGORIES.find((c) => c.id === v.categoryId || c.subcategories?.some((s) => s.id === v.categoryId));
      if (cat) {
        const attrs = await getCategoryAttributes(cat.slug);
        if (!cancelled) setCategoryAttributes(attrs);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Determine current category object
  const currentCategory = CATEGORIES.find(
    (c) => c.id === categoryId || c.subcategories?.some((s) => s.id === categoryId)
  );

  const isParts = currentCategory?.slug === 'is-makinesi-yedek-parca';

  // Allowed listing types for current category
  const allowedTypes: ListingType[] = currentCategory?.allowed_listing_types || ['rental', 'sale', 'service'];

  // Handle Category Change & Load Dynamic Attributes
  const handleCategoryChange = async (catId: string) => {
    setCategoryId(catId);
    const cat = CATEGORIES.find((c) => c.id === catId || c.subcategories?.some((s) => s.id === catId));
    if (cat) {
      const allowed = cat.allowed_listing_types || [];
      if (allowed.length > 0 && !allowed.includes(listingType)) {
        setListingType(allowed[0]);
        setPricingType(allowed[0] === 'service' ? 'custom_quote' : 'fixed');
      }
      if (cat.slug === 'is-makinesi-yedek-parca') {
        setIsOperatorIncluded(false);
        setIsFuelIncluded(false);
      }

      const attrs = await getCategoryAttributes(cat.slug);
      setCategoryAttributes(attrs);
      // Pre-fill initial dynamic specs
      const initial: Record<string, any> = {};
      attrs.forEach((a) => {
        // İsteğe bağlı seçim boş başlar: firma seçmeden "TSE Belgeli", "Sıfır" gibi bilgi ilana yazılmasın.
        initial[a.slug] = a.attribute_type === 'boolean' ? false : a.options && a.is_required ? a.options[0] : '';
      });
      setDynamicSpecs(initial);
    }
  };

  const handleCityChange = (newCityId: string) => {
    setCityId(newCityId);
    const firstDistrict = DISTRICTS.find((d) => d.city_id === Number(newCityId));
    if (firstDistrict) {
      setDistrictId(String(firstDistrict.id));
      setCoords({ lat: firstDistrict.lat, lng: firstDistrict.lng });
    } else {
      const cityObj = CITIES.find((c) => c.id === Number(newCityId));
      if (cityObj) {
        setCoords({ lat: cityObj.lat, lng: cityObj.lng });
      }
    }
  };

  const handleDistrictChange = (newDistId: string) => {
    setDistrictId(newDistId);
    const distObj = DISTRICTS.find((d) => d.id === Number(newDistId));
    if (distObj) {
      setCoords({ lat: distObj.lat, lng: distObj.lng });
    }
  };

  // Gerçek Dosya Yükleme (Supabase Storage)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError('');
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (images.length + files.length > 10) {
      setImageError('En fazla 10 adet fotoğraf yükleyebilirsiniz.');
      return;
    }

    setUploadingImage(true);

    try {
      // Biri başarısız olsa da yüklenenler eklenir; başarısızlar adıyla bildirilir.
      const batch = await uploadPhotoBatch(Array.from(files), (f) => uploadListingPhoto(f), (f) => f.name);
      if (batch.urls.length > 0) setImages((prev) => [...prev, ...batch.urls]);
      if (batch.message) setImageError(batch.message);
    } catch (err: any) {
      setImageError(err.message || 'Görsel yüklenirken bir hata oluştu.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = async (index: number) => {
    const targetUrl = images[index];
    await deleteListingPhoto(targetUrl);
    setImages(images.filter((_, i) => i !== index));
  };

  const handleDynamicSpecChange = (slug: string, value: any) => {
    setDynamicSpecs((prev) => ({ ...prev, [slug]: value }));
  };

  const isSafetyWarningCategory =
    currentCategory?.slug === 'iskele-kalip' ||
    currentCategory?.slug === 'asansor-platform' ||
    currentCategory?.slug === 'is-makineleri';

  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState('');

  const stepFields = { categoryId: categoryId ? String(categoryId) : '', title, description, listingType, priceDaily, priceSale, pricingType };
  const validateStep = (i: number): string => validateListingStep(i, stepFields);

  const goNext = () => {
    const err = validateStep(step);
    setStepError(err);
    if (err) return;
    setStep((v) => Math.min(v + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setStepError('');
    setStep((v) => Math.max(v - 1, 0));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Taslak: yazılanlar ve fotoğraflar tarayıcıda saklanır (yenileme, oturum düşmesi, sekme kapanması).
  const [draftRestored, setDraftRestored] = useState(false);
  const draftReady = useRef(false);

  useEffect(() => {
    // Düzenleme ve kopyalama modunda taslak ne yüklenir ne yazılır: yarım kalan yeni ilan taslağı bozulmasın.
    const modeParams = new URLSearchParams(window.location.search);
    if (modeParams.get('edit') || modeParams.get('copy')) return;
    let cancelled = false;
    (async () => {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(LISTING_DRAFT_KEY);
      } catch {}
      const d = decodeListingDraft(raw, Date.now());
      if (d && !cancelled) {
        const f = d.fields;
        const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : null);
        const bool = (k: string) => (typeof f[k] === 'boolean' ? (f[k] as boolean) : null);
        const cat = str('categoryId');
        if (cat && CATEGORIES.some((c) => c.id === cat || c.subcategories?.some((s) => s.id === cat))) {
          await handleCategoryChange(cat);
          if (cancelled) return;
          setDynamicSpecs((prev) => ({ ...prev, ...d.specs }));
        }
        if (str('title') !== null) setTitle(str('title')!);
        if (str('description') !== null) setDescription(str('description')!);
        const lt = str('listingType');
        if (lt === 'rental' || lt === 'sale' || lt === 'service') setListingType(lt as ListingType);
        const pt = str('pricingType');
        if (pt === 'fixed' || pt === 'custom_quote' || pt === 'unit_rate') setPricingType(pt);
        if (str('priceDaily') !== null) setPriceDaily(str('priceDaily')!);
        if (str('priceWeekly') !== null) setPriceWeekly(str('priceWeekly')!);
        if (str('priceMonthly') !== null) setPriceMonthly(str('priceMonthly')!);
        if (str('priceSale') !== null) setPriceSale(str('priceSale')!);
        if (str('priceUnitRate') !== null) setPriceUnitRate(str('priceUnitRate')!);
        if (str('priceUnit') !== null) setPriceUnit(str('priceUnit')!);
        if (str('minOrderQty') !== null) setMinOrderQty(str('minOrderQty')!);
        if (bool('deliveryAvailable') !== null) setDeliveryAvailable(bool('deliveryAvailable')!);
        if (str('deliveryMaxDistance') !== null) setDeliveryMaxDistance(str('deliveryMaxDistance')!);
        const sat = str('serviceAreaType');
        if (sat === 'radius' || sat === 'cities') setServiceAreaType(sat);
        if (str('serviceRadiusKm') !== null) setServiceRadiusKm(str('serviceRadiusKm')!);
        if (d.serviceCityIds.length > 0) setServiceCityIds(d.serviceCityIds);
        if (str('scopeDescription') !== null) setScopeDescription(str('scopeDescription')!);
        if (str('teamSize') !== null) setTeamSize(str('teamSize')!);
        if (str('experienceYears') !== null) setExperienceYears(str('experienceYears')!);
        if (bool('hasLicenseDoc') !== null) setHasLicenseDoc(bool('hasLicenseDoc')!);
        if (bool('isOperatorIncluded') !== null) setIsOperatorIncluded(bool('isOperatorIncluded')!);
        if (bool('isFuelIncluded') !== null) setIsFuelIncluded(bool('isFuelIncluded')!);
        if (bool('isTransportIncluded') !== null) setIsTransportIncluded(bool('isTransportIncluded')!);
        const city = str('cityId');
        if (city && CITIES.some((c) => String(c.id) === city)) {
          setCityId(city);
          const dist = str('districtId');
          if (dist && DISTRICTS.some((x) => String(x.id) === dist && String(x.city_id) === city)) setDistrictId(dist);
        }
        if (str('addressDetail') !== null) setAddressDetail(str('addressDetail')!);
        if (typeof f.lat === 'number' && typeof f.lng === 'number') setCoords({ lat: f.lat, lng: f.lng });
        setImages(d.images);
        setStep(d.step);
        setDraftRestored(true);
      }
      if (!cancelled) draftReady.current = true;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftReady.current || success) return;
    const raw = encodeListingDraft(
      {
        fields: {
          title, description, categoryId, listingType, pricingType, priceDaily, priceWeekly, priceMonthly,
          priceSale, priceUnitRate, priceUnit, minOrderQty, deliveryAvailable, deliveryMaxDistance,
          serviceAreaType, serviceRadiusKm, scopeDescription, teamSize, experienceYears, hasLicenseDoc,
          isOperatorIncluded, isFuelIncluded, isTransportIncluded, cityId, districtId, addressDetail,
          lat: coords.lat, lng: coords.lng,
        },
        images,
        specs: dynamicSpecs,
        serviceCityIds,
        step,
      },
      Date.now(),
    );
    try {
      if (decodeListingDraft(raw, Date.now())) localStorage.setItem(LISTING_DRAFT_KEY, raw);
      else localStorage.removeItem(LISTING_DRAFT_KEY);
    } catch {}
  }, [
    title, description, categoryId, listingType, pricingType, priceDaily, priceWeekly, priceMonthly,
    priceSale, priceUnitRate, priceUnit, minOrderQty, deliveryAvailable, deliveryMaxDistance,
    serviceAreaType, serviceRadiusKm, scopeDescription, teamSize, experienceYears, hasLicenseDoc,
    isOperatorIncluded, isFuelIncluded, isTransportIncluded, cityId, districtId, addressDetail,
    coords, images, dynamicSpecs, serviceCityIds, step, success,
  ]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(LISTING_DRAFT_KEY);
    } catch {}
    window.location.reload();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter tuşu son adımdan önce formu göndermesin; bir sonraki adıma geçsin.
    if (step < STEPS.length - 1) {
      goNext();
      return;
    }
    setImageError('');

    // Eksik zorunlu alan varsa o adıma geri götür (fiyatsız ilan yayınlanmasın).
    const invalid = firstInvalidStep(stepFields, STEPS.length);
    if (invalid) {
      setStep(invalid.step);
      setStepError(invalid.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (images.length === 0) {
      setImageError('İlan verebilmek için en az 1 adet fotoğraf yüklemeniz zorunludur.');
      const photoSection = document.getElementById('photo-upload-section');
      if (photoSection) {
        photoSection.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    setLoading(true);

    try {
      const profile = await getActiveProfile();
      if (!profile) {
        alert('İlan oluşturabilmek için lütfen giriş yapınız. Yazdıklarınız ve fotoğraflarınız saklandı; girişten sonra kaldığınız yerden devam edebilirsiniz.');
        router.push('/giris?redirect=/firma-paneli/yeni-ilan');
        return;
      }

      const isSupabaseConfigured =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

      let companyId = DEMO_COMPANY_ID;

      if (isSupabaseConfigured) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data: company } = await supabase
            .from('companies')
            .select('id')
            .eq('user_id', user.id)
            .maybeSingle();

          if (company) {
            companyId = company.id;
          } else {
            // Firma tablosunda kaydı yoksa otomatik oluştur
            const { data: newComp } = await supabase
              .from('companies')
              .insert({
                user_id: user.id,
                name: user.user_metadata?.company_name || profile.full_name || 'Firma Hesabı',
                phone: profile.phone || user.user_metadata?.phone || '',
                city_id: cityId ? Number(cityId) : 34,
                district_id: districtId ? Number(districtId) : 104,
                is_verified: false,
                is_demo: false,
              })
              .select('id')
              .maybeSingle();

            if (newComp?.id) {
              companyId = newComp.id;
            }
          }
        }
      }

      // Slug üretimi
      const baseSlug = title
        .toLowerCase()
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ı/g, 'i')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const uniqueSlug = `${baseSlug || 'ilan'}-${Date.now().toString(36)}`;

      const sanitizedTitle = sanitizeContent(title.trim()).maskedText;
      const sanitizedDesc = sanitizeContent(description.trim()).maskedText;

      const techSpecs = {
        ...dynamicSpecs,
        pricing_type: pricingType,
        unit_price_rate: priceUnitRate ? Number(priceUnitRate) : null,
        unit_price_unit: priceUnit || null,
        min_order_quantity: minOrderQty ? Number(minOrderQty) : null,
        service_area_type: serviceAreaType,
        service_radius_km: serviceRadiusKm ? Number(serviceRadiusKm) : 100,
      };

      const finalImages = images;

      const effectiveCityId = cityId ? Number(cityId) : 34;
      const effectiveDistrictId = districtId ? Number(districtId) : 104;
      const safeLng = coords.lng || 29.0;
      const safeLat = coords.lat || 41.0;

      const listingData = {
        company_id: companyId,
        category_id: categoryId,
        title: sanitizedTitle,
        slug: uniqueSlug,
        description: sanitizedDesc,
        listing_type: listingType,
        ...priceColumns({ pricingType, priceDaily, priceWeekly, priceMonthly, priceSale }),
        currency: 'TRY',
        is_operator_included: isOperatorIncluded,
        is_fuel_included: isFuelIncluded,
        is_transport_included: isTransportIncluded,
        status: status,
        city_id: effectiveCityId,
        district_id: effectiveDistrictId,
        address_detail: addressDetail || null,
        location: `SRID=4326;POINT(${safeLng} ${safeLat})`,
        technical_specs: techSpecs,
        images: finalImages,
        is_demo: false,
      };

      let liveId: string | null = null;

      // Düzenleme: mevcut ilanı güncelle (sahip firma, adres, durum değişmez)
      if (editId && isSupabaseConfigured) {
        const update = toListingUpdate(listingData, editOriginalStatus);
        // Harita iğnesi oynatılmadıysa kayıtlı konum korunur.
        if (loadedCoords && coords.lat === loadedCoords.lat && coords.lng === loadedCoords.lng) delete update.location;
        const { data: updated, error: updateError } = await supabase
          .from('listings')
          .update(update)
          .eq('id', editId)
          .select('id');
        if (updateError || !updated || updated.length === 0) {
          console.error('[yeni-ilan] Supabase update error:', updateError?.code, updateError?.message);
          throw updateError ?? { code: '42501', message: 'permission denied' };
        }
      }
      // Canlı Supabase'e ekle
      else if (isSupabaseConfigured) {
        const { data: created, error: insertError } = await supabase
          .from('listings')
          .insert(listingData)
          .select('id, status')
          .single();
        if (insertError) {
          console.error('[yeni-ilan] Supabase insert error:', insertError.code, insertError.message);
          throw insertError;
        }
        if (created?.status === 'active') liveId = created.id;
      }

      // Eski yerel demo artıklarını ve bu ilanın taslağını temizle
      try {
        localStorage.removeItem('santiyego_my_listings');
        if (!editId && !isCopy) localStorage.removeItem(LISTING_DRAFT_KEY);
      } catch {}

      setSuccess(true);
      // Kaydet düğmesi sayfanın altında; onay yazısı üstte kaldığı için görünür olsun.
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch {}
      if (liveId) {
        markSharePrompted(liveId);
        setPublishedId(liveId); // Yönlendirme paylaşım ekranı kapatılınca yapılır
      } else {
        setTimeout(() => {
          router.push(isPlatformAccount ? '/admin/tedarik' : '/firma-paneli');
        }, 3000);
      }
    } catch (err: any) {
      alert(friendlyListingSaveError(err, !editId && !isCopy));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href={isPlatformAccount ? '/admin/tedarik' : '/firma-paneli'}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          {isPlatformAccount ? 'Tedarik ilanlarına dön' : 'Firma Paneline Dön'}
        </Link>
        <span className="text-xs font-semibold text-slate-400">{editId ? 'İlan Düzenleme' : 'Yeni İlan Girişi'}</span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-navy-900 tracking-tight">
            {editId ? 'İlanı düzenle' : 'Yeni İlan Oluştur'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            İş makinesi, iskele, asansör/platform, şantiye ekipmanı, yedek parça, yapı malzemesi veya inşaat hizmeti ilanı yayınlayın.
          </p>
        </div>

        {isPlatformAccount && (
          <div className="p-4 bg-navy-900 text-white rounded-md">
            <p className="font-semibold">Bu ilan &quot;ŞantiyeGO Tedarik&quot; adına yayınlanacak</p>
            <p className="text-sm text-slate-300 mt-1">
              İlanda satıcı olarak ŞantiyeGO Tedarik görünür ve &quot;anlaşmalı firmalar aracılığıyla&quot; notu
              yer alır. Gelen mesajlar ve teklif talepleri size düşer. Yayınlamadan önce tedarikçiden fiyat ve
              müsaitlik teyidi almanızı öneririz.
            </p>
          </div>
        )}

        {isCopy && !editLoadError && (
          <div className="p-4 bg-sky-50 border border-sky-200 text-sky-800 text-sm rounded-xl">
            Mevcut ilanınızın kopyası açıldı. Farklı olan yerleri değiştirip kaydedin; yeni ilan olarak eklenir, eski ilanınız değişmez.
          </div>
        )}

        {editOriginalStatus === 'rejected' && (
          <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-xl">
            Bu ilan reddedilmişti. Düzeltip kaydettiğinizde yeniden yönetici onayına gönderilir.
          </div>
        )}

        {editLoadError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">{editLoadError}</div>
        )}

        {success && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              {editId
                ? editOriginalStatus === 'rejected'
                  ? 'İlanınız düzeltildi ve yeniden onaya gönderildi. Firma panelinize yönlendiriliyorsunuz...'
                  : 'Değişiklikler kaydedildi. Firma panelinize yönlendiriliyorsunuz...'
                : isPlatformAccount
                ? 'İlan yayına alındı.'
                : 'İlanınız kaydedildi. Kısa bir kontrolden sonra yayına alınacak. Yayına girince size özel ücretsiz reklam görseliniz firma panelinizde açılacak.'}
            </span>
          </div>
        )}

        {publishedId && (
          <ShareListingModal
            listingId={publishedId}
            owner
            celebrate
            onClose={() => router.push(isPlatformAccount ? '/admin/tedarik' : '/firma-paneli')}
          />
        )}

        {draftRestored && !success && (
          <div
            role="status"
            data-testid="listing-draft-restored"
            className="p-4 bg-orange-50 border border-orange-300 rounded-xl flex flex-col sm:flex-row sm:items-center gap-3 text-sm font-bold text-navy-900"
          >
            <span className="flex-1">Yarım kalan ilanınız geri yüklendi. Kaldığınız yerden devam edebilirsiniz.</span>
            <button
              type="button"
              onClick={clearDraft}
              className="self-start sm:self-auto px-3 py-2 rounded-lg border border-orange-300 bg-white text-xs font-bold text-orange-700 hover:bg-orange-100 transition"
            >
              Baştan başla
            </button>
          </div>
        )}

        {!editId && quotaInfo && (
          <div
            data-testid="listing-quota"
            className={
              quotaInfo.allowed
                ? 'p-4 bg-sky-50 border border-sky-200 text-sky-900 text-sm rounded-xl'
                : 'p-4 bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl'
            }
          >
            <span>{quotaInfo.text}</span>
            {!quotaInfo.allowed && (
              <Link href="/firma-paneli/uyelik" className="block mt-2 font-bold underline">
                Paketleri gör
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Adım göstergesi */}
          <div>
            <span className="text-base font-semibold text-navy-900">
              Adım {step + 1} / {STEPS.length}: {STEPS[step]}
            </span>
            <ol className="mt-3 grid grid-cols-5 gap-1.5" aria-label="Adımlar">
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
            {stepError && (
              <p role="alert" className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-base flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                {stepError}
              </p>
            )}
          </div>

          {step === 0 && (
            <>
          {/* Section 1: Kategori ve Tür */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-100 pb-2">
              Ne ilan ediyorsunuz?
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kategori Seçimi *
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
                >
                  <option value="">Kategori Seçiniz</option>
                  {CATEGORIES.map((cat) => (
                    <optgroup key={cat.id} label={cat.name}>
                      {cat.subcategories?.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {cat.name} &gt; {sub.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  İlan Türü *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!allowedTypes.includes('rental')}
                    onClick={() => {
                      setListingType('rental');
                      setPricingType('fixed');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition ${
                      listingType === 'rental'
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300 disabled:opacity-30'
                    }`}
                  >
                    Kiralık
                  </button>
                  <button
                    type="button"
                    disabled={!allowedTypes.includes('sale')}
                    onClick={() => {
                      setListingType('sale');
                      setPricingType('fixed');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition ${
                      listingType === 'sale'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-700 border-slate-300 disabled:opacity-30'
                    }`}
                  >
                    Satılık
                  </button>
                  <button
                    type="button"
                    disabled={!allowedTypes.includes('service')}
                    onClick={() => {
                      setListingType('service');
                      setPricingType('custom_quote');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition ${
                      listingType === 'service'
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-slate-50 text-slate-700 border-slate-300 disabled:opacity-30'
                    }`}
                  >
                    Hizmet
                  </button>
                </div>
              </div>
            </div>

            {/* Safety & Legal Disclaimer for Scaffolding & Lifting */}
            {isSafetyWarningCategory && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2.5 shadow-sm">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <strong>Önemli Güvenlik ve Mevzuat Uyarısı:</strong>
                  <p className="text-slate-600">
                    Bu ekipmanların kurulum, kullanım ve periyodik kontrolleri ilgili iş sağlığı ve güvenliği mevzuatına uygun olarak yapılmalıdır. Platform ekipmanların saha uygunluğunu ve periyodik kontrol raporunun hukuki geçerliliğini garanti etmez.
                  </p>
                </div>
              </div>
            )}
          </div>
            </>
          )}

          {step === 1 && (
            <>
          {/* Section 2: Başlık ve Açıklama */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-100 pb-2">
              İlan bilgileri
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                İlan Başlığı *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={listingTitlePlaceholder(currentCategory?.slug)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                İlan Açıklaması *
              </label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ekipmanın teknik durumu, şantiye teslimat koşulları, operatör yeterlilikleri ve kurulum detaylarını belirtiniz..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Section 3: Dinamik Kategori Özellikleri */}
          {categoryAttributes.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-extrabold text-navy-900 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-orange-500" />
                  Teknik özellikler (isteğe bağlı)
                </h3>
                <span className="text-xs text-slate-400">Dinamik Alanlar</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {categoryAttributes.map((attr) => (
                  <div key={attr.id} className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {attr.name} {attr.unit ? `(${attr.unit})` : ''} {attr.is_required && '*'}
                    </label>

                    {attr.attribute_type === 'select' && attr.options ? (
                      <select
                        value={dynamicSpecs[attr.slug] || ''}
                        onChange={(e) => handleDynamicSpecChange(attr.slug, e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:border-orange-500 focus:outline-none"
                      >
                        {!attr.is_required && <option value="">Seçin</option>}
                        {attr.options.map((opt, i) => (
                          <option key={i} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : attr.attribute_type === 'boolean' ? (
                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!dynamicSpecs[attr.slug]}
                          onChange={(e) => handleDynamicSpecChange(attr.slug, e.target.checked)}
                          className="accent-orange-500 w-4 h-4"
                        />
                        <span className="text-xs font-bold text-navy-900">Evet, Mevcut</span>
                      </label>
                    ) : (
                      <input
                        type={attr.attribute_type === 'number' ? 'number' : 'text'}
                        value={dynamicSpecs[attr.slug] || ''}
                        onChange={(e) => handleDynamicSpecChange(attr.slug, e.target.value)}
                        placeholder={attributePlaceholder(attr.slug)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:border-orange-500 focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
            </>
          )}

          {step === 2 && (
            <>
          {/* Section 4: Fiyatlandırma & Hizmet Seçenekleri */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-100 pb-2">
              Fiyat ve koşullar
            </h3>

            {listingType !== 'service' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Fiyat seçimi">
                {[
                  { quote: false, title: 'Fiyat yazacağım', note: 'Fiyatınız ilanda görünür.' },
                  { quote: true, title: 'Fiyat yazma, teklif al', note: 'İlanda fiyat yerine “Teklif al” düğmesi çıkar; fiyatı müşteriye siz verirsiniz.' },
                ].map((o) => {
                  const selected = (pricingType === 'custom_quote') === o.quote;
                  return (
                    <button
                      key={o.title}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        if (!selected) setPricingType(o.quote ? 'custom_quote' : 'fixed');
                        setStepError('');
                      }}
                      className={`p-4 rounded-xl border-2 text-left transition ${
                        selected ? 'border-orange-500 bg-orange-50' : 'border-slate-200 bg-white hover:border-slate-400'
                      }`}
                    >
                      <span className="block text-sm font-extrabold text-navy-900">{o.title}</span>
                      <span className="block text-xs text-slate-600 mt-1">{o.note}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {listingType === 'service' ? (
              /* Service Pricing Model */
              <div className="space-y-4 p-4 rounded-xl bg-orange-50/40 border border-orange-200">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-navy-900 block">Fiyat Modeli</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPricingType('custom_quote')}
                      className={`p-3 rounded-xl border text-left text-xs font-bold transition ${
                        pricingType === 'custom_quote'
                          ? 'border-orange-500 bg-white ring-2 ring-orange-500/20 text-orange-600'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <div className="font-extrabold">Teklife Göre (Önerilen)</div>
                      <span className="text-xs font-normal text-slate-500 block mt-0.5">
                        Şantiye keşfi ve metraja göre özel teklif verilir.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPricingType('unit_rate')}
                      className={`p-3 rounded-xl border text-left text-xs font-bold transition ${
                        pricingType === 'unit_rate'
                          ? 'border-orange-500 bg-white ring-2 ring-orange-500/20 text-orange-600'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <div className="font-extrabold">Birim / Başlangıç Fiyatı</div>
                      <span className="text-xs font-normal text-slate-500 block mt-0.5">
                        m², saatlik veya iş başı taban ücret.
                      </span>
                    </button>
                  </div>
                </div>

                {pricingType === 'unit_rate' && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Birim Fiyat (TL)
                      </label>
                      <PriceInput
                        value={priceUnitRate}
                        onValueChange={setPriceUnitRate}
                        placeholder="Örn: 180"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Birim Ölçüsü
                      </label>
                      <select
                        value={priceUnit}
                        onChange={(e) => setPriceUnit(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                      >
                        <option value="m² başına">m² başına</option>
                        <option value="saatlik">saatlik</option>
                        <option value="günlük">günlük</option>
                        <option value="iş / proje başı">iş / proje başı</option>
                        <option value="ton başına">ton başına</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            ) : listingType === 'rental' && pricingType === 'custom_quote' ? null : listingType === 'rental' ? (
              /* Rental Pricing */
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Günlük Fiyat (TL) *
                  </label>
                  <PriceInput
                    required
                    value={priceDaily}
                    onValueChange={setPriceDaily}
                    placeholder="Örn: 8.500"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Haftalık Fiyat (TL)
                  </label>
                  <PriceInput
                    value={priceWeekly}
                    onValueChange={setPriceWeekly}
                    placeholder="Örn: 50.000"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Aylık Fiyat (TL)
                  </label>
                  <PriceInput
                    value={priceMonthly}
                    onValueChange={setPriceMonthly}
                    placeholder="Örn: 180.000"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              /* Sale Pricing */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {pricingType !== 'custom_quote' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Satış Fiyatı (TL) *
                  </label>
                  <PriceInput
                    required
                    value={priceSale}
                    onValueChange={setPriceSale}
                    placeholder="Örn: 1.250.000"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
                  />
                </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Minimum Sipariş Miktarı
                  </label>
                  <PriceInput
                    value={minOrderQty}
                    onValueChange={setMinOrderQty}
                    placeholder="Örn: 10"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Inclusions Checkboxes for equipment/rental */}
            {listingType !== 'service' && (
              <div className={isParts ? 'pt-2' : 'grid grid-cols-3 gap-3 pt-2'}>
                {!isParts && (<>
                <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOperatorIncluded}
                    onChange={(e) => setIsOperatorIncluded(e.target.checked)}
                    className="accent-orange-500 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-navy-900">Operatör Dahil</span>
                </label>
                <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFuelIncluded}
                    onChange={(e) => setIsFuelIncluded(e.target.checked)}
                    className="accent-orange-500 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-navy-900">Yakıt Dahil</span>
                </label>
                </>)}
                <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTransportIncluded}
                    onChange={(e) => setIsTransportIncluded(e.target.checked)}
                    className="accent-orange-500 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-navy-900">{isParts ? 'Kargo / nakliye dahil' : 'Nakliye Dahil'}</span>
                </label>
              </div>
            )}
          </div>
            </>
          )}

          {step === 3 && (
            <>
          {/* Section 5: Konum ve Hizmet Bölgesi */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-100 pb-2">
              Makine / ürün nerede?
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">İl *</label>
                <select
                  value={cityId}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold"
                >
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">İlçe *</label>
                <select
                  value={districtId}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold"
                >
                  {DISTRICTS.filter((d) => d.city_id === Number(cityId)).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Extended Service Radius for Services */}
            {listingType === 'service' && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <label className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-orange-500" />
                  Hizmet Verilen Yarıçap (Şantiye Kapsama Alanı)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="25"
                    max="300"
                    step="25"
                    value={serviceRadiusKm}
                    onChange={(e) => setServiceRadiusKm(e.target.value)}
                    className="flex-1 accent-orange-500"
                  />
                  <span className="text-xs font-black text-navy-900 bg-white px-3 py-1.5 rounded-lg border">
                    {serviceRadiusKm} km Yarıçap
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Bu merkezden {serviceRadiusKm} km mesafe içindeki tüm şantiye aramalarında ilanınız hizmet veren olarak listelenecektir.
                </p>
              </div>
            )}
          </div>
            </>
          )}

          {step === 4 && (
            <>
          {/* Section 6: Görseller */}
          <div id="photo-upload-section" className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-extrabold text-navy-900 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-orange-500" />
                <span>Fotoğraflar</span>
                <span className="text-red-500 font-black text-xs bg-red-50 px-2 py-0.5 rounded border border-red-200">
                  * Zorunlu (En az 1 Adet)
                </span>
              </h3>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded ${
                  images.length === 0
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {images.length === 0 ? 'Henüz Fotoğraf Eklenmedi' : `${images.length}/10 Fotoğraf Yüklendi`}
              </span>
            </div>

            {imageError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span className="font-bold">{imageError}</span>
              </div>
            )}

            {/* Dosya Yükleme Alanı */}
            <label
              className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition text-center group ${
                images.length === 0
                  ? 'border-orange-300 bg-orange-50/20 hover:border-orange-500 hover:bg-orange-50/40'
                  : 'border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/30'
              }`}
            >
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                disabled={uploadingImage || images.length >= 10}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-orange-500 flex items-center justify-center mb-3 shadow-sm transition-transform">
                {uploadingImage ? (
                  <span className="w-5 h-5 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
                ) : (
                  <UploadCloud className="w-6 h-6" />
                )}
              </div>
              <p className="text-xs font-black text-navy-900">
                {uploadingImage ? 'Fotoğraflar Yükleniyor ve Optimize Ediliyor...' : 'Fotoğrafları Seçin veya Buraya Sürükleyin (En az 1 adet zorunlu)'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                JPEG, PNG veya WebP formatında, her biri en fazla 10 MB (Maksimum 10 fotoğraf)
              </p>
            </label>

            {/* Yüklenen Fotoğrafların Önizleme Galerisi */}
            {images.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500">
                  İlk yüklenen fotoğraf arama sonuçlarında <span className="text-orange-600">kapak fotoğrafı</span> olarak kullanılır.
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {images.map((img, i) => (
                    <div
                      key={i}
                      className="relative aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 border-2 border-slate-200 group shadow-sm hover:border-orange-400 transition"
                    >
                      <img src={img} alt={`İlan fotoğrafı ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(i)}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-red-600/90 hover:bg-red-600 text-white text-xs font-black flex items-center justify-center shadow transition"
                        title="Fotoğrafı Sil"
                      >
                        ✕
                      </button>
                      {i === 0 && (
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-navy-900/90 text-white text-xs font-black tracking-wider shadow">
                          Kapak Fotoğrafı
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
            </>
          )}

          <div className="pt-5 border-t border-slate-200 space-y-4">
            {step === STEPS.length - 1 && (
              <div className="text-base">
                {images.length === 0 ? (
                  <span className="text-red-700 font-medium flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    İlanı yayınlamak için en az 1 fotoğraf yüklemeniz gerekir.
                  </span>
                ) : (
                  <span className="text-emerald-700 font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    {images.length} fotoğraf hazır.
                  </span>
                )}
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
                <button type="submit" disabled={loading || (!editId && quotaInfo?.allowed === false)} className="btn-primary sm:min-w-[220px] disabled:opacity-50">
                  <PlusCircle className="w-5 h-5" />
                  {loading ? 'Kaydediliyor...' : listingSubmitLabel({ isEdit: !!editId, wasRejected: editOriginalStatus === 'rejected', isPlatformAccount })}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
