import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK_TRANSFER_ACCOUNT, ibanForCopy, isValidTrIban, formatKurus } from '../src/lib/bank-transfer.ts';

test('Havale hesabı: alıcı ve geçerli IBAN', () => {
  assert.equal(BANK_TRANSFER_ACCOUNT.recipient, 'Taha Eren Bal');
  assert.equal(isValidTrIban(BANK_TRANSFER_ACCOUNT.iban), true);
});

test('IBAN boşluksuz kopyalanır', () => {
  assert.equal(ibanForCopy(BANK_TRANSFER_ACCOUNT.iban), 'TR040001009010713847705001');
  assert.equal(ibanForCopy(' tr04 0001  0090 '), 'TR0400010090');
});

test('IBAN doğrulaması hatalı rakamı yakalar', () => {
  assert.equal(isValidTrIban('TR04 0001 0090 1071 3847 7050 02'), false);
  assert.equal(isValidTrIban('TR04 0001'), false);
  assert.equal(isValidTrIban('DE89 3704 0044 0532 0130 00'), false);
});

test('Tutar Türkçe biçimde', () => {
  assert.equal(formatKurus(199000).replace(/\s/g, ' '), '1.990 ₺');
  assert.equal(formatKurus(4990000).replace(/\s/g, ' '), '49.900 ₺');
  assert.equal(formatKurus(75050).replace(/\s/g, ' '), '750,50 ₺');
});
