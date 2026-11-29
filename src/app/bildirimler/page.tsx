import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import NotificationsClient from './NotificationsClient';

export const metadata: Metadata = {
  title: 'Bildirimler',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const isSupabaseConfigured =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  let hasAuthCookie = false;
  if (isSupabaseConfigured) {
    // Kimlik kararı gerçek Supabase oturumundan verilir (JS ile yazılan santiyego_auth çerezi kanıt sayılmaz).
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      hasAuthCookie = !!user;
    } catch {
      hasAuthCookie = false;
    }
  } else {
    // Yerel demo modu (Supabase yapılandırılmamış): yerel giriş motorunun yazdığı çerez yeterli.
    const cookieStore = await cookies();
    hasAuthCookie = cookieStore.get('santiyego_auth')?.value === 'true';
  }

  // Giriş yapmamış kullanıcı bildirim arayüzünü görmez
  if (!hasAuthCookie) {
    redirect(`/giris?redirect=${encodeURIComponent('/bildirimler')}`);
  }

  return <NotificationsClient />;
}
