export interface DailyCapsule {
  id: string;
  theme: string;
  prompt: string;
  durationSec: number;
}

export interface CoupleMemory {
  id: string;
  cardId: string;
  prompt: string;
  chapterTitle: string;
  hostName: string;
  guestName: string;
  hostText: string;
  guestText: string;
  pinnedAtMs: number;
  note?: string;
}

export interface CardBackStyle {
  id: 'lin' | 'bordeaux_or' | 'sauge' | 'velours';
  label: string;
  description: string;
  minPoints: number;
  borderClass: string;
  accentBgClass: string;
  headerTextClass: string;
}

export interface ComplicityBadge {
  id: string;
  title: string;
  description: string;
  thresholdLabel: string;
  check: (stats: {
    points: number;
    streakDays: number;
    revealedCardsTotal: number;
    completedRituals: number;
    memoriesCount: number;
    repairsCount: number;
  }) => boolean;
}

export interface CustomCardDraft {
  id: string;
  prompt: string;
  hint: string;
  chapterTitle: string;
  createdBy: string;
  isSurprise: boolean;
  createdAtMs: number;
}

export interface SeasonalPack {
  id: string;
  title: string;
  subtitle: string;
  season: string;
  enabled: boolean;
  cards: Array<{ id: string; prompt: string; hint: string }>;
}

export interface DuoSyncQuestion {
  id: string;
  prompt: string;
  optionA: string;
  optionB: string;
}

export type TacticalJokerKind = 'example' | 'later_15m' | 'reverse';

export interface RepairEntry {
  id: string;
  felt: string;
  understood: string;
  gesture: string;
  createdAtMs: number;
}

export const DAILY_CAPSULES: DailyCapsule[] = [
  { id: 'dc01', theme: 'Gratitude', prompt: 'Quel petit geste de ma part t’a discrètement soulagé·e cette semaine ?', durationSec: 60 },
  { id: 'dc02', theme: 'Écoute', prompt: 'Sur quel sujet aimerais-tu que je t’écoute sans donner de conseil tout de suite ?', durationSec: 60 },
  { id: 'dc03', theme: 'Tendresse', prompt: 'Quelle attention de moins de deux minutes te ferait du bien ce soir ?', durationSec: 60 },
  { id: 'dc04', theme: 'Complicité', prompt: 'Quelle blague ou anecdote récente nous a fait sourire ensemble ?', durationSec: 60 },
  { id: 'dc05', theme: 'Projet', prompt: 'Quel moment simple à deux as-tu hâte de vivre dans les 7 prochains jours ?', durationSec: 60 },
  { id: 'dc06', theme: 'Apaisement', prompt: 'Qu’est-ce qui pèse un peu sur ton énergie aujourd’hui ?', durationSec: 60 },
  { id: 'dc07', theme: 'Désir', prompt: 'Qu’est-ce qui te donne immédiatement envie de te rapprocher de moi ?', durationSec: 60 },
  { id: 'dc08', theme: 'Confiance', prompt: 'Quand t’es-tu senti·e vraiment soutenu·e par notre équipe récemment ?', durationSec: 60 },
  { id: 'dc09', theme: 'Souvenir', prompt: 'Quel endroit visité ensemble aimerais-tu retrouver le temps d’un après-midi ?', durationSec: 60 },
  { id: 'dc10', theme: 'Clarté', prompt: 'Y a-t-il un petit non-dit de cette semaine qu’on peut poser calmement en une phrase ?', durationSec: 60 },
  { id: 'dc11', theme: 'Admiration', prompt: 'Quelle force de caractère chez moi as-tu remarquée dernièrement ?', durationSec: 60 },
  { id: 'dc12', theme: 'Présence', prompt: 'À quel moment de la journée aimerais-tu qu’on pose nos téléphones 10 minutes ?', durationSec: 60 },
];

export const CARD_BACK_STYLES: CardBackStyle[] = [
  {
    id: 'lin',
    label: 'Lin Classique',
    description: 'Cadre éditorial sobre, disponible dès le début.',
    minPoints: 0,
    borderClass: 'border-[#E6DFD5]',
    accentBgClass: 'bg-white',
    headerTextClass: 'text-[#7C223D]',
  },
  {
    id: 'bordeaux_or',
    label: 'Bordeaux & Or',
    description: 'Filet champagne-or débloqué dès 50 pts.',
    minPoints: 50,
    borderClass: 'border-[#D9BD82]',
    accentBgClass: 'bg-[#FFFDF8]',
    headerTextClass: 'text-[#8E6524]',
  },
  {
    id: 'sauge',
    label: 'Sauge Botanique',
    description: 'Bordure apaisante vert sauge débloquée dès 120 pts.',
    minPoints: 120,
    borderClass: 'border-[#9CC0AE]',
    accentBgClass: 'bg-[#FBFEFC]',
    headerTextClass: 'text-[#2E5A46]',
  },
  {
    id: 'velours',
    label: 'Velours Nocturne',
    description: 'Cadre double signature débloqué dès 250 pts.',
    minPoints: 250,
    borderClass: 'border-[#7C223D]',
    accentBgClass: 'bg-[#FFF9FB]',
    headerTextClass: 'text-[#7C223D]',
  },
];

export const COMPLICITY_BADGES: ComplicityBadge[] = [
  {
    id: 'b_first_spark',
    title: 'Premier Pas',
    description: 'Révéler au moins une carte ensemble.',
    thresholdLabel: '1 carte',
    check: (s) => s.revealedCardsTotal >= 1,
  },
  {
    id: 'b_streak_3',
    title: 'Rituel Naissant',
    description: 'Maintenir une série active de 3 jours.',
    thresholdLabel: '3 jours',
    check: (s) => s.streakDays >= 3,
  },
  {
    id: 'b_memory_keeper',
    title: 'Gardien des Souvenirs',
    description: 'Épingler un moment marquant dans le journal.',
    thresholdLabel: '1 souvenir',
    check: (s) => s.memoriesCount >= 1,
  },
  {
    id: 'b_peacemaker',
    title: 'Artisan de Paix',
    description: 'Utiliser le mode Réparation rapide.',
    thresholdLabel: '1 réparation',
    check: (s) => s.repairsCount >= 1,
  },
  {
    id: 'b_ritual_pro',
    title: 'Duo Engagé',
    description: 'Atteindre 250 points de fidélité.',
    thresholdLabel: '250 pts',
    check: (s) => s.points >= 250,
  },
  {
    id: 'b_deep_listener',
    title: 'Écoute Profonde',
    description: 'Accomplir 3 rituels planifiés à deux.',
    thresholdLabel: '3 rituels',
    check: (s) => s.completedRituals >= 3,
  },
];

export const DEFAULT_SEASONAL_PACKS: SeasonalPack[] = [
  {
    id: 'pack_saint_valentin',
    title: 'Saint-Valentin & Tendresse',
    subtitle: 'Questions lumineuses pour raviver le regard des débuts.',
    season: 'Saisonnière',
    enabled: true,
    cards: [
      { id: 'sv1', prompt: 'Quel souvenir romantique de nous deux mériterait d’être rejoué cette année ?', hint: 'Pensez à un lieu, une musique ou une heure précise.' },
      { id: 'sv2', prompt: 'Quelle phrase simple aimerais-tu entendre plus souvent dans mes bras ?', hint: 'Dites-le tel que vous aimeriez le recevoir.' },
      { id: 'sv3', prompt: 'Comment puis-je te faire sentir désiré·e et choisi·e dès demain matin ?', hint: 'Un geste concret suffit.' },
    ],
  },
  {
    id: 'pack_retour_dispute',
    title: 'Retour de Dispute',
    subtitle: 'Recréer un pont doux après une tension ou un silence.',
    season: 'Réparation',
    enabled: true,
    cards: [
      { id: 'rd1', prompt: 'Quelle part de moi avait le plus besoin d’être rassurée pendant notre désaccord ?', hint: 'Parlez en « je », sans accusation.' },
      { id: 'rd2', prompt: 'À quel moment précis la tension aurait-elle pu retomber plus vite ?', hint: 'Cherchez un signal d’alerte commun.' },
      { id: 'rd3', prompt: 'Quel petit signe discret pouvons-nous inventer pour demander une pause de 10 minutes ?', hint: 'Un mot-clé doux ou une main posée.' },
    ],
  },
  {
    id: 'pack_vacances',
    title: 'Vacances & Évasion',
    subtitle: 'Rêver ensemble, ralentir le rythme et savourer l’instant.',
    season: 'Évasion',
    enabled: false,
    cards: [
      { id: 'va1', prompt: 'Si nous avions 48 heures sans aucune obligation, comment les organiserais-tu ?', hint: 'Alterner repos, plaisir et surprise.' },
      { id: 'va2', prompt: 'Quelle destination nous ressemblerait le plus aujourd’hui et pourquoi ?', hint: 'Mer, montagne, ville ou nature calme.' },
      { id: 'va3', prompt: 'Quelle habitude de vacances aimerais-tu ramener dans notre quotidien ?', hint: 'Une petite routine à protéger.' },
    ],
  },
];

export const DUO_SYNC_QUESTIONS: DuoSyncQuestion[] = [
  { id: 'ds1', prompt: 'Pour ce soir, plutôt…', optionA: 'Parler calmement', optionB: 'Câlin & silence' },
  { id: 'ds2', prompt: 'Votre escapade idéale :', optionA: 'Mer & soleil', optionB: 'Montagne & chalet' },
  { id: 'ds3', prompt: 'Le meilleur moment ensemble :', optionA: 'Café du matin', optionB: 'Balade du soir' },
  { id: 'ds4', prompt: 'Pour faire la paix plus vite :', optionA: 'Un mot doux écrit', optionB: 'Un regard & sourire' },
  { id: 'ds5', prompt: 'Dîner de retrouvailles :', optionA: 'Fait maison à deux', optionB: 'Petit resto surprise' },
  { id: 'ds6', prompt: 'Notre super-pouvoir de duo :', optionA: 'L’humour', optionB: 'La loyauté' },
  { id: 'ds7', prompt: 'Pour relâcher le stress :', optionA: 'Musique & danse', optionB: 'Massage & détente' },
  { id: 'ds8', prompt: 'Le week-end parfait :', optionA: 'Improvisé', optionB: 'Bien préparé' },
];

export function getDailyCapsule(date: Date = new Date()): DailyCapsule {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / 86400000);
  const index = Math.abs(dayOfYear) % DAILY_CAPSULES.length;
  return DAILY_CAPSULES[index];
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function evaluateStreakWithJoker(params: {
  lastActiveDate: string | null;
  currentStreak: number;
  todayIso: string;
  jokerUsedMonth: string | null;
}): {
  streakDays: number;
  jokerConsumed: boolean;
  jokerUsedMonth: string | null;
  jokerAvailable: boolean;
} {
  const monthKey = params.todayIso.slice(0, 7);
  const jokerAvailable = params.jokerUsedMonth !== monthKey;
  if (!params.lastActiveDate) {
    return { streakDays: 1, jokerConsumed: false, jokerUsedMonth: params.jokerUsedMonth, jokerAvailable };
  }
  if (params.lastActiveDate === params.todayIso) {
    return {
      streakDays: Math.max(1, params.currentStreak),
      jokerConsumed: false,
      jokerUsedMonth: params.jokerUsedMonth,
      jokerAvailable,
    };
  }
  const prev = new Date(`${params.lastActiveDate}T00:00:00Z`).getTime();
  const curr = new Date(`${params.todayIso}T00:00:00Z`).getTime();
  const diffDays = Math.round((curr - prev) / 86400000);
  if (diffDays === 1) {
    return {
      streakDays: params.currentStreak + 1,
      jokerConsumed: false,
      jokerUsedMonth: params.jokerUsedMonth,
      jokerAvailable,
    };
  }
  // Gentle monthly joker saves a 1-day miss (diffDays === 2)
  if (diffDays === 2 && jokerAvailable && params.currentStreak >= 1) {
    return {
      streakDays: params.currentStreak + 1,
      jokerConsumed: true,
      jokerUsedMonth: monthKey,
      jokerAvailable: false,
    };
  }
  return {
    streakDays: 1,
    jokerConsumed: false,
    jokerUsedMonth: params.jokerUsedMonth,
    jokerAvailable,
  };
}

export function getUnlockedCardBacks(points: number): CardBackStyle[] {
  return CARD_BACK_STYLES.filter((s) => points >= s.minPoints);
}

export function getCardBackById(id: string | null | undefined, points: number): CardBackStyle {
  const found = CARD_BACK_STYLES.find((s) => s.id === id);
  if (found && points >= found.minPoints) return found;
  return CARD_BACK_STYLES[0];
}

export function getMemoriesFlashbacks(memories: CoupleMemory[], nowMs: number = Date.now()): Array<{
  memory: CoupleMemory;
  daysAgo: number;
  label: string;
}> {
  return memories
    .map((memory) => {
      const daysAgo = Math.max(0, Math.floor((nowMs - memory.pinnedAtMs) / 86400000));
      let label = `Il y a ${daysAgo} jour${daysAgo > 1 ? 's' : ''}`;
      if (daysAgo === 0) label = 'Aujourd’hui';
      else if (daysAgo >= 90) label = `Il y a ~${Math.floor(daysAgo / 30)} mois`;
      else if (daysAgo >= 28) label = 'Il y a 1 mois';
      return { memory, daysAgo, label };
    })
    .sort((a, b) => b.memory.pinnedAtMs - a.memory.pinnedAtMs);
}

export function buildGroupTeams(
  participants: Array<{ uid: string; name: string }>,
  scores: Record<string, number>,
): Array<{ id: string; label: string; members: string[]; score: number }> {
  const teams: Array<{ id: string; label: string; members: string[]; score: number }> = [];
  for (let i = 0; i < participants.length; i += 2) {
    const a = participants[i];
    const b = participants[i + 1];
    const members = b ? [a.name, b.name] : [a.name];
    const score = (scores[a.uid] || 0) + (b ? scores[b.uid] || 0 : 0);
    const letter = String.fromCharCode(65 + Math.floor(i / 2));
    teams.push({
      id: `team_${letter}`,
      label: `Duo ${letter}`,
      members,
      score,
    });
  }
  return teams.sort((x, y) => y.score - x.score);
}

export function invertQuestionPerspective(prompt: string): string {
  const cleaned = prompt.trim();
  if (!cleaned) return cleaned;
  return `Version inversée : « Et de mon côté, qu’est-ce que je pourrais changer ou comprendre face à : ${cleaned.replace(/^[«"\s]+|[»"\s]+$/g, '')} »`;
}

export function isDuoSyncMatch(choiceA: string | null | undefined, choiceB: string | null | undefined): boolean {
  if (!choiceA || !choiceB) return false;
  return choiceA.trim() === choiceB.trim();
}
