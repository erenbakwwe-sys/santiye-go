/**
 * Meta webhook imza doğrulaması: X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(ham gövde, APP_SECRET).
 * Gövde JSON olarak ayrıştırılmadan önce, ham haliyle doğrulanmalıdır.
 */
import crypto from 'crypto';

export function computeSignature(rawBody: string | Buffer, appSecret: string): string {
  return `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
}

export function verifySignature(rawBody: string | Buffer, header: string | null | undefined, appSecret: string): boolean {
  if (!appSecret || !header || !header.startsWith('sha256=')) return false;
  const expected = Buffer.from(computeSignature(rawBody, appSecret));
  const given = Buffer.from(header.trim());
  if (expected.length !== given.length) return false;
  return crypto.timingSafeEqual(expected, given);
}
