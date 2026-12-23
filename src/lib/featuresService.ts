import {
  addDoc,
  collection,
  collectionGroup,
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
} from 'firebase/firestore';
import { type CoupleCalendarEvent, type CalendarCategory } from '../game/calendar';
import { createDefaultLoyaltyState, type LoyaltyState } from '../game/loyalty';
import { type CoupleProfile } from '../game/personalize';
import { parseTimestampMs, sanitizeDisplayName, type PartnerRole } from '../game/rules';
import {
  encryptContactPayload,
  generateSalt,
  hashAdminPasscode,
  verifyAdminPasscode,
} from './crypto';
import {
  db,
  FIRESTORE_PUBLIC_BATCH_GET_URL,
  FIRESTORE_PUBLIC_DOC_NAME,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { mapRoomDoc, type CloudRoom } from './roomsService';
import { DEFAULT_FESTIVE_END_DATE, DEFAULT_FESTIVE_MESSAGE, type FestiveIntensity } from './festive';
import { scopedKey } from './storageScope';

export const ADMIN_EMAIL = 'lgfdeveloppeur@gmail.com';

export interface ChatMessage {
  id: string;
  roomCode: string;
  authorUid: string;
  authorName: string;
  role: PartnerRole;
  kind: 'text' | 'photo';
  text: string;
  photoDataUrl: string;
  createdAtMs: number;
}

export type WhatsAppStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface WhatsAppRequest {
  id: string;
  roomCode: string;
  requesterUid: string;
  requesterName: string;
  ciphertext: string;
  iv: string;
  salt: string;
  status: WhatsAppStatus;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PublicAppConfig {
  maintenanceMode: boolean;
  announcement: string;
  loyaltyMultiplier: number;
  chatEnabled: boolean;
  photosEnabled: boolean;
  videoEnabled: boolean;
  whatsappEnabled: boolean;
  boardGamesEnabled?: boolean;
  locationEnabled?: boolean;
  // Festive / holiday animation (auto-expires Jan 5)
  festiveEnabled?: boolean;
  festiveEndDate?: string;
  festiveIntensity?: FestiveIntensity;
  festiveMessage?: string;
  // Encrypted live bandwidth ticker
  tickerEnabled?: boolean;
  tickerLabel?: string;
  // Modules & new 100 Questions & Défis track
  couple100Enabled?: boolean;
  capsuleEnabled?: boolean;
  repairEnabled?: boolean;
  privacyEnabled?: boolean;
  customCardsEnabled?: boolean;
}

export const DEFAULT_PUBLIC_CONFIG: PublicAppConfig = {
  maintenanceMode: false,
  announcement: '',
  loyaltyMultiplier: 1,
  chatEnabled: true,
  photosEnabled: true,
  videoEnabled: true,
  whatsappEnabled: true,
  boardGamesEnabled: true,
  locationEnabled: true,
  festiveEnabled: true,
  festiveEndDate: DEFAULT_FESTIVE_END_DATE,
  festiveIntensity: 'doux',
  festiveMessage: DEFAULT_FESTIVE_MESSAGE,
  tickerEnabled: true,
  tickerLabel: 'Bande passante cryptée',
  couple100Enabled: true,
  capsuleEnabled: true,
  repairEnabled: true,
  privacyEnabled: true,
  customCardsEnabled: true,
};

export interface PersonalPreferences {
  profile: CoupleProfile;
  includeChildrenPrompts: boolean;
  readerGender: 'f' | 'm' | 'n';
}

const PREFS_KEY = 'rn_personal_prefs_v1';
const LOYALTY_KEY = 'rn_loyalty_state_v1';
const CALENDAR_KEY = 'rn_calendar_events_v1';
const PUBLIC_CFG_KEY = 'rn_public_cfg_cache_v1';
const LOCAL_CHAT_KEY_PREFIX = 'rn_local_chat_';
const LOCAL_WA_KEY_PREFIX = 'rn_local_wa_';

// ---------- Personalization Preferences (Offline + Instant, Scoped) ----------
export function loadPersonalPrefs(): PersonalPreferences {
  try {
    const raw = localStorage.getItem(scopedKey(PREFS_KEY));
    if (raw) {
      const p = JSON.parse(raw);
      return {
        profile: ['mf', 'ff', 'mm', 'inclusive'].includes(p.profile) ? p.profile : 'inclusive',
        includeChildrenPrompts: typeof p.includeChildrenPrompts === 'boolean' ? p.includeChildrenPrompts : false,
        readerGender: ['f', 'm', 'n'].includes(p.readerGender) ? p.readerGender : 'n',
      };
    }
  } catch {
    // ignore
  }
  return { profile: 'inclusive', includeChildrenPrompts: false, readerGender: 'n' };
}

export function savePersonalPrefs(prefs: PersonalPreferences): void {
  try {
    localStorage.setItem(scopedKey(PREFS_KEY), JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

// ---------- Loyalty Points (Local + Cloud Sync, Scoped) ----------
export function loadLocalLoyalty(): LoyaltyState {
  try {
    const raw = localStorage.getItem(scopedKey(LOYALTY_KEY));
    if (!raw) return createDefaultLoyaltyState();
    return { ...createDefaultLoyaltyState(), ...JSON.parse(raw) };
  } catch {
    return createDefaultLoyaltyState();
  }
}

export function saveLocalLoyalty(state: LoyaltyState): void {
  try {
    localStorage.setItem(scopedKey(LOYALTY_KEY), JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function loadCloudLoyalty(uid: string): Promise<LoyaltyState> {
  const path = `users/${uid}/meta/loyalty`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'meta', 'loyalty'));
    if (!snap.exists()) return loadLocalLoyalty();
    const d = snap.data();
    return {
      points: typeof d.points === 'number' ? d.points : 0,
      streakDays: typeof d.streakDays === 'number' ? d.streakDays : 0,
      lastActiveDate: d.lastActiveDate ? String(d.lastActiveDate) : null,
      completedRituals: typeof d.completedRituals === 'number' ? d.completedRituals : 0,
      revealedCardsTotal: typeof d.revealedCardsTotal === 'number' ? d.revealedCardsTotal : 0,
      breathingSessions: typeof d.breathingSessions === 'number' ? d.breathingSessions : 0,
      missionsSaved: typeof d.missionsSaved === 'number' ? d.missionsSaved : 0,
      redeemedRewardIds: Array.isArray(d.redeemedRewardIds) ? d.redeemedRewardIds.map(String) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudLoyalty(uid: string, state: LoyaltyState): Promise<void> {
  saveLocalLoyalty(state);
  const path = `users/${uid}/meta/loyalty`;
  try {
    await setDoc(doc(db, 'users', uid, 'meta', 'loyalty'), {
      ownerUid: uid,
      points: Math.max(0, Math.min(1000000, Math.round(state.points))),
      streakDays: Math.max(0, Math.round(state.streakDays)),
      lastActiveDate: state.lastActiveDate,
      completedRituals: Math.max(0, Math.round(state.completedRituals)),
      revealedCardsTotal: Math.max(0, Math.round(state.revealedCardsTotal)),
      breathingSessions: Math.max(0, Math.round(state.breathingSessions)),
      missionsSaved: Math.max(0, Math.round(state.missionsSaved)),
      redeemedRewardIds: state.redeemedRewardIds.slice(-100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Calendar Events (Local + Cloud Sync, Scoped) ----------
export function loadLocalCalendar(): CoupleCalendarEvent[] {
  try {
    const raw = localStorage.getItem(scopedKey(CALENDAR_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCalendar(events: CoupleCalendarEvent[]): void {
  try {
    localStorage.setItem(scopedKey(CALENDAR_KEY), JSON.stringify(events.slice(0, 100)));
  } catch {
    // ignore
  }
}

export async function loadCloudCalendar(uid: string): Promise<CoupleCalendarEvent[]> {
  const path = `users/${uid}/events`;
  try {
    const q = query(collection(db, 'users', uid, 'events'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        date: String(data.date || ''),
        time: String(data.time || '20:00'),
        category: (data.category as CalendarCategory) || 'dialogue',
        note: String(data.note || ''),
        reminderMinutes: typeof data.reminderMinutes === 'number' ? data.reminderMinutes : 15,
        completed: Boolean(data.completed),
        createdAtMs: parseTimestampMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudCalendarEvent(
  uid: string,
  event: CoupleCalendarEvent,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}/events/${event.id}`;
  try {
    const ref = doc(db, 'users', uid, 'events', event.id);
    if (isNew) {
      await setDoc(ref, {
        ownerUid: uid,
        title: event.title.trim().slice(0, 80),
        date: event.date,
        time: event.time,
        category: event.category,
        note: event.note.trim().slice(0, 300),
        reminderMinutes: Math.max(0, Math.min(1440, Math.round(event.reminderMinutes))),
        completed: event.completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: event.title.trim().slice(0, 80),
        date: event.date,
        time: event.time,
        category: event.category,
        note: event.note.trim().slice(0, 300),
        reminderMinutes: Math.max(0, Math.min(1440, Math.round(event.reminderMinutes))),
        completed: event.completed,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudCalendarEvent(uid: string, eventId: string): Promise<void> {
  const path = `users/${uid}/events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Chat & Photos (Cloud + Local Duo) ----------
export function loadLocalChat(roomCode: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_CHAT_KEY_PREFIX + roomCode);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalChat(roomCode: string, messages: ChatMessage[]): void {
  try {
    localStorage.setItem(LOCAL_CHAT_KEY_PREFIX + roomCode, JSON.stringify(messages.slice(-60)));
  } catch {
    // ignore storage full if large photos
  }
}

export async function sendCloudChatMessage(params: {
  roomCode: string;
  uid: string;
  authorName: string;
  role: PartnerRole;
  kind: 'text' | 'photo';
  text: string;
  photoDataUrl: string;
}): Promise<void> {
  const path = `rooms/${params.roomCode}/messages`;
  try {
    await addDoc(collection(db, 'rooms', params.roomCode, 'messages'), {
      roomCode: params.roomCode,
      authorUid: params.uid,
      authorName: sanitizeDisplayName(params.authorName, 'Partenaire'),
      role: params.role,
      kind: params.kind,
      text: params.text.trim().slice(0, 800),
      photoDataUrl: params.kind === 'photo' ? params.photoDataUrl : '',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function buildMessagesQuery(roomCode: string) {
  return query(
    collection(db, 'rooms', roomCode, 'messages'),
    where('roomCode', '==', roomCode),
    limit(80),
  );
}

// ---------- Encrypted WhatsApp Exchange Requests ----------
export function loadLocalWhatsAppRequests(roomCode: string): WhatsAppRequest[] {
  try {
    const raw = localStorage.getItem(LOCAL_WA_KEY_PREFIX + roomCode);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalWhatsAppRequests(roomCode: string, reqs: WhatsAppRequest[]): void {
  try {
    localStorage.setItem(LOCAL_WA_KEY_PREFIX + roomCode, JSON.stringify(reqs.slice(-20)));
  } catch {
    // ignore
  }
}

export async function createEncryptedWhatsAppRequest(params: {
  roomCode: string;
  uid: string;
  requesterName: string;
  phoneNumber: string;
  isCloud: boolean;
}): Promise<WhatsAppRequest> {
  const encrypted = await encryptContactPayload(params.phoneNumber, params.roomCode);
  const reqId = `wa_${Date.now()}`;
  const now = Date.now();
  const baseReq: WhatsAppRequest = {
    id: reqId,
    roomCode: params.roomCode,
    requesterUid: params.uid,
    requesterName: sanitizeDisplayName(params.requesterName, 'Partenaire'),
    ciphertext: encrypted.ciphertext,
    iv: encrypted.iv,
    salt: encrypted.salt,
    status: 'pending',
    adminNote: '',
    createdAtMs: now,
    updatedAtMs: now,
  };

  if (!params.isCloud) {
    const next = [...loadLocalWhatsAppRequests(params.roomCode), baseReq];
    saveLocalWhatsAppRequests(params.roomCode, next);
    return baseReq;
  }

  const path = `rooms/${params.roomCode}/whatsappRequests/${reqId}`;
  try {
    await setDoc(doc(db, 'rooms', params.roomCode, 'whatsappRequests', reqId), {
      roomCode: baseReq.roomCode,
      requesterUid: baseReq.requesterUid,
      requesterName: baseReq.requesterName,
      ciphertext: baseReq.ciphertext,
      iv: baseReq.iv,
      salt: baseReq.salt,
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return baseReq;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadRoomWhatsAppRequests(roomCode: string): Promise<WhatsAppRequest[]> {
  const path = `rooms/${roomCode}/whatsappRequests`;
  try {
    const q = query(
      collection(db, 'rooms', roomCode, 'whatsappRequests'),
      where('roomCode', '==', roomCode),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapWhatsAppDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapWhatsAppDoc(id: string, data: Record<string, unknown>): WhatsAppRequest {
  return {
    id,
    roomCode: String(data.roomCode || ''),
    requesterUid: String(data.requesterUid || ''),
    requesterName: String(data.requesterName || 'Partenaire'),
    ciphertext: String(data.ciphertext || ''),
    iv: String(data.iv || ''),
    salt: String(data.salt || ''),
    status: (data.status as WhatsAppStatus) || 'pending',
    adminNote: String(data.adminNote || ''),
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

// ---------- Public Config (Maintenance & Feature Flags) ----------
export function loadCachedPublicConfig(): PublicAppConfig {
  try {
    const raw = localStorage.getItem(PUBLIC_CFG_KEY);
    if (!raw) return DEFAULT_PUBLIC_CONFIG;
    return { ...DEFAULT_PUBLIC_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PUBLIC_CONFIG;
  }
}

type FirestoreRestField = {
  booleanValue?: boolean;
  stringValue?: string;
  integerValue?: string | number;
  doubleValue?: number;
};

export async function fetchPublicConfig(): Promise<PublicAppConfig> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return loadCachedPublicConfig();
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(FIRESTORE_PUBLIC_BATCH_GET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents: [FIRESTORE_PUBLIC_DOC_NAME] }),
      signal: controller.signal,
    });
    if (!res.ok) return loadCachedPublicConfig();
    const json = (await res.json()) as Array<{
      found?: { fields?: Record<string, FirestoreRestField> };
      missing?: string;
    }>;
    const f = Array.isArray(json) ? json[0]?.found?.fields : undefined;
    if (!f) return loadCachedPublicConfig();

    const rawMult =
      typeof f.loyaltyMultiplier?.doubleValue === 'number'
        ? f.loyaltyMultiplier.doubleValue
        : f.loyaltyMultiplier?.integerValue !== undefined
          ? Number(f.loyaltyMultiplier.integerValue)
          : 1;

    const rawIntensity = f.festiveIntensity?.stringValue;
    const cfg: PublicAppConfig = {
      ...DEFAULT_PUBLIC_CONFIG,
      maintenanceMode: Boolean(f.maintenanceMode?.booleanValue),
      announcement: String(f.announcement?.stringValue || ''),
      loyaltyMultiplier: Number.isFinite(rawMult) ? Math.max(1, Math.min(5, rawMult)) : 1,
      chatEnabled: f.chatEnabled?.booleanValue !== false,
      photosEnabled: f.photosEnabled?.booleanValue !== false,
      videoEnabled: f.videoEnabled?.booleanValue !== false,
      whatsappEnabled: f.whatsappEnabled?.booleanValue !== false,
      boardGamesEnabled: f.boardGamesEnabled?.booleanValue !== false,
      locationEnabled: f.locationEnabled?.booleanValue !== false,
      festiveEnabled: f.festiveEnabled?.booleanValue !== false,
      festiveEndDate: f.festiveEndDate?.stringValue || DEFAULT_FESTIVE_END_DATE,
      festiveIntensity: rawIntensity === 'enchante' ? 'enchante' : 'doux',
      festiveMessage: f.festiveMessage?.stringValue ?? DEFAULT_FESTIVE_MESSAGE,
      tickerEnabled: f.tickerEnabled?.booleanValue !== false,
      tickerLabel: f.tickerLabel?.stringValue || 'Bande passante cryptée',
      couple100Enabled: f.couple100Enabled?.booleanValue !== false,
      capsuleEnabled: f.capsuleEnabled?.booleanValue !== false,
      repairEnabled: f.repairEnabled?.booleanValue !== false,
      privacyEnabled: f.privacyEnabled?.booleanValue !== false,
      customCardsEnabled: f.customCardsEnabled?.booleanValue !== false,
    };
    localStorage.setItem(PUBLIC_CFG_KEY, JSON.stringify(cfg));
    return cfg;
  } catch {
    return loadCachedPublicConfig();
  } finally {
    window.clearTimeout(timer);
  }
}

export function cachePublicConfig(cfg: PublicAppConfig): void {
  try {
    localStorage.setItem(PUBLIC_CFG_KEY, JSON.stringify({ ...DEFAULT_PUBLIC_CONFIG, ...cfg }));
  } catch {
    // ignore
  }
}

export async function savePublicConfig(cfg: PublicAppConfig): Promise<void> {
  cachePublicConfig(cfg);
  const path = 'adminConfig/public';
  try {
    await setDoc(doc(db, 'adminConfig', 'public'), {
      maintenanceMode: cfg.maintenanceMode,
      announcement: cfg.announcement.trim().slice(0, 240),
      loyaltyMultiplier: Math.max(1, Math.min(5, Number(cfg.loyaltyMultiplier) || 1)),
      chatEnabled: cfg.chatEnabled,
      photosEnabled: cfg.photosEnabled,
      videoEnabled: cfg.videoEnabled,
      whatsappEnabled: cfg.whatsappEnabled,
      boardGamesEnabled: cfg.boardGamesEnabled !== false,
      locationEnabled: cfg.locationEnabled !== false,
      festiveEnabled: cfg.festiveEnabled !== false,
      festiveEndDate: cfg.festiveEndDate || DEFAULT_FESTIVE_END_DATE,
      festiveIntensity: cfg.festiveIntensity === 'enchante' ? 'enchante' : 'doux',
      festiveMessage: (cfg.festiveMessage ?? DEFAULT_FESTIVE_MESSAGE).trim().slice(0, 180),
      tickerEnabled: cfg.tickerEnabled !== false,
      tickerLabel: (cfg.tickerLabel || 'Bande passante cryptée').trim().slice(0, 60),
      couple100Enabled: cfg.couple100Enabled !== false,
      capsuleEnabled: cfg.capsuleEnabled !== false,
      repairEnabled: cfg.repairEnabled !== false,
      privacyEnabled: cfg.privacyEnabled !== false,
      customCardsEnabled: cfg.customCardsEnabled !== false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Admin Passcode Secret (Salted SHA-256, Never Hardcoded) ----------
export async function checkAdminSecretExists(): Promise<boolean> {
  const path = 'adminConfig/secret';
  try {
    const snap = await getDoc(doc(db, 'adminConfig', 'secret'));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function setAdminPasscode(newPasscode: string): Promise<void> {
  const trimmed = newPasscode.trim();
  if (trimmed.length < 6) {
    throw new Error('Le code unique administrateur doit contenir au moins 6 caractères.');
  }
  const salt = await generateSalt(16);
  const hash = await hashAdminPasscode(trimmed, salt);
  const path = 'adminConfig/secret';
  try {
    await setDoc(doc(db, 'adminConfig', 'secret'), {
      passcodeHash: hash,
      passcodeSalt: salt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function verifyStoredAdminPasscode(candidate: string): Promise<boolean> {
  const path = 'adminConfig/secret';
  try {
    const snap = await getDoc(doc(db, 'adminConfig', 'secret'));
    if (!snap.exists()) return false;
    const d = snap.data();
    return verifyAdminPasscode(candidate, String(d.passcodeSalt || ''), String(d.passcodeHash || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------- Admin Operations (Monitoring, Support, WhatsApp Approval) ----------
export async function adminListAllRooms(): Promise<CloudRoom[]> {
  const path = 'rooms';
  try {
    const snap = await getDocs(query(collection(db, 'rooms'), limit(50)));
    return snap.docs.map((d) => mapRoomDoc(d.id, d.data())).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListAllWhatsAppRequests(): Promise<WhatsAppRequest[]> {
  const path = 'whatsappRequests';
  try {
    const snap = await getDocs(query(collectionGroup(db, 'whatsappRequests'), limit(50)));
    return snap.docs.map((d) => mapWhatsAppDoc(d.id, d.data())).sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateWhatsAppStatus(params: {
  roomCode: string;
  reqId: string;
  status: WhatsAppStatus;
  adminNote: string;
}): Promise<void> {
  const path = `rooms/${params.roomCode}/whatsappRequests/${params.reqId}`;
  try {
    await updateDoc(doc(db, 'rooms', params.roomCode, 'whatsappRequests', params.reqId), {
      status: params.status,
      adminNote: params.adminNote.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateRoomStatus(
  roomCode: string,
  status: 'waiting' | 'playing' | 'paused' | 'finished',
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

// ---------- Hardened Pro/Admin Lockout & Audit Log ----------
const ADMIN_LOCK_STATE_KEY = 'rn_admin_lockout_v1';
const ADMIN_AUDIT_LOG_KEY = 'rn_admin_audit_log_v1';

export interface AdminLockState {
  failedAttempts: number;
  lockedUntilMs: number;
}

export interface AdminAuditEntry {
  id: string;
  ts: number;
  actor: string;
  action: string;
}

export function loadAdminLockState(): AdminLockState {
  try {
    const raw = localStorage.getItem(ADMIN_LOCK_STATE_KEY);
    if (!raw) return { failedAttempts: 0, lockedUntilMs: 0 };
    const p = JSON.parse(raw);
    return {
      failedAttempts: Number(p.failedAttempts) || 0,
      lockedUntilMs: Number(p.lockedUntilMs) || 0,
    };
  } catch {
    return { failedAttempts: 0, lockedUntilMs: 0 };
  }
}

export function recordAdminFailedAttempt(): AdminLockState {
  const prev = loadAdminLockState();
  const nextAttempts = prev.failedAttempts + 1;
  let lockedUntilMs = prev.lockedUntilMs;
  if (nextAttempts >= 5) {
    // Exponential cooldown: 5 min, 15 min, 30 min...
    const multiplier = Math.min(6, Math.pow(2, nextAttempts - 5));
    lockedUntilMs = Date.now() + 5 * 60 * 1000 * multiplier;
  }
  const next: AdminLockState = { failedAttempts: nextAttempts, lockedUntilMs };
  try {
    localStorage.setItem(ADMIN_LOCK_STATE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function resetAdminLockState(): void {
  try {
    localStorage.removeItem(ADMIN_LOCK_STATE_KEY);
  } catch {
    // ignore
  }
}

export function loadAdminAuditLog(): AdminAuditEntry[] {
  try {
    const raw = localStorage.getItem(ADMIN_AUDIT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAdminAuditLog(actor: string, action: string): AdminAuditEntry[] {
  const entry: AdminAuditEntry = {
    id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    actor: actor.slice(0, 60),
    action: action.slice(0, 160),
  };
  const next = [entry, ...loadAdminAuditLog()].slice(0, 40);
  try {
    localStorage.setItem(ADMIN_AUDIT_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

