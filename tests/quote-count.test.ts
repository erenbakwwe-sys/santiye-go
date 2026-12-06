import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countUnansweredRequests } from '../src/lib/utils/quote-count';

test('yanıt bekleyen talep sayısı: teklif verilmemiş talepler sayılır', () => {
  const requests = [
    { quotes: [] },
    { quotes: undefined },
    { quotes: null },
    { quotes: [{ id: 'q1' }] },
    {},
  ];
  assert.equal(countUnansweredRequests(requests), 4);
});

test('yanıt bekleyen talep sayısı: liste boş ya da yoksa sıfır', () => {
  assert.equal(countUnansweredRequests([]), 0);
  assert.equal(countUnansweredRequests(null), 0);
  assert.equal(countUnansweredRequests(undefined), 0);
});
