import { createHmac } from 'crypto';

/**
 * Tekil ziyaretçi sayımı için günlük değişen özet. Ham IP ve tarayıcı bilgisi SAKLANMAZ;
 * anahtar yalnız sunucudadır ve gün değiştiğinde aynı kişi farklı bir özet alır.
 * Anahtar yoksa null döner (ziyaret sayılır, tekil sayılmaz).
 */
export function visitorHash(ip: string, userAgent: string, now = new Date()): string | null {
  const secret = process.env.OTP_SIGNING_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !ip) return null;
  const day = now.toISOString().slice(0, 10);
  return createHmac('sha256', secret).update(`ilan-paylasim|${day}|${ip}|${userAgent}`).digest('hex').slice(0, 32);
}
