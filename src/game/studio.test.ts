import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildGroupTeams,
  evaluateStreakWithJoker,
  getCardBackById,
  getDailyCapsule,
  getMemoriesFlashbacks,
  invertQuestionPerspective,
  isDuoSyncMatch,
} from './studio';

test('getDailyCapsule retourne une capsule stable pour une même date', () => {
  const d = new Date('2026-12-23T12:00:00Z');
  assert.equal(getDailyCapsule(d).id, getDailyCapsule(d).id);
  assert.ok(getDailyCapsule(d).prompt.length > 10);
});

test('evaluateStreakWithJoker protège une journée manquée avec le joker mensuel', () => {
  const saved = evaluateStreakWithJoker({
    lastActiveDate: '2026-12-20',
    currentStreak: 4,
    todayIso: '2026-12-22',
    jokerUsedMonth: null,
  });
  assert.equal(saved.streakDays, 5);
  assert.equal(saved.jokerConsumed, true);
  assert.equal(saved.jokerUsedMonth, '2026-12');
  assert.equal(saved.jokerAvailable, false);

  const alreadyUsed = evaluateStreakWithJoker({
    lastActiveDate: '2026-12-20',
    currentStreak: 4,
    todayIso: '2026-12-22',
    jokerUsedMonth: '2026-12',
  });
  assert.equal(alreadyUsed.streakDays, 1);
  assert.equal(alreadyUsed.jokerConsumed, false);
});

test('getCardBackById respecte les paliers de points', () => {
  assert.equal(getCardBackById('velours', 20).id, 'lin');
  assert.equal(getCardBackById('bordeaux_or', 60).id, 'bordeaux_or');
  assert.equal(getCardBackById('velours', 300).id, 'velours');
});

test('buildGroupTeams regroupe les joueurs en duos classés par score', () => {
  const teams = buildGroupTeams(
    [
      { uid: 'u1', name: 'Alex' },
      { uid: 'u2', name: 'Sam' },
      { uid: 'u3', name: 'Léa' },
      { uid: 'u4', name: 'Marc' },
    ],
    { u1: 10, u2: 5, u3: 20, u4: 15 },
  );
  assert.equal(teams.length, 2);
  assert.equal(teams[0].label, 'Duo B');
  assert.equal(teams[0].score, 35);
  assert.equal(teams[1].score, 15);
});

test('getMemoriesFlashbacks, isDuoSyncMatch et invertQuestionPerspective fonctionnent', () => {
  const now = Date.UTC(2026, 11, 23);
  const fb = getMemoriesFlashbacks(
    [
      {
        id: 'm1',
        cardId: 'c1',
        prompt: 'Question test',
        chapterTitle: 'Foyer',
        hostName: 'A',
        guestName: 'B',
        hostText: 'Oui',
        guestText: 'Aussi',
        pinnedAtMs: now - 30 * 86400000,
      },
    ],
    now,
  );
  assert.equal(fb[0].label, 'Il y a 1 mois');
  assert.equal(isDuoSyncMatch('Mer', 'Mer'), true);
  assert.equal(isDuoSyncMatch('Mer', 'Montagne'), false);
  assert.ok(invertQuestionPerspective('« Comment te sens-tu ? »').includes('Version inversée'));
});
