import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeProductImages } from '../src/data/catalogImages.ts';

const defaultImages = [
  { url: '/assets/default-watch.jpg', label: 'Default front', view: 'front' },
];

test('uses catalog images when Firestore has no usable images', () => {
  assert.deepEqual(mergeProductImages([], defaultImages), defaultImages);
  assert.deepEqual(mergeProductImages(undefined, defaultImages), defaultImages);
  assert.deepEqual(
    mergeProductImages(
      [{ url: 'javascript:alert(1)', label: 'Bad image', view: 'front' }],
      defaultImages,
    ),
    defaultImages,
  );
  assert.deepEqual(
    mergeProductImages(
      [{ url: '/src/assets/images/watch.jpg', label: 'Development image', view: 'front' }],
      defaultImages,
    ),
    defaultImages,
  );
});

test('keeps usable Firestore images and discards invalid entries', () => {
  const firestoreImages = [
    { url: '', label: 'Empty', view: 'front' },
    { url: 'https://images.example.com/watch.jpg', label: 'Uploaded', view: 'front' },
  ];

  assert.deepEqual(
    mergeProductImages(firestoreImages, defaultImages),
    [firestoreImages[1]],
  );
});
