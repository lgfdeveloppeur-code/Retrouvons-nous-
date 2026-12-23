import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EmailQuotaEngine,
  isValidEmailAddress,
  normalizeEmailAddress,
} from './src/server/emailService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const OFFLINE_ALERT_THRESHOLD_MS = 60 * 1000;
const emailEngine = new EmailQuotaEngine();

let firebaseWebApiKey = String(process.env.FIREBASE_WEB_API_KEY || '').trim();
if (!firebaseWebApiKey) {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      firebaseWebApiKey = String(cfg.apiKey || '').trim();
    }
  } catch {
    firebaseWebApiKey = '';
  }
}

function resolveAppOrigin(req: Request): string {
  const envUrl = String(process.env.APP_URL || '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/$/, '');
  }
  const protoRaw = String(req.header('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
  const proto = protoRaw === 'https' ? 'https' : 'http';
  const rawHost = String(req.header('host') || `localhost:${PORT}`).split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

async function verifyAdminBearer(req: Request): Promise<{ ok: boolean; email?: string }> {
  const header = String(req.header('authorization') || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1] || !firebaseWebApiKey) return { ok: false };
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: match[1].trim() }),
      },
    );
    if (!resp.ok) return { ok: false };
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    const email = normalizeEmailAddress(user?.email);
    const expected = emailEngine.getAdminAlertEmail();
    if (!email || !user?.emailVerified || email !== expected) {
      return { ok: false };
    }
    return { ok: true, email };
  } catch {
    return { ok: false };
  }
}

function sanitizeOptionalEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = normalizeEmailAddress(raw);
  return isValidEmailAddress(clean) ? clean : '';
}

type RoomStatus = 'waiting' | 'playing' | 'paused' | 'finished';
type PartnerRole = 'host' | 'guest';
type BoardGameKind = 'ludo' | 'truth_or_dare' | 'discovery_quiz';
type LudoColor = 'burgundy' | 'sage' | 'gold' | 'slate';

const VALID_CLASSIC_CHAPTERS = new Set(['ch1', 'ch2', 'ch3', 'ch4', 'ch5']);
const THEME_CARD_PREFIX: Record<string, string> = {
  married_children: 'mk',
  married_home: 'mh',
  married_desire: 'md',
  married_faith: 'mf',
  new_know: 'nk',
  new_intimacy: 'ni',
  new_choices: 'nc',
  new_taboo: 'nt',
  c100_doux: 'c100_l1_',
  c100_romantique: 'c100_l2_',
  c100_sans_filtre: 'c100_l3_',
  c100_intime: 'c100_l4_',
  c100_avenir: 'c100_l5_',
  c100_choix: 'c100_ch_',
  c100_verite: 'c100_ve_',
  c100_nous: 'c100_nu_',
  c100_profondes: 'c100_pr_',
};
const VALID_THEMES = new Set([...VALID_CLASSIC_CHAPTERS, ...Object.keys(THEME_CARD_PREFIX)]);
const VALID_CARD_ID_RE = /^(c[0-9]{2}|(mk|mh|md|mf|nk|ni|nc|nt)0[1-8]|c100_(l[1-5]|ch|ve|nu|pr)_(q[0-9]{3}|d[0-9]{2}))$/;
const AVATAR_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const LUDO_COLORS: LudoColor[] = ['burgundy', 'sage', 'gold', 'slate'];
const LUDO_START_OFFSET: Record<LudoColor, number> = {
  burgundy: 0,
  sage: 13,
  gold: 26,
  slate: 39,
};
const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const TOD_DECK: Array<{ id: string; kind: 'truth' | 'dare'; intensity: 'doux' | 'complice' | 'intense_18'; text: string }> = [
  { id: 'td01', kind: 'truth', intensity: 'doux', text: 'Quel petit détail chez moi te fait sourire à coup sûr quand tu es fatigué(e) ?' },
  { id: 'td02', kind: 'truth', intensity: 'doux', text: 'Quel est ton souvenir préféré de nos débuts ensemble ?' },
  { id: 'td03', kind: 'dare', intensity: 'doux', text: 'Fais un compliment sincère et précis en regardant l’autre dans les yeux pendant 10 secondes.' },
  { id: 'td04', kind: 'dare', intensity: 'doux', text: 'Envoie tout de suite une petite note vocale ou un message doux que l’autre pourra relire demain.' },
  { id: 'td05', kind: 'truth', intensity: 'doux', text: 'Quelle qualité admires-tu secrètement le plus chez moi ?' },
  { id: 'td06', kind: 'dare', intensity: 'doux', text: 'Propose une mini-sortie surprise à faire ensemble dans les 7 prochains jours.' },
  { id: 'td07', kind: 'truth', intensity: 'complice', text: 'Quelle habitude adorable ou agaçante as-tu remarquée chez moi sans jamais le dire ?' },
  { id: 'td08', kind: 'truth', intensity: 'complice', text: 'À quel moment as-tu su que tu pouvais vraiment compter sur moi ?' },
  { id: 'td09', kind: 'dare', intensity: 'complice', text: 'Mime en 15 secondes un moment drôle que nous avons vécu ensemble (ou décris-le en 3 mots).' },
  { id: 'td10', kind: 'dare', intensity: 'complice', text: 'Choisis une chanson qui représente notre duo et explique pourquoi en une phrase.' },
  { id: 'td11', kind: 'truth', intensity: 'complice', text: 'Quelle est la chose que tu aimerais que nous osions faire plus souvent à deux ?' },
  { id: 'td12', kind: 'dare', intensity: 'complice', text: 'Partage un selfie ou une photo souvenir préférée dans le salon vidéo/chat.' },
  { id: 'td13', kind: 'truth', intensity: 'intense_18', text: 'Quel est le moment le plus sensuel ou magnétique que nous ayons partagé ?' },
  { id: 'td14', kind: 'truth', intensity: 'intense_18', text: 'Quelle envie intime aimerais-tu qu’on réalise bientôt ensemble ?' },
  { id: 'td15', kind: 'dare', intensity: 'intense_18', text: 'Murmure ou écris la promesse la plus séduisante pour nos prochaines retrouvailles.' },
  { id: 'td16', kind: 'dare', intensity: 'intense_18', text: 'Décris en une phrase ce que tu ferais là tout de suite si nous étions seuls dans la même pièce.' },
];

const QUIZ_DECK: Array<{ id: string; question: string; options: string[] }> = [
  { id: 'dq01', question: 'Qui est le/la plus susceptible d’oublier où il/elle a posé ses clés ?', options: ['Moi', 'Toi', 'Égalité parfaite'] },
  { id: 'dq02', question: 'Qui fait le premier pas après un petit malentendu ?', options: ['Moi', 'Toi', 'Selon l’humeur'] },
  { id: 'dq03', question: 'Qui est le/la plus romantique dans les petites attentions ?', options: ['Moi', 'Toi', 'Les deux à égalité'] },
  { id: 'dq04', question: 'Qui choisit le meilleur film ou dîner pour une soirée cocooning ?', options: ['Moi', 'Toi', 'Un tirage au sort !'] },
  { id: 'dq05', question: 'Qui est le/la plus compétitif(ve) au Ludo Royal ?', options: ['Moi', 'Toi', 'On ne l’avouera jamais'] },
  { id: 'dq06', question: 'Qui met le plus de temps à être prêt(e) avant de sortir ?', options: ['Moi', 'Toi', 'Ex aequo'] },
  { id: 'dq07', question: 'Qui a le rire le plus contagieux en cas de fou rire ?', options: ['Moi', 'Toi', 'Le nôtre combiné'] },
  { id: 'dq08', question: 'Qui propose les plus beaux projets de voyage ou de week-end ?', options: ['Moi', 'Toi', 'On rêve ensemble'] },
];

interface RelayParticipant {
  uid: string;
  name: string;
  role: PartnerRole;
  seatIndex: number;
  token: string;
  avatarDataUrl: string | null;
  whatsappPhone: string;
  email: string;
  mood: string | null;
  joinedAtMs: number;
  onlineAtMs: number;
}

interface RelaySubmission {
  cardId: string;
  role: PartnerRole;
  authorUid: string;
  authorName: string;
  text: string;
  passed: boolean;
  updatedAtMs: number;
}

interface RelayMissionNote {
  roomCode: string;
  text: string;
  authorUid: string;
  authorName: string;
  updatedAtMs: number;
}

interface RelaySignalMessage {
  id: string;
  fromUid: string;
  fromName: string;
  kind: 'offer' | 'answer' | 'ice' | 'hangup' | 'chat';
  payload: unknown;
  ts: number;
}

interface LudoPlayerState {
  uid: string;
  name: string;
  color: LudoColor;
  tokens: number[];
}

interface LudoGameState {
  players: LudoPlayerState[];
  turnIndex: number;
  dice: number | null;
  phase: 'roll' | 'move' | 'won';
  winnerUid: string | null;
  lastEvent: string;
  consecutiveSixes: number;
}

interface ServerBoardGameState {
  active: boolean;
  kind: BoardGameKind | null;
  startedByUid: string | null;
  updatedAtMs: number;
  ludo: LudoGameState | null;
  truthOrDare: {
    intensity: 'doux' | 'complice' | 'intense_18';
    currentCard: (typeof TOD_DECK)[number] | null;
    turnIndex: number;
    historyCount: number;
  } | null;
  discoveryQuiz: {
    currentCard: (typeof QUIZ_DECK)[number] | null;
    votes: Record<string, string>;
    round: number;
  } | null;
}

interface RelayRoom {
  code: string;
  hostUid: string;
  hostName: string;
  hostToken: string;
  guestUid: string | null;
  guestName: string | null;
  guestToken: string | null;
  targetPlayers: number;
  participants: RelayParticipant[];
  status: RoomStatus;
  selectedChapterIds: string[];
  selectedThemeIds: string[];
  deckCardIds: string[];
  currentIndex: number;
  totalCards: number;
  hostAnsweredCount: number;
  guestAnsweredCount: number;
  currentCardHostDone: boolean;
  currentCardGuestDone: boolean;
  revealedCardIds: string[];
  createdAtMs: number;
  updatedAtMs: number;
  submissions: Map<string, RelaySubmission>;
  mission: RelayMissionNote | null;
  minigame: ServerBoardGameState;
  signals: RelaySignalMessage[];
  lastPausedBy: string | null;
}

interface ServerNotification {
  id: string;
  targetUid: string;
  roomCode: string;
  title: string;
  body: string;
  kind: 'answer' | 'reveal' | 'pause' | 'join' | 'board_game' | 'video';
  read: boolean;
  createdAtMs: number;
}

interface PlayerLocationRecord {
  id: string;
  name: string;
  avatarDataUrl: string | null;
  roomCode: string | null;
  lat: number;
  lng: number;
  accuracy: number | null;
  heading: number | null;
  speed: number | null;
  updatedAtMs: number;
  trail: Array<{ lat: number; lng: number; ts: number }>;
}

const ROOM_TTL_MS = 1000 * 60 * 60 * 24 * 3; // 72h
const MAX_ROOMS = 500;
const rooms = new Map<string, RelayRoom>();
const notifications: ServerNotification[] = [];
const playerLocations = new Map<string, PlayerLocationRecord>();
// Keys can be playerId (`plr:...`) or roomCode (`room:ABC123`) authorized by Pro/Admin space
const authorizedPlayerIds = new Set<string>();
const authorizedRoomCodes = new Set<string>();

function pruneRooms(): void {
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [code, r] of rooms.entries()) {
    if (r.updatedAtMs < cutoff) {
      rooms.delete(code);
    }
  }
  while (rooms.size > MAX_ROOMS) {
    const oldestKey = rooms.keys().next().value;
    if (!oldestKey) break;
    rooms.delete(oldestKey);
  }
}

function pushNotification(
  targetUid: string,
  roomCode: string,
  title: string,
  body: string,
  kind: ServerNotification['kind'],
): void {
  notifications.unshift({
    id: `ntf_${crypto.randomBytes(5).toString('hex')}`,
    targetUid,
    roomCode,
    title: title.slice(0, 80),
    body: body.slice(0, 200),
    kind,
    read: false,
    createdAtMs: Date.now(),
  });
  if (notifications.length > 600) {
    notifications.length = 600;
  }
}

function normalizeCode(raw: string): string {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function isValidCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

function sanitizeName(raw: unknown, fallback: string): string {
  const clean = String(raw || '').trim().slice(0, 40);
  return clean || fallback;
}

function sanitizeUid(raw: unknown, fallback: string): string {
  const clean = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return clean || fallback;
}

function sanitizePhone(raw: unknown): string {
  return String(raw || '').replace(/[^\d]/g, '').slice(0, 15);
}

function sanitizeAvatarDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 130000) return null;
  if (!AVATAR_DATA_URL_RE.test(trimmed)) return null;
  return trimmed;
}

function sanitizeTargetPlayers(raw: unknown): number {
  const n = Number(raw);
  if (Number.isInteger(n) && n >= 2 && n <= 8 && n % 2 === 0) return n;
  return 2;
}

function sanitizeThemes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
  const list = Array.from(new Set(raw.map(String).filter((id) => VALID_THEMES.has(id))));
  return list.length > 0 ? list : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
}

const COUPLE_100_SERVER_IDS: Record<string, string[]> = {
  c100_doux: [
    ...Array.from({ length: 10 }, (_, i) => `c100_l1_q${String(i + 1).padStart(3, '0')}`),
    'c100_l1_d01', 'c100_l1_d02', 'c100_l1_d03',
  ],
  c100_romantique: [
    ...Array.from({ length: 10 }, (_, i) => `c100_l2_q${String(i + 11).padStart(3, '0')}`),
    'c100_l2_d04', 'c100_l2_d05', 'c100_l2_d06',
  ],
  c100_sans_filtre: [
    ...Array.from({ length: 10 }, (_, i) => `c100_l3_q${String(i + 21).padStart(3, '0')}`),
    'c100_l3_d07', 'c100_l3_d08', 'c100_l3_d09',
  ],
  c100_intime: [
    ...Array.from({ length: 10 }, (_, i) => `c100_l4_q${String(i + 31).padStart(3, '0')}`),
    'c100_l4_d10', 'c100_l4_d11', 'c100_l4_d12',
  ],
  c100_avenir: [
    ...Array.from({ length: 10 }, (_, i) => `c100_l5_q${String(i + 41).padStart(3, '0')}`),
    'c100_l5_d13', 'c100_l5_d14', 'c100_l5_d15',
  ],
  c100_choix: Array.from({ length: 10 }, (_, i) => `c100_ch_q${String(i + 51).padStart(3, '0')}`),
  c100_verite: Array.from({ length: 10 }, (_, i) => `c100_ve_q${String(i + 61).padStart(3, '0')}`),
  c100_nous: Array.from({ length: 10 }, (_, i) => `c100_nu_q${String(i + 71).padStart(3, '0')}`),
  c100_profondes: Array.from({ length: 20 }, (_, i) => `c100_pr_q${String(i + 81).padStart(3, '0')}`),
};

function resolveDeckCardIds(themeIds: string[]): string[] {
  const ordered: string[] = [];
  for (const id of themeIds) {
    if (VALID_CLASSIC_CHAPTERS.has(id)) {
      const chNum = Number(id.slice(2));
      const start = (chNum - 1) * 10 + 1;
      for (let i = start; i < start + 10; i++) {
        ordered.push(`c${String(i).padStart(2, '0')}`);
      }
    } else if (COUPLE_100_SERVER_IDS[id]) {
      ordered.push(...COUPLE_100_SERVER_IDS[id]);
    } else if (THEME_CARD_PREFIX[id]) {
      const prefix = THEME_CARD_PREFIX[id];
      for (let i = 1; i <= 8; i++) {
        ordered.push(`${prefix}0${i}`);
      }
    }
  }
  return ordered.length > 0 ? ordered : resolveDeckCardIds(['ch1', 'ch2', 'ch3', 'ch4', 'ch5']);
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

function makeToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

function createInitialMinigame(): ServerBoardGameState {
  return {
    active: false,
    kind: null,
    startedByUid: null,
    updatedAtMs: Date.now(),
    ludo: null,
    truthOrDare: null,
    discoveryQuiz: null,
  };
}

function createServerLudo(participants: RelayParticipant[]): LudoGameState {
  const active = participants.slice(0, 4);
  if (active.length < 2) {
    active.push({
      uid: 'waiting_partner',
      name: 'Partenaire',
      role: 'guest',
      seatIndex: 1,
      token: '',
      avatarDataUrl: null,
      whatsappPhone: '',
      email: '',
      mood: null,
      joinedAtMs: Date.now(),
      onlineAtMs: Date.now(),
    });
  }
  const colors: LudoColor[] = active.length === 2 ? ['burgundy', 'gold'] : LUDO_COLORS.slice(0, active.length);
  return {
    players: active.map((p, i) => ({
      uid: p.uid,
      name: p.name,
      color: colors[i],
      tokens: [-1, -1, -1, -1],
    })),
    turnIndex: 0,
    dice: null,
    phase: 'roll',
    winnerUid: null,
    lastEvent: `C’est au tour de ${active[0].name} de lancer le dé.`,
    consecutiveSixes: 0,
  };
}

function ludoMovableIndices(player: LudoPlayerState, dice: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < player.tokens.length; i++) {
    const pos = player.tokens[i];
    if (pos === 57) continue;
    if (pos === -1) {
      if (dice === 6) out.push(i);
    } else if (pos + dice <= 57) {
      out.push(i);
    }
  }
  return out;
}

function ludoAbsSq(color: LudoColor, relPos: number): number | null {
  if (relPos < 0 || relPos > 50) return null;
  return (LUDO_START_OFFSET[color] + relPos) % 52;
}

function resolveParticipant(room: RelayRoom, req: Request): RelayParticipant | null {
  const token = String(req.header('x-player-token') || '');
  if (!token) return null;
  const found = room.participants.find((p) => p.token === token);
  if (found) {
    found.onlineAtMs = Date.now();
    return found;
  }
  return null;
}

function publicParticipants(room: RelayRoom) {
  const now = Date.now();
  return room.participants.map((p) => ({
    uid: p.uid,
    name: p.name,
    role: p.role,
    seatIndex: p.seatIndex,
    avatarDataUrl: p.avatarDataUrl,
    whatsappPhone: p.whatsappPhone,
    hasEmail: Boolean(p.email),
    emailConfirmed: p.email ? emailEngine.isEmailConfirmed(p.email) : false,
    mood: p.mood,
    joinedAtMs: p.joinedAtMs,
    online: now - p.onlineAtMs < 20000,
  }));
}

function countDoneForCard(room: RelayRoom, cardId: string): number {
  let done = 0;
  for (const p of room.participants) {
    if (room.submissions.has(`${cardId}_${p.uid}`)) done += 1;
  }
  return done;
}

function publicRoomSnapshot(room: RelayRoom) {
  const currentCardId = room.deckCardIds[room.currentIndex] || null;
  const hostDone = currentCardId ? room.submissions.has(`${currentCardId}_host`) : false;
  const guestDone = currentCardId ? room.submissions.has(`${currentCardId}_guest`) : false;
  return {
    code: room.code,
    hostUid: room.hostUid,
    hostName: room.hostName,
    guestUid: room.guestUid,
    guestName: room.guestName,
    participantUids: room.participants.map((p) => p.uid),
    targetPlayers: room.targetPlayers,
    participants: publicParticipants(room),
    status: room.status,
    selectedChapterIds: room.selectedChapterIds,
    selectedThemeIds: room.selectedThemeIds,
    currentIndex: room.currentIndex,
    totalCards: room.totalCards,
    hostAnsweredCount: room.hostAnsweredCount,
    guestAnsweredCount: room.guestAnsweredCount,
    currentCardHostDone: hostDone,
    currentCardGuestDone: guestDone,
    currentCardDoneCount: currentCardId ? countDoneForCard(room, currentCardId) : 0,
    revealedCardIds: room.revealedCardIds,
    createdAtMs: room.createdAtMs,
    updatedAtMs: room.updatedAtMs,
    minigame: room.minigame,
    lastPausedBy: room.lastPausedBy,
    locationAuthorized: authorizedRoomCodes.has(room.code),
  };
}

function visibleSubmissionsForParticipant(room: RelayRoom, me: RelayParticipant): Record<string, RelaySubmission> {
  const out: Record<string, RelaySubmission> = {};
  for (const [subId, sub] of room.submissions.entries()) {
    const isMine = sub.authorUid === me.uid || subId.endsWith(`_${me.uid}`);
    const isLegacyMine = (me.seatIndex === 0 && subId.endsWith('_host')) || (me.seatIndex === 1 && subId.endsWith('_guest'));
    const isRevealed = room.revealedCardIds.includes(sub.cardId);
    if (isMine || isLegacyMine || isRevealed) {
      out[subId] = sub;
    }
  }
  return out;
}

function createRelayRoomRecord(params: {
  hostUid: string;
  hostName: string;
  targetPlayers: number;
  selectedThemeIds: string[];
  avatarDataUrl: string | null;
  whatsappPhone: string;
  email?: string;
}): RelayRoom | null {
  let code = makeRoomCode();
  let tries = 0;
  while (rooms.has(code) && tries < 10) {
    code = makeRoomCode();
    tries += 1;
  }
  if (rooms.has(code)) return null;

  const now = Date.now();
  const hostToken = makeToken();
  const deckCardIds = resolveDeckCardIds(params.selectedThemeIds);
  const classicOnly = params.selectedThemeIds.filter((t) => VALID_CLASSIC_CHAPTERS.has(t));
  const hostParticipant: RelayParticipant = {
    uid: params.hostUid,
    name: params.hostName,
    role: 'host',
    seatIndex: 0,
    token: hostToken,
    avatarDataUrl: params.avatarDataUrl,
    whatsappPhone: params.whatsappPhone,
    email: sanitizeOptionalEmail(params.email),
    mood: null,
    joinedAtMs: now,
    onlineAtMs: now,
  };

  const room: RelayRoom = {
    code,
    hostUid: params.hostUid,
    hostName: params.hostName,
    hostToken,
    guestUid: null,
    guestName: null,
    guestToken: null,
    targetPlayers: params.targetPlayers,
    participants: [hostParticipant],
    status: 'waiting',
    selectedChapterIds: classicOnly.length > 0 ? classicOnly : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'],
    selectedThemeIds: params.selectedThemeIds,
    deckCardIds,
    currentIndex: 0,
    totalCards: deckCardIds.length,
    hostAnsweredCount: 0,
    guestAnsweredCount: 0,
    currentCardHostDone: false,
    currentCardGuestDone: false,
    revealedCardIds: [],
    createdAtMs: now,
    updatedAtMs: now,
    submissions: new Map(),
    mission: null,
    minigame: createInitialMinigame(),
    signals: [],
    lastPausedBy: null,
  };
  rooms.set(code, room);
  return room;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, rooms: rooms.size, activeLocations: playerLocations.size });
  });

  // Create a multiplayer room (strictly even count: 2, 4, 6, 8)
  app.post('/api/rooms', (req: Request, res: Response) => {
    pruneRooms();
    const hostName = sanitizeName(req.body?.hostName, 'Partenaire 1');
    const hostUid = sanitizeUid(req.body?.uid, `plr_${crypto.randomBytes(6).toString('hex')}`);
    const selectedThemeIds = sanitizeThemes(req.body?.selectedThemeIds || req.body?.selectedChapterIds);
    const targetPlayers = sanitizeTargetPlayers(req.body?.targetPlayers);
    const avatarDataUrl = sanitizeAvatarDataUrl(req.body?.avatarDataUrl);
    const whatsappPhone = sanitizePhone(req.body?.whatsappPhone);
    const email = sanitizeOptionalEmail(req.body?.email);

    const room = createRelayRoomRecord({
      hostUid,
      hostName,
      targetPlayers,
      selectedThemeIds,
      avatarDataUrl,
      whatsappPhone,
      email,
    });
    if (!room) {
      res.status(503).json({ error: 'Impossible de générer un code libre.' });
      return;
    }

    res.status(201).json({
      room: publicRoomSnapshot(room),
      role: 'host',
      token: room.hostToken,
    });
  });

  // Join a waiting room (respects exact even targetPlayers capacity)
  app.post('/api/rooms/:code/join', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    if (!isValidCode(code)) {
      res.status(400).json({ error: 'Entre un code de partie valide (6 caractères).' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Aucune partie trouvée avec ce code.' });
      return;
    }

    const existingToken = String(req.header('x-player-token') || '');
    const existingMember = existingToken ? room.participants.find((p) => p.token === existingToken) : undefined;
    if (existingMember) {
      existingMember.onlineAtMs = Date.now();
      const nextAvatar = sanitizeAvatarDataUrl(req.body?.avatarDataUrl);
      if (nextAvatar) existingMember.avatarDataUrl = nextAvatar;
      const nextPhone = sanitizePhone(req.body?.whatsappPhone);
      if (nextPhone) existingMember.whatsappPhone = nextPhone;
      const nextEmail = sanitizeOptionalEmail(req.body?.email);
      if (nextEmail) existingMember.email = nextEmail;
      res.json({ room: publicRoomSnapshot(room), role: existingMember.role, token: existingMember.token });
      return;
    }

    if (room.participants.length >= room.targetPlayers) {
      res.status(409).json({
        error: `Ce salon est déjà complet (${room.targetPlayers} joueurs).`,
      });
      return;
    }
    if (room.status !== 'waiting') {
      res.status(409).json({ error: 'Cette partie a déjà commencé et ne peut plus être rejointe.' });
      return;
    }

    const seatIndex = room.participants.length;
    const guestName = sanitizeName(req.body?.guestName, `Joueur ${seatIndex + 1}`);
    const rawUid = sanitizeUid(req.body?.uid, `plr_${crypto.randomBytes(6).toString('hex')}`);
    const alreadyHasUid = room.participants.some((p) => p.uid === rawUid);
    const guestUid = alreadyHasUid ? `${rawUid}_p${seatIndex + 1}` : rawUid;
    const guestToken = makeToken();
    const avatarDataUrl = sanitizeAvatarDataUrl(req.body?.avatarDataUrl);
    const whatsappPhone = sanitizePhone(req.body?.whatsappPhone);
    const email = sanitizeOptionalEmail(req.body?.email);
    const now = Date.now();

    const member: RelayParticipant = {
      uid: guestUid,
      name: guestName,
      role: 'guest',
      seatIndex,
      token: guestToken,
      avatarDataUrl,
      whatsappPhone,
      email,
      mood: null,
      joinedAtMs: now,
      onlineAtMs: now,
    };

    room.participants.push(member);
    if (!room.guestUid) {
      room.guestUid = guestUid;
      room.guestName = guestName;
      room.guestToken = guestToken;
    }
    room.updatedAtMs = now;

    for (const other of room.participants) {
      if (other.uid !== guestUid) {
        pushNotification(
          other.uid,
          room.code,
          'Nouveau joueur connecté',
          `${guestName} a rejoint le salon ${room.code} (${room.participants.length}/${room.targetPlayers}).`,
          'join',
        );
      }
    }

    res.json({
      room: publicRoomSnapshot(room),
      role: 'guest',
      token: guestToken,
    });
  });

  // Read current room state
  app.get('/api/rooms/:code', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Cette partie est introuvable ou expirée.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès réservé aux participants de cette partie.' });
      return;
    }

    res.json({
      room: publicRoomSnapshot(room),
      role: me.role,
      myUid: me.uid,
      submissions: visibleSubmissionsForParticipant(room, me),
      mission: room.mission,
    });
  });

  // Room mutations (chapters/themes, mood, WhatsApp contact, start, navigate, status)
  app.patch('/api/rooms/:code', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Partie introuvable.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }

    const action = String(req.body?.action || '');

    if (action === 'update_chapters' || action === 'update_themes') {
      if (me.role !== 'host' || room.status !== 'waiting') {
        res.status(403).json({ error: 'Seul l’hôte peut modifier le parcours en attente.' });
        return;
      }
      const nextThemes = sanitizeThemes(req.body?.selectedThemeIds || req.body?.selectedChapterIds);
      const nextDeck = resolveDeckCardIds(nextThemes);
      const classicOnly = nextThemes.filter((t) => VALID_CLASSIC_CHAPTERS.has(t));
      room.selectedThemeIds = nextThemes;
      room.selectedChapterIds = classicOnly.length > 0 ? classicOnly : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
      room.deckCardIds = nextDeck;
      room.totalCards = nextDeck.length;
      if (req.body?.targetPlayers) {
        const nextCount = sanitizeTargetPlayers(req.body.targetPlayers);
        if (nextCount >= room.participants.length) {
          room.targetPlayers = nextCount;
        }
      }
      room.updatedAtMs = Date.now();
    } else if (action === 'update_profile') {
      const nextAvatar = sanitizeAvatarDataUrl(req.body?.avatarDataUrl);
      if (nextAvatar !== null) me.avatarDataUrl = nextAvatar;
      if (typeof req.body?.whatsappPhone === 'string') {
        me.whatsappPhone = sanitizePhone(req.body.whatsappPhone);
      }
      if (typeof req.body?.email === 'string') {
        me.email = sanitizeOptionalEmail(req.body.email);
      }
      if (typeof req.body?.mood === 'string') {
        me.mood = req.body.mood.slice(0, 24);
      }
      room.updatedAtMs = Date.now();
    } else if (action === 'start') {
      if (me.role !== 'host' || room.status !== 'waiting') {
        res.status(403).json({ error: 'Seul l’hôte peut démarrer le salon.' });
        return;
      }
      if (room.participants.length < room.targetPlayers) {
        res.status(400).json({
          error: `Patientez : ${room.participants.length}/${room.targetPlayers} joueurs connectés.`,
        });
        return;
      }
      const incomingThemes = req.body?.selectedThemeIds || req.body?.selectedChapterIds;
      if (Array.isArray(incomingThemes) && incomingThemes.length > 0) {
        const nextThemes = sanitizeThemes(incomingThemes);
        const nextDeck = resolveDeckCardIds(nextThemes);
        const classicOnly = nextThemes.filter((t) => VALID_CLASSIC_CHAPTERS.has(t));
        room.selectedThemeIds = nextThemes;
        room.selectedChapterIds = classicOnly.length > 0 ? classicOnly : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
        room.deckCardIds = nextDeck;
        room.totalCards = nextDeck.length;
      }
      room.status = 'playing';
      room.currentIndex = 0;
      room.updatedAtMs = Date.now();
      for (const other of room.participants) {
        if (other.uid !== me.uid) {
          pushNotification(
            other.uid,
            room.code,
            'La partie commence !',
            `${me.name} a lancé le salon ${room.code}. À vous de jouer en temps réel.`,
            'join',
          );
        }
      }
    } else if (action === 'navigate') {
      if (room.status !== 'playing') {
        res.status(400).json({ error: 'La partie n’est pas active.' });
        return;
      }
      const nextIdx = Number(req.body?.targetIndex);
      if (!Number.isInteger(nextIdx) || nextIdx < 0 || nextIdx >= room.totalCards) {
        res.status(400).json({ error: 'Carte invalide.' });
        return;
      }
      const cardId = room.deckCardIds[nextIdx] || null;
      room.currentIndex = nextIdx;
      room.currentCardHostDone = cardId ? room.submissions.has(`${cardId}_host`) : false;
      room.currentCardGuestDone = cardId ? room.submissions.has(`${cardId}_guest`) : false;
      room.updatedAtMs = Date.now();
    } else if (action === 'status') {
      const nextStatus = String(req.body?.status || '') as RoomStatus;
      if (!['playing', 'paused', 'finished'].includes(nextStatus)) {
        res.status(400).json({ error: 'Statut invalide.' });
        return;
      }
      if (room.status === 'finished') {
        res.status(400).json({ error: 'Cette partie est déjà terminée.' });
        return;
      }
      room.status = nextStatus;
      if (nextStatus === 'paused') room.lastPausedBy = me.name;
      room.updatedAtMs = Date.now();
      for (const other of room.participants) {
        if (other.uid !== me.uid) {
          pushNotification(
            other.uid,
            room.code,
            nextStatus === 'paused' ? 'Partie mise en pause' : nextStatus === 'playing' ? 'Partie reprise' : 'Partie terminée',
            nextStatus === 'paused'
              ? `${me.name} a mis le salon ${room.code} en pause. Vous pouvez répondre hors ligne ou reprendre plus tard.`
              : `${me.name} a repris le salon ${room.code}.`,
            'pause',
          );
        }
      }
    } else {
      res.status(400).json({ error: 'Action inconnue.' });
      return;
    }

    res.json({
      room: publicRoomSnapshot(room),
      role: me.role,
      myUid: me.uid,
      submissions: visibleSubmissionsForParticipant(room, me),
      mission: room.mission,
    });
  });

  // Submit or sync sealed answer (works for playing AND paused games for offline sync!)
  app.post('/api/rooms/:code/submissions', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Partie introuvable.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    if (room.status !== 'playing' && room.status !== 'paused') {
      res.status(400).json({ error: 'La partie n’est pas active.' });
      return;
    }

    const cardId = String(req.body?.cardId || '');
    if (!VALID_CARD_ID_RE.test(cardId)) {
      res.status(400).json({ error: 'Identifiant de carte invalide.' });
      return;
    }

    const passed = Boolean(req.body?.passed);
    const text = passed ? '' : String(req.body?.text || '').trim().slice(0, 1200);
    if (!passed && !text) {
      res.status(400).json({ error: 'Écrivez une réponse ou passez cette carte.' });
      return;
    }

    const subByUidKey = `${cardId}_${me.uid}`;
    const alreadyRevealed = room.revealedCardIds.includes(cardId);
    const isNew = !room.submissions.has(subByUidKey);
    if (!isNew && alreadyRevealed) {
      res.status(409).json({ error: 'Impossible de modifier une réponse déjà révélée.' });
      return;
    }

    const entry: RelaySubmission = {
      cardId,
      role: me.role,
      authorUid: me.uid,
      authorName: me.name,
      text,
      passed,
      updatedAtMs: Date.now(),
    };
    room.submissions.set(subByUidKey, entry);

    // Mirror host/guest slot for seat 0 & 1 so classic 2-player components stay synced
    if (me.seatIndex === 0) room.submissions.set(`${cardId}_host`, entry);
    else if (me.seatIndex === 1) room.submissions.set(`${cardId}_guest`, entry);

    if (isNew) {
      if (me.role === 'host') room.hostAnsweredCount += 1;
      else room.guestAnsweredCount += 1;
    }

    const doneCount = countDoneForCard(room, cardId);
    const requiredCount = Math.max(2, room.participants.length);
    const nowRevealed = doneCount >= requiredCount && room.participants.length >= room.targetPlayers;

    if (nowRevealed && !room.revealedCardIds.includes(cardId)) {
      room.revealedCardIds.push(cardId);
    }

    const currentCardId = room.deckCardIds[room.currentIndex];
    if (cardId === currentCardId) {
      room.currentCardHostDone = room.submissions.has(`${cardId}_host`);
      room.currentCardGuestDone = room.submissions.has(`${cardId}_guest`);
    }

    room.updatedAtMs = Date.now();

    const alertOrigin = resolveAppOrigin(req);
    const nowTs = Date.now();
    for (const other of room.participants) {
      if (other.uid !== me.uid) {
        pushNotification(
          other.uid,
          room.code,
          nowRevealed ? 'Réponses révélées !' : 'Réponse scellée en attente',
          nowRevealed
            ? `Toutes les réponses pour la carte en cours du salon ${room.code} sont prêtes.`
            : `${me.name} a scellé sa réponse${room.status === 'paused' ? ' (hors ligne / pause)' : ''}. À votre tour !`,
          nowRevealed ? 'reveal' : 'answer',
        );
        // Send strict offline-only email alert (1 per recipient per room every 6h)
        const isRecipientOffline = nowTs - other.onlineAtMs > OFFLINE_ALERT_THRESHOLD_MS;
        if (isRecipientOffline && other.email && emailEngine.isActive()) {
          void emailEngine.sendOfflineAnswerAlert({
            toEmail: other.email,
            recipientName: other.name,
            senderName: me.name,
            roomCode: room.code,
            appOrigin: alertOrigin,
            isPaused: room.status === 'paused',
          });
        }
      }
    }

    res.json({
      room: publicRoomSnapshot(room),
      role: me.role,
      myUid: me.uid,
      submissions: visibleSubmissionsForParticipant(room, me),
    });
  });

  // Real-time Board Games pause sync (Ludo Royal, Action ou Vérité, Découverte Express)
  app.post('/api/rooms/:code/minigame', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Partie introuvable.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }

    const action = String(req.body?.action || '');
    const now = Date.now();

    if (action === 'open') {
      const kind = String(req.body?.kind || 'ludo') as BoardGameKind;
      if (!['ludo', 'truth_or_dare', 'discovery_quiz'].includes(kind)) {
        res.status(400).json({ error: 'Jeu invalide.' });
        return;
      }
      room.minigame.active = true;
      room.minigame.kind = kind;
      room.minigame.startedByUid = me.uid;
      room.minigame.updatedAtMs = now;
      if (kind === 'ludo' && !room.minigame.ludo) {
        room.minigame.ludo = createServerLudo(room.participants);
      }
      if (kind === 'truth_or_dare' && !room.minigame.truthOrDare) {
        const pool = TOD_DECK.filter((c) => c.intensity === 'doux');
        room.minigame.truthOrDare = {
          intensity: 'doux',
          currentCard: pool[0] || null,
          turnIndex: 0,
          historyCount: 1,
        };
      }
      if (kind === 'discovery_quiz' && !room.minigame.discoveryQuiz) {
        room.minigame.discoveryQuiz = {
          currentCard: QUIZ_DECK[0],
          votes: {},
          round: 1,
        };
      }
      for (const other of room.participants) {
        if (other.uid !== me.uid) {
          pushNotification(
            other.uid,
            room.code,
            'Pause jeu de société !',
            `${me.name} vous invite à jouer à ${kind === 'ludo' ? 'Ludo Royal' : kind === 'truth_or_dare' ? 'Action ou Vérité' : 'Découverte Express'}.`,
            'board_game',
          );
        }
      }
    } else if (action === 'close') {
      room.minigame.active = false;
      room.minigame.updatedAtMs = now;
    } else if (action === 'ludo_reset') {
      room.minigame.ludo = createServerLudo(room.participants);
      room.minigame.active = true;
      room.minigame.kind = 'ludo';
      room.minigame.updatedAtMs = now;
    } else if (action === 'ludo_roll' && room.minigame.ludo) {
      const ludo = room.minigame.ludo;
      if (ludo.phase !== 'roll') {
        res.json({ room: publicRoomSnapshot(room) });
        return;
      }
      const current = ludo.players[ludo.turnIndex];
      const dice = crypto.randomInt(1, 7);
      const movable = ludoMovableIndices(current, dice);
      if (dice === 6 && ludo.consecutiveSixes >= 2) {
        const nextIdx = (ludo.turnIndex + 1) % ludo.players.length;
        ludo.dice = dice;
        ludo.turnIndex = nextIdx;
        ludo.phase = 'roll';
        ludo.consecutiveSixes = 0;
        ludo.lastEvent = `${current.name} a fait trois 6 : au tour de ${ludo.players[nextIdx].name}.`;
      } else if (movable.length === 0) {
        const nextIdx = (ludo.turnIndex + 1) % ludo.players.length;
        ludo.dice = dice;
        ludo.turnIndex = nextIdx;
        ludo.phase = 'roll';
        ludo.consecutiveSixes = 0;
        ludo.lastEvent = `${current.name} a obtenu ${dice} mais aucun pion ne peut avancer.`;
      } else {
        ludo.dice = dice;
        ludo.phase = 'move';
        ludo.consecutiveSixes = dice === 6 ? ludo.consecutiveSixes + 1 : 0;
        ludo.lastEvent = `${current.name} a obtenu ${dice} ! Déplacez un pion.`;
      }
      room.minigame.updatedAtMs = now;
    } else if (action === 'ludo_move' && room.minigame.ludo) {
      const ludo = room.minigame.ludo;
      const tokenIndex = Number(req.body?.tokenIndex);
      if (ludo.phase !== 'move' || ludo.dice === null || !Number.isInteger(tokenIndex) || tokenIndex < 0 || tokenIndex > 3) {
        res.json({ room: publicRoomSnapshot(room) });
        return;
      }
      const current = ludo.players[ludo.turnIndex];
      const movable = ludoMovableIndices(current, ludo.dice);
      if (!movable.includes(tokenIndex)) {
        res.json({ room: publicRoomSnapshot(room) });
        return;
      }
      const oldPos = current.tokens[tokenIndex];
      const newPos = oldPos === -1 ? 0 : oldPos + ludo.dice;
      current.tokens[tokenIndex] = newPos;

      let captured = false;
      const absDest = ludoAbsSq(current.color, newPos);
      if (absDest !== null && !LUDO_SAFE_SQUARES.has(absDest)) {
        for (const other of ludo.players) {
          if (other.uid === current.uid) continue;
          for (let t = 0; t < other.tokens.length; t++) {
            if (ludoAbsSq(other.color, other.tokens[t]) === absDest) {
              other.tokens[t] = -1;
              captured = true;
            }
          }
        }
      }

      if (current.tokens.every((t) => t === 57)) {
        ludo.phase = 'won';
        ludo.winnerUid = current.uid;
        ludo.lastEvent = `Bravo ! ${current.name} remporte la partie de Ludo Royal !`;
      } else {
        const bonus = ludo.dice === 6 || captured || newPos === 57;
        const nextIdx = bonus ? ludo.turnIndex : (ludo.turnIndex + 1) % ludo.players.length;
        ludo.lastEvent = `${current.name} avance${captured ? ' et capture un pion' : ''}. ${
          bonus ? `${current.name} rejoue !` : `Au tour de ${ludo.players[nextIdx].name}.`
        }`;
        ludo.turnIndex = nextIdx;
        ludo.phase = 'roll';
        ludo.dice = null;
        if (!bonus) ludo.consecutiveSixes = 0;
      }
      room.minigame.updatedAtMs = now;
    } else if (action === 'tod_intensity' || action === 'tod_draw') {
      const prev = room.minigame.truthOrDare || {
        intensity: 'doux' as const,
        currentCard: null,
        turnIndex: 0,
        historyCount: 0,
      };
      const intensity =
        action === 'tod_intensity' && ['doux', 'complice', 'intense_18'].includes(String(req.body?.intensity))
          ? (String(req.body?.intensity) as 'doux' | 'complice' | 'intense_18')
          : prev.intensity;
      const requestedKind = req.body?.kind === 'truth' || req.body?.kind === 'dare' ? req.body.kind : null;
      const pool = TOD_DECK.filter((c) => c.intensity === intensity && (!requestedKind || c.kind === requestedKind));
      const picked = pool.length > 0 ? pool[crypto.randomInt(0, pool.length)] : TOD_DECK[0];
      room.minigame.truthOrDare = {
        intensity,
        currentCard: picked,
        turnIndex: (prev.turnIndex + 1) % Math.max(1, room.participants.length),
        historyCount: prev.historyCount + 1,
      };
      room.minigame.updatedAtMs = now;
    } else if (action === 'quiz_next') {
      const prev = room.minigame.discoveryQuiz || { currentCard: QUIZ_DECK[0], votes: {}, round: 0 };
      const nextCard = QUIZ_DECK[prev.round % QUIZ_DECK.length];
      room.minigame.discoveryQuiz = {
        currentCard: nextCard,
        votes: {},
        round: prev.round + 1,
      };
      room.minigame.updatedAtMs = now;
    } else if (action === 'quiz_vote' && room.minigame.discoveryQuiz) {
      const choice = String(req.body?.option || '').slice(0, 60);
      if (choice) {
        room.minigame.discoveryQuiz.votes[me.uid] = choice;
        room.minigame.updatedAtMs = now;
      }
    }

    room.updatedAtMs = now;
    res.json({ room: publicRoomSnapshot(room) });
  });

  // WebRTC & chat signaling relay for HD Video Calls (works without Google/Firestore!)
  app.post('/api/rooms/:code/signal', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Partie introuvable.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const kind = String(req.body?.kind || '') as RelaySignalMessage['kind'];
    if (!['offer', 'answer', 'ice', 'hangup', 'chat'].includes(kind)) {
      res.status(400).json({ error: 'Signal invalide.' });
      return;
    }
    const msg: RelaySignalMessage = {
      id: `sig_${crypto.randomBytes(5).toString('hex')}`,
      fromUid: me.uid,
      fromName: me.name,
      kind,
      payload: req.body?.payload ?? null,
      ts: Date.now(),
    };
    room.signals.push(msg);
    if (room.signals.length > 200) {
      room.signals = room.signals.slice(-200);
    }
    if (kind === 'offer') {
      for (const other of room.participants) {
        if (other.uid !== me.uid) {
          pushNotification(
            other.uid,
            room.code,
            'Appel vidéo HD entrant',
            `${me.name} vous appelle en vidéo depuis le salon ${room.code}.`,
            'video',
          );
        }
      }
    }
    res.json({ ok: true, id: msg.id, ts: msg.ts });
  });

  app.get('/api/rooms/:code/signal', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Partie introuvable.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const since = Number(req.query.since) || 0;
    const signals = room.signals.filter((s) => s.ts > since);
    res.json({ signals, myUid: me.uid });
  });

  // Save 7-day mission note
  app.post('/api/rooms/:code/mission', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Partie introuvable.' });
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const text = String(req.body?.text || '').trim().slice(0, 500);
    if (!text) {
      res.status(400).json({ error: 'Écrivez une mission de 7 jours.' });
      return;
    }
    room.mission = {
      roomCode: room.code,
      text,
      authorUid: me.uid,
      authorName: me.name,
      updatedAtMs: Date.now(),
    };
    room.updatedAtMs = Date.now();
    res.json({ mission: room.mission });
  });

  // Delete room (host only)
  app.delete('/api/rooms/:code', (req: Request, res: Response) => {
    const code = normalizeCode(String(req.params.code));
    const room = rooms.get(code);
    if (!room) {
      res.status(204).end();
      return;
    }
    const me = resolveParticipant(room, req);
    if (!me || me.role !== 'host') {
      res.status(403).json({ error: 'Seul l’hôte peut supprimer cette partie.' });
      return;
    }
    rooms.delete(code);
    res.status(204).end();
  });

  // ---------- Notifications Feed ----------
  app.get('/api/notifications', (req: Request, res: Response) => {
    const uid = sanitizeUid(req.query.uid, '');
    if (!uid) {
      res.json({ notifications: [], unreadCount: 0 });
      return;
    }
    const list = notifications.filter((n) => n.targetUid === uid).slice(0, 30);
    res.json({
      notifications: list,
      unreadCount: list.filter((n) => !n.read).length,
    });
  });

  app.post('/api/notifications/read', (req: Request, res: Response) => {
    const uid = sanitizeUid(req.body?.uid, '');
    if (uid) {
      for (const n of notifications) {
        if (n.targetUid === uid) n.read = true;
      }
    }
    res.json({ ok: true });
  });

  // ---------- Live Location & Pro/Admin Dynamic Map ----------
  app.post('/api/location/update', (req: Request, res: Response) => {
    const id = sanitizeUid(req.body?.id, '');
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Coordonnées invalides.' });
      return;
    }

    const name = sanitizeName(req.body?.name, 'Joueur');
    const avatarDataUrl = sanitizeAvatarDataUrl(req.body?.avatarDataUrl);
    const roomCode = req.body?.roomCode ? normalizeCode(String(req.body.roomCode)) : null;
    const accuracy = Number.isFinite(Number(req.body?.accuracy)) ? Math.round(Number(req.body.accuracy)) : null;
    const heading = Number.isFinite(Number(req.body?.heading)) ? Number(req.body.heading) : null;
    const speed = Number.isFinite(Number(req.body?.speed)) ? Number(req.body.speed) : null;
    const now = Date.now();

    const prev = playerLocations.get(id);
    const trail = prev ? [...prev.trail] : [];
    const last = trail[trail.length - 1];
    if (!last || Math.abs(last.lat - lat) > 0.00005 || Math.abs(last.lng - lng) > 0.00005) {
      trail.push({ lat, lng, ts: now });
      if (trail.length > 25) trail.shift();
    }

    playerLocations.set(id, {
      id,
      name,
      avatarDataUrl: avatarDataUrl || prev?.avatarDataUrl || null,
      roomCode: roomCode || prev?.roomCode || null,
      lat,
      lng,
      accuracy,
      heading,
      speed,
      updatedAtMs: now,
      trail,
    });

    res.json({
      ok: true,
      authorized: authorizedPlayerIds.has(id) || Boolean(roomCode && authorizedRoomCodes.has(roomCode)),
    });
  });

  app.get('/api/location/players', (req: Request, res: Response) => {
    const scope = String(req.query.scope || 'player');
    const viewerId = sanitizeUid(req.query.viewerId, '');
    const roomCode = req.query.roomCode ? normalizeCode(String(req.query.roomCode)) : null;

    const all = Array.from(playerLocations.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);

    if (scope === 'admin') {
      res.json({
        players: all.map((p) => ({
          ...p,
          authorized: authorizedPlayerIds.has(p.id) || Boolean(p.roomCode && authorizedRoomCodes.has(p.roomCode)),
        })),
        authorizedRoomCodes: Array.from(authorizedRoomCodes),
        authorizedPlayerIds: Array.from(authorizedPlayerIds),
      });
      return;
    }

    // Strict privacy gate: players only see peers if authorized by Pro/Admin space!
    const roomAuth = Boolean(roomCode && authorizedRoomCodes.has(roomCode));
    const selfAuth = Boolean(viewerId && authorizedPlayerIds.has(viewerId));
    const visible = all
      .filter((p) => {
        if (viewerId && p.id === viewerId) return true;
        if (!roomAuth && !selfAuth) return false;
        const targetAuth = authorizedPlayerIds.has(p.id) || Boolean(p.roomCode && authorizedRoomCodes.has(p.roomCode));
        if (roomCode && p.roomCode === roomCode && roomAuth) return true;
        return selfAuth && targetAuth;
      })
      .map((p) => ({
        ...p,
        authorized: authorizedPlayerIds.has(p.id) || Boolean(p.roomCode && authorizedRoomCodes.has(p.roomCode)),
      }));

    res.json({
      players: visible,
      viewerAuthorized: roomAuth || selfAuth,
    });
  });

  app.post('/api/location/authorize', (req: Request, res: Response) => {
    const targetType = String(req.body?.targetType || 'player');
    const targetId = String(req.body?.targetId || '').trim();
    const enabled = Boolean(req.body?.enabled);

    if (!targetId) {
      res.status(400).json({ error: 'Cible manquante.' });
      return;
    }
    if (targetType === 'room') {
      const code = normalizeCode(targetId);
      if (enabled) authorizedRoomCodes.add(code);
      else authorizedRoomCodes.delete(code);
    } else {
      const cleanId = sanitizeUid(targetId, '');
      if (enabled) authorizedPlayerIds.add(cleanId);
      else authorizedPlayerIds.delete(cleanId);
    }
    res.json({
      ok: true,
      authorizedRoomCodes: Array.from(authorizedRoomCodes),
      authorizedPlayerIds: Array.from(authorizedPlayerIds),
    });
  });

  app.get('/api/admin/overview', (_req: Request, res: Response) => {
    pruneRooms();
    res.json({
      rooms: Array.from(rooms.values())
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
        .map(publicRoomSnapshot),
      activeLocationCount: playerLocations.size,
      authorizedRoomCodes: Array.from(authorizedRoomCodes),
      authorizedPlayerIds: Array.from(authorizedPlayerIds),
      notificationCount: notifications.length,
    });
  });

  // ---------- Quota-Protected Transactional Email Routes (100/day max) ----------
  app.get('/api/email/status', (_req: Request, res: Response) => {
    const snap = emailEngine.getQuotaSnapshot();
    res.json({
      configured: snap.configured,
      active: snap.active,
      frozen: snap.frozen,
      dailyLimit: snap.dailyLimit,
      securityReserve: snap.securityReserve,
      playerBudget: snap.playerBudget,
    });
  });

  app.post('/api/email/request-confirmation', async (req: Request, res: Response) => {
    const email = normalizeEmailAddress(req.body?.email);
    const pseudo = sanitizeName(req.body?.pseudo, 'Joueur');
    const playerId = req.body?.playerId ? sanitizeUid(req.body.playerId, '') : null;
    if (!isValidEmailAddress(email)) {
      res.status(400).json({ sent: false, configured: emailEngine.isConfigured(), reason: 'invalid_email' });
      return;
    }
    const result = await emailEngine.sendPlayerConfirmationEmail({
      email,
      pseudo,
      playerId,
      appOrigin: resolveAppOrigin(req),
    });
    const okStatus = result.sent || result.reason === 'not_configured' || result.reason === 'frozen_no_domain';
    res.status(okStatus ? 200 : 429).json(result);
  });

  app.post('/api/email/confirm', (req: Request, res: Response) => {
    const token = String(req.body?.token || '').trim();
    const verified = emailEngine.verifyPlayerConfirmationToken(token);
    if (!verified.ok) {
      res.status(400).json(verified);
      return;
    }
    res.json(verified);
  });

  app.get('/api/email/admin/quota', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin.ok) {
      res.status(403).json({ error: 'Accès réservé à l’administrateur vérifié.' });
      return;
    }
    res.json({ quota: emailEngine.getQuotaSnapshot() });
  });

  app.post('/api/email/admin/code-otp', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin.ok) {
      res.status(403).json({ sent: false, error: 'Accès réservé à l’administrateur vérifié.' });
      return;
    }
    const result = await emailEngine.sendAdminCodeChangeOtp({ email: admin.email });
    const okStatus = result.sent || result.reason === 'not_configured' || result.reason === 'frozen_no_domain';
    res.status(okStatus ? 200 : 429).json(result);
  });

  app.post('/api/email/admin/code-otp/verify', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin.ok) {
      res.status(403).json({ ok: false, error: 'Accès réservé à l’administrateur vérifié.' });
      return;
    }
    const verified = emailEngine.verifyAdminCodeChangeOtp(String(req.body?.code || ''));
    if (!verified.ok) {
      res.status(400).json(verified);
      return;
    }
    res.json(verified);
  });

  app.post('/api/email/admin/code-changed', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin.ok) {
      res.status(403).json({ ok: false, error: 'Accès réservé à l’administrateur vérifié.' });
      return;
    }
    if (emailEngine.isActive()) {
      const approvalToken = String(req.body?.approvalToken || '');
      if (!emailEngine.consumeAdminCodeChangeApproval(approvalToken)) {
        res.status(403).json({ ok: false, error: 'Validation par code e-mail unique requise.' });
        return;
      }
      const alertRes = await emailEngine.sendAdminCodeChangedAlert({ email: admin.email });
      res.json({ ok: true, alert: alertRes });
      return;
    }
    res.json({ ok: true, configured: emailEngine.isConfigured(), frozen: emailEngine.isFrozen() });
  });

  app.post('/api/email/admin/toggle', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin.ok) {
      res.status(403).json({ error: 'Accès réservé à l’administrateur vérifié.' });
      return;
    }
    const active = Boolean(req.body?.active);
    const quota = emailEngine.setDomainVerified(active);
    res.json({ ok: true, quota });
  });

  app.post('/api/email/admin/lockout-alert', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin.ok) {
      res.status(403).json({ ok: false, error: 'Accès refusé.' });
      return;
    }
    if (!emailEngine.isActive()) {
      res.json({ ok: true, frozen: true });
      return;
    }
    const failedAttempts = Math.max(1, Math.min(100, Number(req.body?.failedAttempts) || 5));
    const result = await emailEngine.sendAdminLockoutAlert({ failedAttempts, email: admin.email });
    res.json({ ok: true, result });
  });

  // ---------- Opt-In Player Discovery (Level 2+, strict consent, zero contact leak) ----------
  type CoupleProfile = 'mf' | 'ff' | 'mm' | 'inclusive';
  type InviteStatus = 'pending' | 'accepted' | 'declined';

  interface ServerDiscoveryProfile {
    id: string;
    pseudo: string;
    profile: CoupleProfile;
    level: number;
    points: number;
    bio: string;
    visible: boolean;
    updatedAtMs: number;
    editToken: string;
  }

  interface ServerDiscoveryInvite {
    id: string;
    fromId: string;
    fromPseudo: string;
    fromLevel: number;
    fromProfile: CoupleProfile;
    toId: string;
    toPseudo: string;
    message: string;
    status: InviteStatus;
    roomCode: string | null;
    createdAtMs: number;
  }

  const VALID_PROFILES = new Set<string>(['mf', 'ff', 'mm', 'inclusive']);
  const DISCOVERY_MIN_LEVEL = 2;
  const DISCOVERY_TTL_MS = 1000 * 60 * 60 * 24 * 14;
  const MAX_DISCOVERY_PROFILES = 500;
  const MAX_DISCOVERY_INVITES = 1000;

  const discoveryProfiles = new Map<string, ServerDiscoveryProfile>();
  const discoveryInvites = new Map<string, ServerDiscoveryInvite>();

  const pruneDiscovery = (): void => {
    const cutoff = Date.now() - DISCOVERY_TTL_MS;
    for (const [id, p] of discoveryProfiles.entries()) {
      if (p.updatedAtMs < cutoff) discoveryProfiles.delete(id);
    }
    while (discoveryProfiles.size > MAX_DISCOVERY_PROFILES) {
      const oldest = discoveryProfiles.keys().next().value;
      if (!oldest) break;
      discoveryProfiles.delete(oldest);
    }
    while (discoveryInvites.size > MAX_DISCOVERY_INVITES) {
      const oldest = discoveryInvites.keys().next().value;
      if (!oldest) break;
      discoveryInvites.delete(oldest);
    }
  };

  const publicDiscoveryProfile = (p: ServerDiscoveryProfile) => ({
    id: p.id,
    pseudo: p.pseudo,
    profile: p.profile,
    level: p.level,
    points: p.points,
    bio: p.bio,
    visible: p.visible,
    updatedAtMs: p.updatedAtMs,
  });

  const sanitizeCoupleProfile = (raw: unknown): CoupleProfile => {
    const s = String(raw || '');
    return VALID_PROFILES.has(s) ? (s as CoupleProfile) : 'inclusive';
  };

  const sanitizeSingleLine = (raw: unknown, maxLen: number): string =>
    String(raw || '').replace(/\s+/g, ' ').trim().slice(0, maxLen);

  app.get('/api/discovery', (req: Request, res: Response) => {
    pruneDiscovery();
    const filter = String(req.query.profile || 'all');
    const excludeId = sanitizeUid(req.query.excludeId, '');
    const list = Array.from(discoveryProfiles.values())
      .filter((p) => {
        if (!p.visible) return false;
        if (excludeId && p.id === excludeId) return false;
        if (filter !== 'all' && VALID_PROFILES.has(filter) && p.profile !== filter) return false;
        return true;
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 100)
      .map(publicDiscoveryProfile);
    res.json({ profiles: list });
  });

  app.post('/api/discovery/profile', (req: Request, res: Response) => {
    pruneDiscovery();
    const rawId = sanitizeUid(req.body?.id, '');
    if (!rawId) {
      res.status(400).json({ error: 'Identifiant de profil invalide.' });
      return;
    }
    const existing = discoveryProfiles.get(rawId);
    const providedToken = String(req.header('x-player-token') || '');
    if (existing && providedToken !== existing.editToken) {
      res.status(403).json({ error: 'Accès non autorisé à ce profil de rencontre.' });
      return;
    }
    const visible = Boolean(req.body?.visible);
    const consent = Boolean(req.body?.consent);
    const level = Math.max(1, Math.min(20, Math.floor(Number(req.body?.level) || 1)));
    const points = Math.max(0, Math.min(1000000, Math.floor(Number(req.body?.points) || 0)));

    if (visible && level < DISCOVERY_MIN_LEVEL) {
      res.status(403).json({ error: `Le niveau ${DISCOVERY_MIN_LEVEL} est requis pour apparaître dans les rencontres.` });
      return;
    }
    if (visible && !consent) {
      res.status(400).json({ error: 'Confirmez votre consentement explicite pour être visible des autres joueurs.' });
      return;
    }
    const editToken = existing ? existing.editToken : makeToken();
    const record: ServerDiscoveryProfile = {
      id: rawId,
      pseudo: sanitizeName(req.body?.pseudo, 'Joueur'),
      profile: sanitizeCoupleProfile(req.body?.profile),
      level,
      points,
      bio: sanitizeSingleLine(req.body?.bio, 160),
      visible,
      updatedAtMs: Date.now(),
      editToken,
    };
    discoveryProfiles.set(rawId, record);
    res.status(existing ? 200 : 201).json({ profile: publicDiscoveryProfile(record), token: editToken });
  });

  app.delete('/api/discovery/profile/:id', (req: Request, res: Response) => {
    const id = sanitizeUid(String(req.params.id), '');
    const existing = discoveryProfiles.get(id);
    if (!existing) {
      res.status(204).end();
      return;
    }
    const providedToken = String(req.header('x-player-token') || '');
    if (providedToken !== existing.editToken) {
      res.status(403).json({ error: 'Accès non autorisé.' });
      return;
    }
    discoveryProfiles.delete(id);
    res.status(204).end();
  });

  app.post('/api/discovery/invite', (req: Request, res: Response) => {
    pruneDiscovery();
    const fromId = sanitizeUid(req.body?.fromProfileId, '');
    const toId = sanitizeUid(req.body?.toProfileId, '');
    if (!fromId || !toId || fromId === toId) {
      res.status(400).json({ error: 'Invitation invalide.' });
      return;
    }
    const sender = discoveryProfiles.get(fromId);
    const recipient = discoveryProfiles.get(toId);
    if (!sender) {
      res.status(400).json({ error: 'Activez d’abord votre profil pour inviter un autre joueur.' });
      return;
    }
    const providedToken = String(req.header('x-player-token') || '');
    if (providedToken !== sender.editToken) {
      res.status(403).json({ error: 'Authentification du profil invalide.' });
      return;
    }
    if (!recipient || !recipient.visible) {
      res.status(404).json({ error: 'Ce profil n’est plus disponible aux rencontres.' });
      return;
    }
    for (const existing of discoveryInvites.values()) {
      if (existing.fromId === fromId && existing.toId === toId && existing.status === 'pending') {
        res.status(200).json({ invite: existing });
        return;
      }
    }
    const invite: ServerDiscoveryInvite = {
      id: `inv_${crypto.randomBytes(6).toString('hex')}`,
      fromId: sender.id,
      fromPseudo: sender.pseudo,
      fromLevel: sender.level,
      fromProfile: sender.profile,
      toId: recipient.id,
      toPseudo: recipient.pseudo,
      message: sanitizeSingleLine(req.body?.message, 180) || 'Envie de partager une partie bienveillante ensemble ?',
      status: 'pending',
      roomCode: null,
      createdAtMs: Date.now(),
    };
    discoveryInvites.set(invite.id, invite);
    res.status(201).json({ invite });
  });

  app.get('/api/discovery/invites', (req: Request, res: Response) => {
    pruneDiscovery();
    const profileId = sanitizeUid(req.query.profileId, '');
    const owner = discoveryProfiles.get(profileId);
    if (!owner) {
      res.json({ incoming: [], outgoing: [], matchedRooms: {} });
      return;
    }
    const providedToken = String(req.header('x-player-token') || '');
    if (providedToken !== owner.editToken) {
      res.status(403).json({ error: 'Accès non autorisé aux invitations.' });
      return;
    }
    const incoming: ServerDiscoveryInvite[] = [];
    const outgoing: ServerDiscoveryInvite[] = [];
    const matchedRooms: Record<string, { room: ReturnType<typeof publicRoomSnapshot>; role: PartnerRole; token: string }> = {};
    for (const inv of discoveryInvites.values()) {
      if (inv.toId === profileId) {
        incoming.push(inv);
        if (inv.status === 'accepted' && inv.roomCode) {
          const room = rooms.get(inv.roomCode);
          if (room && room.guestToken) {
            matchedRooms[inv.roomCode] = { room: publicRoomSnapshot(room), role: 'guest', token: room.guestToken };
          }
        }
      } else if (inv.fromId === profileId) {
        outgoing.push(inv);
        if (inv.status === 'accepted' && inv.roomCode) {
          const room = rooms.get(inv.roomCode);
          if (room) {
            matchedRooms[inv.roomCode] = { room: publicRoomSnapshot(room), role: 'host', token: room.hostToken };
          }
        }
      }
    }
    incoming.sort((a, b) => b.createdAtMs - a.createdAtMs);
    outgoing.sort((a, b) => b.createdAtMs - a.createdAtMs);
    res.json({ incoming, outgoing, matchedRooms });
  });

  app.post('/api/discovery/invites/:inviteId/respond', (req: Request, res: Response) => {
    const inviteId = String(req.params.inviteId || '').trim();
    const invite = discoveryInvites.get(inviteId);
    if (!invite) {
      res.status(404).json({ error: 'Invitation introuvable.' });
      return;
    }
    const recipient = discoveryProfiles.get(invite.toId);
    const providedToken = String(req.header('x-player-token') || '');
    if (!recipient || providedToken !== recipient.editToken) {
      res.status(403).json({ error: 'Seul le destinataire peut répondre à cette invitation.' });
      return;
    }
    if (invite.status !== 'pending') {
      const existingRoom = invite.roomCode ? rooms.get(invite.roomCode) : undefined;
      res.json({
        invite,
        ...(existingRoom && existingRoom.guestToken
          ? { matchedRoom: { room: publicRoomSnapshot(existingRoom), role: 'guest' as PartnerRole, token: existingRoom.guestToken } }
          : {}),
      });
      return;
    }
    const accept = Boolean(req.body?.accept);
    if (!accept) {
      invite.status = 'declined';
      res.json({ invite });
      return;
    }
    pruneRooms();
    const room = createRelayRoomRecord({
      hostUid: invite.fromId,
      hostName: invite.fromPseudo,
      targetPlayers: 2,
      selectedThemeIds: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'],
      avatarDataUrl: null,
      whatsappPhone: '',
    });
    if (!room) {
      res.status(503).json({ error: 'Impossible de créer le salon privé.' });
      return;
    }
    const guestToken = makeToken();
    const now = Date.now();
    room.guestUid = invite.toId;
    room.guestName = invite.toPseudo;
    room.guestToken = guestToken;
    room.participants.push({
      uid: invite.toId,
      name: invite.toPseudo,
      role: 'guest',
      seatIndex: 1,
      token: guestToken,
      avatarDataUrl: null,
      whatsappPhone: '',
      email: '',
      mood: null,
      joinedAtMs: now,
      onlineAtMs: now,
    });
    invite.status = 'accepted';
    invite.roomCode = room.code;

    res.json({
      invite,
      matchedRoom: {
        room: publicRoomSnapshot(room),
        role: 'guest' as PartnerRole,
        token: guestToken,
      },
    });
  });

  // ---------- Encrypted Presence Ticker, Pro Registry & Live Runtime Config ----------
  type PresenceType = 'visitor' | 'player' | 'google';
  type PresenceStatus = 'en_ligne' | 'en_salon' | 'en_partie' | 'en_pause' | 'hors_ligne';
  interface PresenceEntry {
    id: string;
    maskedRef: string;
    type: PresenceType;
    pseudo: string;
    email: string;
    status: PresenceStatus;
    roomCode: string | null;
    points: number;
    firstSeenMs: number;
    lastSeenMs: number;
    adminNote: string;
  }
  interface RuntimePublicConfig {
    festiveEnabled: boolean;
    festiveEndDate: string;
    festiveIntensity: 'doux' | 'enchante';
    festiveMessage: string;
    tickerEnabled: boolean;
    tickerLabel: string;
    couple100Enabled: boolean;
    capsuleEnabled: boolean;
    repairEnabled: boolean;
    privacyEnabled: boolean;
    customCardsEnabled: boolean;
    maintenanceMode?: boolean;
    announcement?: string;
    loyaltyMultiplier?: number;
    boardGamesEnabled?: boolean;
    locationEnabled?: boolean;
    updatedAtMs: number;
  }

  const DATA_DIR = path.resolve(__dirname, '.data');
  const REGISTRY_FILE = path.join(DATA_DIR, 'registry.json');
  const RUNTIME_CFG_FILE = path.join(DATA_DIR, 'runtime-config.json');
  const PRESENCE_ONLINE_MS = 45 * 1000;
  const MASK_SALT = process.env.PRESENCE_MASK_SALT || 'rn_encrypted_band_v1';

  const DEFAULT_RUNTIME_CONFIG: RuntimePublicConfig = {
    festiveEnabled: true,
    festiveEndDate: '2027-01-05',
    festiveIntensity: 'doux',
    festiveMessage: 'Belles fêtes de fin d’année — prenez soin de votre complicité',
    tickerEnabled: true,
    tickerLabel: 'Bande passante cryptée',
    couple100Enabled: true,
    capsuleEnabled: true,
    repairEnabled: true,
    privacyEnabled: true,
    customCardsEnabled: true,
    updatedAtMs: Date.now(),
  };

  const presenceRegistry = new Map<string, PresenceEntry>();
  let runtimePublicConfig: RuntimePublicConfig = { ...DEFAULT_RUNTIME_CONFIG };

  function loadJsonSafe<T>(filePath: string, fallback: T): T {
    try {
      if (!fs.existsSync(filePath)) return fallback;
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
    } catch {
      return fallback;
    }
  }

  function saveJsonSafe(filePath: string, value: unknown): void {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
    } catch {
      // Fallback to in-memory only if filesystem is read-only.
    }
  }

  const initialRegistry = loadJsonSafe<PresenceEntry[]>(REGISTRY_FILE, []);
  if (Array.isArray(initialRegistry)) {
    for (const entry of initialRegistry.slice(0, 500)) {
      if (entry && typeof entry.id === 'string' && entry.id) {
        presenceRegistry.set(entry.id, entry);
      }
    }
  }
  const initialRuntimeCfg = loadJsonSafe<Partial<RuntimePublicConfig>>(RUNTIME_CFG_FILE, {});
  runtimePublicConfig = {
    ...DEFAULT_RUNTIME_CONFIG,
    ...initialRuntimeCfg,
  };

  function makeMaskedRef(id: string, type: PresenceType): string {
    const hash = crypto
      .createHash('sha256')
      .update(`${MASK_SALT}:${id}`)
      .digest('hex')
      .slice(0, 4)
      .toUpperCase();
    const prefix = type === 'visitor' ? 'V' : 'J';
    return `${prefix}-${hash}`;
  }

  function effectivePresenceStatus(entry: PresenceEntry, nowMs: number): PresenceStatus {
    if (nowMs - entry.lastSeenMs > PRESENCE_ONLINE_MS) return 'hors_ligne';
    return entry.status === 'hors_ligne' ? 'en_ligne' : entry.status;
  }

  function presenceStatusLabel(status: PresenceStatus): string {
    switch (status) {
      case 'en_partie':
        return 'En partie';
      case 'en_salon':
        return 'En salon';
      case 'en_pause':
        return 'En pause';
      case 'en_ligne':
        return 'En ligne';
      default:
        return 'Hors ligne';
    }
  }

  let registryPersistTimer: NodeJS.Timeout | null = null;
  function schedulePersistRegistry(): void {
    if (registryPersistTimer) return;
    registryPersistTimer = setTimeout(() => {
      registryPersistTimer = null;
      const list = Array.from(presenceRegistry.values())
        .sort((a, b) => b.lastSeenMs - a.lastSeenMs)
        .slice(0, 500);
      saveJsonSafe(REGISTRY_FILE, list);
    }, 1500);
  }

  app.post('/api/presence/heartbeat', (req: Request, res: Response) => {
    const rawId = sanitizeUid(req.body?.id, '');
    if (!rawId) {
      res.status(400).json({ error: 'Identifiant requis.' });
      return;
    }
    const rawType = String(req.body?.type || 'visitor');
    const type: PresenceType =
      rawType === 'google' ? 'google' : rawType === 'player' ? 'player' : 'visitor';
    const rawStatus = String(req.body?.status || 'en_ligne');
    const allowedStatuses = new Set<PresenceStatus>([
      'en_ligne',
      'en_salon',
      'en_partie',
      'en_pause',
      'hors_ligne',
    ]);
    const status: PresenceStatus = allowedStatuses.has(rawStatus as PresenceStatus)
      ? (rawStatus as PresenceStatus)
      : 'en_ligne';
    const pseudo = sanitizeSingleLine(req.body?.pseudo, 40);
    const email = sanitizeOptionalEmail(req.body?.email);
    const roomCodeRaw = String(req.body?.roomCode || '').trim().toUpperCase();
    const roomCode = isValidCode(roomCodeRaw) ? roomCodeRaw : null;
    const points = Math.max(0, Math.min(1000000, Math.round(Number(req.body?.points) || 0)));
    const now = Date.now();

    const prev = presenceRegistry.get(rawId);
    const nextType: PresenceType =
      type === 'google' || prev?.type === 'google'
        ? 'google'
        : type === 'player' || prev?.type === 'player'
          ? 'player'
          : 'visitor';
    const entry: PresenceEntry = {
      id: rawId,
      maskedRef: makeMaskedRef(rawId, nextType),
      type: nextType,
      pseudo: pseudo || prev?.pseudo || '',
      email: email || prev?.email || '',
      status,
      roomCode,
      points: Math.max(points, prev?.points || 0),
      firstSeenMs: prev?.firstSeenMs || now,
      lastSeenMs: now,
      adminNote: prev?.adminNote || '',
    };
    presenceRegistry.set(rawId, entry);
    if (presenceRegistry.size > 600) {
      const oldest = Array.from(presenceRegistry.values())
        .sort((a, b) => a.lastSeenMs - b.lastSeenMs)
        .slice(0, presenceRegistry.size - 500);
      for (const item of oldest) presenceRegistry.delete(item.id);
    }
    schedulePersistRegistry();
    res.json({ ok: true, ref: entry.maskedRef });
  });

  app.get('/api/presence/public', (_req: Request, res: Response) => {
    const now = Date.now();
    let activeVisitors = 0;
    let activePlayers = 0;
    let totalRegistered = 0;
    const items: Array<{ ref: string; roleLabel: string; status: PresenceStatus; statusLabel: string }> = [];

    const sorted = Array.from(presenceRegistry.values()).sort((a, b) => b.lastSeenMs - a.lastSeenMs);
    for (const entry of sorted) {
      if (entry.type !== 'visitor') totalRegistered += 1;
      const effStatus = effectivePresenceStatus(entry, now);
      if (effStatus !== 'hors_ligne') {
        if (entry.type === 'visitor') activeVisitors += 1;
        else activePlayers += 1;
        if (items.length < 12) {
          items.push({
            ref: entry.maskedRef,
            roleLabel: entry.type === 'visitor' ? 'Visiteur' : 'Joueur',
            status: effStatus,
            statusLabel: presenceStatusLabel(effStatus),
          });
        }
      }
    }

    res.json({
      activeVisitors,
      activePlayers,
      onlineCount: activeVisitors + activePlayers,
      totalRegistered,
      items,
      updatedAtMs: now,
    });
  });

  app.get('/api/admin/registry', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearer(req);
    if (!authCheck.ok) {
      res.status(403).json({ error: 'Accès réservé à l’espace Pro authentifié.' });
      return;
    }
    const now = Date.now();
    let onlineCount = 0;
    let inGameCount = 0;
    let registeredCount = 0;
    let visitorCount = 0;

    const entries = Array.from(presenceRegistry.values())
      .map((entry) => {
        const effStatus = effectivePresenceStatus(entry, now);
        if (effStatus !== 'hors_ligne') onlineCount += 1;
        if (effStatus === 'en_partie' || effStatus === 'en_salon') inGameCount += 1;
        if (entry.type === 'visitor') visitorCount += 1;
        else registeredCount += 1;
        return {
          id: entry.id,
          maskedRef: entry.maskedRef,
          type: entry.type,
          pseudo: entry.pseudo,
          email: entry.email,
          status: effStatus,
          statusLabel: presenceStatusLabel(effStatus),
          roomCode: entry.roomCode,
          points: entry.points,
          firstSeenMs: entry.firstSeenMs,
          lastSeenMs: entry.lastSeenMs,
          adminNote: entry.adminNote,
        };
      })
      .sort((a, b) => {
        const aOnline = a.status !== 'hors_ligne' ? 1 : 0;
        const bOnline = b.status !== 'hors_ligne' ? 1 : 0;
        if (aOnline !== bOnline) return bOnline - aOnline;
        return b.lastSeenMs - a.lastSeenMs;
      });

    res.json({
      entries,
      summary: {
        total: entries.length,
        onlineCount,
        inGameCount,
        registeredCount,
        visitorCount,
      },
      updatedAtMs: now,
    });
  });

  app.post('/api/admin/registry/:id/note', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearer(req);
    if (!authCheck.ok) {
      res.status(403).json({ error: 'Accès réservé à l’espace Pro authentifié.' });
      return;
    }
    const targetId = sanitizeUid(String(req.params.id || ''), '');
    const entry = presenceRegistry.get(targetId);
    if (!entry) {
      res.status(404).json({ error: 'Profil introuvable dans le registre.' });
      return;
    }
    entry.adminNote = sanitizeSingleLine(req.body?.note, 260);
    presenceRegistry.set(targetId, entry);
    schedulePersistRegistry();
    res.json({ ok: true, id: entry.id, adminNote: entry.adminNote });
  });

  app.get('/api/public/runtime-config', (_req: Request, res: Response) => {
    res.json(runtimePublicConfig);
  });

  app.post('/api/admin/runtime-config', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearer(req);
    if (!authCheck.ok) {
      res.status(403).json({ error: 'Accès réservé à l’espace Pro authentifié.' });
      return;
    }
    const body = req.body || {};
    const endDateRaw = String(body.festiveEndDate || runtimePublicConfig.festiveEndDate).trim();
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(endDateRaw) ? endDateRaw : '2027-01-05';
    runtimePublicConfig = {
      ...runtimePublicConfig,
      festiveEnabled: body.festiveEnabled !== false,
      festiveEndDate: validDate,
      festiveIntensity: body.festiveIntensity === 'enchante' ? 'enchante' : 'doux',
      festiveMessage: sanitizeSingleLine(
        body.festiveMessage ?? runtimePublicConfig.festiveMessage,
        180,
      ),
      tickerEnabled: body.tickerEnabled !== false,
      tickerLabel: sanitizeSingleLine(
        body.tickerLabel || runtimePublicConfig.tickerLabel || 'Bande passante cryptée',
        60,
      ),
      couple100Enabled: body.couple100Enabled !== false,
      capsuleEnabled: body.capsuleEnabled !== false,
      repairEnabled: body.repairEnabled !== false,
      privacyEnabled: body.privacyEnabled !== false,
      customCardsEnabled: body.customCardsEnabled !== false,
      ...(typeof body.maintenanceMode === 'boolean' ? { maintenanceMode: body.maintenanceMode } : {}),
      ...(typeof body.announcement === 'string' ? { announcement: sanitizeSingleLine(body.announcement, 240) } : {}),
      ...(typeof body.loyaltyMultiplier === 'number'
        ? { loyaltyMultiplier: Math.max(1, Math.min(5, Math.round(body.loyaltyMultiplier))) }
        : {}),
      ...(typeof body.boardGamesEnabled === 'boolean' ? { boardGamesEnabled: body.boardGamesEnabled } : {}),
      ...(typeof body.locationEnabled === 'boolean' ? { locationEnabled: body.locationEnabled } : {}),
      updatedAtMs: Date.now(),
    };
    saveJsonSafe(RUNTIME_CFG_FILE, runtimePublicConfig);
    res.json({ ok: true, config: runtimePublicConfig });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (req: Request, res: Response) => {
        if (!fs.existsSync(indexPath)) {
          res.status(404).end();
          return;
        }
        const origin = resolveAppOrigin(req);
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        const withAbsoluteOg = rawHtml
          .replaceAll('content="/og-image.jpg"', `content="${origin}/og-image.jpg"`)
          .replace('content="https://retrouvons-nous.app/"', `content="${origin}/"`);
        res.type('html').send(withAbsoluteOg);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Retrouvons-nous server listening on http://localhost:${PORT}`);
  });
}

void startServer();
