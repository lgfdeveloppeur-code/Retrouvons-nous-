import {
  type DiscoveryInvite,
  type DiscoveryProfile,
  sanitizeDiscoveryBio,
  sanitizeInviteMessage,
} from '../game/discovery';
import { type CoupleProfile } from '../game/personalize';
import { type PartnerRole } from '../game/rules';
import { type CloudRoom } from './roomsService';

const MY_PROFILE_KEY = 'rn_discovery_my_profile_v1';
const MY_TOKEN_KEY = 'rn_discovery_my_token_v1';
const BLOCKED_KEY = 'rn_discovery_blocked_v1';
const LOCAL_PROFILES_KEY = 'rn_discovery_profiles_local_v1';
const LOCAL_INVITES_KEY = 'rn_discovery_invites_local_v1';
const BROADCAST_NAME = 'rn_discovery_sync_v1';

export function loadMyDiscoveryProfile(): DiscoveryProfile | null {
  try {
    const raw = localStorage.getItem(MY_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveMyDiscoveryProfile(profile: DiscoveryProfile | null): void {
  try {
    if (profile) localStorage.setItem(MY_PROFILE_KEY, JSON.stringify(profile));
    else localStorage.removeItem(MY_PROFILE_KEY);
  } catch {
    // ignore
  }
}

export function loadMyDiscoveryToken(): string | null {
  try {
    return localStorage.getItem(MY_TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveMyDiscoveryToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(MY_TOKEN_KEY, token);
    else localStorage.removeItem(MY_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function loadBlockedDiscoveryIds(): string[] {
  try {
    const raw = localStorage.getItem(BLOCKED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function blockDiscoveryProfile(id: string): string[] {
  const next = Array.from(new Set([...loadBlockedDiscoveryIds(), id]));
  try {
    localStorage.setItem(BLOCKED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function notifyBroadcast(): void {
  try {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(BROADCAST_NAME);
    ch.postMessage({ ts: Date.now() });
    ch.close();
  } catch {
    // ignore
  }
}

function loadLocalProfiles(): DiscoveryProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalProfiles(list: DiscoveryProfile[]): void {
  try {
    localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(list.slice(0, 100)));
    notifyBroadcast();
  } catch {
    // ignore
  }
}

function loadLocalInvites(): DiscoveryInvite[] {
  try {
    const raw = localStorage.getItem(LOCAL_INVITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalInvites(list: DiscoveryInvite[]): void {
  try {
    localStorage.setItem(LOCAL_INVITES_KEY, JSON.stringify(list.slice(0, 100)));
    notifyBroadcast();
  } catch {
    // ignore
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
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

function isOfflineApiErr(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('Failed to fetch') ||
    msg.includes('NetworkError') ||
    msg.includes('aborted') ||
    msg.includes('HTTP_404') ||
    msg.includes('Unexpected token')
  );
}

export async function listDiscoveryProfiles(
  filter: 'all' | CoupleProfile = 'all',
  excludeId?: string | null,
): Promise<DiscoveryProfile[]> {
  try {
    const params = new URLSearchParams();
    params.set('profile', filter);
    if (excludeId) params.set('excludeId', excludeId);
    const data = await fetchJson<{ profiles: DiscoveryProfile[] }>(`/api/discovery?${params.toString()}`);
    return Array.isArray(data.profiles) ? data.profiles : [];
  } catch (err) {
    if (!isOfflineApiErr(err)) throw err;
    return loadLocalProfiles();
  }
}

export async function upsertDiscoveryProfile(params: {
  id: string;
  pseudo: string;
  profile: CoupleProfile;
  level: number;
  points: number;
  bio: string;
  visible: boolean;
  consent: boolean;
}): Promise<DiscoveryProfile> {
  const existingToken = loadMyDiscoveryToken();
  const cleanPayload = {
    id: params.id,
    pseudo: params.pseudo.trim().slice(0, 40),
    profile: params.profile,
    level: params.level,
    points: params.points,
    bio: sanitizeDiscoveryBio(params.bio),
    visible: params.visible,
    consent: params.consent,
  };

  try {
    const data = await fetchJson<{ profile: DiscoveryProfile; token: string }>(
      '/api/discovery/profile',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(existingToken ? { 'x-player-token': existingToken } : {}),
        },
        body: JSON.stringify(cleanPayload),
      },
    );
    saveMyDiscoveryProfile(data.profile);
    if (data.token) saveMyDiscoveryToken(data.token);
    return data.profile;
  } catch (err) {
    if (!isOfflineApiErr(err)) throw err;
    const localRec: DiscoveryProfile = {
      id: cleanPayload.id,
      pseudo: cleanPayload.pseudo,
      profile: cleanPayload.profile,
      level: cleanPayload.level,
      points: cleanPayload.points,
      bio: cleanPayload.bio,
      visible: cleanPayload.visible,
      updatedAtMs: Date.now(),
    };
    const nextList = [localRec, ...loadLocalProfiles().filter((p) => p.id !== localRec.id)];
    saveLocalProfiles(nextList);
    saveMyDiscoveryProfile(localRec);
    return localRec;
  }
}

export async function removeMyDiscoveryProfile(id: string): Promise<void> {
  const token = loadMyDiscoveryToken();
  try {
    await fetchJson<void>(`/api/discovery/profile/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: token ? { 'x-player-token': token } : undefined,
    });
  } catch {
    // ignore offline error
  }
  saveLocalProfiles(loadLocalProfiles().filter((p) => p.id !== id));
  saveMyDiscoveryProfile(null);
}

export async function sendDiscoveryInvite(params: {
  fromProfileId: string;
  toProfileId: string;
  message: string;
}): Promise<DiscoveryInvite> {
  const token = loadMyDiscoveryToken();
  const cleanMsg = sanitizeInviteMessage(params.message);

  try {
    const data = await fetchJson<{ invite: DiscoveryInvite }>('/api/discovery/invite', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'x-player-token': token } : {}),
      },
      body: JSON.stringify({
        fromProfileId: params.fromProfileId,
        toProfileId: params.toProfileId,
        message: cleanMsg,
      }),
    });
    return data.invite;
  } catch (err) {
    if (!isOfflineApiErr(err)) throw err;
    const myProf = loadMyDiscoveryProfile();
    const target = loadLocalProfiles().find((p) => p.id === params.toProfileId);
    const inv: DiscoveryInvite = {
      id: `inv_${Date.now().toString(36)}`,
      fromId: params.fromProfileId,
      fromPseudo: myProf?.pseudo || 'Joueur',
      fromLevel: myProf?.level || 2,
      fromProfile: myProf?.profile || 'inclusive',
      toId: params.toProfileId,
      toPseudo: target?.pseudo || 'Joueur',
      message: cleanMsg || 'Envie de partager une partie bienveillante ensemble ?',
      status: 'pending',
      roomCode: null,
      createdAtMs: Date.now(),
    };
    saveLocalInvites([inv, ...loadLocalInvites()]);
    return inv;
  }
}

export async function listMyDiscoveryInvites(profileId: string): Promise<{
  incoming: DiscoveryInvite[];
  outgoing: DiscoveryInvite[];
  matchedRooms: Record<string, { room: CloudRoom; role: PartnerRole; token: string }>;
}> {
  const token = loadMyDiscoveryToken();
  if (!token) {
    const all = loadLocalInvites();
    return {
      incoming: all.filter((i) => i.toId === profileId),
      outgoing: all.filter((i) => i.fromId === profileId),
      matchedRooms: {},
    };
  }
  try {
    const data = await fetchJson<{
      incoming: DiscoveryInvite[];
      outgoing: DiscoveryInvite[];
      matchedRooms?: Record<string, { room: CloudRoom; role: PartnerRole; token: string }>;
    }>(`/api/discovery/invites?profileId=${encodeURIComponent(profileId)}`, {
      method: 'GET',
      headers: { 'x-player-token': token },
    });
    return {
      incoming: data.incoming || [],
      outgoing: data.outgoing || [],
      matchedRooms: data.matchedRooms || {},
    };
  } catch (err) {
    if (!isOfflineApiErr(err)) throw err;
    const all = loadLocalInvites();
    return {
      incoming: all.filter((i) => i.toId === profileId),
      outgoing: all.filter((i) => i.fromId === profileId),
      matchedRooms: {},
    };
  }
}

export async function respondToDiscoveryInvite(params: {
  inviteId: string;
  accept: boolean;
}): Promise<{
  invite: DiscoveryInvite;
  matchedRoom?: { room: CloudRoom; role: PartnerRole; token: string };
}> {
  const token = loadMyDiscoveryToken();
  const data = await fetchJson<{
    invite: DiscoveryInvite;
    matchedRoom?: { room: CloudRoom; role: PartnerRole; token: string };
  }>(`/api/discovery/invites/${encodeURIComponent(params.inviteId)}/respond`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'x-player-token': token } : {}),
    },
    body: JSON.stringify({ accept: params.accept }),
  });
  return data;
}
