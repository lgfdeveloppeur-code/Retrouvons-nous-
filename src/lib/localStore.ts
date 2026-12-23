import { type ChapterId } from '../game/deck';
import {
  buildDeckFromChapters,
  generateRoomCode,
  sanitizeDisplayName,
  type PartnerSubmission,
  type RoomStatus,
} from '../game/rules';
import { scopedKey } from './storageScope';

export interface LocalSession {
  id: string;
  code: string;
  hostName: string;
  guestName: string;
  selectedChapterIds: ChapterId[];
  currentIndex: number;
  status: RoomStatus;
  submissions: Record<string, PartnerSubmission>;
  missionText: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const STORAGE_KEY = 'retrouvons_nous_local_sessions_v2';

export function loadLocalSessions(): LocalSession[] {
  try {
    const raw = localStorage.getItem(scopedKey(STORAGE_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: LocalSession[]): void {
  try {
    localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(sessions.slice(0, 20)));
  } catch {
    // Ignore storage quota errors gracefully.
  }
}

export function createLocalSession(params: {
  hostName: string;
  guestName: string;
  selectedChapterIds: ChapterId[];
}): LocalSession {
  const now = Date.now();
  const chapters: ChapterId[] =
    params.selectedChapterIds.length > 0 ? params.selectedChapterIds : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
  buildDeckFromChapters(chapters); // validates deck
  return {
    id: `local_${now}_${Math.random().toString(36).slice(2, 7)}`,
    code: generateRoomCode(),
    hostName: sanitizeDisplayName(params.hostName, 'Partenaire 1'),
    guestName: sanitizeDisplayName(params.guestName, 'Partenaire 2'),
    selectedChapterIds: chapters,
    currentIndex: 0,
    status: 'playing',
    submissions: {},
    missionText: '',
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export function upsertLocalSession(session: LocalSession): LocalSession[] {
  const all = loadLocalSessions();
  const idx = all.findIndex((s) => s.id === session.id);
  const updated = { ...session, updatedAtMs: Date.now() };
  if (idx >= 0) {
    all[idx] = updated;
  } else {
    all.unshift(updated);
  }
  const sorted = all.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  saveLocalSessions(sorted);
  return sorted;
}

export function deleteLocalSession(sessionId: string): LocalSession[] {
  const next = loadLocalSessions().filter((s) => s.id !== sessionId);
  saveLocalSessions(next);
  return next;
}
