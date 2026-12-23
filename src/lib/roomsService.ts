import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { type ChapterId } from '../game/deck';
import {
  buildDeckFromChapters,
  generateRoomCode,
  isValidRoomCode,
  makeSubmissionId,
  normalizeRoomCode,
  parseTimestampMs,
  sanitizeDisplayName,
  validateAnswerInput,
  validateMissionInput,
  type PartnerRole,
  type PartnerSubmission,
  type RoomStatus,
} from '../game/rules';
import { db, handleFirestoreError, OperationType } from './firebase';

import { type BoardGameState } from '../game/boardGames';

export interface RoomParticipant {
  uid: string;
  name: string;
  role: PartnerRole;
  seatIndex: number;
  avatarDataUrl: string | null;
  whatsappPhone: string;
  mood: string | null;
  joinedAtMs: number;
  online?: boolean;
}

export interface CloudRoom {
  code: string;
  hostUid: string;
  hostName: string;
  guestUid: string | null;
  guestName: string | null;
  participantUids: string[];
  targetPlayers?: number;
  participants?: RoomParticipant[];
  status: RoomStatus;
  selectedChapterIds: ChapterId[];
  selectedThemeIds?: string[];
  currentIndex: number;
  totalCards: number;
  hostAnsweredCount: number;
  guestAnsweredCount: number;
  currentCardHostDone: boolean;
  currentCardGuestDone: boolean;
  currentCardDoneCount?: number;
  revealedCardIds: string[];
  createdAtMs: number;
  updatedAtMs: number;
  minigame?: BoardGameState;
  lastPausedBy?: string | null;
  locationAuthorized?: boolean;
}

export interface MissionNoteData {
  roomCode: string;
  text: string;
  authorUid: string;
  authorName: string;
  updatedAtMs: number;
}

export function mapRoomDoc(code: string, data: DocumentData): CloudRoom {
  return {
    code: String(data.code || code),
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'Partenaire 1'),
    guestUid: data.guestUid ? String(data.guestUid) : null,
    guestName: data.guestName ? String(data.guestName) : null,
    participantUids: Array.isArray(data.participantUids) ? data.participantUids.map(String) : [],
    status: (data.status as RoomStatus) || 'waiting',
    selectedChapterIds: Array.isArray(data.selectedChapterIds) && data.selectedChapterIds.length > 0
      ? (data.selectedChapterIds as ChapterId[])
      : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'],
    currentIndex: typeof data.currentIndex === 'number' ? data.currentIndex : 0,
    totalCards: typeof data.totalCards === 'number' ? data.totalCards : 50,
    hostAnsweredCount: typeof data.hostAnsweredCount === 'number' ? data.hostAnsweredCount : 0,
    guestAnsweredCount: typeof data.guestAnsweredCount === 'number' ? data.guestAnsweredCount : 0,
    currentCardHostDone: Boolean(data.currentCardHostDone),
    currentCardGuestDone: Boolean(data.currentCardGuestDone),
    revealedCardIds: Array.isArray(data.revealedCardIds) ? data.revealedCardIds.map(String) : [],
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

export async function createCloudRoom(params: {
  uid: string;
  hostName: string;
  selectedChapterIds: ChapterId[];
}): Promise<CloudRoom> {
  const safeName = sanitizeDisplayName(params.hostName, 'Partenaire 1');
  const deck = buildDeckFromChapters(params.selectedChapterIds);
  const selectedChapters =
    params.selectedChapterIds.length > 0 ? params.selectedChapterIds : (['ch1', 'ch2', 'ch3', 'ch4', 'ch5'] as ChapterId[]);

  // Try up to 5 random codes to guarantee uniqueness.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const path = `rooms/${code}`;
    try {
      const ref = doc(db, 'rooms', code);
      await setDoc(ref, {
        code,
        hostUid: params.uid,
        hostName: safeName,
        guestUid: null,
        guestName: null,
        participantUids: [params.uid],
        status: 'waiting',
        selectedChapterIds: selectedChapters,
        currentIndex: 0,
        totalCards: deck.length,
        hostAnsweredCount: 0,
        guestAnsweredCount: 0,
        currentCardHostDone: false,
        currentCardGuestDone: false,
        revealedCardIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      return {
        code,
        hostUid: params.uid,
        hostName: safeName,
        guestUid: null,
        guestName: null,
        participantUids: [params.uid],
        status: 'waiting',
        selectedChapterIds: selectedChapters,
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
    } catch (error) {
      if (attempt === 4) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  }
  throw new Error('Impossible de créer une partie unique. Réessayez.');
}

export async function getCloudRoom(rawCode: string): Promise<CloudRoom | null> {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) {
    throw new Error('Le code de partie doit contenir exactement 6 lettres ou chiffres.');
  }
  const path = `rooms/${code}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', code));
    if (!snap.exists()) return null;
    return mapRoomDoc(code, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinCloudRoom(params: {
  rawCode: string;
  uid: string;
  guestName: string;
}): Promise<CloudRoom> {
  const code = normalizeRoomCode(params.rawCode);
  if (!isValidRoomCode(code)) {
    throw new Error('Entre un code de partie valide (6 caractères).');
  }
  const room = await getCloudRoom(code);
  if (!room) {
    throw new Error('Aucune partie trouvée avec ce code.');
  }
  if (room.hostUid === params.uid || room.guestUid === params.uid) {
    return room;
  }
  if (room.guestUid !== null) {
    throw new Error('Cette partie est déjà verrouillée à deux participants.');
  }
  if (room.status !== 'waiting') {
    throw new Error('Cette partie a déjà commencé et ne peut plus être rejointe.');
  }

  const safeName = sanitizeDisplayName(params.guestName, 'Partenaire 2');
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(db, 'rooms', code), {
      guestUid: params.uid,
      guestName: safeName,
      participantUids: [room.hostUid, params.uid],
      updatedAt: serverTimestamp(),
    });
    return {
      ...room,
      guestUid: params.uid,
      guestName: safeName,
      participantUids: [room.hostUid, params.uid],
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWaitingRoomChapters(
  code: string,
  selectedChapterIds: ChapterId[],
): Promise<void> {
  const deck = buildDeckFromChapters(selectedChapterIds);
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(db, 'rooms', code), {
      selectedChapterIds,
      totalCards: deck.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startCloudRoom(
  code: string,
  selectedChapterIds: ChapterId[],
): Promise<void> {
  const deck = buildDeckFromChapters(selectedChapterIds);
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(db, 'rooms', code), {
      status: 'playing',
      selectedChapterIds,
      totalCards: deck.length,
      currentIndex: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitCloudCardAnswer(params: {
  room: CloudRoom;
  role: PartnerRole;
  uid: string;
  cardId: string;
  rawText: string;
  passed: boolean;
  isNewSubmission: boolean;
}): Promise<void> {
  const validated = validateAnswerInput(params.rawText, params.passed);
  if (!validated.ok) {
    throw new Error(validated.reason);
  }

  const { room, role, uid, cardId, passed, isNewSubmission } = params;
  const subId = makeSubmissionId(cardId, role);
  const subRef = doc(db, 'rooms', room.code, 'submissions', subId);
  const roomRef = doc(db, 'rooms', room.code);

  const partnerAlreadyDone = role === 'host' ? room.currentCardGuestDone : room.currentCardHostDone;
  const alreadyRevealed = room.revealedCardIds.includes(cardId);
  const nextRevealed =
    partnerAlreadyDone && !alreadyRevealed
      ? [...room.revealedCardIds, cardId]
      : room.revealedCardIds;

  const path = `rooms/${room.code}/submissions/${subId}`;
  try {
    if (isNewSubmission) {
      const batch = writeBatch(db);
      batch.set(subRef, {
        roomCode: room.code,
        cardId,
        role,
        authorUid: uid,
        text: validated.text,
        passed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (role === 'host') {
        batch.update(roomRef, {
          currentCardHostDone: true,
          hostAnsweredCount: Math.min(50, room.hostAnsweredCount + 1),
          revealedCardIds: nextRevealed,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(roomRef, {
          currentCardGuestDone: true,
          guestAnsweredCount: Math.min(50, room.guestAnsweredCount + 1),
          revealedCardIds: nextRevealed,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await updateDoc(subRef, {
        text: validated.text,
        passed,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function navigateCloudCard(params: {
  roomCode: string;
  targetIndex: number;
  targetCardId: string;
  hasHostSub: boolean;
  hasGuestSub: boolean;
}): Promise<void> {
  const path = `rooms/${params.roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', params.roomCode), {
      currentIndex: params.targetIndex,
      currentCardHostDone: params.hasHostSub,
      currentCardGuestDone: params.hasGuestSub,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setCloudRoomStatus(
  roomCode: string,
  status: 'playing' | 'paused' | 'finished',
): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listMyCloudRooms(uid: string): Promise<CloudRoom[]> {
  const path = 'rooms';
  try {
    const q = query(
      collection(db, path),
      where('participantUids', 'array-contains', uid),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapRoomDoc(d.id, d.data()))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMySubmissions(
  roomCode: string,
  uid: string,
): Promise<Record<string, PartnerSubmission>> {
  const path = `rooms/${roomCode}/submissions`;
  try {
    const q = query(
      collection(db, 'rooms', roomCode, 'submissions'),
      where('authorUid', '==', uid),
      limit(60),
    );
    const snap = await getDocs(q);
    const out: Record<string, PartnerSubmission> = {};
    for (const d of snap.docs) {
      const data = d.data();
      out[d.id] = {
        cardId: String(data.cardId),
        role: data.role as PartnerRole,
        authorUid: String(data.authorUid),
        text: String(data.text || ''),
        passed: Boolean(data.passed),
        updatedAtMs: parseTimestampMs(data.updatedAt),
      };
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadPartnerSubmissionForCard(
  roomCode: string,
  cardId: string,
  partnerRole: PartnerRole,
): Promise<PartnerSubmission | null> {
  const subId = makeSubmissionId(cardId, partnerRole);
  const path = `rooms/${roomCode}/submissions/${subId}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', roomCode, 'submissions', subId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      cardId: String(data.cardId),
      role: data.role as PartnerRole,
      authorUid: String(data.authorUid),
      text: String(data.text || ''),
      passed: Boolean(data.passed),
      updatedAtMs: parseTimestampMs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getMissionNote(roomCode: string): Promise<MissionNoteData | null> {
  const path = `rooms/${roomCode}/notes/mission`;
  try {
    const snap = await getDoc(doc(db, 'rooms', roomCode, 'notes', 'mission'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      roomCode: String(data.roomCode || roomCode),
      text: String(data.text || ''),
      authorUid: String(data.authorUid || ''),
      authorName: String(data.authorName || ''),
      updatedAtMs: parseTimestampMs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMissionNote(params: {
  roomCode: string;
  text: string;
  authorUid: string;
  authorName: string;
  exists: boolean;
}): Promise<MissionNoteData> {
  const validated = validateMissionInput(params.text);
  if (!validated.ok) {
    throw new Error(validated.reason);
  }
  const safeName = sanitizeDisplayName(params.authorName, 'Partenaire');
  const path = `rooms/${params.roomCode}/notes/mission`;
  const ref = doc(db, 'rooms', params.roomCode, 'notes', 'mission');
  try {
    if (params.exists) {
      await updateDoc(ref, {
        text: validated.text,
        authorUid: params.authorUid,
        authorName: safeName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        roomCode: params.roomCode,
        text: validated.text,
        authorUid: params.authorUid,
        authorName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      roomCode: params.roomCode,
      text: validated.text,
      authorUid: params.authorUid,
      authorName: safeName,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudRoom(roomCode: string): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await deleteDoc(doc(db, 'rooms', roomCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
