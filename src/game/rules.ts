import { CHAPTERS, DECK, type ChapterId, type GameCard } from './deck';

export type PartnerRole = 'host' | 'guest';
export type RoomStatus = 'waiting' | 'playing' | 'paused' | 'finished';
export type CardRevealPhase = 'idle' | 'waiting_partner' | 'partner_waiting' | 'revealed';
export type SessionMode = 'cloud' | 'local';

export const MAX_NAME_LENGTH = 40;
export const MAX_ANSWER_LENGTH = 1200;
export const MAX_MISSION_LENGTH = 500;
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface PartnerSubmission {
  cardId: string;
  role: PartnerRole;
  authorUid: string;
  text: string;
  passed: boolean;
  updatedAtMs?: number;
}

export interface RevealedPair {
  card: GameCard;
  host?: PartnerSubmission;
  guest?: PartnerSubmission;
}

export interface ChapterSummary {
  chapterId: ChapterId;
  chapterTitle: string;
  chapterNumber: number;
  totalCards: number;
  revealedCount: number;
  passedCount: number;
}

export interface SessionSummary {
  totalDeckCards: number;
  revealedCards: number;
  answeredEntries: number;
  passedEntries: number;
  hostSubmitted: number;
  guestSubmitted: number;
  byChapter: ChapterSummary[];
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_PATTERN.test(code);
}

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length;
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function sanitizeDisplayName(raw: string, fallback = 'Partenaire'): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function validateAnswerInput(
  rawText: string,
  passed: boolean,
): { ok: true; text: string } | { ok: false; reason: string } {
  if (passed) {
    return { ok: true, text: '' };
  }
  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: 'Écris quelques mots avant d’envoyer, ou choisis de passer cette carte.' };
  }
  if (trimmed.length > MAX_ANSWER_LENGTH) {
    return {
      ok: false,
      reason: `Ta réponse dépasse ${MAX_ANSWER_LENGTH} caractères (${trimmed.length}). Raccourcis-la légèrement.`,
    };
  }
  return { ok: true, text: trimmed };
}

export function validateMissionInput(rawText: string): { ok: true; text: string } | { ok: false; reason: string } {
  const trimmed = rawText.trim();
  if (trimmed.length > MAX_MISSION_LENGTH) {
    return {
      ok: false,
      reason: `La mission ne peut pas dépasser ${MAX_MISSION_LENGTH} caractères.`,
    };
  }
  return { ok: true, text: trimmed };
}

export function buildDeckFromChapters(selectedChapterIds: ChapterId[]): GameCard[] {
  const validSet = new Set(CHAPTERS.map((c) => c.id));
  const picked = selectedChapterIds.filter((id) => validSet.has(id));
  const activeSet = new Set<ChapterId>(picked.length > 0 ? picked : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5']);
  return DECK.filter((card) => activeSet.has(card.chapterId));
}

export function toggleChapterSelection(current: ChapterId[], id: ChapterId): ChapterId[] {
  const exists = current.includes(id);
  if (exists) {
    if (current.length <= 1) {
      return current; // Always keep at least 1 chapter selected.
    }
    return current.filter((item) => item !== id);
  }
  const order = CHAPTERS.map((c) => c.id);
  return [...current, id].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

export function getRevealPhase(hostDone: boolean, guestDone: boolean, myRole: PartnerRole): CardRevealPhase {
  if (hostDone && guestDone) return 'revealed';
  const myDone = myRole === 'host' ? hostDone : guestDone;
  const partnerDone = myRole === 'host' ? guestDone : hostDone;
  if (myDone && !partnerDone) return 'waiting_partner';
  if (!myDone && partnerDone) return 'partner_waiting';
  return 'idle';
}

export function nextCardIndex(current: number, total: number): number | null {
  if (total <= 0) return null;
  if (current + 1 < total) return current + 1;
  return null;
}

export function prevCardIndex(current: number): number {
  return current > 0 ? current - 1 : 0;
}

export function computeSessionSummary(
  deck: GameCard[],
  submissions: Record<string, PartnerSubmission>,
): SessionSummary {
  let answeredEntries = 0;
  let passedEntries = 0;
  let hostSubmitted = 0;
  let guestSubmitted = 0;
  let revealedCards = 0;

  const chapterMap = new Map<ChapterId, ChapterSummary>();
  for (const card of deck) {
    if (!chapterMap.has(card.chapterId)) {
      chapterMap.set(card.chapterId, {
        chapterId: card.chapterId,
        chapterTitle: card.chapterTitle,
        chapterNumber: card.chapterNumber,
        totalCards: 0,
        revealedCount: 0,
        passedCount: 0,
      });
    }
    const ch = chapterMap.get(card.chapterId)!;
    ch.totalCards += 1;

    const hostSub = submissions[`${card.id}_host`];
    const guestSub = submissions[`${card.id}_guest`];

    if (hostSub) {
      hostSubmitted += 1;
      if (hostSub.passed) {
        passedEntries += 1;
        ch.passedCount += 1;
      } else {
        answeredEntries += 1;
      }
    }
    if (guestSub) {
      guestSubmitted += 1;
      if (guestSub.passed) {
        passedEntries += 1;
        ch.passedCount += 1;
      } else {
        answeredEntries += 1;
      }
    }
    if (hostSub && guestSub) {
      revealedCards += 1;
      ch.revealedCount += 1;
    }
  }

  return {
    totalDeckCards: deck.length,
    revealedCards,
    answeredEntries,
    passedEntries,
    hostSubmitted,
    guestSubmitted,
    byChapter: Array.from(chapterMap.values()).sort((a, b) => a.chapterNumber - b.chapterNumber),
  };
}

export function getRevealedPairs(
  deck: GameCard[],
  submissions: Record<string, PartnerSubmission>,
): RevealedPair[] {
  const pairs: RevealedPair[] = [];
  for (const card of deck) {
    const host = submissions[`${card.id}_host`];
    const guest = submissions[`${card.id}_guest`];
    if (host && guest) {
      pairs.push({ card, host, guest });
    }
  }
  return pairs;
}

export function buildInviteUrl(origin: string, roomCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/?room=${encodeURIComponent(normalizeRoomCode(roomCode))}`;
}

export function parseRoomCodeFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('room');
    if (!raw) return null;
    const normalized = normalizeRoomCode(raw);
    return isValidRoomCode(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export function formatRecapText(params: {
  hostName: string;
  guestName: string;
  roomCode: string;
  missionText: string;
  pairs: RevealedPair[];
  dateLabel: string;
}): string {
  const lines: string[] = [
    'RETROUVONS-NOUS — Souvenir de notre partie',
    `Date : ${params.dateLabel}`,
    `Duo : ${params.hostName} & ${params.guestName}`,
    `Code de partie : ${params.roomCode}`,
    '',
  ];

  if (params.missionText.trim()) {
    lines.push('NOTRE MISSION DES 7 PROCHAINS JOURS');
    lines.push(params.missionText.trim());
    lines.push('');
  }

  lines.push(`CARTES RÉVÉLÉES ENSEMBLE (${params.pairs.length})`);
  lines.push('----------------------------------------');

  for (const pair of params.pairs) {
    lines.push('');
    lines.push(`[Chapitre ${pair.card.chapterNumber} · ${pair.card.chapterTitle}]`);
    lines.push(pair.card.prompt);
    lines.push(`  ${params.hostName} : ${pair.host?.passed ? '(Carte passée)' : pair.host?.text || '—'}`);
    lines.push(`  ${params.guestName} : ${pair.guest?.passed ? '(Carte passée)' : pair.guest?.text || '—'}`);
  }

  return lines.join('\n');
}

export function makeSubmissionId(cardId: string, role: PartnerRole): string {
  return `${cardId}_${role}`;
}

export function parseTimestampMs(value: unknown): number {
  if (!value) return Date.now();
  if (typeof value === 'number') return value;
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export const EVEN_PLAYER_COUNTS = [2, 4, 6, 8] as const;
export type EvenPlayerCount = (typeof EVEN_PLAYER_COUNTS)[number];

export function isValidEvenPlayerCount(value: number): value is EvenPlayerCount {
  return Number.isInteger(value) && value >= 2 && value <= 8 && value % 2 === 0;
}

export function sanitizeWhatsAppPhone(raw: string): string {
  return String(raw || '').replace(/[^\d]/g, '').slice(0, 15);
}

export function buildWhatsAppInviteUrl(params: {
  phone?: string;
  message: string;
}): string {
  const digits = sanitizeWhatsAppPhone(params.phone || '');
  const encoded = encodeURIComponent(params.message);
  return digits.length >= 8
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

