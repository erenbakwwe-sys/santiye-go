import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteStatusView } from '../src/lib/utils/quote-status';

test('kabul ve ret ayrı yazı ve renkle gösterilir', () => {
  assert.deepEqual(quoteStatusView('accepted'), { label: 'Kabul edildi', tone: 'good' });
  assert.deepEqual(quoteStatusView('rejected'), { label: 'Alıcı kabul etmedi', tone: 'bad' });
});

test('gönderilmiş ya da bilinmeyen teklif değerlendiriliyor sayılır', () => {
  assert.deepEqual(quoteStatusView('sent'), { label: 'Alıcı değerlendiriyor', tone: 'wait' });
  assert.deepEqual(quoteStatusView(undefined), { label: 'Alıcı değerlendiriyor', tone: 'wait' });
});
