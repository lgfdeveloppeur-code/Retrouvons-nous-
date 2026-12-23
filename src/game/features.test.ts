import test from 'node:test';
import assert from 'node:assert/strict';
import { personalizeCardText } from './personalize';
import {
  awardLoyaltyPoints,
  computeStreakUpdate,
  createDefaultLoyaltyState,
  getLoyaltyLevel,
  redeemLoyaltyReward,
} from './loyalty';
import {
  buildIcsContent,
  buildMonthGrid,
  buildWhatsAppUrl,
  isValidWhatsAppPhone,
  sortEvents,
} from './calendar';

test('personalizeCardText adapts French grammar cleanly for F/F, H/H, and inclusive couples', () => {
  const sample = "À quel moment t'es-tu senti(e) incompris(e) par moi ? Quand te sens-tu le/la plus proche de moi ?";
  assert.equal(
    personalizeCardText(sample, { profile: 'ff', includeChildrenPrompts: true }),
    "À quel moment t'es-tu sentie incomprise par moi ? Quand te sens-tu la plus proche de moi ?",
  );
  assert.equal(
    personalizeCardText(sample, { profile: 'mm', includeChildrenPrompts: true }),
    "À quel moment t'es-tu senti incompris par moi ? Quand te sens-tu le plus proche de moi ?",
  );
  assert.equal(
    personalizeCardText(sample, { profile: 'inclusive', includeChildrenPrompts: true }),
    "À quel moment t'es-tu senti·e incompris·e par moi ? Quand te sens-tu le·la plus proche de moi ?",
  );
});

test('personalizeCardText adapts family prompt when children option is disabled', () => {
  const q = 'Quel projet familial aimerais-tu réaliser avec nos filles ?';
  assert.equal(
    personalizeCardText(q, { profile: 'inclusive', includeChildrenPrompts: false }),
    'Quel grand projet de vie aimerais-tu réaliser ensemble ?',
  );
  assert.equal(
    personalizeCardText(q, { profile: 'mf', includeChildrenPrompts: true }),
    q,
  );
});

test('loyalty points, streaks, levels, and reward redemptions work accurately', () => {
  let state = createDefaultLoyaltyState();
  const r1 = awardLoyaltyPoints(state, 50, 1, 'revealedCardsTotal', '2026-12-20');
  state = r1.next;
  assert.equal(r1.gained, 60); // 50 + 10 streak bonus
  assert.equal(state.streakDays, 1);

  const r2 = awardLoyaltyPoints(state, 60, 1, 'revealedCardsTotal', '2026-12-21');
  state = r2.next;
  assert.equal(state.streakDays, 2);
  assert.equal(state.points, 130); // 60 + 60 + 10

  const lvl = getLoyaltyLevel(state.points);
  assert.equal(lvl.current.level, 2);

  const redeemFail = redeemLoyaltyReward(state, 'rew_weekend');
  assert.equal(redeemFail.ok, false);

  const redeemOk = redeemLoyaltyReward(state, 'rew_coffee');
  assert.equal(redeemOk.ok, true);
  if (redeemOk.ok) {
    assert.equal(redeemOk.next.points, 70);
    assert.equal(redeemOk.next.redeemedRewardIds.length, 1);
  }

  // Gap of 3 days resets streak to 1
  const reset = computeStreakUpdate('2026-12-10', 5, '2026-12-13');
  assert.deepEqual(reset, { streakDays: 1, isNewDay: true });
});

test('calendar month grid, sorting, and ICS export are valid', () => {
  const grid = buildMonthGrid(2026, 11); // December 2026
  assert.equal(grid.length % 7, 0);
  assert.equal(grid.filter((d) => d !== null).length, 31);

  const sorted = sortEvents([
    { id: 'e2', title: 'B', date: '2026-12-25', time: '21:00', category: 'dialogue', note: '', reminderMinutes: 15, completed: false, createdAtMs: 1 },
    { id: 'e1', title: 'A', date: '2026-12-22', time: '19:30', category: 'rendez_vous', note: 'Dîner', reminderMinutes: 30, completed: false, createdAtMs: 1 },
  ]);
  assert.equal(sorted[0].id, 'e1');

  const ics = buildIcsContent(sorted[0]);
  assert.equal(ics.includes('BEGIN:VCALENDAR'), true);
  assert.equal(ics.includes('SUMMARY:A'), true);
  assert.equal(ics.includes('TRIGGER:-PT30M'), true);
});

test('WhatsApp phone validation and URL builder work cleanly', () => {
  assert.equal(isValidWhatsAppPhone('+33 6 12 34 56 78'), true);
  assert.equal(isValidWhatsAppPhone('1234'), false);
  assert.equal(
    buildWhatsAppUrl('+33 6 12 34 56 78', 'Coucou'),
    'https://wa.me/33612345678?text=Coucou',
  );
  assert.equal(buildWhatsAppUrl('abc'), null);
});
