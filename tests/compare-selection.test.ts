import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggleCompareId } from '../src/lib/utils/compare-selection';

test('boş listeye ekler', () => {
  assert.deepEqual(toggleCompareId([], 'a'), { next: ['a'], limitHit: false });
});

test('seçili olanı çıkarır', () => {
  assert.deepEqual(toggleCompareId(['a', 'b'], 'a'), { next: ['b'], limitHit: false });
});

test('3 doluyken 4. değişmez ve limitHit true', () => {
  const r = toggleCompareId(['a', 'b', 'c'], 'd');
  assert.deepEqual(r.next, ['a', 'b', 'c']);
  assert.equal(r.limitHit, true);
});

test('3 doluyken seçili olan çıkarılabilir', () => {
  assert.deepEqual(toggleCompareId(['a', 'b', 'c'], 'b'), { next: ['a', 'c'], limitHit: false });
});

test('aynı id iki kez eklenmez (art arda uygulama)', () => {
  const first = toggleCompareId([], 'a');
  const second = toggleCompareId(first.next, 'a');
  assert.deepEqual(second.next, []);
});

test('art arda iki farklı ekleme ikisini de tutar', () => {
  const s1 = toggleCompareId([], 'a');
  const s2 = toggleCompareId(s1.next, 'b');
  assert.deepEqual(s2.next, ['a', 'b']);
});

test('girdi dizisi değiştirilmez', () => {
  const input = ['a', 'b'];
  toggleCompareId(input, 'c');
  toggleCompareId(input, 'a');
  assert.deepEqual(input, ['a', 'b']);
  const full = Object.freeze(['a', 'b', 'c']) as string[];
  assert.doesNotThrow(() => toggleCompareId(full, 'd'));
});

test('özel max değeri', () => {
  const r = toggleCompareId(['a'], 'b', 1);
  assert.equal(r.limitHit, true);
  assert.deepEqual(r.next, ['a']);
});
