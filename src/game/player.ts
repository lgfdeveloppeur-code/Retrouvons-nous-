const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Generates an unambiguous unique player access code like "RN-7K4P-9M2X".
 */
export function generateOneTimeCode(): string {
  return `RN-${randomChars(4)}-${randomChars(4)}`;
}

/**
 * Generates a short public player identifier like "J-4K9M".
 */
export function generatePlayerId(): string {
  return `plr_${Date.now().toString(36)}_${randomChars(4).toLowerCase()}`;
}

export function normalizePlayerCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normalizePseudoKey(pseudo: string): string {
  return pseudo
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

export function isValidPlayerCode(raw: string): boolean {
  const clean = normalizePlayerCode(raw);
  return clean.length >= 6 && clean.length <= 24;
}

export function isValidPseudo(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length >= 2 && trimmed.length <= 40;
}

export function formatPseudo(raw: string): string {
  return raw.trim().slice(0, 40);
}
