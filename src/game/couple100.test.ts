import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COUPLE_100_CARDS,
  COUPLE_100_CATEGORIES,
  FREE_PASSES_PER_PLAYER,
  getCouple100BadgeLabel,
  pickRandomCardIndex,
} from './couple100';
import { getCardById, resolveDeckFromThemes } from './tracks';
import { daysUntilFestiveEnd, isFestiveActive } from '../lib/festive';
import { computePlayerScopeId, scopedKey, setStorageScope } from '../lib/storageScope';

test('couple100 contient exactement 100 questions et 15 défis uniques across 9 catégories', () => {
  assert.equal(COUPLE_100_CATEGORIES.length, 9);
  assert.equal(COUPLE_100_CARDS.length, 115);
  assert.equal(FREE_PASSES_PER_PLAYER, 2);

  const questions = COUPLE_100_CARDS.filter((c) => c.type === 'QUESTION');
  const challenges = COUPLE_100_CARDS.filter((c) => c.type === 'DEFI');
  assert.equal(questions.length, 100);
  assert.equal(challenges.length, 15);

  const ids = new Set(COUPLE_100_CARDS.map((c) => c.id));
  assert.equal(ids.size, 115);
});

test('resolveDeckFromThemes et getCardById supportent les sous-thèmes couple100', () => {
  const full = resolveDeckFromThemes(COUPLE_100_CATEGORIES.map((c) => c.id));
  assert.equal(full.length, 115);

  const level1 = resolveDeckFromThemes(['c100_doux']);
  assert.equal(level1.length, 13);

  const deep = resolveDeckFromThemes(['c100_profondes']);
  assert.equal(deep.length, 20);

  const card100 = getCardById('c100_pr_q100');
  assert.ok(card100);
  assert.equal(getCouple100BadgeLabel(card100), 'Question #100 / 100');

  const challenge4 = getCardById('c100_l2_d04');
  assert.ok(challenge4);
  assert.equal(getCouple100BadgeLabel(challenge4), 'Défi #4');
});

test('pickRandomCardIndex évite la carte courante quand la taille est > 1', () => {
  assert.equal(pickRandomCardIndex(1, 0), 0);
  for (let i = 0; i < 20; i++) {
    const next = pickRandomCardIndex(10, 3);
    assert.ok(next >= 0 && next < 10);
    assert.notEqual(next, 3);
  }
});

test('isFestiveActive est actif jusqu’au 4 janvier 2027 puis s’arrête automatiquement le 5 janvier 2027', () => {
  const cfg = { festiveEnabled: true, festiveEndDate: '2027-01-05' };
  assert.equal(isFestiveActive(cfg, new Date(2026, 11, 23, 12, 0)), true);
  assert.equal(isFestiveActive(cfg, new Date(2027, 0, 4, 23, 59)), true);
  assert.equal(isFestiveActive(cfg, new Date(2027, 0, 5, 0, 0)), false);
  assert.equal(isFestiveActive(cfg, new Date(2027, 0, 10, 9, 0)), false);
  assert.equal(
    isFestiveActive({ festiveEnabled: false, festiveEndDate: '2027-01-05' }, new Date(2026, 11, 23, 12, 0)),
    false,
  );
  assert.ok(daysUntilFestiveEnd(cfg, new Date(2026, 11, 23, 12, 0)) >= 12);
});

test('scopedKey isole strictement les données par joueur', () => {
  const sA = computePlayerScopeId({ activePlayerId: 'alice_1' });
  const sB = computePlayerScopeId({ activePlayerId: 'bob_2' });
  assert.notEqual(sA, sB);

  setStorageScope(sA);
  const keyA = scopedKey('rn_loyalty_state_v1');
  setStorageScope(sB);
  const keyB = scopedKey('rn_loyalty_state_v1');
  assert.notEqual(keyA, keyB);
  assert.ok(keyA.endsWith(sA));
  assert.ok(keyB.endsWith(sB));
});
