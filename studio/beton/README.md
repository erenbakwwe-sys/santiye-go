# "Betonun içinde kalırsan ne olur?" – ŞantiyeGO Reels (9:16, 30 fps, 25 sn)

Blender (bpy, Cycles) + numba ile kodla üretilir. Büyük ara dosyalar depoda değildir; `/home/user/studio/beton` altında oluşur.

| Dosya | İş |
|---|---|
| `scenes/zaman.py` | çizelge, kelime zamanları, altyazı bölümleri |
| `scenes/kalip.py` | 1–3. sahne: kalıp, mikser, beton, kesit, oyunculuk, kamera |
| `scenes/makineler.py` | ekskavatör, kamyon, forklift, mobil vinç |
| `scenes/park.py`, `park_kamera.py` | 4–5. sahne: makine parkı, telefon, oyunculuk, kamera |
| `tools/simule.py` | akan beton simülasyonu (MLS-MPM, Bingham akışkan) |
| `tools/site_cek.js` | santiyego.com mobil ekranını çeker |
| `tools/ses.py` | efekt + müzik + anlatıcı miksi |
| `tools/birlestir.py` | altyazı, kapanış kartı, MP4 |
| `render.py` | kareleri üretir; yarıda kalırsa kaldığı yerden devam eder |

```bash
python tools/simule.py 0.019 120 sim1
node tools/site_cek.js
python tools/ses.py
python render.py <kareler> 1080 24 0 750
python tools/birlestir.py <kareler> beton.mp4
```

## Lisanslar
- Makineler, kalıp, mikser, park, efektler ve müzik: bu depoda sıfırdan üretildi.
- Karakter: `studio/sevket` altyapısı (kaynakları orada yazılı).
- Montserrat ExtraBold: SIL OFL (`assets/font/Montserrat-OFL.txt`).
- Anlatıcı: ElevenLabs hazır sesi. **Ücretsiz planla üretildi; reklam olarak yayımlamadan önce planın ticari kullanım hakkı kontrol edilmeli.**
