'use client';

import { track } from '@/lib/analytics/track';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Building2,
  User,
  Mail,
  Lock,
  Phone,
  MapPin,
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { CITIES, DISTRICTS } from '@/lib/mock-data';
import { sortByTurkishName } from '@/lib/utils/city-sort';
import KvkkModal from '@/components/kvkk/KvkkModal';
import { UserRole } from '@/types/database';
import { normalizeTurkishPhone, sendPhoneOtp } from '@/lib/services/sms-service';
import { isDisposableEmail, sendEmailVerification } from '@/lib/services/email-service';
import { checkRateLimit } from '@/lib/security/rate-limiter';
import { registerUser } from '@/lib/services/auth-service';
import Logo from '@/components/brand/Logo';
import { initialRoleFromParam } from '@/lib/utils/form-helpers';
import { otpSendOutcome, signupOtpStep } from '@/lib/utils/otp-send';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [role, setRole] = useState<UserRole>(() => initialRoleFromParam(searchParams.get('role')));
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [taxOffice, setTaxOffice] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [cityId, setCityId] = useState('');
  const [districtId, setDistrictId] = useState('');

  // Legal Consents
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [kvkkModalOpen, setKvkkModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const supabase = createClient();

  // Zaten giriş yapmış kullanıcı (ör. alıcı "İlan Ver"e bastı): formu değil, açıklamayı göster.
  const [loggedInEmail, setLoggedInEmail] = useState<string | null>(null);
  const fromPostListing = searchParams.get('neden') === 'ilan-ver';
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setLoggedInEmail(data.user?.email ?? null)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOutForCompany = async () => {
    await supabase.auth.signOut().catch(() => undefined);
    setLoggedInEmail(null);
    setRole('company');
  };

  // Şifre Gücü Denetimi
  const isPasswordValid =
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    // 1. KVKK ve Şartlar Kontrolü
    if (!kvkkAccepted || !termsAccepted) {
      setErrorMsg('Lütfen KVKK Aydınlatma Metnini ve Kullanım Koşullarını onaylayınız.');
      return;
    }

    // 1.1 Gerçek Ad Soyad Doğrulaması (Sahte isim engeli)
    const nameTrimmed = fullName.trim();
    const nameWords = nameTrimmed.split(/\s+/).filter(Boolean);
    if (nameWords.length < 2) {
      setErrorMsg('Lütfen gerçek adınızı ve soyadınızı aralarında boşluk bırakarak eksiksiz giriniz.');
      return;
    }
    if (nameTrimmed.length < 5) {
      setErrorMsg('Ad ve soyad alanı en az 5 karakter olmalıdır.');
      return;
    }
    const dummyWords = ['test', 'demo', 'deneme', 'asdf', 'admin', 'user', 'kullanici', 'fake', 'sahte'];
    if (nameWords.some((w) => dummyWords.includes(w.toLowerCase()))) {
      setErrorMsg('Lütfen resmi ve gerçek adınızı soyadınızı giriniz.');
      return;
    }
    if (/^(.)\1{3,}$/i.test(nameTrimmed.replace(/\s/g, ''))) {
      setErrorMsg('Geçersiz veya anlamsız ad soyad girdiniz.');
      return;
    }

    // 2. Şifre Kuralları
    if (!isPasswordValid) {
      setErrorMsg('Şifreniz en az 8 karakter olmalı, en az bir büyük harf, bir küçük harf ve bir rakam içermelidir.');
      return;
    }

    // 3. Tek Kullanımlık ve Sahte E-posta Engeli
    const cleanEmail = email.trim().toLowerCase();
    if (isDisposableEmail(cleanEmail)) {
      setErrorMsg('Güvenlik nedeniyle geçici / tek kullanımlık e-posta adresleri kabul edilmemektedir.');
      return;
    }
    const emailPrefix = cleanEmail.split('@')[0] || '';
    if (emailPrefix.length < 3 || dummyWords.includes(emailPrefix)) {
      setErrorMsg('Lütfen geçerli ve şahsi e-posta adresinizi giriniz.');
      return;
    }

    // 4. Telefon Numarası Normalizasyonu (+90) ve Sahte Numara Engeli
    const phoneCheck = normalizeTurkishPhone(phone);
    if (!phoneCheck.valid) {
      setErrorMsg('Lütfen geçerli bir Türkiye cep telefonu numarası giriniz (Örn: 0532 123 45 67).');
      return;
    }

    const rawPhoneDigits = phoneCheck.raw; // 10 hane (5xxxxxxxxx)
    // 4.1 Tekrarlayan rakamlar (örn: 5555555555, 5333333333)
    if (/^(\d)\1+$/.test(rawPhoneDigits) || /^(\d)\1{6,}$/.test(rawPhoneDigits.substring(1))) {
      setErrorMsg('Lütfen size ait gerçek bir cep telefonu numarası giriniz.');
      return;
    }
    // 4.2 Sıralı sahte numaralar (örn: 5321234567, 5432109876)
    const seqAsc = '0123456789012345';
    const seqDesc = '9876543210987654';
    if (seqAsc.includes(rawPhoneDigits.substring(2)) || seqDesc.includes(rawPhoneDigits.substring(2))) {
      setErrorMsg('Sıralı sahte telefon numaraları ile kayıt olunamaz.');
      return;
    }
    // 4.3 Sahte son haneler
    if (rawPhoneDigits.endsWith('000000') || rawPhoneDigits.endsWith('111111') || rawPhoneDigits.endsWith('123456')) {
      setErrorMsg('Lütfen aktif olarak kullandığınız gerçek cep telefonu numaranızı giriniz.');
      return;
    }

    // 5. Firma Alanları Denetimi
    if (role === 'company') {
      if (!companyName.trim()) {
        setErrorMsg('Lütfen firmanızın resmi ticari unvanını giriniz.');
        return;
      }
      const cleanTax = taxNumber.replace(/\D/g, '');
      if (cleanTax.length !== 10) {
        setErrorMsg('Vergi Kimlik Numarası (VKN) tam 10 haneli olmalıdır. T.C. Kimlik Numarası kabul edilmemektedir.');
        return;
      }
      if (/^(\d)\1+$/.test(cleanTax) || '1234567890'.includes(cleanTax)) {
        setErrorMsg('Lütfen firmanıza ait resmi 10 haneli vergi kimlik numarasını giriniz.');
        return;
      }
    }

    // 6. Rate Limit Denetimi (Kayıt spam koruması)
    const rateCheck = checkRateLimit(`register_${phoneCheck.formatted}`, 3, 300000);
    if (!rateCheck.allowed) {
      setErrorMsg('Çok fazla kayıt denemesi yapıldı. Lütfen birkaç dakika sonra tekrar deneyiniz.');
      return;
    }

    setLoading(true);

    try {
      const res = await registerUser({
        email: email.trim().toLowerCase(),
        password,
        fullName: fullName.trim(),
        role,
        phone: phoneCheck.formatted,
        companyName: role === 'company' ? companyName.trim() : undefined,
        taxNumber: role === 'company' ? taxNumber.trim() : undefined,
        taxOffice: role === 'company' ? taxOffice.trim() : undefined,
        cityId: role === 'company' ? cityId : undefined,
        districtId: role === 'company' ? districtId : undefined,
      });

      if (!res.success) {
        throw new Error(res.error || 'Kayıt işlemi sırasında bir hata oluştu.');
      }

      if (role === 'company') track('supplier_registration');

      // E-posta ile 6 haneli güvenlik kodunu gönder
      let otpBody: unknown = null;
      try {
        const otpRes = await fetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: phoneCheck.formatted,
            email: email.trim().toLowerCase(),
            name: fullName.trim(),
          }),
        });
        otpBody = await otpRes.json().catch(() => null);
      } catch {
        // Hesap oluştu; kod gönderilemediyse doğrulama ekranı bunu söyler
      }

      const otpStep = signupOtpStep(otpSendOutcome(email.trim(), phoneCheck.formatted, otpBody).sent);
      setSuccessMsg(otpStep.message);
      setTimeout(() => {
        router.push(
          `/dogrula/eposta?email=${encodeURIComponent(email.trim())}&phone=${encodeURIComponent(phoneCheck.formatted)}${otpStep.query}`
        );
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Kayıt işlemi sırasında bir hata oluştu.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const filteredDistricts = sortByTurkishName(DISTRICTS.filter((d) => !cityId || d.city_id === Number(cityId)));

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-slate-50 flex items-center justify-center">
      <div className="max-w-xl w-full bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center"><Logo height={56} /></div>
          <h2 className="text-2xl sm:text-3xl font-black text-navy-900 tracking-tight">
            ŞantiyeGO&apos;ya Katılın
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            İş makineleri, yapı malzemeleri ve şantiye hizmetleri için tek hesap
          </p>
        </div>

        {/* Rol Seçimi */}
        <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setRole('buyer')}
            className={`py-3 px-4 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 ${
              role === 'buyer'
                ? 'bg-white text-navy-900 shadow-sm'
                : 'text-slate-500 hover:text-navy-900'
            }`}
          >
            <User className="w-4 h-4 text-orange-500" />
            <span>Alıcı / Müteahhit</span>
          </button>
          <button
            type="button"
            onClick={() => setRole('company')}
            className={`py-3 px-4 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 ${
              role === 'company'
                ? 'bg-navy-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-navy-900'
            }`}
          >
            <Building2 className="w-4 h-4 text-orange-400" />
            <span>Tedarikçi / Firma</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {loggedInEmail ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-3 text-sm text-amber-900">
            <p className="font-bold">
              {fromPostListing ? 'İlan vermek için firma hesabı gerekir.' : 'Zaten giriş yapmış durumdasınız.'}
            </p>
            <p className="text-xs leading-relaxed">
              Şu an <span className="font-semibold">{loggedInEmail}</span> hesabıyla giriş yaptınız. Alıcı hesabıyla ilan
              verilemez; ilan yalnız tedarikçi / firma hesabından verilir. Firma hesabı ayrı bir e-posta adresiyle açılır.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleSignOutForCompany}
                className="px-4 py-2.5 rounded-xl bg-navy-900 text-white text-xs font-bold"
              >
                Çıkış yap ve firma hesabı aç
              </button>
              <Link href="/alici-paneli" className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-center text-navy-900">
                Panelime dön
              </Link>
            </div>
          </div>
        ) : (
        <form onSubmit={handleRegister} className="space-y-4">
          {/* Ad Soyad */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Ad Soyad / Yetkili Kişi *
            </label>
            <div className="relative flex items-center">
              <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ahmet Yılmaz"
                className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:border-orange-500 focus:bg-white focus:outline-none transition"
              />
            </div>
          </div>

          {/* Firma Özel Alanları */}
          {role === 'company' && (
            <div className="p-4 bg-orange-50/60 rounded-2xl border border-orange-100 space-y-3">
              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">
                  Resmi Firma Unvanı *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Örn: Anadolu İş Makineleri Ltd. Şti."
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">
                    Vergi Kimlik No (VKN) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={taxNumber}
                    onChange={(e) => setTaxNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="10 haneli VKN"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">
                    Vergi Dairesi
                  </label>
                  <input
                    type="text"
                    value={taxOffice}
                    onChange={(e) => setTaxOffice(e.target.value)}
                    placeholder="Örn: Tuzla V.D."
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">İl *</label>
                  <select
                    required
                    value={cityId}
                    onChange={(e) => {
                      setCityId(e.target.value);
                      setDistrictId('');
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:border-orange-500 focus:outline-none"
                  >
                    <option value="">İl Seçiniz</option>
                    {sortByTurkishName(CITIES).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">İlçe</label>
                  <select
                    value={districtId}
                    onChange={(e) => setDistrictId(e.target.value)}
                    disabled={!cityId}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">İlçe Seçiniz</option>
                    {filteredDistricts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* İletişim Bilgileri */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                E-posta Adresi *
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ad@sirket.com"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:border-orange-500 focus:bg-white focus:outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Cep telefonu *
              </label>
              <div className="relative flex items-center">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0532 123 45 67"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:border-orange-500 focus:bg-white focus:outline-none transition"
                />
              </div>
            </div>
          </div>

          {/* Şifre */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Şifre (En az 8 karakter, büyük-küçük harf ve rakam) *
            </label>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:border-orange-500 focus:bg-white focus:outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-slate-400 hover:text-slate-600 p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Yasal Onaylar */}
          <div className="space-y-2.5 pt-2 text-xs">
            <label className="flex items-start gap-2 cursor-pointer text-slate-600">
              <input
                type="checkbox"
                required
                checked={kvkkAccepted}
                onChange={(e) => setKvkkAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-orange-500 rounded border-slate-300 focus:ring-orange-500"
              />
              <span>
                <button
                  type="button"
                  onClick={() => setKvkkModalOpen(true)}
                  className="font-bold text-orange-600 hover:underline"
                >
                  KVKK Aydınlatma Metni
                </button>
                &apos;ni okudum, kişisel verilerimin işlenmesini onaylıyorum.
              </span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer text-slate-600">
              <input
                type="checkbox"
                required
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-orange-500 rounded border-slate-300 focus:ring-orange-500"
              />
              <span>
                <Link href="/kullanim-kosullari" target="_blank" className="font-bold text-orange-600 hover:underline">
                  Kullanım Koşulları
                </Link>
                &apos;nı ve Pazaryeri Üyelik Şartlarını kabul ediyorum.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-black text-sm shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Hesabınız Oluşturuluyor...
              </span>
            ) : (
              'Hesabımı Oluştur ve Devam Et'
            )}
          </button>
        </form>
        )}

        <div className="text-center pt-2 text-xs text-slate-500">
          Zaten bir hesabınız var mı?{' '}
          <Link href="/giris" className="font-bold text-orange-600 hover:underline">
            Giriş Yapın
          </Link>
        </div>
      </div>

      <KvkkModal isOpen={kvkkModalOpen} onClose={() => setKvkkModalOpen(false)} />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
