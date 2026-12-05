import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutoOpenIntro } from '../src/lib/utils/intro-guide';

const base = { pathname: '/', seen: false, isMobile: false };

test('Masaüstünde ana sayfada ilk ziyarette tanıtım kendiliğinden açılır', () => {
  assert.equal(shouldAutoOpenIntro(base), true);
});

test('Mobilde tanıtım kendiliğinden açılmaz (Yardım düğmesinden açılabilir)', () => {
  assert.equal(shouldAutoOpenIntro({ ...base, isMobile: true }), false);
});

test('Daha önce görüldüyse açılmaz', () => {
  assert.equal(shouldAutoOpenIntro({ ...base, seen: true }), false);
});

test('Ana sayfa dışında açılmaz', () => {
  assert.equal(shouldAutoOpenIntro({ ...base, pathname: '/ilanlar' }), false);
});
