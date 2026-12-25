/**
 * Google Analytics 4 olayları. NEXT_PUBLIC_GA_ID tanımlı değilse ya da ziyaretçi analiz çerezlerini
 * kabul etmediyse hiçbir şey gönderilmez. Telefon, ad, e-posta, mesaj gibi bilgiler GÖNDERİLMEZ:
 * yalnız aşağıdaki izinli alanlar ve kısa, sade değerler geçer.
 */
export const ANALYTICS_EVENTS = [
  'listing_view',
  'supplier_profile_view',
  'whatsapp_click',
  'phone_click',
  'quote_request_start',
  'quote_request_submit',
  'calculator_used',
  'calculator_to_quote',
  'category_view',
  'location_view',
  'supplier_registration',
  'listing_created',
] as const;
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

const ALLOWED_PARAMS = ['listing_id', 'category', 'city', 'calculator', 'company', 'listing_type', 'source', 'page_path'] as const;
export type AnalyticsParams = Partial<Record<(typeof ALLOWED_PARAMS)[number], string | null | undefined>>;

export const GA_ID = /^G-[A-Z0-9]{4,}$/.test(process.env.NEXT_PUBLIC_GA_ID || '') ? process.env.NEXT_PUBLIC_GA_ID! : '';

export const CONSENT_KEY = 'sg_cookie_consent';

export function hasAnalyticsConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === 'all';
  } catch {
    return false;
  }
}

/** Telefon gibi görünen (7+ rakam) ya da e-posta içeren değer atılır. İlan kimliği (uuid) serbesttir. */
export function safeParams(params: AnalyticsParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ALLOWED_PARAMS) {
    const raw = params[key];
    if (typeof raw !== 'string' || !raw) continue;
    const isId = key === 'listing_id' && /^[0-9a-f-]{36}$/i.test(raw);
    if (!isId && (raw.includes('@') || /(\d[\s().-]*){10,}/.test(raw))) continue;
    out[key] = raw.slice(0, 100);
  }
  return out;
}

/** Sayfa adresinden yalnız yol + kategori + utm bilgisi kalır; teklif metni gibi parametreler atılır. */
export function safePageLocation(href: string): string {
  const url = new URL(href);
  const keep = new URLSearchParams();
  for (const k of ['category', 'utm_source', 'utm_medium', 'utm_campaign']) {
    const v = url.searchParams.get(k);
    if (v && /^[a-z0-9_-]{1,60}$/i.test(v)) keep.set(k, v);
  }
  const q = keep.toString();
  return `${url.origin}${url.pathname}${q ? `?${q}` : ''}`;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function track(event: AnalyticsEvent, params: AnalyticsParams = {}): void {
  if (typeof window === 'undefined' || !GA_ID || !hasAnalyticsConsent()) return;
  // Komut kuyruğu gtag.js yüklenmeden de çalışır; olay kaybolmaz.
  if (!window.gtag) initGtag();
  window.gtag?.('event', event, { ...safeParams(params), page_location: safePageLocation(window.location.href) });
}

export function initGtag(): void {
  if (window.gtag || !GA_ID) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: safePageLocation(window.location.href),
  });
}
