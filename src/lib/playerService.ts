import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  formatPseudo,
  generateOneTimeCode,
  generatePlayerId,
  isValidPlayerCode,
  isValidPseudo,
  normalizePlayerCode,
  normalizePseudoKey,
} from '../game/player';
import { parseTimestampMs } from '../game/rules';
import { generateSalt, hashAdminPasscode, verifyAdminPasscode } from './crypto';
import { auth, db } from './firebase';

export type PlayerStatus = 'active' | 'reset_pending';
export type ResetRequestStatus = 'pending' | 'resolved' | 'rejected';

export interface PlayerSpaceRecord {
  id: string;
  pseudo: string;
  pseudoKey: string;
  contactHint: string;
  codeHash: string;
  codeSalt: string;
  status: PlayerStatus;
  avatarDataUrl?: string | null;
  whatsappPhone?: string;
  email?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CodeResetRequest {
  id: string;
  playerId: string;
  pseudo: string;
  contactHint: string;
  message: string;
  status: ResetRequestStatus;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const PLAYERS_KEY = 'rn_player_spaces_v1';
const ACTIVE_PLAYER_KEY = 'rn_active_player_id_v1';
const RESET_REQS_KEY = 'rn_code_reset_requests_v1';

// ---------- Local Storage Helpers (Instant, Offline, No Google Needed) ----------
export function loadLocalPlayerSpaces(): PlayerSpaceRecord[] {
  try {
    const raw = localStorage.getItem(PLAYERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalPlayerSpaces(list: PlayerSpaceRecord[]): void {
  try {
    localStorage.setItem(PLAYERS_KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    // ignore storage errors
  }
}

export function loadActivePlayerId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PLAYER_KEY);
  } catch {
    return null;
  }
}

export function saveActivePlayerId(playerId: string | null): void {
  try {
    if (playerId) localStorage.setItem(ACTIVE_PLAYER_KEY, playerId);
    else localStorage.removeItem(ACTIVE_PLAYER_KEY);
  } catch {
    // ignore
  }
}

export function loadLocalResetRequests(): CodeResetRequest[] {
  try {
    const raw = localStorage.getItem(RESET_REQS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalResetRequests(list: CodeResetRequest[]): void {
  try {
    localStorage.setItem(RESET_REQS_KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    // ignore
  }
}

// ---------- Best-Effort Cloud Sync (Never Blocks or Fails Offline Players) ----------
async function syncPlayerToCloud(rec: PlayerSpaceRecord, isNew: boolean): Promise<void> {
  if (!auth.currentUser) return;
  try {
    const ref = doc(db, 'playerSpaces', rec.id);
    if (isNew) {
      await setDoc(ref, {
        playerId: rec.id,
        pseudo: rec.pseudo,
        pseudoKey: rec.pseudoKey,
        contactHint: rec.contactHint.slice(0, 120),
        codeHash: rec.codeHash,
        codeSalt: rec.codeSalt,
        status: rec.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        codeHash: rec.codeHash,
        codeSalt: rec.codeSalt,
        status: rec.status,
        contactHint: rec.contactHint.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Silently keep local player record functional if cloud rules restrict non-admin write
  }
}

async function syncResetRequestToCloud(req: CodeResetRequest): Promise<void> {
  try {
    await setDoc(doc(db, 'playerResetRequests', req.id), {
      reqId: req.id,
      playerId: req.playerId,
      pseudo: req.pseudo,
      contactHint: req.contactHint.slice(0, 120),
      message: req.message.slice(0, 400),
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Silently retain local request when offline or unauthenticated
  }
}

// ---------- Public Player Space Actions (Zero Google Login Required) ----------
export async function createPlayerSpace(params: {
  pseudo: string;
  contactHint?: string;
  customCode?: string;
}): Promise<{ record: PlayerSpaceRecord; plainCode: string }> {
  const pseudo = formatPseudo(params.pseudo);
  if (!isValidPseudo(pseudo)) {
    throw new Error('Choisissez un prénom ou pseudo d’au moins 2 caractères.');
  }

  const pseudoKey = normalizePseudoKey(pseudo);
  if (!pseudoKey) {
    throw new Error('Utilisez des lettres ou des chiffres pour votre pseudo.');
  }

  const existingList = loadLocalPlayerSpaces();
  if (existingList.some((p) => p.pseudoKey === pseudoKey)) {
    throw new Error('Ce pseudo possède déjà un espace sur cet appareil. Connectez-vous ou demandez une réinitialisation.');
  }

  const plainCode = params.customCode?.trim()
    ? params.customCode.trim().toUpperCase()
    : generateOneTimeCode();

  if (!isValidPlayerCode(plainCode)) {
    throw new Error('Le code unique doit contenir au moins 6 lettres ou chiffres.');
  }

  const salt = await generateSalt(16);
  const hash = await hashAdminPasscode(normalizePlayerCode(plainCode), salt);
  const now = Date.now();

  const record: PlayerSpaceRecord = {
    id: generatePlayerId(),
    pseudo,
    pseudoKey,
    contactHint: (params.contactHint || '').trim().slice(0, 120),
    codeHash: hash,
    codeSalt: salt,
    status: 'active',
    createdAtMs: now,
    updatedAtMs: now,
  };

  saveLocalPlayerSpaces([record, ...existingList]);
  saveActivePlayerId(record.id);
  void syncPlayerToCloud(record, true);

  return { record, plainCode };
}

export async function loginPlayerSpace(
  pseudo: string,
  candidateCode: string,
): Promise<PlayerSpaceRecord> {
  const pseudoKey = normalizePseudoKey(pseudo);
  const cleanCode = normalizePlayerCode(candidateCode);
  if (!pseudoKey || !cleanCode) {
    throw new Error('Renseignez votre pseudo et votre code unique.');
  }

  const list = loadLocalPlayerSpaces();
  const target = list.find((p) => p.pseudoKey === pseudoKey);
  if (!target) {
    throw new Error('Aucun espace joueur trouvé pour ce pseudo. Créez-en un ou contactez l’assistance.');
  }

  const valid = await verifyAdminPasscode(cleanCode, target.codeSalt, target.codeHash);
  if (!valid) {
    throw new Error('Code unique incorrect. Si vous l’avez oublié, demandez une modification à l’assistance.');
  }

  saveActivePlayerId(target.id);
  return target;
}

export async function updateOwnPlayerCode(
  playerId: string,
  newCode?: string,
): Promise<{ record: PlayerSpaceRecord; plainCode: string }> {
  const plainCode = newCode?.trim() ? newCode.trim().toUpperCase() : generateOneTimeCode();
  if (!isValidPlayerCode(plainCode)) {
    throw new Error('Le code unique doit contenir au moins 6 lettres ou chiffres.');
  }

  const salt = await generateSalt(16);
  const hash = await hashAdminPasscode(normalizePlayerCode(plainCode), salt);
  const now = Date.now();

  const list = loadLocalPlayerSpaces();
  let updated: PlayerSpaceRecord | null = null;
  const next = list.map((p) => {
    if (p.id !== playerId) return p;
    updated = { ...p, codeHash: hash, codeSalt: salt, status: 'active' as PlayerStatus, updatedAtMs: now };
    return updated;
  });

  if (!updated) {
    throw new Error('Espace joueur introuvable.');
  }

  saveLocalPlayerSpaces(next);
  void syncPlayerToCloud(updated, false);
  return { record: updated, plainCode };
}

export function getActivePlayerSpace(): PlayerSpaceRecord | null {
  const id = loadActivePlayerId();
  if (!id) return null;
  return loadLocalPlayerSpaces().find((p) => p.id === id) || null;
}

export function logoutPlayerSpace(): void {
  saveActivePlayerId(null);
}

export async function submitCodeResetRequest(params: {
  pseudo: string;
  contactHint: string;
  message: string;
}): Promise<CodeResetRequest> {
  const pseudo = formatPseudo(params.pseudo);
  if (!isValidPseudo(pseudo)) {
    throw new Error('Indiquez votre prénom ou pseudo pour identifier votre espace.');
  }

  const pseudoKey = normalizePseudoKey(pseudo);
  const players = loadLocalPlayerSpaces();
  const matched = players.find((p) => p.pseudoKey === pseudoKey);
  const now = Date.now();

  const req: CodeResetRequest = {
    id: `rst_${now.toString(36)}`,
    playerId: matched?.id || pseudoKey || 'unknown',
    pseudo,
    contactHint: params.contactHint.trim().slice(0, 120),
    message: (params.message.trim() || 'Demande de nouveau code unique suite à un oubli.').slice(0, 400),
    status: 'pending',
    adminNote: '',
    createdAtMs: now,
    updatedAtMs: now,
  };

  saveLocalResetRequests([req, ...loadLocalResetRequests()]);

  if (matched) {
    const nextPlayers = players.map((p) =>
      p.id === matched.id ? { ...p, status: 'reset_pending' as PlayerStatus, updatedAtMs: now } : p,
    );
    saveLocalPlayerSpaces(nextPlayers);
    const updatedPlayer = nextPlayers.find((p) => p.id === matched.id);
    if (updatedPlayer) void syncPlayerToCloud(updatedPlayer, false);
  }

  void syncResetRequestToCloud(req);
  return req;
}

// ---------- Pro / Admin Management Helpers (Merged Local + Cloud) ----------
export async function adminLoadAllPlayerSpaces(): Promise<PlayerSpaceRecord[]> {
  const local = loadLocalPlayerSpaces();
  if (!auth.currentUser) return local;
  try {
    const snap = await getDocs(query(collection(db, 'playerSpaces'), limit(100)));
    const byId = new Map<string, PlayerSpaceRecord>();
    for (const p of local) byId.set(p.id, p);
    for (const d of snap.docs) {
      const data = d.data();
      const cloudRec: PlayerSpaceRecord = {
        id: d.id,
        pseudo: String(data.pseudo || 'Joueur'),
        pseudoKey: String(data.pseudoKey || ''),
        contactHint: String(data.contactHint || ''),
        codeHash: String(data.codeHash || ''),
        codeSalt: String(data.codeSalt || ''),
        status: (data.status as PlayerStatus) || 'active',
        createdAtMs: parseTimestampMs(data.createdAt),
        updatedAtMs: parseTimestampMs(data.updatedAt),
      };
      const prev = byId.get(cloudRec.id);
      if (!prev || cloudRec.updatedAtMs >= prev.updatedAtMs) {
        byId.set(cloudRec.id, cloudRec);
      }
    }
    return Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch {
    return local;
  }
}

export async function adminLoadAllResetRequests(): Promise<CodeResetRequest[]> {
  const local = loadLocalResetRequests();
  if (!auth.currentUser) return local;
  try {
    const snap = await getDocs(query(collection(db, 'playerResetRequests'), limit(100)));
    const byId = new Map<string, CodeResetRequest>();
    for (const r of local) byId.set(r.id, r);
    for (const d of snap.docs) {
      const data = d.data();
      const cloudReq: CodeResetRequest = {
        id: d.id,
        playerId: String(data.playerId || ''),
        pseudo: String(data.pseudo || 'Joueur'),
        contactHint: String(data.contactHint || ''),
        message: String(data.message || ''),
        status: (data.status as ResetRequestStatus) || 'pending',
        adminNote: String(data.adminNote || ''),
        createdAtMs: parseTimestampMs(data.createdAt),
        updatedAtMs: parseTimestampMs(data.updatedAt),
      };
      const prev = byId.get(cloudReq.id);
      if (!prev || cloudReq.updatedAtMs >= prev.updatedAtMs) {
        byId.set(cloudReq.id, cloudReq);
      }
    }
    return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return local;
  }
}

export async function adminResetPlayerCode(params: {
  playerId: string;
  customCode?: string;
  requestId?: string;
  adminNote?: string;
}): Promise<string> {
  const plainCode = params.customCode?.trim()
    ? params.customCode.trim().toUpperCase()
    : generateOneTimeCode();

  if (!isValidPlayerCode(plainCode)) {
    throw new Error('Le nouveau code doit contenir au moins 6 lettres ou chiffres.');
  }

  const salt = await generateSalt(16);
  const hash = await hashAdminPasscode(normalizePlayerCode(plainCode), salt);
  const now = Date.now();

  // Update local copy if present
  const localPlayers = loadLocalPlayerSpaces();
  const nextPlayers = localPlayers.map((p) =>
    p.id === params.playerId
      ? { ...p, codeHash: hash, codeSalt: salt, status: 'active' as PlayerStatus, updatedAtMs: now }
      : p,
  );
  saveLocalPlayerSpaces(nextPlayers);

  // Sync to Firestore if signed in as Admin
  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'playerSpaces', params.playerId), {
        codeHash: hash,
        codeSalt: salt,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if player only exists locally
    }
  }

  // Also resolve matching assistance request if provided
  if (params.requestId) {
    await adminUpdateResetRequestStatus({
      reqId: params.requestId,
      status: 'resolved',
      adminNote: params.adminNote || 'Nouveau code unique généré par l’assistance.',
    });
  }

  return plainCode;
}

export async function adminUpdateResetRequestStatus(params: {
  reqId: string;
  status: ResetRequestStatus;
  adminNote: string;
}): Promise<void> {
  const now = Date.now();
  const nextReqs = loadLocalResetRequests().map((r) =>
    r.id === params.reqId
      ? { ...r, status: params.status, adminNote: params.adminNote.slice(0, 240), updatedAtMs: now }
      : r,
  );
  saveLocalResetRequests(nextReqs);

  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'playerResetRequests', params.reqId), {
        status: params.status,
        adminNote: params.adminNote.slice(0, 240),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if only local
    }
  }
}

export async function adminDeletePlayerSpace(playerId: string): Promise<void> {
  saveLocalPlayerSpaces(loadLocalPlayerSpaces().filter((p) => p.id !== playerId));
  if (loadActivePlayerId() === playerId) saveActivePlayerId(null);
  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'playerSpaces', playerId));
    } catch {
      // Ignore if only local
    }
  }
}

export function updatePlayerProfileFields(
  playerId: string,
  updates: { avatarDataUrl?: string | null; whatsappPhone?: string; email?: string },
): PlayerSpaceRecord | null {
  const all = loadLocalPlayerSpaces();
  let updatedRecord: PlayerSpaceRecord | null = null;
  const next = all.map((p) => {
    if (p.id !== playerId) return p;
    updatedRecord = {
      ...p,
      ...(updates.avatarDataUrl !== undefined ? { avatarDataUrl: updates.avatarDataUrl } : {}),
      ...(updates.whatsappPhone !== undefined ? { whatsappPhone: updates.whatsappPhone } : {}),
      ...(updates.email !== undefined ? { email: updates.email } : {}),
      updatedAtMs: Date.now(),
    };
    return updatedRecord;
  });
  saveLocalPlayerSpaces(next);
  return updatedRecord;
}

