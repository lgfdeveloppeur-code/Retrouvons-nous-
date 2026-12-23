import { type ChapterId } from '../game/deck';
import {
  buildDeckFromChapters,
  generateRoomCode,
  isValidRoomCode,
  makeSubmissionId,
  normalizeRoomCode,
  type PartnerRole,
  type PartnerSubmission,
  type RoomStatus,
} from '../game/rules';
import { type BoardGameKind } from '../game/boardGames';
import { type CloudRoom, type MissionNoteData } from './roomsService';
import { scopedKey } from './storageScope';

const GUEST_UID_KEY = 'rn_guest_player_uid_v1';
const ROOM_TOKENS_KEY = 'rn_relay_room_tokens_v1';
const LOCAL_RELAY_ROOMS_KEY = 'rn_relay_rooms_local_v1';
const LOCAL_RELAY_SUBS_PREFIX = 'rn_relay_subs_';
const LOCAL_RELAY_MISSION_PREFIX = 'rn_relay_mission_';
const CHANNEL_NAME = 'rn_rooms_sync_v1';

export type StoredRoomToken = {
  token: string;
  role: PartnerRole;
  room: CloudRoom;
};

export interface RelaySignalMessage {
  id: string;
  fromUid: string;
  fromName: string;
  kind: 'offer' | 'answer' | 'ice' | 'hangup' | 'chat';
  payload: unknown;
  ts: number;
}

interface RelayResponse {
  room: CloudRoom;
  role: PartnerRole;
  myUid?: string;
  token?: string;
  submissions?: Record<string, PartnerSubmission>;
  mission?: MissionNoteData | null;
}

export function getOrCreateGuestUid(preferredPlayerId?: string | null): string {
  if (preferredPlayerId) return preferredPlayerId;
  try {
    const existing = localStorage.getItem(GUEST_UID_KEY);
    if (existing) return existing;
    const next = `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(GUEST_UID_KEY, next);
    return next;
  } catch {
    return `plr_${Date.now().toString(36)}`;
  }
}

export function loadStoredRoomTokens(): Record<string, StoredRoomToken> {
  try {
    const raw = localStorage.getItem(scopedKey(ROOM_TOKENS_KEY));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStoredRoomToken(code: string, entry: StoredRoomToken): void {
  try {
    const map = loadStoredRoomTokens();
    map[code] = entry;
    localStorage.setItem(scopedKey(ROOM_TOKENS_KEY), JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function removeStoredRoomToken(code: string): void {
  try {
    const map = loadStoredRoomTokens();
    delete map[code];
    localStorage.setItem(scopedKey(ROOM_TOKENS_KEY), JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getStoredRoomToken(code: string): StoredRoomToken | null {
  const map = loadStoredRoomTokens();
  return map[code] || null;
}

export function listMyRelayRooms(): CloudRoom[] {
  const map = loadStoredRoomTokens();
  return Object.values(map)
    .map((entry) => entry.room)
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

// ---------- Local BroadcastChannel + localStorage fallback ----------
function loadLocalRelayRooms(): Record<string, CloudRoom> {
  try {
    const raw = localStorage.getItem(LOCAL_RELAY_ROOMS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalRelayRoom(room: CloudRoom): void {
  try {
    const all = loadLocalRelayRooms();
    all[room.code] = room;
    localStorage.setItem(LOCAL_RELAY_ROOMS_KEY, JSON.stringify(all));
    notifyBroadcast(room.code);
  } catch {
    // ignore
  }
}

function loadLocalRelaySubs(code: string): Record<string, PartnerSubmission> {
  try {
    const raw = localStorage.getItem(LOCAL_RELAY_SUBS_PREFIX + code);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalRelaySubs(code: string, subs: Record<string, PartnerSubmission>): void {
  try {
    localStorage.setItem(LOCAL_RELAY_SUBS_PREFIX + code, JSON.stringify(subs));
    notifyBroadcast(code);
  } catch {
    // ignore
  }
}

function loadLocalRelayMission(code: string): MissionNoteData | null {
  try {
    const raw = localStorage.getItem(LOCAL_RELAY_MISSION_PREFIX + code);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalRelayMission(code: string, mission: MissionNoteData): void {
  try {
    localStorage.setItem(LOCAL_RELAY_MISSION_PREFIX + code, JSON.stringify(mission));
    notifyBroadcast(code);
  } catch {
    // ignore
  }
}

function notifyBroadcast(code: string): void {
  try {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ code, ts: Date.now() });
    ch.close();
  } catch {
    // ignore
  }
}

export function subscribeRelayBroadcast(code: string, onChange: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (ev) => {
      if (ev.data?.code === code) onChange();
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(String((data as { error?: string }).error || `HTTP_${res.status}`));
    }
    return data as T;
  } finally {
    window.clearTimeout(timer);
  }
}

function isApiUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('Failed to fetch') ||
    msg.includes('NetworkError') ||
    msg.includes('aborted') ||
    (msg.includes('HTTP_404') && !msg.includes('Aucune partie')) ||
    msg.includes('Unexpected token')
  );
}

export async function createRelayRoom(params: {
  uid: string;
  hostName: string;
  selectedChapterIds: ChapterId[];
  selectedThemeIds?: string[];
  targetPlayers?: number;
  avatarDataUrl?: string | null;
  whatsappPhone?: string;
  email?: string;
}): Promise<{ room: CloudRoom; role: PartnerRole; token: string }> {
  try {
    const data = await fetchJsonWithTimeout<RelayResponse>('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const token = data.token || `loc_${Date.now()}`;
    saveStoredRoomToken(data.room.code, { token, role: 'host', room: data.room });
    saveLocalRelayRoom(data.room);
    return { room: data.room, role: 'host', token };
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    const code = generateRoomCode();
    const deck = buildDeckFromChapters(params.selectedChapterIds);
    const now = Date.now();
    const targetPlayers = params.targetPlayers || 2;
    const room: CloudRoom = {
      code,
      hostUid: params.uid,
      hostName: params.hostName.trim().slice(0, 40) || 'Partenaire 1',
      guestUid: null,
      guestName: null,
      participantUids: [params.uid],
      targetPlayers,
      participants: [
        {
          uid: params.uid,
          name: params.hostName.trim().slice(0, 40) || 'Partenaire 1',
          role: 'host',
          seatIndex: 0,
          avatarDataUrl: params.avatarDataUrl || null,
          whatsappPhone: params.whatsappPhone || '',
          mood: null,
          joinedAtMs: now,
          online: true,
        },
      ],
      status: 'waiting',
      selectedChapterIds: params.selectedChapterIds.length > 0 ? params.selectedChapterIds : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'],
      selectedThemeIds: params.selectedThemeIds || params.selectedChapterIds,
      currentIndex: 0,
      totalCards: deck.length,
      hostAnsweredCount: 0,
      guestAnsweredCount: 0,
      currentCardHostDone: false,
      currentCardGuestDone: false,
      revealedCardIds: [],
      createdAtMs: now,
      updatedAtMs: now,
    };
    const token = `local_host_${code}`;
    saveLocalRelayRoom(room);
    saveStoredRoomToken(code, { token, role: 'host', room });
    return { room, role: 'host', token };
  }
}

export async function joinRelayRoom(params: {
  rawCode: string;
  uid: string;
  guestName: string;
  avatarDataUrl?: string | null;
  whatsappPhone?: string;
  email?: string;
}): Promise<{ room: CloudRoom; role: PartnerRole; token: string }> {
  const code = normalizeRoomCode(params.rawCode);
  if (!isValidRoomCode(code)) {
    throw new Error('Entre un code de partie valide (6 caractères).');
  }
  const existing = getStoredRoomToken(code);

  try {
    const data = await fetchJsonWithTimeout<RelayResponse>(`/api/rooms/${code}/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(existing?.token ? { 'x-player-token': existing.token } : {}),
      },
      body: JSON.stringify({
        uid: params.uid,
        guestName: params.guestName,
        avatarDataUrl: params.avatarDataUrl || null,
        whatsappPhone: params.whatsappPhone || '',
        email: params.email || '',
      }),
    });
    const token = data.token || existing?.token || `loc_${Date.now()}`;
    saveStoredRoomToken(code, { token, role: data.role, room: data.room });
    saveLocalRelayRoom(data.room);
    return { room: data.room, role: data.role, token };
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    const all = loadLocalRelayRooms();
    const room = all[code];
    if (!room) throw new Error('Aucune partie trouvée avec ce code.');
    if (existing && (existing.role === 'host' || existing.role === 'guest')) {
      return { room, role: existing.role, token: existing.token };
    }
    const maxP = room.targetPlayers || 2;
    const curCount = room.participants?.length || (room.guestUid ? 2 : 1);
    if (curCount >= maxP) throw new Error(`Ce salon est déjà complet (${maxP} joueurs).`);
    if (room.status !== 'waiting') throw new Error('Cette partie a déjà commencé et ne peut plus être rejointe.');
    const now = Date.now();
    const updated: CloudRoom = {
      ...room,
      guestUid: room.guestUid || params.uid,
      guestName: room.guestName || params.guestName.trim().slice(0, 40) || 'Partenaire 2',
      participantUids: [...room.participantUids, params.uid],
      participants: [
        ...(room.participants || []),
        {
          uid: params.uid,
          name: params.guestName.trim().slice(0, 40) || `Joueur ${curCount + 1}`,
          role: 'guest',
          seatIndex: curCount,
          avatarDataUrl: params.avatarDataUrl || null,
          whatsappPhone: params.whatsappPhone || '',
          mood: null,
          joinedAtMs: now,
          online: true,
        },
      ],
      updatedAtMs: now,
    };
    const token = `local_guest_${code}`;
    saveLocalRelayRoom(updated);
    saveStoredRoomToken(code, { token, role: 'guest', room: updated });
    return { room: updated, role: 'guest', token };
  }
}

export async function pollRelayRoomState(code: string): Promise<{
  room: CloudRoom;
  role: PartnerRole;
  myUid?: string;
  submissions: Record<string, PartnerSubmission>;
  mission: MissionNoteData | null;
} | null> {
  const stored = getStoredRoomToken(code);
  if (!stored) return null;

  try {
    const data = await fetchJsonWithTimeout<RelayResponse>(`/api/rooms/${code}`, {
      method: 'GET',
      headers: { 'x-player-token': stored.token },
    });
    saveStoredRoomToken(code, { token: stored.token, role: data.role, room: data.room });
    return {
      room: data.room,
      role: data.role,
      myUid: data.myUid,
      submissions: data.submissions || {},
      mission: data.mission || null,
    };
  } catch (err) {
    if (!isApiUnavailableError(err)) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('introuvable') || msg.includes('Accès réservé')) return null;
    }
    const localRoom = loadLocalRelayRooms()[code];
    if (!localRoom) return null;
    const allSubs = loadLocalRelaySubs(code);
    const visible: Record<string, PartnerSubmission> = {};
    for (const [subId, sub] of Object.entries(allSubs)) {
      if (sub.role === stored.role || localRoom.revealedCardIds.includes(sub.cardId)) {
        visible[subId] = sub;
      }
    }
    return {
      room: localRoom,
      role: stored.role,
      submissions: visible,
      mission: loadLocalRelayMission(code),
    };
  }
}

export async function patchRelayRoom(
  code: string,
  payload:
    | { action: 'update_chapters'; selectedChapterIds: ChapterId[]; selectedThemeIds?: string[]; targetPlayers?: number }
    | { action: 'update_themes'; selectedThemeIds: string[]; targetPlayers?: number }
    | { action: 'update_profile'; avatarDataUrl?: string | null; whatsappPhone?: string; mood?: string }
    | { action: 'start'; selectedChapterIds?: ChapterId[]; selectedThemeIds?: string[] }
    | { action: 'navigate'; targetIndex: number }
    | { action: 'status'; status: Exclude<RoomStatus, 'waiting'> },
): Promise<{ room: CloudRoom; submissions: Record<string, PartnerSubmission>; mission: MissionNoteData | null }> {
  const stored = getStoredRoomToken(code);
  if (!stored) throw new Error('Session de partie expirée.');

  try {
    const data = await fetchJsonWithTimeout<RelayResponse>(`/api/rooms/${code}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-player-token': stored.token,
      },
      body: JSON.stringify(payload),
    });
    saveStoredRoomToken(code, { token: stored.token, role: data.role, room: data.room });
    return {
      room: data.room,
      submissions: data.submissions || {},
      mission: data.mission || null,
    };
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    const room = loadLocalRelayRooms()[code];
    if (!room) throw new Error('Partie introuvable.');
    const next = { ...room, updatedAtMs: Date.now() };
    const subs = loadLocalRelaySubs(code);
    if (payload.action === 'start') {
      next.status = 'playing';
      next.currentIndex = 0;
    } else if (payload.action === 'navigate') {
      next.currentIndex = payload.targetIndex;
    } else if (payload.action === 'status') {
      next.status = payload.status;
    }
    saveLocalRelayRoom(next);
    saveStoredRoomToken(code, { token: stored.token, role: stored.role, room: next });
    return { room: next, submissions: subs, mission: loadLocalRelayMission(code) };
  }
}

export async function submitRelayAnswer(params: {
  roomCode: string;
  cardId: string;
  text: string;
  passed: boolean;
}): Promise<{ room: CloudRoom; submissions: Record<string, PartnerSubmission> }> {
  const stored = getStoredRoomToken(params.roomCode);
  if (!stored) throw new Error('Session de partie expirée.');

  const data = await fetchJsonWithTimeout<RelayResponse>(`/api/rooms/${params.roomCode}/submissions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-player-token': stored.token,
    },
    body: JSON.stringify({
      cardId: params.cardId,
      text: params.text,
      passed: params.passed,
    }),
  });
  saveStoredRoomToken(params.roomCode, { token: stored.token, role: data.role, room: data.room });
  return { room: data.room, submissions: data.submissions || {} };
}

export async function sendMinigameAction(
  roomCode: string,
  payload:
    | { action: 'open'; kind: BoardGameKind }
    | { action: 'close' }
    | { action: 'ludo_reset' }
    | { action: 'ludo_roll' }
    | { action: 'ludo_move'; tokenIndex: number }
    | { action: 'tod_intensity'; intensity: 'doux' | 'complice' | 'intense_18' }
    | { action: 'tod_draw'; kind?: 'truth' | 'dare' }
    | { action: 'quiz_next' }
    | { action: 'quiz_vote'; option: string },
): Promise<CloudRoom> {
  const stored = getStoredRoomToken(roomCode);
  if (!stored) throw new Error('Session de partie expirée.');
  const data = await fetchJsonWithTimeout<{ room: CloudRoom }>(`/api/rooms/${roomCode}/minigame`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-player-token': stored.token,
    },
    body: JSON.stringify(payload),
  });
  saveStoredRoomToken(roomCode, { token: stored.token, role: stored.role, room: data.room });
  notifyBroadcast(roomCode);
  return data.room;
}

export async function sendRelaySignal(
  roomCode: string,
  kind: RelaySignalMessage['kind'],
  payload: unknown,
): Promise<void> {
  const stored = getStoredRoomToken(roomCode);
  if (!stored) return;
  await fetchJsonWithTimeout<{ ok: boolean }>(`/api/rooms/${roomCode}/signal`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-player-token': stored.token,
    },
    body: JSON.stringify({ kind, payload }),
  });
}

export async function pollRelaySignals(
  roomCode: string,
  sinceMs: number,
): Promise<{ signals: RelaySignalMessage[]; myUid: string }> {
  const stored = getStoredRoomToken(roomCode);
  if (!stored) return { signals: [], myUid: '' };
  try {
    return await fetchJsonWithTimeout<{ signals: RelaySignalMessage[]; myUid: string }>(
      `/api/rooms/${roomCode}/signal?since=${encodeURIComponent(String(sinceMs))}`,
      {
        method: 'GET',
        headers: { 'x-player-token': stored.token },
      },
    );
  } catch {
    return { signals: [], myUid: '' };
  }
}

export async function saveRelayMission(params: {
  roomCode: string;
  text: string;
  authorUid: string;
  authorName: string;
}): Promise<MissionNoteData> {
  const stored = getStoredRoomToken(params.roomCode);
  if (!stored) throw new Error('Session de partie expirée.');

  try {
    const data = await fetchJsonWithTimeout<{ mission: MissionNoteData }>(
      `/api/rooms/${params.roomCode}/mission`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-player-token': stored.token,
        },
        body: JSON.stringify({ text: params.text }),
      },
    );
    return data.mission;
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    const mission: MissionNoteData = {
      roomCode: params.roomCode,
      text: params.text.trim().slice(0, 500),
      authorUid: params.authorUid,
      authorName: params.authorName,
      updatedAtMs: Date.now(),
    };
    saveLocalRelayMission(params.roomCode, mission);
    return mission;
  }
}

export async function deleteRelayRoom(code: string): Promise<void> {
  const stored = getStoredRoomToken(code);
  removeStoredRoomToken(code);
  if (stored) {
    try {
      await fetchJsonWithTimeout<void>(`/api/rooms/${code}`, {
        method: 'DELETE',
        headers: { 'x-player-token': stored.token },
      });
    } catch {
      // ignore if offline or already expired
    }
  }
}

export async function fetchAdminRelayOverview(): Promise<{
  rooms: CloudRoom[];
  activeLocationCount: number;
  authorizedRoomCodes: string[];
  authorizedPlayerIds: string[];
  notificationCount: number;
}> {
  try {
    return await fetchJsonWithTimeout('/api/admin/overview');
  } catch {
    return {
      rooms: [],
      activeLocationCount: 0,
      authorizedRoomCodes: [],
      authorizedPlayerIds: [],
      notificationCount: 0,
    };
  }
}

export function buildLocalFallbackSub(cardId: string, role: PartnerRole, uid: string, text: string, passed: boolean): PartnerSubmission {
  return { cardId, role, authorUid: uid, text, passed, updatedAtMs: Date.now() };
}
export { makeSubmissionId };
