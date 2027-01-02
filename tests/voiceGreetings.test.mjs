import assert from 'node:assert/strict';
import test from 'node:test';
import { selectPreferredEnglishVoice } from '../src/lib/voiceGreetings.ts';

const voice = (name, lang) => ({ name, lang });

test('prefers an available feminine English voice', () => {
  const voices = [
    voice('English US Default', 'en-US'),
    voice('Samantha', 'en-US'),
    voice('Google UK English Female', 'en-GB'),
  ];

  assert.equal(selectPreferredEnglishVoice(voices), voices[1]);
});

test('prefers Nigerian English when no feminine voice is identifiable', () => {
  const voices = [
    voice('English US Default', 'en-US'),
    voice('English Nigeria', 'en-NG'),
    voice('English UK Default', 'en-GB'),
  ];

  assert.equal(selectPreferredEnglishVoice(voices), voices[1]);
});

test('returns no voice when the browser has no English speech voice', () => {
  assert.equal(selectPreferredEnglishVoice([voice('French voice', 'fr-FR')]), undefined);
});
