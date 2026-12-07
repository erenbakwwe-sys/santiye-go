import test from 'node:test';
import assert from 'node:assert/strict';
import { accountDeletionMailto } from '../src/lib/utils/support-contact';

test('hesap silme bağlantısı destek adresine konu ve firma adıyla gider', () => {
  const href = accountDeletionMailto('destek@santiyego.com', 'Örnek İnşaat & Hafriyat');
  assert.ok(href.startsWith('mailto:destek@santiyego.com?subject='));
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('subject'), 'Hesap silme talebi');
  assert.match(params.get('body') || '', /Örnek İnşaat & Hafriyat/);
});

test('firma adı boşsa bağlantı yine geçerlidir', () => {
  const href = accountDeletionMailto('destek@santiyego.com', '  ');
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('subject'), 'Hesap silme talebi');
  assert.doesNotMatch(params.get('body') || '', /Firma:/);
});
