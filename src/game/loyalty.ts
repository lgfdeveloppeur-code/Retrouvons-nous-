export interface LoyaltyLevel {
  level: number;
  title: string;
  minPoints: number;
  nextPoints: number | null;
  tagline: string;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  description: string;
  cost: number;
}

export interface LoyaltyState {
  points: number;
  streakDays: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  completedRituals: number;
  revealedCardsTotal: number;
  breathingSessions: number;
  missionsSaved: number;
  redeemedRewardIds: string[];
}

export const POINT_VALUES = {
  REVEAL_CARD: 15,
  COMPLETE_CHAPTER: 30,
  SAVE_MISSION: 25,
  CALENDAR_RITUAL: 20,
  BREATHING_SESSION: 10,
  CHAT_PHOTO: 5,
  VIDEO_CALL: 20,
  STREAK_BONUS: 10,
  PASS_PENALTY: 5,
} as const;

export const LOYALTY_LEVELS: LoyaltyLevel[] = [
  { level: 1, title: 'Étincelle', minPoints: 0, nextPoints: 100, tagline: 'Le premier pas vers un nouveau dialogue.' },
  { level: 2, title: 'Écoute sincère', minPoints: 100, nextPoints: 250, tagline: 'Vous prenez le temps de vous entendre.' },
  { level: 3, title: 'Complicité', minPoints: 250, nextPoints: 500, tagline: 'Le lien se réchauffe carte après carte.' },
  { level: 4, title: 'Équipe soudée', minPoints: 500, nextPoints: 900, tagline: 'Vous avancez côte à côte face au quotidien.' },
  { level: 5, title: 'Flamme durable', minPoints: 900, nextPoints: null, tagline: 'Un duo résilient, tendre et engagé.' },
];

export const LOYALTY_REWARDS: LoyaltyReward[] = [
  {
    id: 'rew_coffee',
    title: 'Café ou thé au lit',
    description: 'Un bon complice : le partenaire prépare le réveil doux de demain matin.',
    cost: 60,
  },
  {
    id: 'rew_massage',
    title: 'Pause massage 20 min',
    description: 'Un moment anti-stress rien que pour détendre les épaules sans téléphone.',
    cost: 120,
  },
  {
    id: 'rew_date',
    title: 'Rendez-vous surprise',
    description: 'L’un organise une sortie simple et attentionnée, l’autre se laisse porter.',
    cost: 200,
  },
  {
    id: 'rew_letter',
    title: 'Lettre d’amour écrite',
    description: 'Une page sincère rappelant ce que vous admirez et aimez chez l’autre.',
    cost: 300,
  },
  {
    id: 'rew_weekend',
    title: 'Évasion à deux',
    description: 'Planifier ensemble une demi-journée ou un week-end hors du quotidien.',
    cost: 500,
  },
];

export const STRESS_RELIEF_CHALLENGES: { id: string; title: string; prompt: string; seconds: number }[] = [
  {
    id: 'sr1',
    title: 'Le compliment éclair',
    prompt: 'Dites chacun une chose toute simple que l’autre a bien faite cette semaine, sans ironie.',
    seconds: 30,
  },
  {
    id: 'sr2',
    title: 'Rire en 45 secondes',
    prompt: 'Racontez le moment le plus drôle ou maladroit de vos débuts ensemble.',
    seconds: 45,
  },
  {
    id: 'sr3',
    title: 'Décharger les épaules',
    prompt: 'Chacun nomme une seule source de stress du jour, puis vous soufflez ensemble 3 fois lentement.',
    seconds: 45,
  },
  {
    id: 'sr4',
    title: 'Regard apaisé',
    prompt: 'Posez les téléphones, tenez-vous les mains et regardez-vous sans parler pendant 30 secondes.',
    seconds: 30,
  },
  {
    id: 'sr5',
    title: 'Notre équipe en 3 mots',
    prompt: 'Inventez un nom d’équipe rigolo ou tendre pour votre couple face aux défis de la semaine.',
    seconds: 30,
  },
  {
    id: 'sr6',
    title: 'Chanson souvenir',
    prompt: 'Fredonnez ou citez la chanson qui résume le mieux l’énergie que vous voulez retrouver ensemble.',
    seconds: 40,
  },
];

export function createDefaultLoyaltyState(): LoyaltyState {
  return {
    points: 0,
    streakDays: 0,
    lastActiveDate: null,
    completedRituals: 0,
    revealedCardsTotal: 0,
    breathingSessions: 0,
    missionsSaved: 0,
    redeemedRewardIds: [],
  };
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreakUpdate(
  lastActiveDate: string | null,
  currentStreak: number,
  todayIso: string,
): { streakDays: number; isNewDay: boolean } {
  if (lastActiveDate === todayIso) {
    return { streakDays: Math.max(1, currentStreak), isNewDay: false };
  }
  if (!lastActiveDate) {
    return { streakDays: 1, isNewDay: true };
  }
  const prev = new Date(`${lastActiveDate}T00:00:00Z`).getTime();
  const curr = new Date(`${todayIso}T00:00:00Z`).getTime();
  const diffDays = Math.round((curr - prev) / 86400000);
  if (diffDays === 1) {
    return { streakDays: currentStreak + 1, isNewDay: true };
  }
  return { streakDays: 1, isNewDay: true };
}

export function getLoyaltyLevel(points: number): {
  current: LoyaltyLevel;
  progressPct: number;
  pointsToNext: number;
} {
  let current = LOYALTY_LEVELS[0];
  for (const lvl of LOYALTY_LEVELS) {
    if (points >= lvl.minPoints) current = lvl;
  }
  if (current.nextPoints === null) {
    return { current, progressPct: 100, pointsToNext: 0 };
  }
  const span = current.nextPoints - current.minPoints;
  const progress = Math.max(0, Math.min(1, (points - current.minPoints) / span));
  return {
    current,
    progressPct: Math.round(progress * 100),
    pointsToNext: Math.max(0, current.nextPoints - points),
  };
}

export function awardLoyaltyPoints(
  state: LoyaltyState,
  basePoints: number,
  multiplier = 1,
  statKey?: 'completedRituals' | 'revealedCardsTotal' | 'breathingSessions' | 'missionsSaved',
  todayIso: string = getTodayIsoDate(),
): { next: LoyaltyState; gained: number } {
  const streak = computeStreakUpdate(state.lastActiveDate, state.streakDays, todayIso);
  const safeMult = Math.max(1, Math.min(5, multiplier));
  const rawGain = Math.round(basePoints * safeMult) + (streak.isNewDay ? POINT_VALUES.STREAK_BONUS : 0);

  const next: LoyaltyState = {
    ...state,
    points: state.points + rawGain,
    streakDays: streak.streakDays,
    lastActiveDate: todayIso,
    completedRituals: state.completedRituals + (statKey === 'completedRituals' ? 1 : 0),
    revealedCardsTotal: state.revealedCardsTotal + (statKey === 'revealedCardsTotal' ? 1 : 0),
    breathingSessions: state.breathingSessions + (statKey === 'breathingSessions' ? 1 : 0),
    missionsSaved: state.missionsSaved + (statKey === 'missionsSaved' ? 1 : 0),
  };
  return { next, gained: rawGain };
}

export function redeemLoyaltyReward(
  state: LoyaltyState,
  rewardId: string,
): { ok: true; next: LoyaltyState } | { ok: false; reason: string } {
  const reward = LOYALTY_REWARDS.find((r) => r.id === rewardId);
  if (!reward) {
    return { ok: false, reason: 'Récompense introuvable.' };
  }
  if (state.points < reward.cost) {
    return { ok: false, reason: `Il vous manque ${reward.cost - state.points} points pour débloquer ce bon.` };
  }
  return {
    ok: true,
    next: {
      ...state,
      points: state.points - reward.cost,
      redeemedRewardIds: [...state.redeemedRewardIds, `${reward.id}:${getTodayIsoDate()}`],
    },
  };
}

export function deductLoyaltyPoints(
  state: LoyaltyState,
  penalty: number = POINT_VALUES.PASS_PENALTY,
): { next: LoyaltyState; deducted: number } {
  const safePenalty = Math.max(0, Math.floor(penalty));
  const nextPoints = Math.max(0, state.points - safePenalty);
  const deducted = state.points - nextPoints;
  return {
    next: {
      ...state,
      points: nextPoints,
    },
    deducted,
  };
}
