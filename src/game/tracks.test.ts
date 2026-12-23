import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDefaultLoyaltyState, deductLoyaltyPoints, POINT_VALUES } from './loyalty';
import { buildWhatsAppInviteUrl, isValidEvenPlayerCount } from './rules';
import {
  ALL_THEME_IDS,
  RELATIONSHIP_TRACKS,
  resolveDeckFromThemes,
  THEMED_CARDS,
} from './tracks';

test('parcours contient Couple marié, Nouvelle relation, 100 Questions & Défis et Classique avec tous les sous-thèmes', () => {
  assert.equal(RELATIONSHIP_TRACKS.length, 4);
  assert.equal(THEMED_CARDS.length, 64);
  assert.ok(ALL_THEME_IDS.includes('married_children'));
  assert.ok(ALL_THEME_IDS.includes('married_home'));
  assert.ok(ALL_THEME_IDS.includes('married_desire'));
  assert.ok(ALL_THEME_IDS.includes('married_faith'));
  assert.ok(ALL_THEME_IDS.includes('new_know'));
  assert.ok(ALL_THEME_IDS.includes('new_intimacy'));
  assert.ok(ALL_THEME_IDS.includes('new_choices'));
  assert.ok(ALL_THEME_IDS.includes('new_taboo'));
});

test('resolveDeckFromThemes retourne les cartes du parcours choisi et retombe sur le deck classique si vide', () => {
  const marriedCards = resolveDeckFromThemes(['married_children', 'married_desire']);
  assert.equal(marriedCards.length, 16);
  assert.ok(marriedCards.every((c) => c.id.startsWith('mk') || c.id.startsWith('md')));

  const newCards = resolveDeckFromThemes(['new_know', 'new_taboo']);
  assert.equal(newCards.length, 16);

  const fallback = resolveDeckFromThemes([]);
  assert.equal(fallback.length, 50);
});

test('deductLoyaltyPoints réduit les points lors d’un passage sans jamais descendre sous 0', () => {
  const base = { ...createDefaultLoyaltyState(), points: 12 };
  const first = deductLoyaltyPoints(base, POINT_VALUES.PASS_PENALTY);
  assert.equal(first.deducted, 5);
  assert.equal(first.next.points, 7);

  const second = deductLoyaltyPoints(first.next, 20);
  assert.equal(second.deducted, 7);
  assert.equal(second.next.points, 0);
});

test('validation du nombre pair de joueurs et lien WhatsApp', () => {
  assert.equal(isValidEvenPlayerCount(2), true);
  assert.equal(isValidEvenPlayerCount(4), true);
  assert.equal(isValidEvenPlayerCount(6), true);
  assert.equal(isValidEvenPlayerCount(8), true);
  assert.equal(isValidEvenPlayerCount(1), false);
  assert.equal(isValidEvenPlayerCount(3), false);
  assert.equal(isValidEvenPlayerCount(10), false);

  const withPhone = buildWhatsAppInviteUrl({ phone: '+33 6 12 34 56 78', message: 'Rejoins-moi !' });
  assert.equal(withPhone, 'https://wa.me/33612345678?text=Rejoins-moi%20!');

  const withoutPhone = buildWhatsAppInviteUrl({ message: 'Salon ABC123' });
  assert.equal(withoutPhone, 'https://wa.me/?text=Salon%20ABC123');
});
