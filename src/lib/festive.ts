// Pure festive/holiday animation gating logic.
// Auto-disables on or after January 5 (default: 2027-01-05) and respects Pro Console settings.

export const DEFAULT_FESTIVE_END_DATE = '2027-01-05';
export const DEFAULT_FESTIVE_MESSAGE =
  'Belles fêtes de fin d’année — prenez soin de votre complicité';

export type FestiveIntensity = 'doux' | 'enchante';

export interface FestiveConfigLike {
  festiveEnabled?: boolean;
  festiveEndDate?: string;
  festiveIntensity?: FestiveIntensity;
  festiveMessage?: string;
}

function parseLocalCutoff(dateIso: string | undefined): Date | null {
  const raw = String(dateIso || DEFAULT_FESTIVE_END_DATE).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day, 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isFestiveActive(cfg: FestiveConfigLike, now: Date = new Date()): boolean {
  if (cfg.festiveEnabled === false) return false;
  const cutoff = parseLocalCutoff(cfg.festiveEndDate);
  if (!cutoff) return false;
  return now.getTime() < cutoff.getTime();
}

export function daysUntilFestiveEnd(cfg: FestiveConfigLike, now: Date = new Date()): number {
  const cutoff = parseLocalCutoff(cfg.festiveEndDate);
  if (!cutoff) return 0;
  const diffMs = cutoff.getTime() - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function formatFestiveEndDateFr(dateIso: string | undefined): string {
  const cutoff = parseLocalCutoff(dateIso);
  if (!cutoff) return '5 janvier';
  return cutoff.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
