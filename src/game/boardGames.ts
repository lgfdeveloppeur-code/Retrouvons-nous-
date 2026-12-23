export type BoardGameKind = 'ludo' | 'truth_or_dare' | 'discovery_quiz';

export type LudoColor = 'burgundy' | 'sage' | 'gold' | 'slate';

export const LUDO_COLORS: LudoColor[] = ['burgundy', 'sage', 'gold', 'slate'];

export const LUDO_COLOR_META: Record<LudoColor, { label: string; fill: string; soft: string; stroke: string }> = {
  burgundy: { label: 'Bordeaux', fill: '#7C223D', soft: '#F7E7EC', stroke: '#541428' },
  sage: { label: 'Sauge', fill: '#2E5A46', soft: '#E6F1EC', stroke: '#1E3C2F' },
  gold: { label: 'Or', fill: '#B88A44', soft: '#F9F1E1', stroke: '#846026' },
  slate: { label: 'Prune', fill: '#5B4E77', soft: '#ECE9F2', stroke: '#3B3150' },
};

// Standard 52-square ring + 6-square home stretch (pos 52..57, 57 = center win).
// pos === -1 means in base (yard).
export const LUDO_START_OFFSET: Record<LudoColor, number> = {
  burgundy: 0,
  sage: 13,
  gold: 26,
  slate: 39,
};

export const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export interface LudoPlayerState {
  uid: string;
  name: string;
  color: LudoColor;
  tokens: number[]; // length 4; -1 = base, 0..51 = relative steps on ring, 52..56 = home col, 57 = home
}

export interface LudoGameState {
  players: LudoPlayerState[];
  turnIndex: number;
  dice: number | null;
  phase: 'roll' | 'move' | 'won';
  winnerUid: string | null;
  lastEvent: string;
  consecutiveSixes: number;
}

export interface TruthOrDareCard {
  id: string;
  kind: 'truth' | 'dare';
  intensity: 'doux' | 'complice' | 'intense_18';
  text: string;
}

export const TRUTH_OR_DARE_DECK: TruthOrDareCard[] = [
  // Doux
  { id: 'td01', kind: 'truth', intensity: 'doux', text: 'Quel petit détail chez moi te fait sourire à coup sûr quand tu es fatigué(e) ?' },
  { id: 'td02', kind: 'truth', intensity: 'doux', text: 'Quel est ton souvenir préféré de nos débuts ensemble ?' },
  { id: 'td03', kind: 'dare', intensity: 'doux', text: 'Fais un compliment sincère et précis en regardant l’autre dans les yeux pendant 10 secondes.' },
  { id: 'td04', kind: 'dare', intensity: 'doux', text: 'Envoie tout de suite une petite note vocale ou un message doux que l’autre pourra relire demain.' },
  { id: 'td05', kind: 'truth', intensity: 'doux', text: 'Quelle qualité admires-tu secrètement le plus chez moi ?' },
  { id: 'td06', kind: 'dare', intensity: 'doux', text: 'Propose une mini-sortie surprise à faire ensemble dans les 7 prochains jours.' },
  // Complice
  { id: 'td07', kind: 'truth', intensity: 'complice', text: 'Quelle habitude adorable ou agaçante as-tu remarquée chez moi sans jamais le dire ?' },
  { id: 'td08', kind: 'truth', intensity: 'complice', text: 'À quel moment as-tu su que tu pouvais vraiment compter sur moi ?' },
  { id: 'td09', kind: 'dare', intensity: 'complice', text: 'Mime en 15 secondes un moment drôle que nous avons vécu ensemble (ou décris-le en 3 mots).' },
  { id: 'td10', kind: 'dare', intensity: 'complice', text: 'Choisis une chanson qui représente notre duo et explique pourquoi en une phrase.' },
  { id: 'td11', kind: 'truth', intensity: 'complice', text: 'Quelle est la chose que tu aimerais que nous osions faire plus souvent à deux ?' },
  { id: 'td12', kind: 'dare', intensity: 'complice', text: 'Partage un selfie ou une photo souvenir préférée dans le salon vidéo/chat.' },
  // Intense 18+
  { id: 'td13', kind: 'truth', intensity: 'intense_18', text: 'Quel est le moment le plus sensuel ou magnétique que nous ayons partagé ?' },
  { id: 'td14', kind: 'truth', intensity: 'intense_18', text: 'Quelle envie intime ou fantasia légère aimerais-tu qu’on réalise bientôt ?' },
  { id: 'td15', kind: 'dare', intensity: 'intense_18', text: 'Murmure ou écris la promesse la plus séduisante pour nos prochaines retrouvailles.' },
  { id: 'td16', kind: 'dare', intensity: 'intense_18', text: 'Décris en une phrase ce que tu ferais là tout de suite si nous étions seuls dans la même pièce.' },
];

export interface DiscoveryQuizCard {
  id: string;
  question: string;
  options: string[];
}

export const DISCOVERY_QUIZ_DECK: DiscoveryQuizCard[] = [
  { id: 'dq01', question: 'Qui est le/la plus susceptible d’oublier où il/elle a posé ses clés ?', options: ['Moi', 'Toi', 'Égalité parfaite'] },
  { id: 'dq02', question: 'Qui fait le premier pas après un petit malentendu ?', options: ['Moi', 'Toi', 'Selon l’humeur'] },
  { id: 'dq03', question: 'Qui est le/la plus romantique dans les petites attentions ?', options: ['Moi', 'Toi', 'Les deux à égalité'] },
  { id: 'dq04', question: 'Qui choisit le meilleur film ou dîner pour une soirée cocooning ?', options: ['Moi', 'Toi', 'Un tirage au sort !'] },
  { id: 'dq05', question: 'Qui est le/la plus compétitif(ve) au Ludo Royal ?', options: ['Moi', 'Toi', 'On ne l’avouera jamais'] },
  { id: 'dq06', question: 'Qui met le plus de temps à être prêt(e) avant de sortir ?', options: ['Moi', 'Toi', 'Ex aequo'] },
  { id: 'dq07', question: 'Qui a le rire le plus contagieux en cas de fou rire ?', options: ['Moi', 'Toi', 'Le nôtre combiné'] },
  { id: 'dq08', question: 'Qui propose les plus beaux projets de voyage ou de week-end ?', options: ['Moi', 'Toi', 'On rêve ensemble'] },
];

export interface BoardGameState {
  active: boolean;
  kind: BoardGameKind | null;
  startedByUid: string | null;
  updatedAtMs: number;
  ludo: LudoGameState | null;
  truthOrDare: {
    intensity: 'doux' | 'complice' | 'intense_18';
    currentCard: TruthOrDareCard | null;
    turnIndex: number;
    historyCount: number;
  } | null;
  discoveryQuiz: {
    currentCard: DiscoveryQuizCard | null;
    votes: Record<string, string>; // uid -> option
    round: number;
  } | null;
}

export function createInitialBoardGameState(): BoardGameState {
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

export function createLudoGame(participants: Array<{ uid: string; name: string }>): LudoGameState {
  const active = participants.slice(0, 4);
  if (active.length < 2) {
    active.push({ uid: 'bot_partner', name: 'Partenaire' });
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

export function toAbsoluteSquare(color: LudoColor, relPos: number): number | null {
  if (relPos < 0 || relPos > 50) return null;
  return (LUDO_START_OFFSET[color] + relPos) % 52;
}

export function getMovableTokenIndices(player: LudoPlayerState, dice: number): number[] {
  const movable: number[] = [];
  for (let i = 0; i < player.tokens.length; i++) {
    const pos = player.tokens[i];
    if (pos === 57) continue; // already finished
    if (pos === -1) {
      if (dice === 6) movable.push(i);
    } else if (pos + dice <= 57) {
      movable.push(i);
    }
  }
  return movable;
}

export function applyLudoRoll(state: LudoGameState, diceValue: number): LudoGameState {
  if (state.phase !== 'roll') return state;
  const dice = Math.max(1, Math.min(6, Math.floor(diceValue)));
  const current = state.players[state.turnIndex];
  const movable = getMovableTokenIndices(current, dice);

  if (dice === 6 && state.consecutiveSixes >= 2) {
    const nextIdx = (state.turnIndex + 1) % state.players.length;
    return {
      ...state,
      dice,
      turnIndex: nextIdx,
      phase: 'roll',
      consecutiveSixes: 0,
      lastEvent: `${current.name} a fait trois 6 d’affilée : tour suivant à ${state.players[nextIdx].name}.`,
    };
  }

  if (movable.length === 0) {
    const nextIdx = (state.turnIndex + 1) % state.players.length;
    return {
      ...state,
      dice,
      turnIndex: nextIdx,
      phase: 'roll',
      consecutiveSixes: 0,
      lastEvent: `${current.name} a obtenu un ${dice} mais aucun pion ne peut avancer. Au tour de ${state.players[nextIdx].name}.`,
    };
  }

  return {
    ...state,
    dice,
    phase: 'move',
    consecutiveSixes: dice === 6 ? state.consecutiveSixes + 1 : 0,
    lastEvent: `${current.name} a obtenu ${dice} ! Choisissez un pion à déplacer.`,
  };
}

export function applyLudoMove(state: LudoGameState, tokenIndex: number): LudoGameState {
  if (state.phase !== 'move' || state.dice === null) return state;
  const current = state.players[state.turnIndex];
  const movable = getMovableTokenIndices(current, state.dice);
  if (!movable.includes(tokenIndex)) return state;

  const players: LudoPlayerState[] = state.players.map((p) => ({
    ...p,
    tokens: [...p.tokens],
  }));
  const me = players[state.turnIndex];
  const oldPos = me.tokens[tokenIndex];
  const newPos = oldPos === -1 ? 0 : oldPos + state.dice;
  me.tokens[tokenIndex] = newPos;

  let capturedText = '';
  let captured = false;
  const absDest = toAbsoluteSquare(me.color, newPos);
  if (absDest !== null && !LUDO_SAFE_SQUARES.has(absDest)) {
    for (const other of players) {
      if (other.uid === me.uid) continue;
      for (let t = 0; t < other.tokens.length; t++) {
        const otherAbs = toAbsoluteSquare(other.color, other.tokens[t]);
        if (otherAbs === absDest) {
          other.tokens[t] = -1;
          captured = true;
          capturedText = ` Il renvoie un pion de ${other.name} à la base !`;
        }
      }
    }
  }

  // Check victory: all 4 tokens at 57
  if (me.tokens.every((t) => t === 57)) {
    return {
      ...state,
      players,
      phase: 'won',
      winnerUid: me.uid,
      lastEvent: `Bravo ${me.name} remporte la partie de Ludo Royal !`,
    };
  }

  const bonusTurn = state.dice === 6 || captured || newPos === 57;
  const nextIdx = bonusTurn ? state.turnIndex : (state.turnIndex + 1) % players.length;
  const eventPrefix =
    oldPos === -1
      ? `${me.name} fait entrer un pion en jeu.`
      : newPos === 57
        ? `${me.name} amène un pion à la maison !`
        : `${me.name} avance d’un pion de ${state.dice} case${state.dice > 1 ? 's' : ''}.`;

  return {
    ...state,
    players,
    turnIndex: nextIdx,
    phase: 'roll',
    dice: null,
    consecutiveSixes: bonusTurn ? state.consecutiveSixes : 0,
    lastEvent: `${eventPrefix}${capturedText} ${
      bonusTurn ? `${me.name} rejoue !` : `Au tour de ${players[nextIdx].name}.`
    }`,
  };
}

// 15x15 SVG grid coordinates for the 52-square ring (0..14)
export const LUDO_RING_COORDS: Array<[number, number]> = [
  // Burgundy start (0) bottom-left of vertical? Classic layout clockwise starting at (1,6)
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0],
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7],
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14],
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
];

export const LUDO_HOME_PATH_COORDS: Record<LudoColor, Array<[number, number]>> = {
  burgundy: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  sage: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  gold: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  slate: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
};

export const LUDO_BASE_COORDS: Record<LudoColor, Array<[number, number]>> = {
  burgundy: [[1.6, 1.6], [3.4, 1.6], [1.6, 3.4], [3.4, 3.4]],
  sage: [[10.6, 1.6], [12.4, 1.6], [10.6, 3.4], [12.4, 3.4]],
  gold: [[10.6, 10.6], [12.4, 10.6], [10.6, 12.4], [12.4, 12.4]],
  slate: [[1.6, 10.6], [3.4, 10.6], [1.6, 12.4], [3.4, 12.4]],
};

export function getTokenGridCoord(color: LudoColor, pos: number, tokenIdx: number): [number, number] {
  if (pos === -1) return LUDO_BASE_COORDS[color][tokenIdx] || [2, 2];
  if (pos >= 51 && pos <= 56) {
    return LUDO_HOME_PATH_COORDS[color][pos - 51] || [7, 7];
  }
  if (pos >= 57) return [7, 7];
  const abs = (LUDO_START_OFFSET[color] + pos) % 52;
  return LUDO_RING_COORDS[abs] || [7, 7];
}
