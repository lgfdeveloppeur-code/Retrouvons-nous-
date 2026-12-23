import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterDiscoveryProfiles,
  getDiscoveryProgress,
  isDiscoveryUnlocked,
  sanitizeDiscoveryBio,
  type DiscoveryProfile,
} from './discovery.ts';

test('isDiscoveryUnlocked and getDiscoveryProgress gate accurately on level 2 (100 pts)', () => {
  assert.equal(isDiscoveryUnlocked(0), false);
  assert.equal(isDiscoveryUnlocked(99), false);
  assert.equal(isDiscoveryUnlocked(100), true);
  assert.equal(isDiscoveryUnlocked(260), true);

  const locked = getDiscoveryProgress(40, 2);
  assert.equal(locked.unlocked, false);
  assert.equal(locked.minLevel, 2);
  assert.equal(locked.minPoints, 100);
  assert.equal(locked.pointsRemaining, 60);
  assert.equal(locked.progressPct, 40);

  const open = getDiscoveryProgress(150, 2);
  assert.equal(open.unlocked, true);
  assert.equal(open.pointsRemaining, 0);
  assert.equal(open.progressPct, 100);
});

test('filterDiscoveryProfiles excludes hidden, self, blocked, and non-matching profiles', () => {
  const list: DiscoveryProfile[] = [
    { id: 'me', pseudo: 'Camille', profile: 'inclusive', level: 2, points: 120, bio: 'Bio', visible: true, updatedAtMs: 1 },
    { id: 'a', pseudo: 'Maya', profile: 'ff', level: 3, points: 260, bio: 'Hello', visible: true, updatedAtMs: 2 },
    { id: 'b', pseudo: 'Hidden', profile: 'ff', level: 2, points: 110, bio: 'No', visible: false, updatedAtMs: 3 },
    { id: 'c', pseudo: 'Blocked', profile: 'mf', level: 2, points: 115, bio: 'No', visible: true, updatedAtMs: 4 },
    { id: 'd', pseudo: 'Lucas', profile: 'mm', level: 2, points: 130, bio: 'Hi', visible: true, updatedAtMs: 5 },
  ];

  const all = filterDiscoveryProfiles(list, 'all', ['c'], 'me');
  assert.deepEqual(all.map((p) => p.id), ['a', 'd']);

  const ffOnly = filterDiscoveryProfiles(list, 'ff', ['c'], 'me');
  assert.deepEqual(ffOnly.map((p) => p.id), ['a']);
});

test('sanitizeDiscoveryBio trims whitespace and caps at 160 chars', () => {
  const raw = '   Bonjour   à   tous  ' + 'a'.repeat(200);
  const clean = sanitizeDiscoveryBio(raw);
  assert.ok(clean.startsWith('Bonjour à tous'));
  assert.equal(clean.length, 160);
});
