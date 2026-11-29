import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import MessagesClient from './MessagesClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface MessagesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function MessagesPage({ searchParams }: MessagesPageProps) {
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

  // Sunucu tarafı zorunlu kimlik doğrulaması:
  // Giriş yapmamış kullanıcı mesajlar arayüzüne veya verilerine kesinlikle erişemez
  if (!hasAuthCookie) {
    const sp = await searchParams;
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(sp || {})) {
      if (typeof v === 'string') {
        query.set(k, v);
      }
    }
    const fullRedirect = query.toString() ? `/mesajlar?${query.toString()}` : '/mesajlar';
    redirect(`/giris?redirect=${encodeURIComponent(fullRedirect)}`);
  }

  return (
    <Suspense
      fallback={
        <div className="bg-slate-100 min-h-[calc(100vh-80px)] flex items-center justify-center p-8 text-xs text-slate-400">
          Mesajlaşma arayüzü yükleniyor...
        </div>
      }
    >
      <MessagesClient />
    </Suspense>
  );
}
