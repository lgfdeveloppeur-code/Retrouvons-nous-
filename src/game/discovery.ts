import { getLoyaltyLevel, LOYALTY_LEVELS } from './loyalty';
import { type CoupleProfile } from './personalize';

export const DISCOVERY_MIN_LEVEL_DEFAULT = 2;
export const MAX_DISCOVERY_BIO_LENGTH = 160;
export const MAX_INVITE_MESSAGE_LENGTH = 180;

export interface DiscoveryProfile {
  id: string;
  pseudo: string;
  profile: CoupleProfile;
  level: number;
  points: number;
  bio: string;
  visible: boolean;
  updatedAtMs: number;
}

export type DiscoveryInviteStatus = 'pending' | 'accepted' | 'declined';

export interface DiscoveryInvite {
  id: string;
  fromId: string;
  fromPseudo: string;
  fromLevel: number;
  fromProfile: CoupleProfile;
  toId: string;
  toPseudo: string;
  message: string;
  status: DiscoveryInviteStatus;
  roomCode: string | null;
  createdAtMs: number;
}

export function isDiscoveryUnlocked(points: number, minLevel = DISCOVERY_MIN_LEVEL_DEFAULT): boolean {
  const { current } = getLoyaltyLevel(Math.max(0, points));
  return current.level >= minLevel;
}

export function getDiscoveryProgress(points: number, minLevel = DISCOVERY_MIN_LEVEL_DEFAULT): {
  unlocked: boolean;
  currentLevel: number;
  minLevel: number;
  minPoints: number;
  requiredTitle: string;
  pointsRemaining: number;
  progressPct: number;
} {
  const safePoints = Math.max(0, points);
  const { current } = getLoyaltyLevel(safePoints);
  const target =
    LOYALTY_LEVELS.find((l) => l.level === minLevel) ||
    LOYALTY_LEVELS.find((l) => l.level === DISCOVERY_MIN_LEVEL_DEFAULT) ||
    LOYALTY_LEVELS[0];

  const unlocked = current.level >= target.level;
  const pointsRemaining = unlocked ? 0 : Math.max(0, target.minPoints - safePoints);
  const progressPct =
    unlocked || target.minPoints <= 0
      ? 100
      : Math.max(0, Math.min(100, Math.round((safePoints / target.minPoints) * 100)));

  return {
    unlocked,
    currentLevel: current.level,
    minLevel: target.level,
    minPoints: target.minPoints,
    requiredTitle: target.title,
    pointsRemaining,
    progressPct,
  };
}

export function sanitizeDiscoveryBio(raw: string): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_DISCOVERY_BIO_LENGTH);
}

export function sanitizeInviteMessage(raw: string): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_INVITE_MESSAGE_LENGTH);
}

export function filterDiscoveryProfiles(
  profiles: DiscoveryProfile[],
  filter: 'all' | CoupleProfile,
  blockedIds: string[],
  myId?: string | null,
): DiscoveryProfile[] {
  const blocked = new Set(blockedIds);
  return profiles.filter((p) => {
    if (!p.visible) return false;
    if (myId && p.id === myId) return false;
    if (blocked.has(p.id)) return false;
    if (filter !== 'all' && p.profile !== filter) return false;
    return true;
  });
}
