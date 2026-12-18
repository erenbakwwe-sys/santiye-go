/**
 * Örnek WhatsApp Cloud API webhook gövdeleri (Meta'nın gönderdiği biçimle aynı).
 * Testler ve simülasyon scripti kullanır.
 */

export type SampleMessage =
  | { type: 'text'; text: string; wamid?: string }
  | { type: 'button'; id: string; title: string; wamid?: string }
  | { type: 'list'; id: string; title: string; wamid?: string }
  | { type: 'image'; mediaId: string; caption?: string; wamid?: string }
  | { type: 'audio'; mediaId: string; wamid?: string }
  | { type: 'location'; lat: number; lng: number; wamid?: string }
  | { type: 'sticker'; wamid?: string };

let counter = 0;

export function sampleMessage(from: string, m: SampleMessage, timestamp = Math.floor(Date.now() / 1000)): Record<string, unknown> {
  const base = { from, id: m.wamid || `wamid.SIM${Date.now()}${counter++}`, timestamp: String(timestamp) };
  switch (m.type) {
    case 'text':
      return { ...base, type: 'text', text: { body: m.text } };
    case 'button':
      return { ...base, type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: m.id, title: m.title } } };
    case 'list':
      return { ...base, type: 'interactive', interactive: { type: 'list_reply', list_reply: { id: m.id, title: m.title } } };
    case 'image':
      return { ...base, type: 'image', image: { id: m.mediaId, mime_type: 'image/jpeg', sha256: 'x', ...(m.caption ? { caption: m.caption } : {}) } };
    case 'audio':
      return { ...base, type: 'audio', audio: { id: m.mediaId, mime_type: 'audio/ogg; codecs=opus', voice: true } };
    case 'location':
      return { ...base, type: 'location', location: { latitude: m.lat, longitude: m.lng } };
    case 'sticker':
      return { ...base, type: 'sticker', sticker: { id: 'stk', mime_type: 'image/webp' } };
  }
}

export function samplePayload(from: string, profileName: string, messages: SampleMessage[], phoneNumberId = '123456789012345') {
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'WABA_ID',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '905000000000', phone_number_id: phoneNumberId },
              contacts: [{ profile: { name: profileName }, wa_id: from }],
              messages: messages.map((m) => sampleMessage(from, m)),
            },
          },
        ],
      },
    ],
  };
}

/** Örnek senaryo (--url modu sırayla gönderir; yerel mod yalnız ilk mesajı alıp gerisini soruya göre cevaplar). */
export const DEMO_SCENARIO: SampleMessage[] = [
  { type: 'text', text: 'Merhaba, 2018 model JCB 3CX satılık, İstanbul Esenyurt, 1.2 milyon' },
  { type: 'button', id: 'cond_used', title: 'İkinci el' },
  { type: 'text', text: '6.500 saat' },
  { type: 'text', text: 'Bakımları yapıldı, lastikler yeni.' },
  { type: 'image', mediaId: 'img-jcb-on' },
  { type: 'image', mediaId: 'img-jcb-yan' },
  { type: 'text', text: 'tamam' },
  { type: 'text', text: 'Demir Hafriyat' },
  { type: 'button', id: 'name_profile', title: 'Evet' },
  { type: 'button', id: 'confirm_yes', title: 'Evet, gönder' },
];
