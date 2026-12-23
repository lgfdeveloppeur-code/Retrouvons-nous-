// Strict per-player local storage isolation helper.
// Ensures each player/account/visitor only reads and writes their own space.

let activeScope = 'anon_default';

export function sanitizeScopeId(raw: string | null | undefined): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return cleaned || 'anon_default';
}

export function setStorageScope(scopeId: string): string {
  activeScope = sanitizeScopeId(scopeId);
  return activeScope;
}

export function getStorageScope(): string {
  return activeScope;
}

export function scopedKey(baseKey: string, scopeOverride?: string): string {
  const scope = scopeOverride ? sanitizeScopeId(scopeOverride) : activeScope;
  return `${baseKey}__${scope}`;
}

export function computePlayerScopeId(params: {
  activePlayerId?: string | null;
  googleUid?: string | null;
  guestUid?: string | null;
}): string {
  if (params.activePlayerId) return sanitizeScopeId(`plr_${params.activePlayerId}`);
  if (params.googleUid) return sanitizeScopeId(`uid_${params.googleUid}`);
  if (params.guestUid) return sanitizeScopeId(`vis_${params.guestUid}`);
  return 'anon_default';
}
