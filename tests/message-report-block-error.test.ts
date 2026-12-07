import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockUser, reportMessage } from '../src/lib/services/message-service';

const NETWORK = 'Sunucuyla bağlantı kurulamadı. Lütfen tekrar deneyiniz.';

test('şikayet ve engellemede bağlantı koparsa ham hata gösterilmez', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;
  try {
    const report = await reportMessage('m1', 'u1', 'spam');
    assert.equal(report.success, false);
    assert.equal(report.error, NETWORK);
    const block = await blockUser('u2');
    assert.equal(block.success, false);
    assert.equal(block.error, NETWORK);
  } finally {
    globalThis.fetch = original;
  }
});
