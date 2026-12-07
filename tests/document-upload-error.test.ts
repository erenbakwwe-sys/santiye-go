import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DOCUMENT_UPLOAD_FALLBACK,
  DOCUMENT_UPLOAD_NETWORK_MESSAGE,
  DOCUMENT_UPLOAD_SESSION_MESSAGE,
  DOCUMENT_UPLOAD_SIZE_MESSAGE,
  DOCUMENT_UPLOAD_TYPE_MESSAGE,
  documentUploadErrorMessage,
} from '../src/lib/utils/document-upload-error';

test('bağlantı hatası firmaya interneti söyler', () => {
  assert.equal(documentUploadErrorMessage(new TypeError('Failed to fetch')), DOCUMENT_UPLOAD_NETWORK_MESSAGE);
  assert.equal(documentUploadErrorMessage({ message: 'Load failed' }), DOCUMENT_UPLOAD_NETWORK_MESSAGE);
});

test('oturum ve yetki hatası tekrar girişi söyler', () => {
  assert.equal(
    documentUploadErrorMessage({ message: 'new row violates row-level security policy' }),
    DOCUMENT_UPLOAD_SESSION_MESSAGE
  );
  assert.equal(documentUploadErrorMessage({ message: 'jwt expired' }), DOCUMENT_UPLOAD_SESSION_MESSAGE);
  assert.equal(documentUploadErrorMessage({ message: 'Unauthorized', statusCode: '403' }), DOCUMENT_UPLOAD_SESSION_MESSAGE);
});

test('büyük dosya boyut sınırını söyler', () => {
  assert.equal(
    documentUploadErrorMessage({ message: 'The object exceeded the maximum allowed size' }),
    DOCUMENT_UPLOAD_SIZE_MESSAGE
  );
  assert.equal(documentUploadErrorMessage({ message: 'Payload too large', statusCode: '413' }), DOCUMENT_UPLOAD_SIZE_MESSAGE);
});

test('desteklenmeyen tür biçimi söyler', () => {
  assert.equal(
    documentUploadErrorMessage({ message: 'mime type image/heic is not supported' }),
    DOCUMENT_UPLOAD_TYPE_MESSAGE
  );
});

test('tanınmayan ham hata firmaya gösterilmez', () => {
  const shown = documentUploadErrorMessage({ message: 'Bucket not found' });
  assert.equal(shown, DOCUMENT_UPLOAD_FALLBACK);
  assert.ok(!shown.includes('Bucket'));
  assert.equal(documentUploadErrorMessage(undefined), DOCUMENT_UPLOAD_FALLBACK);
});
