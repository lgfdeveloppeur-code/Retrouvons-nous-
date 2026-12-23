import test from 'node:test';
import assert from 'node:assert/strict';
import { DECK } from './deck';
import {
  buildDeckFromChapters,
  buildInviteUrl,
  computeSessionSummary,
  formatRecapText,
  generateRoomCode,
  getRevealPhase,
  isValidRoomCode,
  nextCardIndex,
  normalizeRoomCode,
  parseRoomCodeFromSearch,
  prevCardIndex,
  sanitizeDisplayName,
  toggleChapterSelection,
  validateAnswerInput,
  validateMissionInput,
} from './rules';

test('deck contains exactly 50 unique cards across 5 chapters', () => {
  assert.equal(DECK.length, 50);
  const ids = new Set(DECK.map((c) => c.id));
  assert.equal(ids.size, 50);
  const chapters = new Set(DECK.map((c) => c.chapterId));
  assert.equal(chapters.size, 5);
});

test('room code generation produces valid unambiguous 6-char codes', () => {
  const code = generateRoomCode(() => 0.42);
  assert.equal(code.length, 6);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(/[01IO]/.test(code), false);
});

test('room code normalization and validation reject malformed inputs', () => {
  assert.equal(normalizeRoomCode('ab-23 cd'), 'AB23CD');
  assert.equal(isValidRoomCode('AB23CD'), true);
  assert.equal(isValidRoomCode('AB2'), false);
  assert.equal(isValidRoomCode('../../../'), false);
});

test('invite URL builder and search parser round-trip cleanly', () => {
  const url = buildInviteUrl('https://retrouvons-nous.app/', '7k4p9m');
  assert.equal(url, 'https://retrouvons-nous.app/?room=7K4P9M');
  assert.equal(parseRoomCodeFromSearch('?room=7k4p9m&foo=1'), '7K4P9M');
  assert.equal(parseRoomCodeFromSearch('?room=bad'), null);
});

test('chapter selection always retains at least one chapter and preserves order', () => {
  assert.deepEqual(toggleChapterSelection(['ch1'], 'ch1'), ['ch1']);
  assert.deepEqual(toggleChapterSelection(['ch3', 'ch1'], 'ch2'), ['ch1', 'ch2', 'ch3']);
  assert.deepEqual(toggleChapterSelection(['ch1', 'ch2'], 'ch1'), ['ch2']);
  assert.equal(buildDeckFromChapters(['ch1', 'ch4']).length, 20);
  assert.equal(buildDeckFromChapters([]).length, 50);
});

test('answer validation enforces non-empty text unless passed and max length', () => {
  assert.equal(validateAnswerInput('   ', false).ok, false);
  assert.deepEqual(validateAnswerInput('   ', true), { ok: true, text: '' });
  assert.deepEqual(validateAnswerInput('  Un beau souvenir  ', false), {
    ok: true,
    text: 'Un beau souvenir',
  });
  assert.equal(validateAnswerInput('a'.repeat(1201), false).ok, false);
});

test('mission validation enforces 500 character limit', () => {
  assert.equal(validateMissionInput('Dîner sans téléphone').ok, true);
  assert.equal(validateMissionInput('x'.repeat(501)).ok, false);
});

test('display name sanitization trims and falls back safely', () => {
  assert.equal(sanitizeDisplayName('  Marie   Claire '), 'Marie Claire');
  assert.equal(sanitizeDisplayName('   ', 'Partenaire 1'), 'Partenaire 1');
});

test('simultaneous reveal state machine transitions accurately for both roles', () => {
  assert.equal(getRevealPhase(false, false, 'host'), 'idle');
  assert.equal(getRevealPhase(true, false, 'host'), 'waiting_partner');
  assert.equal(getRevealPhase(true, false, 'guest'), 'partner_waiting');
  assert.equal(getRevealPhase(false, true, 'host'), 'partner_waiting');
  assert.equal(getRevealPhase(true, true, 'host'), 'revealed');
  assert.equal(getRevealPhase(true, true, 'guest'), 'revealed');
});

test('navigation bounds work cleanly', () => {
  assert.equal(nextCardIndex(0, 10), 1);
  assert.equal(nextCardIndex(9, 10), null);
  assert.equal(prevCardIndex(0), 0);
  assert.equal(prevCardIndex(4), 3);
});

test('session summary and recap export count answered, passed, and revealed pairs', () => {
  const deck = buildDeckFromChapters(['ch1']);
  const summary = computeSessionSummary(deck, {
    c01_host: { cardId: 'c01', role: 'host', authorUid: 'u1', text: 'Ton sourire', passed: false },
    c01_guest: { cardId: 'c01', role: 'guest', authorUid: 'u2', text: 'Ta voix calme', passed: false },
    c02_host: { cardId: 'c02', role: 'host', authorUid: 'u1', text: '', passed: true },
  });

  assert.equal(summary.totalDeckCards, 10);
  assert.equal(summary.revealedCards, 1);
  assert.equal(summary.answeredEntries, 2);
  assert.equal(summary.passedEntries, 1);
  assert.equal(summary.hostSubmitted, 2);
  assert.equal(summary.guestSubmitted, 1);

  const text = formatRecapText({
    hostName: 'Prospère',
    guestName: 'Claire',
    roomCode: 'AB23CD',
    missionText: 'Soirée sans téléphone vendredi',
    pairs: [
      {
        card: deck[0],
        host: { cardId: 'c01', role: 'host', authorUid: 'u1', text: 'Ton sourire', passed: false },
        guest: { cardId: 'c01', role: 'guest', authorUid: 'u2', text: 'Ta voix calme', passed: false },
      },
    ],
    dateLabel: '21 déc. 2026',
  });
  assert.equal(text.includes('Prospère & Claire'), true);
  assert.equal(text.includes('Soirée sans téléphone vendredi'), true);
  assert.equal(text.includes('Ta voix calme'), true);
});
