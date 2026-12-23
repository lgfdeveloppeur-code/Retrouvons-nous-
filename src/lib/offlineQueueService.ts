// Strict offline answer queue: ONLY allowed for already-started or paused multiplayer games.
const OFFLINE_QUEUE_KEY = 'rn_offline_answer_queue_v1';

export interface QueuedOfflineAnswer {
  id: string;
  roomCode: string;
  cardId: string;
  text: string;
  passed: boolean;
  savedAtMs: number;
  roomStatusAtSave: 'playing' | 'paused';
}

export function loadOfflineQueue(): QueuedOfflineAnswer[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: QueuedOfflineAnswer[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage limits
  }
}

export function enqueueOfflineAnswer(params: {
  roomCode: string;
  cardId: string;
  text: string;
  passed: boolean;
  roomStatus: 'waiting' | 'playing' | 'paused' | 'finished';
}): QueuedOfflineAnswer {
  if (params.roomStatus !== 'playing' && params.roomStatus !== 'paused') {
    throw new Error('L’enregistrement hors ligne est réservé aux parties déjà commencées ou en pause.');
  }
  const queue = loadOfflineQueue();
  const filtered = queue.filter((q) => !(q.roomCode === params.roomCode && q.cardId === params.cardId));
  const entry: QueuedOfflineAnswer = {
    id: `${params.roomCode}_${params.cardId}_${Date.now()}`,
    roomCode: params.roomCode,
    cardId: params.cardId,
    text: params.passed ? '' : params.text.trim().slice(0, 1200),
    passed: params.passed,
    savedAtMs: Date.now(),
    roomStatusAtSave: params.roomStatus,
  };
  saveOfflineQueue([entry, ...filtered].slice(0, 60));
  return entry;
}

export function removeOfflineAnswer(id: string): void {
  saveOfflineQueue(loadOfflineQueue().filter((q) => q.id !== id));
}

export function getQueuedAnswersForRoom(roomCode: string): QueuedOfflineAnswer[] {
  return loadOfflineQueue().filter((q) => q.roomCode === roomCode);
}
