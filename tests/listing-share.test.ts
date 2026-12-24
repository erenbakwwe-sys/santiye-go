import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adUpper, buildAdContent, buildShareText, locative, specNumber, type AdListing } from '../src/lib/share/ad-content';
import { channelFromSearch, channelFromSuffix, inferChannel, isBot, shareLabel, shareTarget, shareUrl } from '../src/lib/share/links';
import { placePhoto, NO_ADJUST, stickerZone } from '../src/lib/share/ad-renderer';
import { focalPoint } from '../src/lib/share/ad-assets';
import { parseShareEvent } from '../src/lib/share/event-input';
import { pickListingToCelebrate } from '../src/lib/share/prompt';
import { conversionRate } from '../src/lib/share/stats';
import { visitorHash } from '../src/lib/share/visitor';
import { generateQRMatrix } from '../src/lib/utils/qr';

const manitou: AdListing = {
  id: '5110c1b5-3f2a-4a7e-9c6d-ebbe1db03175',
  title: 'İzmir Kiralık Manitou – 18 Metre, 4 Ton Teleskopik Forklift',
  description:
    'İzmir Menemen ve çevresinde 18 metre kaldırma yüksekliğine ve maksimum 4 ton kapasiteye sahip Manitou kiralama hizmeti. Yakıt ve operatör fiyata dahildir. Menemen çevresinde nakliye ücretsizdir. Diğer bölgelerde nakliye bedeli işin süresine göre belirlenir.',
  listing_type: 'rental', price_daily: 22000, is_operator_included: true, is_fuel_included: true, is_transport_included: true,
  technical_specs: { tonnage: '4 ton', boom_length: '18', pricing_type: 'fixed', working_hours: '3.500', service_area_type: 'radius', service_radius_km: 100 },
  city_name: 'İzmir', district_name: 'Menemen', category_slug: 'forklift', category_name: 'Forklift',
};

test('Manitou ilanı istenen reklam içeriğine dönüşür', () => {
  const c = buildAdContent(manitou);
  assert.equal(c.location, 'İZMİR / MENEMEN');
  assert.equal(`${c.lead} ${c.headline}`, 'KİRALIK MANITOU');
  assert.deepEqual(c.specs.map((s) => `${s.value} ${s.label}`), ['18 m kaldırma yüksekliği', 'Maks. 4 ton kapasite']);
  assert.deepEqual(c.price, { label: 'Günlük', amount: '22.000 TL' });
  assert.equal(c.included, 'Yakıt ve operatör dahil');
  assert.equal(c.transport, 'Menemen çevresinde nakliye ücretsiz');
  assert.equal(c.cta, 'Teklif Al & Rezervasyon Yap');
});

test('koşullu nakliye hiçbir durumda koşulsuz yazılmaz', () => {
  const t = (description: string, flag = true) => buildAdContent({ ...manitou, description, is_transport_included: flag }).transport;
  assert.equal(t('Nakliye ücretsizdir. 50 km üzeri ayrıca hesaplanır, nakliye bedeli eklenir.'), 'Nakliye koşulları ilanda');
  assert.equal(t('Nakliye mesafeye göre belirlenir.'), 'Nakliye koşulları ilanda');
  assert.equal(t('Uzun süreli ve düzenli çalışılan büyük şantiyelerde anlaşmaya bağlı olarak nakliye ücretsizdir.'), 'Nakliye koşulları ilanda');
  assert.equal(t('Temiz makine.'), 'Nakliye fiyata dahil');
  assert.equal(t('Temiz makine.', false), null);
  assert.equal(t('Nakliye ücretsizdir.', false), null); // ilan "Hariç" diyorsa çelişkili bilgi yazılmaz
  assert.equal(t('Nakliye fiyata dahil değildir.', false), null);
});

test('fiyat: yok, teklif usulü, birim, satış', () => {
  const p = (x: Partial<AdListing>) => buildAdContent({ ...manitou, ...x }).price;
  assert.equal(p({ price_daily: null }), null);
  assert.equal(p({ technical_specs: { pricing_type: 'custom_quote' } }), null);
  assert.deepEqual(p({ technical_specs: { pricing_type: 'unit_rate', unit_price_rate: '1250', unit_price_unit: 'm² başına' } }), { label: 'm² başına', amount: '1.250 TL' });
  assert.deepEqual(p({ price_daily: null, price_monthly: '450000' }), { label: 'Aylık', amount: '450.000 TL' });
  // Satılık ilanda kalmış günlük fiyat gösterilmez
  assert.deepEqual(p({ listing_type: 'sale', price_sale: 5500, price_daily: 5300 }), { label: 'Satış fiyatı', amount: '5.500 TL' });
});

test('eksik bilgi uydurulmaz', () => {
  const c = buildAdContent({ id: 'x', title: 'Dozer', listing_type: 'rental', technical_specs: { tonnage: '', boom_length: '-' } });
  assert.deepEqual(c.specs, []);
  assert.equal(c.location, null);
  assert.equal(c.price, null);
  assert.equal(c.included, null);
  assert.equal(c.transport, null);
  // "maksimum" ilanda yazmıyorsa görselde de yazmaz
  const d = buildAdContent({ id: 'x', title: 'CDM6150 15 Ton Paletli Ekskavatör', listing_type: 'rental', technical_specs: { tonnage: '15' }, category_slug: 'ekskavator' });
  assert.equal(d.specs[0].value, '15 ton');
  assert.equal(d.headline, 'CDM6150 PALETLİ EKSKAVATÖR');
});

test('kategoriye göre özellik ve çağrı değişir', () => {
  const nak = buildAdContent({
    id: 'n', title: 'İstanbul Avrupa Yakası 5 Tonluk Kamyon İle Nakliye Hizmeti', listing_type: 'rental', price_daily: 4000,
    description: 'Fiyatlar mesafeye göre belirlenir.', city_name: 'İstanbul', district_name: 'Başakşehir', category_slug: 'kamyon-kiralama',
    technical_specs: { haulage_capacity: '5', vehicle_type: 'Damperli Hafriyat Kamyonu' },
  });
  assert.equal(nak.lead, null);
  assert.equal(nak.headline, 'KAMYON İLE NAKLİYE HİZMETİ');
  assert.equal(nak.cta, 'Nakliye Teklifi Al');
  assert.equal(nak.priceNote, 'Fiyatlar mesafeye göre belirlenir');
  const groups: [string, string, string][] = [
    ['vinc', 'kaldirma', 'Kule Vinç'], ['vincli-nakliye', 'nakliye', 'Vinçli Nakliye'], ['cimento', 'malzeme', 'Çimento'],
    ['cephe-iskelesi', 'iskele', 'Cephe İskelesi'], ['jenerator', 'ekipman', 'Jeneratör'], ['hafriyat-nakliyesi', 'nakliye', 'Hafriyat'],
    ['makasli-platformlar', 'kaldirma', 'Makaslı Platform'], ['ekskavator', 'makine', 'Ekskavatör'],
  ];
  for (const [slug, group, title] of groups) assert.equal(buildAdContent({ id: slug, title, category_slug: slug }).group, group, slug);
});

test('telefon, e-posta ve site adresi görsele / metne girmez', () => {
  const l: AdListing = {
    ...manitou, title: 'Kiralık Vinç 0532 123 45 67', category_slug: 'vinc', category_name: 'Vinç',
    description: 'Menemen çevresinde nakliye ücretsiz 0532 123 45 67. Fiyat işe göre değişir info@firma.com',
  };
  const all = JSON.stringify(buildAdContent(l)) + buildShareText(l, { voice: 'owner', link: 'santiyego.com/i/AB12CD', showPrice: true });
  assert.doesNotMatch(all, /532|45 67|firma\.com|gizlendi/);
});

test('Türkçe büyük harf ve ekler', () => {
  assert.equal(adUpper('ışıklı iskele Manitou Hitachi'), 'IŞIKLI İSKELE MANITOU HITACHI');
  assert.equal(locative('İzmir'), "İzmir'de");
  assert.equal(locative('Tuzla'), "Tuzla'da");
  assert.equal(locative('Tokat'), "Tokat'ta");
  assert.equal(locative('Kadıköy'), "Kadıköy'de");
  assert.equal(specNumber('3.500'), 3500);
  assert.equal(specNumber('18,5 m'), 18.5);
});

test('paylaşım metni ilan sahibi ve ziyaretçi için farklıdır; fiyat gizlenebilir', () => {
  const own = buildShareText(manitou, { voice: 'owner', link: 'santiyego.com/i/AB12CD', showPrice: false });
  assert.ok(own.startsWith("İzmir ve çevresinde kiralık Manitou hizmetimizle artık ŞantiyeGO'dayız!"));
  assert.ok(own.includes('18 metre kaldırma yüksekliği\nMaksimum 4 ton kapasite\nYakıt ve operatör dahil'));
  assert.ok(own.endsWith('Detaylı bilgi ve rezervasyon için:\nsantiyego.com/i/AB12CD'));
  assert.doesNotMatch(own, /22\.000/);
  assert.doesNotMatch(buildShareText(manitou, { voice: 'neutral', link: 'x', showPrice: true }), /hizmetimiz|dayız/);
});

test('kısa bağlantı, kanal ve yedek adres', () => {
  assert.equal(shareUrl('https://santiyego.com', 'AB23CD', 'slug', 'instagram'), 'https://santiyego.com/i/AB23CD/ig');
  assert.equal(shareUrl('https://santiyego.com', 'AB23CD', 'slug', 'direct'), 'https://santiyego.com/i/AB23CD');
  assert.equal(shareLabel('https://www.santiyego.com', 'AB23CD'), 'santiyego.com/i/AB23CD');
  const fallback = shareUrl('https://santiyego.com', null, manitou.id, 'qr');
  assert.match(fallback, /\/ilan\/5110c1b5/);
  assert.ok(generateQRMatrix(fallback).length > 0); // yedek adres de QR'a sığar
  for (const [s, c] of [['ig', 'instagram'], ['WA', 'whatsapp'], ['qr', 'qr'], ['../x', 'direct'], [undefined, 'direct']] as const) {
    assert.equal(channelFromSuffix(s), c);
  }
  assert.equal(channelFromSearch(new URL(shareTarget('a', 'whatsapp'), 'https://x.co').search), 'whatsapp');
  assert.equal(channelFromSearch('?utm_source=whatsapp'), null);
  assert.ok(isBot('WhatsApp/2.23.20.0 A') && isBot('facebookexternalhit/1.1') && isBot(''));
  assert.ok(!isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0'));
  assert.equal(inferChannel('Mozilla Instagram 300', ''), 'instagram');
  assert.equal(inferChannel('Mozilla', 'https://evil.com/?instagram.com'), 'direct');
});

test('fotoğraf hiçbir zaman esnetilmez, kırpma sınırlıdır', () => {
  for (const [w, h] of [[1600, 1200], [1200, 1600], [4000, 1000], [600, 3000], [1080, 1080]]) {
    for (const box of [{ x: 0, y: 300, w: 1080, h: 1000 }, { x: 0, y: 0, w: 1080, h: 1300 }, { x: 0, y: 10, w: 1080, h: 500 }]) {
      const p = placePhoto({ w, h }, box, { x: 0.9, y: 0.1 }, NO_ADJUST, 0.26);
      assert.ok(Math.abs(p.w / p.h - w / h) < 1e-6, 'oran korunur');
      const visible = (Math.min(p.x + p.w, box.x + box.w) - Math.max(p.x, box.x)) * (Math.min(p.y + p.h, box.y + box.h) - Math.max(p.y, box.y));
      assert.ok(visible / (p.w * p.h) >= 0.499, `en az yarısı görünür ${w}x${h}`);
      // Taşan yönde kutu tamamen dolu kalır
      if (p.w >= box.w) assert.ok(p.x <= box.x + 1e-6 && p.x + p.w >= box.x + box.w - 1e-6);
      if (p.h >= box.h) assert.ok(p.y <= box.y + 1e-6 && p.y + p.h >= box.y + box.h - 1e-6);
    }
  }
  assert.ok(stickerZone('story')!.h >= 110);
  assert.equal(stickerZone('post'), null);
});

test('ilgi merkezi ayrıntının olduğu yere kayar', () => {
  const w = 40, h = 30;
  const g = new Float32Array(w * h).fill(200);
  for (let y = 15; y < 25; y++) for (let x = 26; x < 36; x++) g[y * w + x] = (x + y) % 3 ? 20 : 250;
  const f = focalPoint(g, w, h);
  assert.ok(f.x > 0.6 && f.y > 0.5);
  assert.deepEqual(focalPoint(new Float32Array(w * h), w, h), { x: 0.5, y: 0.5 });
});

test('olay girdisi doğrulanır', () => {
  const ok = { listingId: manitou.id, event: 'share_click', channel: 'instagram', format: 'story', template: 'dark' };
  assert.equal(parseShareEvent(ok)?.channel, 'instagram');
  assert.equal(parseShareEvent({ ...ok, event: 'visit' }), null); // ziyaret tarayıcıdan yazılamaz
  assert.equal(parseShareEvent({ ...ok, listingId: "1' or 1=1" }), null);
  assert.equal(parseShareEvent({ ...ok, event: 'booking' }), null); // kayıt numarası olmadan dönüşüm yok
  assert.equal(parseShareEvent({ ...ok, channel: 'x', format: 'y' })?.channel, 'direct');
  assert.equal(parseShareEvent(null), null);
});

test('yayına giren ilan ekranı bir kez, yalnız yayındaki ilan için açılır', () => {
  const now = Date.parse('2026-12-24T12:00:00Z');
  const l = [
    { id: 'a', status: 'active', approved_at: '2026-12-23T12:00:00Z' },
    { id: 'b', status: 'pending_approval', approved_at: null },
    { id: 'c', status: 'active', approved_at: '2026-11-01T12:00:00Z' },
  ];
  assert.equal(pickListingToCelebrate(l, '', now, []), 'a');
  assert.equal(pickListingToCelebrate(l, '', now, ['a']), null);
  assert.equal(pickListingToCelebrate(l, '?paylas=c', now, ['c']), 'c');
  assert.equal(pickListingToCelebrate(l, '?paylas=b', now, []), null);
  assert.equal(pickListingToCelebrate(l, '?paylas=baskasinin', now, []), null);
});

test('dönüşüm oranı ve ziyaretçi özeti', () => {
  assert.equal(conversionRate({ visits: 0, unique_visitors: 0, share_quotes: 0, share_bookings: 0 }), null);
  assert.equal(conversionRate({ visits: 50, unique_visitors: 40, share_quotes: 1, share_bookings: 1 }), 5);
  process.env.OTP_SIGNING_SECRET = 'test-anahtari-0123456789';
  const d1 = new Date('2026-12-24T10:00:00Z');
  const a = visitorHash('1.2.3.4', 'UA', d1)!;
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.equal(a, visitorHash('1.2.3.4', 'UA', new Date('2026-12-24T22:00:00Z')));
  assert.notEqual(a, visitorHash('1.2.3.4', 'UA', new Date('2026-12-25T10:00:00Z')));
});
