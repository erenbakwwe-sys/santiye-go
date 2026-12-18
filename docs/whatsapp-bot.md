# WhatsApp İlan Botu

Tedarikçiler WhatsApp'tan "ilan vermek istiyorum" yazınca yapay zeka asistanı Türkçe sohbetle ilan bilgilerini adım adım toplar. İlan **onay bekliyor** durumunda kaydedilir. Yönetici `/admin/whatsapp` sayfasından onaylayınca ilan sitedeki normal yayın akışına girer.

Resmi **WhatsApp Cloud API** kullanılır; gayriresmi kütüphane (whatsapp-web.js vb.) yoktur.

## Nasıl çalışır?

```
Meta ──POST──> /api/webhooks/whatsapp ──(imza doğrula, 200 dön)──> after(): processWebhookPayload
                                                                      │
   wamid kaydı (tekrar yok) → engel/sel/tekrar kontrolü → medya indir/yükle, ses → yazı
                                                                      │
                                     flow.step (durum makinesi) + Gemini bilgi ayıklama
                                                                      │
             oturumu kaydet (iyimser kilit) → ilan kaydı / yöneticiye bildirim → cevapları gönder
```

| Dosya | Görev |
|---|---|
| `src/app/api/webhooks/whatsapp/route.ts` | GET doğrulama, POST imza + hızlı 200 |
| `src/lib/whatsapp/flow.ts` | Durum makinesi (saf; test edilebilir) |
| `src/lib/whatsapp/fields.ts` | Kategoriye göre alanlar, sorular, özet, ilan kaydına dönüşüm |
| `src/lib/whatsapp/extract.ts` | Doğrulama, iletişim bilgisi temizliği, yapay zekasız yedek ayıklayıcı |
| `src/lib/whatsapp/gemini.ts` | Gemini: yapılandırılmış JSON ayıklama + sesli mesajı yazıya dökme |
| `src/lib/whatsapp/graph.ts` | Graph API: mesaj, düğme, liste gönderme; medya indirme |
| `src/lib/whatsapp/processor.ts` | Mesaj işleme sırası, idempotency, limitler |
| `src/lib/whatsapp/supabase-store.ts` | Veritabanı ve depolama |
| `supabase/migrations/47_whatsapp_listing_bot.sql` | Tablolar, RPC'ler, arama sıralaması düzeltmesi |
| `src/app/admin/whatsapp/**` | Taslaklar, düzenle/onayla/reddet, konuşma geçmişi |

**Konuşma akışı:** karşılama → kategori (ana + alt, liste) → satılık/kiralık → detaylar (kategoriye göre) → fotoğraflar (1–8) → firma ve yetkili adı → özet [Evet, gönder] [Düzenle] [İptal] → tamamlandı.
Kullanıcı tek mesajda birden fazla bilgi verirse ("2018 model JCB 3CX, İstanbul Esenyurt, 1.2 milyon") hepsi ayıklanır, yalnızca eksikler sorulur.

**Kurallar:**
- Bot metinleri sabit şablonlardır. Yapay zeka yalnızca bilgi ayıklar; yıl, fiyat ve saat gibi değerler doğrulanır, emin olunmayan alan tekrar sorulur.
- Ücret, komisyon, üyelik gibi sorular ile "yetkili / insan / şikayet" istekleri konuşmayı **yetkiliye aktarır**. Bot susar ve yöneticiye bildirim gider.
- Küfürlü veya ısrarla alakasız mesajlarda sohbet kapatılır; 12 saat sonra yeniden açılır.
- Telefon, IBAN, e-posta ve link ilan metninden temizlenir, yönetici ekranında uyarı çıkar. Satıcı numarası yalnızca yöneticiye özel `whatsapp_*` tablolarında durur; ilan tablosuna yazılmaz.
- Limitler:
  - numara başına 24 saatte 5 ilan (`WHATSAPP_DAILY_LISTING_LIMIT`);
  - dakikada 20 mesajdan fazlası yok sayılır;
  - 10 saniye içinde aynı metin tekrar gelirse yok sayılır;
  - engel listesi var.
- Cevaplar yalnızca kullanıcının yazdığı mesaja verilir, yani 24 saatlik pencere içinde. Şablon mesaj yoktur. Onay sonrası "ilanınız yayında" mesajı yalnızca pencere açıksa gider.
- Satıcının numarası sitede kayıtlı bir firmanın telefonuyla eşleşirse ilan o firmanın hesabına yazılır. Eşleşmezse ilan **ŞantiyeGO Tedarik** platform hesabıyla, açık etiketle yayınlanır; gelen talepler yöneticiye düşer.

## Kurulum

### 1) Veritabanı
Supabase SQL Editor'de `supabase/migrations/47_whatsapp_listing_bot.sql` dosyasını çalıştırın. Vercel'de `SUPABASE_SERVICE_ROLE_KEY` tanımlı olmalıdır; bot sunucuda bu anahtarla çalışır.

### 2) Meta uygulaması (test numarasıyla)
1. https://developers.facebook.com → **My Apps → Create App** → kullanım alanı olarak **"Connect with customers through WhatsApp"** (Business türü) seçin. Bir Meta Business hesabı istenir.
2. Uygulamada **WhatsApp → API Setup** sayfasını açın. Meta size ücretsiz bir **test numarası** verir.
   - **Phone number ID** değerini kopyalayın → `WHATSAPP_PHONE_NUMBER_ID`.
   - "To" bölümüne kendi WhatsApp numaranızı ekleyip doğrulayın. Test numarası yalnızca bu listedeki en fazla 5 numarayla konuşur.
3. **Erişim anahtarı:** API Setup'taki geçici anahtar 24 saatte biter. Kalıcı anahtar için:
   - **Business Settings → Users → System users** sayfasından bir sistem kullanıcısı ekleyin (Admin).
   - **Add assets** ile uygulamayı ve WhatsApp hesabını atayın.
   - **Generate token** ile `whatsapp_business_messaging` ve `whatsapp_business_management` izinli bir anahtar üretin → `WHATSAPP_ACCESS_TOKEN`.
4. **App Settings → Basic → App secret** → `WHATSAPP_APP_SECRET`.
5. `WHATSAPP_VERIFY_TOKEN` için kendiniz uzun ve rastgele bir dize belirleyin (örneğin `openssl rand -hex 24`).
6. Gemini anahtarı: https://aistudio.google.com → **Get API key** → `LLM_API_KEY`. `LLM_MODEL` için varsayılan `gemini-2.5-flash` kullanılır; değiştirmek için yalnızca bu değişkeni güncelleyin.
7. Değişkenleri **Vercel → Settings → Environment Variables** bölümüne ekleyin (`.env.example`'daki WhatsApp bölümü) ve **Redeploy** yapın.

### 3) Webhook
1. Meta uygulamasında **WhatsApp → Configuration → Webhook → Edit**:
   - **Callback URL:** `https://santiyego.com/api/webhooks/whatsapp`
   - **Verify token:** `WHATSAPP_VERIFY_TOKEN` ile aynı değer
   - **Verify and save**'e basın. Meta GET isteği gönderir; sunucu `hub.challenge` değerini döndürünce kayıt tamamlanır.
2. **Webhook fields** listesinde **messages** satırına **Subscribe** deyin.
3. Kendi numaranızdan test numarasına "merhaba" yazın; asistan cevap vermeli. Konuşma `/admin/whatsapp → Tüm konuşmalar` altında görünür.

### 4) Canlıya geçiş
Test numarası yerine kendi işletme numaranızı **WhatsApp → API Setup → Add phone number** ile ekleyin. Bu numara WhatsApp uygulamasında kullanılıyor olmamalı. Ardından işletme doğrulamasını (Business verification) tamamlayın ve yeni Phone number ID'yi Vercel'e yazın.

## Test

```bash
npm run test:whatsapp        # durum makinesi + webhook testleri (ağ gerekmez)
npm run whatsapp:simulate    # örnek konuşma, bellek içi (gerçek WhatsApp/veritabanı yok)
npx tsx scripts/whatsapp-simulate.ts --chat   # kendiniz yazın: /btn <id>, /img, /loc 41 29, /ses <metin>
```

Çalışan sunucuya imzalı örnek webhook göndermek için aşağıdaki komutu kullanın. Bu mod veritabanına gerçekten yazar ve cevapları Graph API'ye gönderir:
```bash
WHATSAPP_APP_SECRET=... npx tsx scripts/whatsapp-simulate.ts --url http://localhost:3000/api/webhooks/whatsapp
```

Testler şunları kapsar:
- tek mesajda çoklu bilgi
- eksik ve zorunlu alan
- düzenleme
- iptal
- aynı mesajın tekrarı (wamid)
- art arda aynı metin
- engelli numara
- yetkiliye aktarma
- küfür ve kapanma
- fotoğraf sınırları
- günlük limit
- konum ve ses
- WhatsApp düğme ve liste sınırları
- imza doğrulaması

## Kapsam dışı
Toplu veya giden kampanya mesajları, şablon mesajlar, yapay zeka ile telefon araması, ödeme.
