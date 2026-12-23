export interface LivePlayerLocation {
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
  authorized: boolean;
  trail: Array<{ lat: number; lng: number; ts: number }>;
}

export async function pushPlayerLocation(params: {
  id: string;
  name: string;
  avatarDataUrl?: string | null;
  roomCode?: string | null;
  lat: number;
  lng: number;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
}): Promise<{ ok: boolean; authorized: boolean }> {
  try {
    const res = await fetch('/api/location/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) return { ok: false, authorized: false };
    const data = await res.json();
    return { ok: true, authorized: Boolean(data.authorized) };
  } catch {
    return { ok: false, authorized: false };
  }
}

export async function fetchAuthorizedLocations(params: {
  viewerId: string;
  roomCode?: string | null;
  scope?: 'player' | 'admin';
}): Promise<{
  players: LivePlayerLocation[];
  viewerAuthorized: boolean;
  authorizedRoomCodes: string[];
  authorizedPlayerIds: string[];
}> {
  const qs = new URLSearchParams({
    scope: params.scope || 'player',
    viewerId: params.viewerId || '',
    ...(params.roomCode ? { roomCode: params.roomCode } : {}),
  });
  try {
    const res = await fetch(`/api/location/players?${qs.toString()}`);
    if (!res.ok) {
      return { players: [], viewerAuthorized: false, authorizedRoomCodes: [], authorizedPlayerIds: [] };
    }
    const data = await res.json();
    return {
      players: Array.isArray(data.players) ? data.players : [],
      viewerAuthorized: Boolean(data.viewerAuthorized),
      authorizedRoomCodes: Array.isArray(data.authorizedRoomCodes) ? data.authorizedRoomCodes : [],
      authorizedPlayerIds: Array.isArray(data.authorizedPlayerIds) ? data.authorizedPlayerIds : [],
    };
  } catch {
    return { players: [], viewerAuthorized: false, authorizedRoomCodes: [], authorizedPlayerIds: [] };
  }
}

export async function setLocationAuthorization(params: {
  targetType: 'player' | 'room';
  targetId: string;
  enabled: boolean;
}): Promise<{ authorizedRoomCodes: string[]; authorizedPlayerIds: string[] }> {
  const res = await fetch('/api/location/authorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error('Impossible de modifier l’autorisation de carte.');
  }
  const data = await res.json();
  return {
    authorizedRoomCodes: Array.isArray(data.authorizedRoomCodes) ? data.authorizedRoomCodes : [],
    authorizedPlayerIds: Array.isArray(data.authorizedPlayerIds) ? data.authorizedPlayerIds : [],
  };
}
