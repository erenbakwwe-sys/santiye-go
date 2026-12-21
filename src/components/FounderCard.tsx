'use client';

import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  FOUNDER_DISCOUNT_PERCENT,
  FOUNDER_SEATS,
  isFounderActive,
  type FounderMember,
} from '@/lib/founder';

/** Firma panelinde kurucu üye durumu: kurucuysa rozet, değilse kalan yer sayısı. */
export default function FounderCard({ companyId }: { companyId?: string }) {
  const [member, setMember] = useState<FounderMember | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supabase = createClient();
      const [{ data: seats }, row] = await Promise.all([
        supabase.rpc('founder_seats_remaining'),
        companyId
          ? supabase.from('founder_members').select('*').eq('company_id', companyId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      setRemaining(typeof seats === 'number' ? seats : null);
      setMember((row.data as FounderMember | null) ?? null);
      setLoaded(true);
    }
    load().catch(() => setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  if (!loaded) return null;

  if (member && isFounderActive(member)) {
    const until = new Date(member.price_locked_until).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return (
      <div className="p-5 rounded-2xl border-2 border-amber-300 bg-amber-50 flex gap-4 items-start">
        <Award className="w-8 h-8 text-amber-600 shrink-0" aria-hidden />
        <div className="space-y-1">
          <p className="text-base font-extrabold text-navy-900">
            Kurucu üyesiniz (No: {member.seat_no})
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            Yıllık paketler size <strong>%{member.discount_percent} indirimli</strong>. Fiyatınız{' '}
            <strong>{until}</strong> tarihine kadar sabit kalır, zam yansımaz.
          </p>
        </div>
      </div>
    );
  }

  if (remaining === null || remaining <= 0) return null;

  return (
    <div className="p-5 rounded-2xl border border-amber-200 bg-white flex gap-4 items-start">
      <Award className="w-8 h-8 text-amber-500 shrink-0" aria-hidden />
      <div className="space-y-1">
        <p className="text-base font-extrabold text-navy-900">
          Kurucu üye programı: kalan yer {remaining} / {FOUNDER_SEATS}
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          İlk {FOUNDER_SEATS} firma yıllık paketleri <strong>%{FOUNDER_DISCOUNT_PERCENT} indirimli</strong> alır ve
          fiyatı 2 yıl sabit kalır. Kurucu üye olmak için ŞantiyeGO ekibiyle görüşün.
        </p>
      </div>
    </div>
  );
}
