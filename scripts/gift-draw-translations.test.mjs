import test from 'node:test';
import assert from 'node:assert/strict';
import { translations, resolveLanguage, translate } from '../gift-draw/translations.js';
test('browser language preferences and English fallback', () => {
  assert.equal(resolveLanguage(['de-DE','en-US']),'de');
  assert.equal(resolveLanguage(['fr-FR','de-AT']),'de');
  assert.equal(resolveLanguage(['ja-JP']),'en');
  assert.equal(resolveLanguage([]),'en');
});
test('static dictionaries have identical keys and placeholders', () => {
  assert.deepEqual(Object.keys(translations.de).sort(),Object.keys(translations.en).sort());
  const placeholders = value => [...value.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort();
  for (const key of Object.keys(translations.en)) assert.deepEqual(placeholders(translations.en[key]),placeholders(translations.de[key]),key);
  assert.equal(translate('de','copied',{name:'Änna'}),'Link für Änna kopiert.');
  assert.equal(translate('en','count',{n:5}),'5 / 50 participants');
});
