# ŞantiyeGO – Şantiye Şevket (3D animasyon serisi)

PS2 dönemi oyun ara sahnesi görünümünde, Reels için 9:16 kısa komedi bölümleri. Sitenin koduna dokunmaz; bağımsız bir klasördür.

## Bölüm üretmek
```bash
pip install -r requirements.txt
```
```bash
./uret.sh bolum01
```
Çıktı: `renders/bolum01.mp4` (1080x1920, 60 fps, H.264, AAC 48 kHz). Hareket 30 fps üretilir, 60 fps akışa çoğaltılır; eski oyun hissi buradan gelir. GPU'suz 4 çekirdekte yaklaşık 2 saat sürer; yarıda kalırsa aynı komut kaldığı kareden devam eder.

## Sesleri değiştirmek (ElevenLabs ya da kendi kaydın)
ElevenLabs: ses kimliklerini `scenes/bolum01.json` içindeki `elevenlabs` bölümünden değiştir, sonra `python tools/make_voices_elevenlabs.py scenes/bolum01.json`. Anahtar yalnızca `ELEVENLABS_API_KEY` ortam değişkeninden okunur, dosyaya yazma.

Kendi kaydın: Her replik ayrı dosyadır. Yeni kaydı `assets/audio/voice_override/<kimlik>.wav` olarak koy, `./uret.sh` çalıştır (önce `.uretim/bolum01/kareler` klasörünü sil). Dudak, altyazı ve miks yeni süreye uyar. Replik çok uzadıysa `scenes/bolum01.json` içindeki `at` (başlama) ve `cuts` (kesme) saniyelerini kaydır.

| kimlik | kişi | replik |
|---|---|---|
| p1 | psikolog | Sizi buraya getiren ne oldu? |
| s1 | Şevket | Transit. |
| p2a, p2b | psikolog | Yok... / Psikolojik olarak soruyorum. |
| s2a, s2b | Şevket | Hee... / Taşeronlar. |
| p3 | psikolog | Peki insanlara güvenmekte zorlanıyor musunuz? |
| s3, s4 | Şevket | Bir keresinde bi vinççi bana dedi ki... / Abi beş dakikaya oradayım. |
| p4 | psikolog | Ne zaman söyledi bunu? |
| s5, s6 | Şevket | 2023'te. / Geçen aradım, yoldaymış hâlâ. |

## Yeni bölüm
1. `scenes/bolum01.json` → `bolum02.json`: replikler, zamanlar, kesmeler. Geçici ses: `python tools/make_voices.py scenes/bolum02.json`.
2. `scenes/bolum01.py` → `bolum02.py`: koreografi (bakış, el, kaş, eğilme eğrileri).
3. `cameras/shots.py`: planlar.
4. `tools/make_sound.py`: efekt ve müzik zamanları.

## Klasörler
- `characters/`: Şevket ve psikoloğu sıfırdan kuran kod. `assets/characters/`: hazır modeller (`.blend`, `.glb`), iskelet, 60+ yüz şekli, dokular.
- `assets/environment/`: muayenehane; `bake_env.py` oda ışığını dokuya pişirir.
- `assets/animations/bolum01.blend`: bölümün hareket kitaplığı. `tools/check_motion.py`: sıçrama ve IK denetimi.
- `compositions/compose.py`: altyazı, renk, gren, ses birleştirme.

## Lisanslar
- Vücut ve yüz şekilleri: MakeHuman, CC0. Giysi, baret, gözlük, oda, dokular, efektler ve piyano bu projede üretildi.
- Yazı tipi: Montserrat, SIL OFL.
- **Sesler:** ElevenLabs hazır sesleri (Şevket: Brian, psikolog: Chris), ücretsiz planla üretildi. Yayından önce ElevenLabs'ın ticari kullanım koşulunu ve planını kontrol et.
- Karakterleri baştan kurmak için `MH_ROOT` MakeHuman kaynaklarını, ses üretmek için `STUDIO_DL` Piper modellerini göstermelidir; hazır dosyalarla bölüm üretirken gerekmez.
