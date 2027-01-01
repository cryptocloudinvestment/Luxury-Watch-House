import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveReceiptImageUrl } from '../src/lib/format.ts';

test('resolves stored receipt paths against the backend origin', () => {
  assert.equal(
    resolveReceiptImageUrl(
      '/uploads/evidence/receipt-123.jpg',
      'https://receipts.example.com',
    ),
    'https://receipts.example.com/uploads/evidence/receipt-123.jpg',
  );
});

test('preserves absolute receipt URLs', () => {
  assert.equal(
    resolveReceiptImageUrl(
      'https://receipts.example.com/uploads/evidence/receipt-123.jpg',
      'https://other.example.com',
    ),
    'https://receipts.example.com/uploads/evidence/receipt-123.jpg',
  );
});

test('does not resolve unsafe or unrelated URLs as receipt images', () => {
  assert.equal(resolveReceiptImageUrl('javascript:alert(1)', 'https://receipts.example.com'), '');
  assert.equal(resolveReceiptImageUrl('/assets/watch.jpg', 'https://receipts.example.com'), '/assets/watch.jpg');
});
