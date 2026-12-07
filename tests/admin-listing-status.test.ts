import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminListingStatus, moderationNotice } from '../src/lib/utils/admin-listing-status';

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
