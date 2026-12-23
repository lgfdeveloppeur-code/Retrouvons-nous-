import {
  DEFAULT_SEASONAL_PACKS,
  type CardBackStyle,
  type CoupleMemory,
  type CustomCardDraft,
  type RepairEntry,
  type SeasonalPack,
} from '../game/studio';
import { generateSalt, hashAdminPasscode, verifyAdminPasscode } from './crypto';
import { scopedKey } from './storageScope';

const MEMORIES_KEY = 'rn_memories_v1';
const REPAIRS_KEY = 'rn_repairs_v1';
const CAPSULE_ANSWERS_KEY = 'rn_daily_capsule_answers_v1';
const STUDIO_META_KEY = 'rn_studio_meta_v1';
const CUSTOM_CARDS_KEY = 'rn_custom_cards_v1';
const SEASONAL_PACKS_KEY = 'rn_seasonal_packs_v1';
const CARD_HEALTH_KEY = 'rn_card_health_v1';
const PRIVACY_PIN_KEY = 'rn_privacy_pin_v1';

export interface StudioMetaState {
  selectedCardBackId: CardBackStyle['id'];
  jokerUsedMonth: string | null;
}

export interface DailyCapsuleAnswer {
  capsuleId: string;
  dateIso: string;
  prompt: string;
  answer: string;
  answeredAtMs: number;
}

export interface CardHealthEntry {
  cardId: string;
  prompt: string;
  chapterTitle: string;
  reveals: number;
  skips: number;
  positiveReactions: number;
  deepDiveReactions: number;
  updatedAtMs: number;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota issues.
  }
}

// ---------- Couple Memories ----------
export function loadCoupleMemories(): CoupleMemory[] {
  const list = safeReadJson<CoupleMemory[]>(scopedKey(MEMORIES_KEY), []);
  return Array.isArray(list) ? list : [];
}

export function saveCoupleMemory(memory: CoupleMemory): CoupleMemory[] {
  const existing = loadCoupleMemories().filter((m) => m.cardId !== memory.cardId);
  const next = [memory, ...existing].slice(0, 120);
  safeWriteJson(scopedKey(MEMORIES_KEY), next);
  return next;
}

export function deleteCoupleMemory(id: string): CoupleMemory[] {
  const next = loadCoupleMemories().filter((m) => m.id !== id);
  safeWriteJson(scopedKey(MEMORIES_KEY), next);
  return next;
}

// ---------- Repair Mode Journal ----------
export function loadRepairEntries(): RepairEntry[] {
  const list = safeReadJson<RepairEntry[]>(scopedKey(REPAIRS_KEY), []);
  return Array.isArray(list) ? list : [];
}

export function saveRepairEntry(entry: RepairEntry): RepairEntry[] {
  const next = [entry, ...loadRepairEntries()].slice(0, 50);
  safeWriteJson(scopedKey(REPAIRS_KEY), next);
  return next;
}

// ---------- Daily Capsule ----------
export function loadCapsuleAnswers(): DailyCapsuleAnswer[] {
  const list = safeReadJson<DailyCapsuleAnswer[]>(scopedKey(CAPSULE_ANSWERS_KEY), []);
  return Array.isArray(list) ? list : [];
}

export function saveCapsuleAnswer(entry: DailyCapsuleAnswer): DailyCapsuleAnswer[] {
  const filtered = loadCapsuleAnswers().filter((a) => a.dateIso !== entry.dateIso);
  const next = [entry, ...filtered].slice(0, 90);
  safeWriteJson(scopedKey(CAPSULE_ANSWERS_KEY), next);
  return next;
}

// ---------- Studio Meta (Card Back + Monthly Streak Joker) ----------
export function loadStudioMeta(): StudioMetaState {
  const raw = safeReadJson<Partial<StudioMetaState>>(scopedKey(STUDIO_META_KEY), {});
  return {
    selectedCardBackId:
      raw.selectedCardBackId && ['lin', 'bordeaux_or', 'sauge', 'velours'].includes(raw.selectedCardBackId)
        ? raw.selectedCardBackId
        : 'lin',
    jokerUsedMonth: typeof raw.jokerUsedMonth === 'string' ? raw.jokerUsedMonth : null,
  };
}

export function saveStudioMeta(next: StudioMetaState): void {
  safeWriteJson(scopedKey(STUDIO_META_KEY), next);
}

// ---------- Custom User Cards ----------
export function loadCustomCards(): CustomCardDraft[] {
  const list = safeReadJson<CustomCardDraft[]>(scopedKey(CUSTOM_CARDS_KEY), []);
  return Array.isArray(list) ? list : [];
}

export function addCustomCard(draft: Omit<CustomCardDraft, 'id' | 'createdAtMs'>): CustomCardDraft[] {
  const card: CustomCardDraft = {
    ...draft,
    id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    prompt: draft.prompt.trim().slice(0, 260),
    hint: draft.hint.trim().slice(0, 160),
    chapterTitle: draft.chapterTitle.trim().slice(0, 48) || 'Carte personnelle',
    createdBy: draft.createdBy.trim().slice(0, 40) || 'Vous',
    createdAtMs: Date.now(),
  };
  const next = [card, ...loadCustomCards()].slice(0, 24);
  safeWriteJson(scopedKey(CUSTOM_CARDS_KEY), next);
  return next;
}

export function deleteCustomCard(id: string): CustomCardDraft[] {
  const next = loadCustomCards().filter((c) => c.id !== id);
  safeWriteJson(scopedKey(CUSTOM_CARDS_KEY), next);
  return next;
}

// ---------- Seasonal Editable Packs (Pro Console) ----------
export function loadSeasonalPacks(): SeasonalPack[] {
  const stored = safeReadJson<SeasonalPack[] | null>(SEASONAL_PACKS_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) return DEFAULT_SEASONAL_PACKS;
  return stored;
}

export function saveSeasonalPacks(packs: SeasonalPack[]): void {
  safeWriteJson(SEASONAL_PACKS_KEY, packs.slice(0, 20));
}

// ---------- Card Health Analytics (Pro Console) ----------
export function loadCardHealthStats(): Record<string, CardHealthEntry> {
  const raw = safeReadJson<Record<string, CardHealthEntry>>(CARD_HEALTH_KEY, {});
  return raw && typeof raw === 'object' ? raw : {};
}

export function recordCardHealthEvent(params: {
  cardId: string;
  prompt: string;
  chapterTitle: string;
  event: 'reveal' | 'skip' | 'positive' | 'deep_dive';
}): Record<string, CardHealthEntry> {
  const map = loadCardHealthStats();
  const prev = map[params.cardId] || {
    cardId: params.cardId,
    prompt: params.prompt.slice(0, 140),
    chapterTitle: params.chapterTitle.slice(0, 60),
    reveals: 0,
    skips: 0,
    positiveReactions: 0,
    deepDiveReactions: 0,
    updatedAtMs: Date.now(),
  };
  const nextEntry: CardHealthEntry = {
    ...prev,
    prompt: params.prompt.slice(0, 140),
    chapterTitle: params.chapterTitle.slice(0, 60),
    reveals: prev.reveals + (params.event === 'reveal' ? 1 : 0),
    skips: prev.skips + (params.event === 'skip' ? 1 : 0),
    positiveReactions: prev.positiveReactions + (params.event === 'positive' ? 1 : 0),
    deepDiveReactions: prev.deepDiveReactions + (params.event === 'deep_dive' ? 1 : 0),
    updatedAtMs: Date.now(),
  };
  map[params.cardId] = nextEntry;
  safeWriteJson(CARD_HEALTH_KEY, map);
  return map;
}

export function resetCardHealthStats(): void {
  try {
    localStorage.removeItem(CARD_HEALTH_KEY);
  } catch {
    // ignore
  }
}

// ---------- Optional 4-digit Privacy PIN (salted SHA-256, local only) ----------
interface StoredPin {
  salt: string;
  hash: string;
}

export function hasPrivacyPin(): boolean {
  const raw = safeReadJson<StoredPin | null>(scopedKey(PRIVACY_PIN_KEY), null);
  return Boolean(raw?.salt && raw?.hash);
}

export async function setPrivacyPin(pin: string): Promise<void> {
  const clean = pin.replace(/\D/g, '');
  if (clean.length !== 4) {
    throw new Error('Le code PIN discret doit contenir exactement 4 chiffres.');
  }
  const salt = await generateSalt(12);
  const hash = await hashAdminPasscode(clean, salt);
  safeWriteJson(scopedKey(PRIVACY_PIN_KEY), { salt, hash });
}

export async function verifyPrivacyPin(pin: string): Promise<boolean> {
  const clean = pin.replace(/\D/g, '');
  const raw = safeReadJson<StoredPin | null>(scopedKey(PRIVACY_PIN_KEY), null);
  if (!raw?.salt || !raw?.hash) return true;
  return verifyAdminPasscode(clean, raw.salt, raw.hash);
}

export function clearPrivacyPin(): void {
  try {
    localStorage.removeItem(scopedKey(PRIVACY_PIN_KEY));
  } catch {
    // ignore
  }
}
