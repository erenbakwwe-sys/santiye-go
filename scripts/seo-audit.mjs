#!/usr/bin/env node
/**
 * SEO denetimi (yalnız okur, hiçbir şeyi değiştirmez).
 *   npm run audit:seo                                  -> https://santiyego.com
 *   npm run audit:seo -- --url=http://localhost:3000   -> yerel derleme
 *   seçenekler: --max=400  --json=rapor.json  --perf (Playwright kuruluysa mobil LCP/CLS ölçer)
 * Kritik ya da Yüksek bulgu varsa çıkış kodu 1'dir.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback;
const BASE = new URL(arg('url', 'https://santiyego.com')).origin;
const MAX = Number(arg('max', '400'));
const UA = 'Mozilla/5.0 (compatible; SantiyeGO-SEO-Audit)';

const LEVELS = ['Critical', 'High', 'Medium', 'Low'];
const findings = [];
const add = (level, rule, url, detail = '') => findings.push({ level, rule, url: String(url).replace(BASE, '') || '/', detail });

const decode = (s = '') =>
  s.replace(/&(amp|lt|gt|quot|#x27|#39|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'", '#39': "'", nbsp: ' ' })[e]);
const text = (s = '') => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), decode(m[2])]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => attrs(m[0]));

/** Sitenin kendi alan adını denetlenen adrese çevirir (yerel derlemede kanonikler canlı adresi gösterir). */
let siteOrigin = BASE;
const toBase = (u) => (u.startsWith(siteOrigin) ? BASE + u.slice(siteOrigin.length) : u);
const norm = (u) => {
  const x = new URL(u, BASE);
  x.hash = '';
  return x.href.replace(/\/$/, '');
};

/** Yönlendirmeleri tek tek izler. */
async function get(url) {
  const chain = [];
  let current = url;
  for (let i = 0; i < 6; i++) {
    let res;
    for (let attempt = 0; attempt < 3 && !res; attempt++) {
      res = await fetch(current, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    }
    if (!res) return { url, final: current, status: 0, chain, headers: new Headers(), body: '' };
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      const next = toBase(new URL(location, current).href);
      chain.push({ status: res.status, to: next, robots: res.headers.get('x-robots-tag') || '' });
      if (chain.some((c, n) => n < chain.length - 1 && c.to === next)) return { url, final: next, status: -1, chain, headers: res.headers, body: '' };
      current = next;
      continue;
    }
    const html = (res.headers.get('content-type') || '').includes('text/html');
    const isXml = /xml|text\/plain/.test(res.headers.get('content-type') || '');
    return { url, final: current, status: res.status, chain, headers: res.headers, body: html || isXml ? await res.text() : '' };
  }
  return { url, final: current, status: -1, chain, headers: new Headers(), body: '' };
}

async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let x = queue.shift(); x !== undefined; x = queue.shift()) await fn(x);
  }));
}

function parse(r) {
  const head = r.body;
  // Next.js veri betikleri HTML benzeri metin içerir; gövde denetimi betiksiz yapılır.
  const html = head.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const metas = tags(html, 'meta');
  const meta = (n) => metas.find((m) => m.name === n || m.property === n)?.content || '';
  const ld = [...head.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => {
    try {
      return JSON.parse(m[1]);
    } catch {
      return null;
    }
  });
  return {
    ...r,
    title: text(html.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1]),
    description: meta('description'),
    robots: `${meta('robots')} ${r.headers.get('x-robots-tag') || ''}`.toLowerCase(),
    canonicals: tags(html, 'link').filter((l) => l.rel === 'canonical').map((l) => l.href),
    og: ['og:title', 'og:description', 'og:image', 'og:url'].filter((n) => !meta(n)),
    twitter: !!meta('twitter:card'),
    lang: html.match(/<html[^>]*lang="([^"]+)"/)?.[1] || '',
    h1: [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1])),
    noAlt: tags(html, 'img').filter((i) => !('alt' in i) && i['aria-hidden'] !== 'true').length,
    links: [...new Set(tags(html, 'a').map((a) => a.href || '').filter(Boolean))],
    ld,
  };
}

/** Şema türüne göre zorunlu alanlar (schema.org + Google zengin sonuç kuralları). */
const REQUIRED = {
  BreadcrumbList: ['itemListElement'], CollectionPage: ['name', 'url'], ItemList: ['itemListElement'], Product: ['name', 'offers'],
  Offer: ['price', 'priceCurrency'], Service: ['name', 'provider'], Article: ['headline', 'datePublished', 'author'], FAQPage: ['mainEntity'],
  WebApplication: ['name', 'url'], Organization: ['name', 'url'], WebSite: ['name', 'url'],
};
function checkSchema(node, url, free = false) {
  if (Array.isArray(node)) return node.forEach((n) => checkSchema(n, url, free));
  if (!node || typeof node !== 'object') return;
  const type = [].concat(node['@type'] || [])[0];
  if (type && !(type === 'Organization' && !node['@context'])) {
    for (const f of REQUIRED[type] || []) if (node[f] === undefined || node[f] === '' || node[f] === null) add('High', 'Geçersiz yapısal veri', url, `${type}.${f} yok`);
  }
  // Ücretsiz araçta fiyatın 0 olması doğrudur (Google'ın uygulama kuralı); ilanda ve üründe yanlıştır.
  free ||= type === 'WebApplication' && node.isAccessibleForFree === true;
  if ('price' in node && !free && !(Number(node.price) > 0)) add('Critical', 'Sahte / 0 TL fiyat', url, `price=${node.price}`);
  if (node.aggregateRating && !(Number(node.aggregateRating.reviewCount || node.aggregateRating.ratingCount) > 0)) add('Critical', 'Dayanaksız puan', url);
  Object.values(node).forEach((v) => checkSchema(v, url, free));
}

const PRIVATE = /^\/(admin|firma-paneli|alici-paneli|operator-paneli|mesajlar|favorilerim|hesabim|bildirimler|giris|kayit)(\/|$)/;

async function main() {
  console.log(`SEO denetimi: ${BASE}\n`);
  const robots = await get(`${BASE}/robots.txt`);
  if (robots.status !== 200) add('Critical', 'robots.txt açılmıyor', '/robots.txt', String(robots.status));
  if (/^Disallow:\s*\/\s*$/m.test(robots.body)) add('Critical', 'robots.txt bütün siteyi kapatıyor', '/robots.txt');
  if (!/^Sitemap:/im.test(robots.body)) add('Medium', 'robots.txt içinde Sitemap satırı yok', '/robots.txt');
  siteOrigin = new URL(robots.body.match(/^Sitemap:\s*(\S+)/im)?.[1] || BASE).origin;

  const sm = await get(`${BASE}/sitemap.xml`);
  if (sm.status !== 200) add('Critical', 'Site haritası açılmıyor', '/sitemap.xml', String(sm.status));
  const locs = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
  for (const m of sm.body.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    if (!(Date.parse(m[1]) <= Date.now() + 864e5)) add('Medium', 'Geçersiz lastmod', '/sitemap.xml', m[1]);
  }
  if (new Set(locs).size !== locs.length) add('Medium', 'Site haritasında tekrar eden adres', '/sitemap.xml');
  const sitemap = new Set(locs.map((l) => norm(toBase(l))));

  const pages = new Map();
  const inbound = new Map();
  let queue = [...new Set([norm(BASE), ...sitemap])];
  while (queue.length && pages.size < MAX) {
    const batch = queue.slice(0, MAX - pages.size);
    queue = [];
    await pool(batch, 6, async (u) => pages.set(u, parse(await get(u))));
    const found = new Set();
    for (const u of batch) {
      const p = pages.get(u);
      if (!p || p.status !== 200) continue;
      for (const raw of p.links) {
        if (/^(mailto:|tel:|javascript:|#)/i.test(raw)) continue;
        let href;
        try {
          href = norm(toBase(new URL(raw, p.final).href));
        } catch {
          add('High', 'Bozuk bağlantı', u, raw);
          continue;
        }
        if (!href.startsWith(BASE)) continue;
        if (!inbound.has(href)) inbound.set(href, new Set());
        if (href !== u) inbound.get(href).add(u);
        const path = new URL(href).pathname;
        if (!pages.has(href) && !path.startsWith('/api/') && !path.startsWith('/_next/')) found.add(href);
      }
    }
    queue = [...found];
  }
  if (queue.length) add('Low', 'Tarama sınırına ulaşıldı', '/', `${queue.length} adres taranmadı (--max ile artırın)`);

  const titles = new Map();
  const descriptions = new Map();
  const count = { indexable: 0, noindex: 0 };
  for (const [u, p] of pages) {
    const from = [...(inbound.get(u) || [])][0]?.replace(BASE, '') || '';
    const inMap = sitemap.has(u);
    const path = new URL(u).pathname;
    if (p.status !== 200) {
      const rule = p.status === -1 ? 'Yönlendirme döngüsü' : p.status === 404 || p.status === 410 ? '404 sayfası' : 'Açılmayan sayfa';
      add(inMap ? 'Critical' : 'High', inMap ? `Site haritasında: ${rule}` : `Kırık bağlantı: ${rule}`, u, `${p.status}${from ? ` ← ${from}` : ''}`);
      continue;
    }
    if (p.chain.length > 1) add('High', 'Yönlendirme zinciri', u, p.chain.map((c) => c.status).join(' → '));
    if (p.chain.length) {
      if (inMap) add('High', 'Site haritasında yönlenen adres', u, p.final.replace(BASE, ''));
      else if (!PRIVATE.test(path)) add('Low', 'İç bağlantı yönlenen adrese gidiyor', u, `→ ${p.final.replace(BASE, '')} ← ${from}`);
      continue;
    }
    const noindex = p.robots.includes('noindex');
    if (PRIVATE.test(path)) {
      if (!noindex) add('Critical', 'Özel sayfa dizine açık', u);
      continue;
    }
    if (noindex) {
      count.noindex++;
      if (inMap) add('Critical', 'Yanlış noindex (site haritasında)', u);
      continue;
    }

    const canonical = p.canonicals[0] ? norm(toBase(new URL(p.canonicals[0], p.final).href)) : '';
    if (!p.canonicals.length) add('High', 'Kanonik etiketi yok', u);
    else if (p.canonicals.length > 1) add('High', 'Birden fazla kanonik', u);
    else if (!/^https?:\/\//.test(p.canonicals[0])) add('Medium', 'Kanonik mutlak adres değil', u, p.canonicals[0]);
    if (canonical && canonical !== u) {
      if (inMap) add('High', 'Site haritasındaki sayfanın kanoniği başka', u, canonical.replace(BASE, ''));
      const target = pages.get(canonical);
      if (target && (target.status !== 200 || target.chain.length || target.robots.includes('noindex'))) add('High', 'Kanonik geçersiz sayfayı gösteriyor', u, canonical.replace(BASE, ''));
      continue; // Kanonik kopya: başlık tekrarı sayılmaz.
    }
    count.indexable++;
    if (!inMap) add('Medium', 'Dizine açık ama site haritasında yok', u, from && `← ${from}`);
    if (inMap && u !== norm(BASE) && !(inbound.get(u)?.size)) add('High', 'Yetim sayfa (iç bağlantı yok)', u);
    if (new URL(u).search && !/^\?category=[a-z0-9-]+$/.test(new URL(u).search)) add('Medium', 'Gereksiz parametreli adres dizine açık', u);

    if (!p.title) add('High', 'Başlık yok', u);
    else {
      if (p.title.length > 65) add('Low', 'Başlık uzun', u, `${p.title.length} karakter`);
      titles.set(p.title, [...(titles.get(p.title) || []), u]);
    }
    if (!p.description) add('High', 'Açıklama yok', u);
    else {
      if (p.description.length > 165) add('Low', 'Açıklama uzun', u, `${p.description.length} karakter`);
      if (p.description.length < 60) add('Low', 'Açıklama kısa', u, `${p.description.length} karakter`);
      descriptions.set(p.description, [...(descriptions.get(p.description) || []), u]);
    }
    if (p.og.length || !p.twitter) add('Medium', 'Eksik sosyal medya etiketi', u, [...p.og, ...(p.twitter ? [] : ['twitter:card'])].join(', '));
    if (p.lang !== 'tr') add('Medium', 'Sayfa dili tr değil', u, p.lang);
    if (p.h1.length === 0) add('High', 'H1 yok', u);
    if (p.h1.length > 1) add('Medium', 'Birden fazla H1', u, p.h1.join(' | '));
    if (p.noAlt) add('Medium', 'alt metni olmayan görsel', u, `${p.noAlt} görsel`);
    if (!p.ld.length) add('Medium', 'Yapısal veri yok', u);
    if (p.ld.includes(null)) add('High', 'Geçersiz JSON-LD', u);
    checkSchema(p.ld, u);
    let clean = path;
    try {
      clean = decodeURIComponent(path);
    } catch {
      add('High', 'Bozuk kodlanmış adres', u);
    }
    if (/[^a-z0-9/._-]/.test(clean) || /(^|[/-])(i|s|g|c|o|u)-(?=(zmir|stanbul|znik|skele|zolasyon|nsaat))/.test(clean)) add('High', 'Hatalı Türkçe adres (slug)', u);
const isListPage = path === '/ilanlar' || /^\/(?!hesaplayici|fiyatlar|rehber|firma|ilan)[a-z-]+\/[a-z-]+(\/[a-z-]+)?$/.test(path);
    if (isListPage && !p.links.some((l) => l.includes('/ilan/'))) add('High', 'Boş kategori / lokasyon sayfası dizine açık', u);
  }
  for (const [map, rule] of [[titles, 'Tekrarlanan başlık'], [descriptions, 'Tekrarlanan açıklama']]) {
    for (const [value, urls] of map) if (urls.length > 1) add('Medium', rule, urls[0], `${urls.length} sayfa: ${urls.slice(1).map((x) => x.replace(BASE, '')).join(', ')} – "${value}"`);
  }

  // Kapalı kalması gereken yerler ve hata sayfaları
  const admin = await get(`${BASE}/admin`);
  const adminRobots = `${admin.chain.map((c) => c.robots).join(' ')} ${admin.headers.get('x-robots-tag') || ''}`;
  if (!admin.chain.length && admin.status === 200) add('Critical', 'Yönetim paneli giriş istemeden açılıyor', '/admin');
  if (!/noindex/.test(adminRobots)) add('High', 'Yönetim paneli noindex göndermiyor', '/admin');
  const missing = await get(`${BASE}/ilan/seo-denetimi-olmayan-ilan-000`);
  if (![404, 410].includes(missing.status)) add('High', 'Olmayan / süresi dolmuş ilan 404 vermiyor', '/ilan/…', String(missing.status));
  const noise = await get(`${BASE}/ilanlar?utm_source=test&sort=price_asc&page=2`);
  const np = parse(noise);
  if (noise.status === 200 && !np.robots.includes('noindex') && /[?&](sort|utm_source)=/.test(np.canonicals[0] || '')) add('High', 'Parametreli adres kendini kanonik gösteriyor', '/ilanlar?sort=…');

  // Hız: sunucu yanıtı ve HTML boyutu her zaman; LCP/CLS yalnız --perf ile
  const sample = [BASE, `${BASE}/ilanlar`, ...[...sitemap].filter((u) => /\/ilan\/|\/hesaplayici\/|\/istanbul\//.test(u)).filter((u, i, a) => a.findIndex((x) => new URL(x).pathname.split('/')[1] === new URL(u).pathname.split('/')[1]) === i)];
  const speed = [];
  for (const u of sample) {
    const t = performance.now();
    const r = await fetch(u, { headers: { 'user-agent': UA } }).catch(() => null);
    if (!r) continue;
    const ttfb = Math.round(performance.now() - t);
    const kb = Math.round((await r.text()).length / 1024);
    speed.push({ url: u.replace(BASE, '') || '/', ttfb, kb });
    if (ttfb > 1800) add('High', 'Sunucu yanıtı çok yavaş', u, `${ttfb} ms`);
    else if (ttfb > 800) add('Medium', 'Sunucu yanıtı yavaş', u, `${ttfb} ms`);
    if (kb > 500) add('Medium', 'HTML çok büyük', u, `${kb} KB`);
  }
  if (process.argv.includes('--perf')) await mobilePerf(sample, speed);

  findings.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.rule.localeCompare(b.rule, 'tr'));
  console.log(`Taranan: ${pages.size} adres | site haritası: ${sitemap.size} | dizine açık: ${count.indexable} | noindex: ${count.noindex}\n`);
  for (const level of LEVELS) {
    const items = findings.filter((f) => f.level === level);
    console.log(`${level}: ${items.length}`);
    for (const f of items) console.log(`  - ${f.rule}: ${f.url}${f.detail ? ` (${f.detail})` : ''}`);
  }
  console.log('\nHız örnekleri');
  console.table(speed);
  const json = arg('json', '');
  if (json) writeFileSync(json, JSON.stringify({ base: BASE, pages: pages.size, sitemap: sitemap.size, ...count, findings, speed }, null, 2));
  process.exitCode = findings.some((f) => f.level === 'Critical' || f.level === 'High') ? 1 : 0;
}

/** Telefon benzetimi: 4 kat yavaş işlemci, ~1,6 Mbps bağlantı. Playwright proje bağımlılığı değildir. */
async function mobilePerf(urls, speed) {
  let chromium;
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    console.log('Mobil ölçüm atlandı: Playwright kurulu değil.\n');
    return;
  }
  const browser = await chromium.launch();
  for (const u of urls) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 });
    await page.addInitScript(() => {
      window.__v = { lcp: 0, cls: 0, el: '' };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__v.lcp = e.startTime; window.__v.el = e.element?.tagName || ''; })).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__v.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
    });
    let bytes = 0;
    cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
    try {
      await page.goto(u, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(2500);
      const v = await page.evaluate(() => window.__v);
      const row = speed.find((s) => s.url === (u.replace(BASE, '') || '/'));
      if (row) Object.assign(row, { lcp_ms: Math.round(v.lcp), lcp_el: v.el, cls: +v.cls.toFixed(3), transfer_kb: Math.round(bytes / 1024) });
      if (v.lcp > 4000) add('High', 'Mobil LCP kötü', u, `${Math.round(v.lcp)} ms`);
      else if (v.lcp > 2500) add('Medium', 'Mobil LCP hedefin üstünde', u, `${Math.round(v.lcp)} ms`);
      if (v.cls > 0.1) add('Medium', 'CLS hedefin üstünde', u, v.cls.toFixed(3));
    } catch (e) {
      console.log(`Mobil ölçüm yapılamadı: ${u} (${e.message.split('\n')[0]})`);
    }
    await ctx.close();
  }
  await browser.close();
}

await main();
