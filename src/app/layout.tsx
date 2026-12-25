import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import MobileNav from '@/components/layout/MobileNav';
import ServiceWorkerRegister from '@/components/pwa/ServiceWorkerRegister';
import A2HSPrompt from '@/components/pwa/A2HSPrompt';
import CookieConsent from '@/components/legal/CookieConsent';
import HelpButton from '@/components/help/HelpButton';
import Analytics from '@/components/analytics/Analytics';
import IntroGuide from '@/components/help/IntroGuide';
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_TITLE } from '@/lib/seo/site';

const plexSans = IBM_Plex_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
  // Yalnız birkaç kod/sayı alanında kullanılır; önceden yüklenip ilan fotoğrafını geciktirmesin.
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    // Alt sayfalar yalnızca kendi başlığını verir: "Teklif iste" -> "Teklif iste | ŞantiyeGO"
    template: '%s | ŞantiyeGO',
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    'ŞantiyeGO',
    'Şantiye GO',
    'santiyego',
    'iş makinesi kiralama',
    'kiralık ekskavatör',
    'kepçe kiralama',
    'vinç kiralama',
    'yapı malzemesi',
    'hazır beton',
    'inşaat demiri',
    'hafriyat kamyonu',
    'lowbed nakliye',
    'iskele kiralama',
    'şantiye',
  ],
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    siteName: SITE_NAME,
    url: SITE_URL,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'ŞantiyeGO' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  // Google Search Console / Bing Webmaster doğrulama kodları (Vercel ortam değişkeni)
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  formatDetection: { telephone: false },
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0F2846',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={`${plexSans.variable} ${plexMono.variable}`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className="min-h-screen flex flex-col bg-slate-50 text-navy-900 font-sans antialiased selection:bg-orange-200 selection:text-navy-900">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <MobileNav />
        <A2HSPrompt />
        <CookieConsent />
        <HelpButton />
        <IntroGuide />
        <Analytics />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
