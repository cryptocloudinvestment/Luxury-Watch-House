import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseReceiptScreeningOutput,
  parseReceiptVerificationResponse,
} from '../shared/receiptScreening.ts';

const receiptCase = (bankCategory, confidence = 'medium') =>
  JSON.stringify({
    classification: 'bank_receipt',
    detectedBankName: '',
    bankCategory,
    confidence,
    reason: 'This appears to be a bank-transfer receipt.',
  });

test('accepts familiar and unfamiliar receipt providers for admin review', () => {
  for (const [provider, category] of [
    ['GTBank', 'nigerian_bank'],
    ['Access Bank', 'nigerian_bank'],
    ['OPay', 'nigerian_fintech'],
    ['Moniepoint', 'nigerian_fintech'],
    ['an unfamiliar international bank', 'unknown'],
  ]) {
    const result = parseReceiptScreeningOutput(receiptCase(category, 'low'));
    assert.equal(result.classification, 'bank_receipt', provider);
    assert.equal(result.approved, true, provider);
  }
});

test('classifies clearly unrelated images separately from uncertain receipt images', () => {
  const unrelated = parseReceiptScreeningOutput(
    JSON.stringify({
      classification: 'unrelated',
      confidence: 'high',
      reason: 'This is a product photo.',
    }),
  );
  assert.equal(unrelated.approved, false);
  assert.equal(unrelated.classification, 'unrelated');

  const uncertain = parseReceiptScreeningOutput(
    JSON.stringify({
      classification: 'uncertain',
      confidence: 'low',
      reason: 'The image is too blurry to tell.',
    }),
  );
  assert.equal(uncertain.approved, false);
  assert.equal(uncertain.classification, 'uncertain');
});

test('rejects malformed model classifications as verification failures', () => {
  assert.throws(() => parseReceiptScreeningOutput('not json'));
  assert.throws(() => parseReceiptScreeningOutput('{"isBankReceipt":true}'));
});

test('only an explicit unrelated response becomes an invalid-receipt result', () => {
  const result = parseReceiptVerificationResponse(422, {
    approved: false,
    classification: 'unrelated',
    confidence: 'high',
    reason: 'This is unrelated.',
  });
  assert.equal(result.classification, 'unrelated');
  assert.equal(result.approved, false);
});

test('service failures with approved false remain retryable errors', () => {
  assert.throws(
    () =>
      parseReceiptVerificationResponse(503, {
        approved: false,
        error: 'Receipt verification is temporarily unavailable.',
      }),
    /temporarily unavailable/i,
  );
});

test('ambiguous receipts return a retry path, not an unrelated-image rejection', () => {
  assert.throws(
    () =>
      parseReceiptVerificationResponse(409, {
        approved: false,
        classification: 'uncertain',
        retryable: true,
        error: 'Please upload a clearer image.',
      }),
    /clearer image/i,
  );
});
