// Firma panelinde ilan durumunu değiştirme / silme sonucunu yorumlar.
// Supabase güncellemesi hata fırlatmaz; yetki yoksa hatasız ama 0 satır döner.

interface UpdateResponse {
  data: unknown[] | null;
  error: { message: string } | null;
}

export function statusChangeResult(newStatus: string, res: UpdateResponse): { ok: boolean; message: string } {
  const changed = !res.error && Array.isArray(res.data) && res.data.length > 0;
  if (changed) return { ok: true, message: '' };
  if (newStatus === 'deleted') {
    return { ok: false, message: 'İlan silinemedi. Lütfen sayfayı yenileyip tekrar deneyin.' };
  }
  if (res.error?.message.includes('yönetici onayı')) {
    return { ok: false, message: 'Bu ilan henüz yönetici tarafından onaylanmadı; onaylandığında otomatik yayına girer.' };
  }
  return { ok: false, message: 'İlan durumu güncellenemedi. Lütfen tekrar deneyin.' };
}
