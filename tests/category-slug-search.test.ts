import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://ornek.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test';

const ROOT_ID = 'a0000000-0000-0000-0000-000000000001';

test('kategori kısa adı uuid olarak gönderilir, tanınmayan kategori arama yapmaz', async () => {
  const rpcBodies: any[] = [];
  globalThis.fetch = (async (input: any, init: any) => {
    const url = String(input?.url ?? input);
    let body: unknown = [];
    if (url.includes('/categories')) body = url.includes('eq.is-makineleri') ? [{ id: ROOT_ID }] : [];
    if (url.includes('/rpc/search_listings_advanced')) rpcBodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;

  const { searchListings } = await import('../src/lib/services/listing-service');
  await searchListings({ category: 'is-makineleri' });
  assert.equal(rpcBodies[0].p_category_id, ROOT_ID);

  await searchListings({ category: ROOT_ID });
  assert.equal(rpcBodies[1].p_category_id, ROOT_ID);

  const res = await searchListings({ category: 'olmayan-kategori' });
  assert.equal(rpcBodies.length, 2);
  assert.equal(res.total, 0);
});
