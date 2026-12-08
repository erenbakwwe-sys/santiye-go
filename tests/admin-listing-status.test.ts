import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_LISTING_FILTERS,
  adminListingFilterFromQuery,
  adminListingStatus,
  moderationNotice,
  pendingListingsAlert,
} from '../src/lib/utils/admin-listing-status';

test('onay bekleyen ilan kaldırılmış ilandan ayrı görünür', () => {
  const pending = adminListingStatus('pending_approval');
  const inactive = adminListingStatus('inactive');
  assert.equal(pending.label, 'Onay bekliyor');
  assert.equal(pending.tone, 'pending');
  assert.equal(inactive.label, 'Yayından kaldırıldı');
  assert.notEqual(pending.label, inactive.label);
});

test('bilinen durumların kendi etiketi var', () => {
  assert.equal(adminListingStatus('active').label, 'Yayında');
  assert.equal(adminListingStatus('active').tone, 'live');
  assert.equal(adminListingStatus('rejected').label, 'Reddedildi');
  assert.equal(adminListingStatus('draft').label, 'Taslak');
  assert.equal(adminListingStatus('expired').label, 'Süresi doldu');
});

test('bilinmeyen durum yayında gibi görünmez', () => {
  const unknown = adminListingStatus('baska_bir_sey');
  assert.equal(unknown.label, 'Pasif');
  assert.equal(unknown.tone, 'off');
  assert.equal(adminListingStatus(undefined).tone, 'off');
});

test('başarılı işlem Türkçe ve kendiliğinden kapanan yazı verir', () => {
  const notice = moderationNotice({ success: true }, 'approve');
  assert.equal(notice.ok, true);
  assert.equal(notice.text, 'İlan yayına alındı.');
  assert.equal(moderationNotice({ success: true }, 'reject').text, 'İlan reddedildi.');
  assert.equal(moderationNotice({ success: true }, 'remove').text, 'İlan yayından kaldırıldı.');
});

test('hata yazısı kalıcıdır ve sunucunun sebebini taşır', () => {
  const notice = moderationNotice({ success: false, error: 'İlan bulunamadı.' }, 'approve');
  assert.equal(notice.ok, false);
  assert.ok(notice.text.includes('İlan bulunamadı.'));
  assert.ok(notice.text.includes('yayına alınamadı'));
  const bare = moderationNotice({ success: false }, 'remove');
  assert.equal(bare.ok, false);
  assert.ok(bare.text.includes('yayından kaldırılamadı'));
});

test('filtrelerde onay bekleyenler ayrı bir seçenek', () => {
  const keys = ADMIN_LISTING_FILTERS.map((f) => f.key);
  assert.deepEqual(keys, ['all', 'pending_approval', 'active', 'inactive']);
  assert.equal(ADMIN_LISTING_FILTERS[1].label, 'Onay bekleyenler');
});

test('adresteki durum yalnız bilinen filtreyi seçer', () => {
  assert.equal(adminListingFilterFromQuery('?durum=onay-bekleyen'), 'pending_approval');
  assert.equal(adminListingFilterFromQuery('?durum=baska'), 'all');
  assert.equal(adminListingFilterFromQuery(''), 'all');
});

test('bekleyen ilan yoksa panel uyarısı çıkmaz, varsa sayıyı söyler', () => {
  assert.equal(pendingListingsAlert(0), null);
  assert.equal(pendingListingsAlert(1), '1 ilan onayınızı bekliyor.');
  assert.equal(pendingListingsAlert(4), '4 ilan onayınızı bekliyor.');
});
