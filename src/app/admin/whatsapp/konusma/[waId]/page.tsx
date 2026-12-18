'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Bot, Ban, RotateCcw, Phone } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatPhone, formatWhen } from '@/lib/whatsapp/format';

type Msg = { id: string; direction: 'in' | 'out'; msg_type: string; content: string | null; media_ref: string | null; status: string | null; created_at: string };
type Session = {
  wa_id: string;
  state: string;
  profile_name: string | null;
  handed_off: boolean;
  handoff_reason: string | null;
  handed_off_at: string | null;
  version: number;
  data: { handoff_note?: string } | null;
};
type MetaRow = { listing_id: string; created_at: string; listing: { title: string; status: string } | null };

export default function WhatsappConversationPage() {
  const { waId } = useParams<{ waId: string }>();
  const supabase = createClient();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [listings, setListings] = useState<MetaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: m }, { data: s }, { data: b }, { data: l }] = await Promise.all([
      supabase
        .from('whatsapp_messages')
        .select('id, direction, msg_type, content, media_ref, status, created_at')
        .eq('wa_id', waId)
        .order('created_at', { ascending: true })
        .limit(500),
      supabase.from('whatsapp_sessions').select('*').eq('wa_id', waId).maybeSingle(),
      supabase.from('whatsapp_blocklist').select('wa_id').eq('wa_id', waId).maybeSingle(),
      supabase
        .from('whatsapp_listing_meta')
        .select('listing_id, created_at, listing:listings(title, status)')
        .eq('wa_id', waId)
        .order('created_at', { ascending: false }),
    ]);
    setMessages((m || []) as Msg[]);
    setSession(s as Session | null);
    setBlocked(!!b);
    setListings((l || []) as unknown as MetaRow[]);
    setLoading(false);
  }, [supabase, waId]);

  useEffect(() => {
    load();
  }, [load]);

  /** Konuşmayı yeniden bota ver: kullanıcı bir sonraki mesajında karşılamadan başlar. */
  const releaseToBot = async () => {
    if (!session) return;
    const { data, error } = await supabase
      .from('whatsapp_sessions')
      .update({ handed_off: false, handoff_reason: null, handed_off_at: null, state: 'greeting', data: {}, strikes: 0, version: session.version + 1 })
      .eq('wa_id', waId)
      .eq('version', session.version)
      .select('wa_id');
    setNotice(error || !data?.length ? 'Güncellenemedi; sayfayı yenileyip tekrar deneyin.' : 'Konuşma bota geri verildi.');
    load();
  };

  const toggleBlock = async () => {
    const { data: auth } = await supabase.auth.getUser();
    const { error } = blocked
      ? await supabase.from('whatsapp_blocklist').delete().eq('wa_id', waId)
      : await supabase.from('whatsapp_blocklist').insert({ wa_id: waId, reason: 'admin', created_by: auth.user?.id ?? null });
    setNotice(error ? `İşlem yapılamadı: ${error.message}` : blocked ? 'Engel kaldırıldı.' : 'Numara engellendi; bot bu numaraya cevap vermeyecek.');
    load();
  };

  if (loading) return <p className="text-slate-500">Yükleniyor…</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/admin/whatsapp" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy-900">
        <ArrowLeft className="w-4 h-4" /> WhatsApp ilanları
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy-900">{session?.profile_name || 'WhatsApp kullanıcısı'}</h1>
          <a href={`tel:+${waId}`} className="inline-flex items-center gap-1 text-slate-700 mt-1 underline">
            <Phone className="w-4 h-4" /> {formatPhone(waId)}
          </a>
          {session?.handed_off && (
            <p className="mt-2 text-orange-800">
              Yetkiliye aktarıldı ({formatWhen(session.handed_off_at)})
              {session.data?.handoff_note ? `: “${session.data.handoff_note}”` : ''}
            </p>
          )}
          {blocked && <p className="mt-2 text-red-700 font-semibold">Bu numara engelli.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {session && (session.handed_off || session.state === 'closed') && (
            <button onClick={releaseToBot} className="btn-secondary">
              <RotateCcw className="w-4 h-4" /> Bota geri ver
            </button>
          )}
          <button onClick={toggleBlock} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border-2 border-red-300 text-red-700 font-semibold hover:bg-red-50">
            <Ban className="w-4 h-4" /> {blocked ? 'Engeli kaldır' : 'Numarayı engelle'}
          </button>
        </div>
      </div>

      {notice && <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-3 text-slate-800">{notice}</div>}

      {session?.handed_off && (
        <p className="text-sm text-slate-600 bg-white border border-slate-200 rounded-md px-4 py-3">
          Bot bu konuşmada susuyor. Satıcıyı yukarıdaki numaradan arayın ya da WhatsApp Business uygulamasından yazın. İşiniz
          bitince &quot;Bota geri ver&quot; ile asistanı yeniden açabilirsiniz.
        </p>
      )}

      {listings.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-md p-4">
          <h2 className="font-semibold text-navy-900 mb-2">Bu numaradan gelen ilanlar</h2>
          <ul className="space-y-1">
            {listings.map((l) => (
              <li key={l.listing_id}>
                <Link href={`/admin/whatsapp/ilan/${l.listing_id}`} className="text-orange-700 underline">
                  {l.listing?.title || l.listing_id}
                </Link>{' '}
                <span className="text-sm text-slate-500">· {formatWhen(l.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
        {messages.length === 0 && <p className="text-slate-600">Mesaj yok.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.direction === 'out' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-lg px-3.5 py-2.5 border whitespace-pre-wrap break-words ${
                m.direction === 'out' ? 'bg-white border-slate-200' : 'bg-green-50 border-green-200'
              }`}
            >
              {m.direction === 'out' && (
                <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                  <Bot className="w-3.5 h-3.5" /> Asistan
                </div>
              )}
              {m.msg_type === 'image' && m.media_ref?.startsWith('http') ? (
                <a href={m.media_ref} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.media_ref} alt="" className="max-h-48 rounded mb-1" />
                </a>
              ) : null}
              <div className="text-slate-800">{m.content}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                {formatWhen(m.created_at)}
                {m.status && m.status !== 'sent' ? ` · ${m.status}` : ''}
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
