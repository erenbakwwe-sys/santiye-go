/** Panoya kopyalar; eski / uygulama içi tarayıcılarda metin seçme yöntemine düşer. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.readOnly = true;
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

export type ShareResult = 'opened' | 'cancelled' | 'blocked' | 'unsupported';

/**
 * Telefonun paylaşım menüsünü açar. Menünün açılması paylaşım yapıldığı anlamına gelmez;
 * bu yüzden sonuç "paylaşıldı" değil "opened"dır.
 */
export async function shareFile(file: File, text?: string): Promise<ShareResult> {
  const data: ShareData = { files: [file], ...(text ? { text } : {}) };
  if (!navigator.canShare?.(data)) return 'unsupported';
  try {
    await navigator.share(data);
    return 'opened';
  } catch (err) {
    const name = (err as DOMException)?.name;
    if (name === 'AbortError') return 'cancelled';
    // Dokunuş ile paylaşım arasında süre geçtiyse tarayıcı ikinci bir dokunuş ister.
    return name === 'NotAllowedError' ? 'blocked' : 'unsupported';
  }
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
