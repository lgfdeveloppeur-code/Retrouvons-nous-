import { auth } from './firebase';
import { type PublicAppConfig } from './featuresService';

export type PresenceType = 'visitor' | 'player' | 'google';
export type PresenceStatus = 'en_ligne' | 'en_salon' | 'en_partie' | 'en_pause' | 'hors_ligne';

export interface PublicTickerItem {
  ref: string;
  roleLabel: string;
  status: PresenceStatus;
  statusLabel: string;
}

export interface PublicTickerSnapshot {
  activeVisitors: number;
  activePlayers: number;
  onlineCount: number;
  totalRegistered: number;
  items: PublicTickerItem[];
  updatedAtMs: number;
}

export interface AdminRegistryEntry {
  id: string;
  maskedRef: string;
  type: PresenceType;
  pseudo: string;
  email: string;
  status: PresenceStatus;
  statusLabel: string;
  roomCode: string | null;
  points: number;
  firstSeenMs: number;
  lastSeenMs: number;
  adminNote: string;
}

export interface AdminRegistrySnapshot {
  entries: AdminRegistryEntry[];
  summary: {
    total: number;
    onlineCount: number;
    inGameCount: number;
    registeredCount: number;
    visitorCount: number;
  };
  updatedAtMs: number;
}

async function getAdminHeaders(): Promise<Record<string, string>> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function sendPresenceHeartbeat(params: {
  id: string;
  type: PresenceType;
  pseudo?: string;
  email?: string | null;
  status: PresenceStatus;
  roomCode?: string | null;
  points?: number;
}): Promise<void> {
  try {
    await fetch('/api/presence/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking heartbeat
  }
}

export async function fetchPublicTicker(): Promise<PublicTickerSnapshot | null> {
  try {
    const res = await fetch('/api/presence/public');
    if (!res.ok) return null;
    return (await res.json()) as PublicTickerSnapshot;
  } catch {
    return null;
  }
}

export async function fetchAdminRegistry(): Promise<AdminRegistrySnapshot | null> {
  try {
    const headers = await getAdminHeaders();
    const res = await fetch('/api/admin/registry', { headers });
    if (!res.ok) return null;
    return (await res.json()) as AdminRegistrySnapshot;
  } catch {
    return null;
  }
}

export async function saveAdminRegistryNote(id: string, note: string): Promise<boolean> {
  try {
    const headers = await getAdminHeaders();
    const res = await fetch(`/api/admin/registry/${encodeURIComponent(id)}/note`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ note }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchRuntimeConfig(): Promise<Partial<PublicAppConfig> | null> {
  try {
    const res = await fetch('/api/public/runtime-config');
    if (!res.ok) return null;
    return (await res.json()) as Partial<PublicAppConfig>;
  } catch {
    return null;
  }
}

export async function saveRuntimeConfig(cfg: PublicAppConfig): Promise<boolean> {
  try {
    const headers = await getAdminHeaders();
    const res = await fetch('/api/admin/runtime-config', {
      method: 'POST',
      headers,
      body: JSON.stringify(cfg),
    });
    return res.ok;
  } catch {
    return false;
  }
}
