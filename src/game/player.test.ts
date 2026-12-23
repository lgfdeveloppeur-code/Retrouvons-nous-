import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateOneTimeCode,
  isValidPlayerCode,
  isValidPseudo,
  normalizePlayerCode,
  normalizePseudoKey,
} from './player.ts';

test('generateOneTimeCode produces valid unique RN-XXXX-XXXX codes', () => {
  const code1 = generateOneTimeCode();
  const code2 = generateOneTimeCode();
  assert.match(code1, /^RN-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(isValidPlayerCode(code1), true);
  assert.notEqual(code1, code2);
});

test('normalizePlayerCode and normalizePseudoKey sanitize user inputs', () => {
  assert.equal(normalizePlayerCode('rn-7k4p 9m2x'), 'RN7K4P9M2X');
  assert.equal(isValidPlayerCode('123'), false);
  assert.equal(normalizePseudoKey('  Élodie & Camille '), 'elodie_camille');
  assert.equal(isValidPseudo('A'), false);
  assert.equal(isValidPseudo('Camille'), true);
});
