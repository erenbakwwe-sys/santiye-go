/**
 * WhatsApp botu ortam değişkenleri. Anahtarlar koda gömülmez ve asla loglanmaz.
 *
 *   WHATSAPP_VERIFY_TOKEN      Meta webhook doğrulama dizesi (kendiniz belirlersiniz)
 *   WHATSAPP_ACCESS_TOKEN      Graph API erişim anahtarı (kalıcı sistem kullanıcısı anahtarı önerilir)
 *   WHATSAPP_PHONE_NUMBER_ID   Mesaj gönderilen işletme numarasının kimliği
 *   WHATSAPP_APP_SECRET        Meta uygulama gizli anahtarı (X-Hub-Signature-256 doğrulaması)
 *   GRAPH_API_VERSION          ör. v23.0
 *   LLM_API_KEY                Gemini API anahtarı (yoksa kural tabanlı ayıklayıcı çalışır)
 *   LLM_MODEL                  ör. gemini-2.5-flash
 *   WHATSAPP_DAILY_LISTING_LIMIT  numara başına 24 saatte en fazla ilan (varsayılan 5)
 */

export interface WhatsappConfig {
  verifyToken: string;
  accessToken: string;
  phoneNumberId: string;
  appSecret: string;
  graphVersion: string;
  llmApiKey: string;
  llmModel: string;
  dailyLimit: number;
}

export function getWhatsappConfig(): WhatsappConfig {
  const limit = Number(process.env.WHATSAPP_DAILY_LISTING_LIMIT);
  return {
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || '',
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    appSecret: process.env.WHATSAPP_APP_SECRET || '',
    graphVersion: (process.env.GRAPH_API_VERSION || 'v23.0').replace(/^\/+|\/+$/g, ''),
    llmApiKey: process.env.LLM_API_KEY || '',
    llmModel: process.env.LLM_MODEL || 'gemini-2.5-flash',
    dailyLimit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 5,
  };
}

/** Eksik zorunlu değişken adları (değerleri değil). */
export function missingWhatsappEnv(cfg = getWhatsappConfig()): string[] {
  const missing: string[] = [];
  if (!cfg.verifyToken) missing.push('WHATSAPP_VERIFY_TOKEN');
  if (!cfg.accessToken) missing.push('WHATSAPP_ACCESS_TOKEN');
  if (!cfg.phoneNumberId) missing.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!cfg.appSecret) missing.push('WHATSAPP_APP_SECRET');
  return missing;
}

/** Log için numarayı maskeler: 905551112233 -> 90555***2233 */
export function maskWaId(waId: string): string {
  const s = String(waId || '');
  return s.length > 7 ? `${s.slice(0, 5)}***${s.slice(-4)}` : '***';
}
