/**
 * Gemini API ile bilgi ayıklama (yapılandırılmış JSON) ve sesli mesajı yazıya dökme.
 * Model adı LLM_MODEL ortam değişkeninden okunur. Ek paket yok: resmi REST uç noktası + fetch.
 * LLM yalnızca kullanıcının açıkça yazdığını çıkarır; doğrulama extract.ts/cleanExtraction'dadır.
 * Hata ya da zaman aşımında kural tabanlı ayıklayıcıya düşülür (bot çalışmaya devam eder).
 */
import { ruleExtractor } from './extract';
import { MATERIAL_UNITS } from './fields';
import type { ExtractInput, Extraction, Extractor, Intent } from './types';
import type { FetchLike } from './graph';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const INTENTS: Intent[] = [
  'provide_info',
  'confirm',
  'deny',
  'skip',
  'done',
  'cancel',
  'wants_human',
  'question',
  'off_topic',
  'abusive',
  'greeting',
];

const nullableString = { type: 'STRING', nullable: true };
const nullableNumber = { type: 'NUMBER', nullable: true };

function responseSchema(categorySlugs: string[]) {
  return {
    type: 'OBJECT',
    properties: {
      intent: { type: 'STRING', enum: INTENTS },
      category_slug: { type: 'STRING', nullable: true, enum: categorySlugs },
      listing_type: { type: 'STRING', nullable: true, enum: ['sale', 'rental'] },
      title: nullableString,
      brand_model: nullableString,
      year: { type: 'INTEGER', nullable: true },
      condition: { type: 'STRING', nullable: true, enum: ['new', 'used'] },
      working_hours: nullableNumber,
      unit: { type: 'STRING', nullable: true, enum: MATERIAL_UNITS.map((u) => u.key) },
      quantity: nullableNumber,
      capacity: nullableString,
      city: nullableString,
      district: nullableString,
      price: nullableNumber,
      price_on_request: { type: 'BOOLEAN', nullable: true },
      price_period: { type: 'STRING', nullable: true, enum: ['daily', 'weekly', 'monthly'] },
      description: nullableString,
      company_name: nullableString,
      contact_name: nullableString,
    },
    required: ['intent'],
  };
}

const SYSTEM = `Sen ŞantiyeGO'nun WhatsApp ilan asistanının BİLGİ AYIKLAMA modülüsün. Cevap metni yazmazsın; yalnızca JSON döndürürsün.
Kurallar:
- YALNIZCA kullanıcının bu mesajda açıkça yazdığı bilgiyi çıkar. Tahmin etme, tamamlama, uydurma. Emin değilsen alanı null bırak.
- "awaiting" botun son sorduğu alandır. "2018", "evet", "Esenyurt" gibi kısa cevaplar o alana aittir.
- Sayılar: "1.2 milyon" = 1200000, "850 bin" = 850000, "8 bin" = 8000, "1.200.000" = 1200000. Para birimi TL.
- Kiralıkta "günlük/haftalık/aylık" ifadesi price_period'dur. "teklif alınır", "pazarlık", "fiyat sorunuz" = price_on_request true.
- category_slug yalnızca verilen listeden ve kullanıcı makineyi/ürünü açıkça belirttiyse. Marka adı tek başına kategori değildir (JCB markası hariç: "JCB 3CX" beko loderdir). Kullanıcı makinenin kendisini değil parçasını satıyorsa (ör. "CAT 320 hidrolik pompası") makine değil yedek parça kategorisi seç; makine satarken parçasından söz etmesi ("yürüyüş takımı yeni") kategoriyi değiştirmez.
- condition: "sıfır/yeni" = new, "ikinci el/kullanılmış" = used.
- description: yalnızca kullanıcı ürün hakkında açıklama yazdıysa (awaiting=description iken cevabın kendisi).
- intent:
  wants_human: yetkili, insan, temsilci, şikayet ister.
  question: ücret, komisyon, üyelik, ödeme, süreç gibi botun bilemeyeceği bir şey soruyor.
  off_topic: ilanla ilgisiz konu. abusive: hakaret/küfür. cancel: vazgeçti/iptal.
  confirm: onaylıyor (evet, doğru, gönder). deny: hayır/yanlış. skip: bilmiyor/geç/yok. done: fotoğraflar bitti (tamam).
  greeting: yalnızca selam. provide_info: bilgi veriyor.`;

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

async function callGemini(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  fetchImpl: FetchLike,
  timeoutMs: number
): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      console.warn('[whatsapp/gemini] HTTP', res.status);
      return null;
    }
    const json = (await res.json()) as GeminiResponse;
    return json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null;
  } catch (e) {
    console.warn('[whatsapp/gemini] istek hatası:', e instanceof Error ? e.name : 'unknown');
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function createGeminiExtractor(apiKey: string, model: string, fetchImpl: FetchLike = fetch): Extractor {
  return {
    async extract(input: ExtractInput): Promise<Extraction> {
      const children = input.categories.filter((c) => c.parentSlug);
      const context = {
        state: input.state,
        awaiting: input.awaiting,
        selected_category: input.data.category_slug || null,
        listing_type: input.data.listing_type || null,
        categories: children.map((c) => `${c.slug}: ${c.name}`),
        units: MATERIAL_UNITS.map((u) => `${u.key}: ${u.label}`),
      };
      const text = await callGemini(
        apiKey,
        model,
        {
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [
            {
              role: 'user',
              parts: [{ text: `Bağlam: ${JSON.stringify(context)}\n\nKullanıcı mesajı:\n"""${input.text.slice(0, 2000)}"""` }],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: responseSchema(children.map((c) => c.slug)),
          },
        },
        fetchImpl,
        12000
      );
      if (!text) return ruleExtractor.extract(input);
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        const intent = INTENTS.includes(parsed.intent as Intent) ? (parsed.intent as Intent) : 'provide_info';
        const { intent: _i, ...fields } = parsed;
        void _i;
        return { intent, fields };
      } catch {
        return ruleExtractor.extract(input);
      }
    },
  };
}

/** Sesli mesajı Türkçe yazıya döker; başarısızsa null. */
export async function transcribeAudio(
  apiKey: string,
  model: string,
  audio: { data: Buffer; mimeType: string },
  fetchImpl: FetchLike = fetch
): Promise<string | null> {
  const text = await callGemini(
    apiKey,
    model,
    {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text:
                'Bu WhatsApp sesli mesajını Türkçe olarak AYNEN yazıya dök. Yorum, özet ya da ek yapma; ' +
                'yalnızca söylenenleri yaz. Anlaşılmıyorsa yalnızca [anlaşılmadı] yaz.',
            },
            { inlineData: { mimeType: audio.mimeType || 'audio/ogg', data: audio.data.toString('base64') } },
          ],
        },
      ],
      generationConfig: { temperature: 0 },
    },
    fetchImpl,
    25000
  );
  const t = (text || '').trim();
  if (!t || /\[anlaşılmadı\]/i.test(t)) return null;
  return t.slice(0, 2000);
}
