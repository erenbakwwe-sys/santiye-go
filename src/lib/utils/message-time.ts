const pad = (n: number) => String(n).padStart(2, '0');

/** Mesaj zamanı: bugün "16:37", dün "Dün 16:37", daha eski "23.11.2026 16:37" (yerel saat). */
export function formatMessageTime(iso: string, now: Date): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const dayStart = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((dayStart(now) - dayStart(d)) / 86400000);
  if (diffDays === 0) return time;
  if (diffDays === 1) return `Dün ${time}`;
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${time}`;
}
