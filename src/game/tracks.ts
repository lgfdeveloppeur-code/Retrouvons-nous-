import { CHAPTERS, DECK, type ChapterId, type GameCard } from './deck';
import {
  COUPLE_100_CARDS,
  COUPLE_100_CATEGORIES,
  COUPLE_100_PREFIX_MAP,
  type Couple100ThemeId,
} from './couple100';

export type TrackMode = 'classic' | 'married' | 'new_relation' | 'couple100';

export type ThemeId =
  | ChapterId
  | 'married_children'
  | 'married_home'
  | 'married_desire'
  | 'married_faith'
  | 'new_know'
  | 'new_intimacy'
  | 'new_choices'
  | 'new_taboo'
  | Couple100ThemeId;

export interface RelationshipTheme {
  id: ThemeId;
  track: TrackMode;
  label: string;
  subtitle: string;
  adultOnly?: boolean;
  toneNote: string;
  accentHex: string;
}

export interface TrackDefinition {
  id: TrackMode;
  title: string;
  subtitle: string;
  themes: RelationshipTheme[];
}

export const MOOD_CHECKINS = [
  { id: 'calm', label: 'Apaisé(e)', hint: 'Prêt(e) à écouter et partager en douceur.' },
  { id: 'hopeful', label: 'Curieux(se)', hint: 'Envie de découvrir et de rire ensemble.' },
  { id: 'tired', label: 'Fatigué(e)', hint: 'Allons-y lentement, sans pression.' },
  { id: 'tense', label: 'Tendu(e)', hint: 'Prenons 3 respirations avant les sujets profonds.' },
  { id: 'distant', label: 'Éloigné(e)', hint: 'Un petit pas sincère suffit aujourd’hui.' },
] as const;

export type MoodCheckinId = (typeof MOOD_CHECKINS)[number]['id'];

export const REPAIR_TIPS: string[] = [
  'Reformulez ce que l’autre vient de dire avant de donner votre ressenti : « Si je te comprends bien… ».',
  'Parlez en « je » plutôt qu’en « tu » : décrivez votre besoin sans accuser.',
  'Si la tension monte, cliquez sur « Pause » ou lancez une petite partie de Ludo Royal pour décompresser.',
  'Un silence respectueux vaut mieux qu’une réponse précipitée : laissez 5 secondes avant de réagir.',
  'Nommez d’abord une chose que vous appréciez chez l’autre avant d’aborder un point sensible.',
];

const CHAPTER_ACCENTS: Record<ChapterId, string> = {
  ch1: '#2E5A46',
  ch2: '#63434E',
  ch3: '#7C223D',
  ch4: '#B88A44',
  ch5: '#1E1821',
};

export const RELATIONSHIP_TRACKS: TrackDefinition[] = [
  {
    id: 'married',
    title: 'Couple marié / Vie commune',
    subtitle: 'Questions franches et sans tabou : foyer, enfants, désir, foi et grands choix.',
    themes: [
      {
        id: 'married_children',
        track: 'married',
        label: 'Avec enfants',
        subtitle: 'Éducation, charge mentale, fatigue parentale et place du couple.',
        toneNote: 'Équilibre famille & couple',
        accentHex: '#2E5A46',
      },
      {
        id: 'married_home',
        track: 'married',
        label: 'Vie à deux & Foyer',
        subtitle: 'Argent, tâches, routine, belles-familles et projets concrets.',
        toneNote: 'Organisation & sérénité',
        accentHex: '#63434E',
      },
      {
        id: 'married_desire',
        track: 'married',
        label: 'Désir & Intimité (18+)',
        subtitle: 'Fréquence, fantasmes, besoins non dits et tendresse charnelle.',
        adultOnly: true,
        toneNote: 'Bienveillance & franchise',
        accentHex: '#7C223D',
      },
      {
        id: 'married_faith',
        track: 'married',
        label: 'Foi, Valeurs & Vérités',
        subtitle: 'Sens de la vie, engagements profonds, pardon et grands choix.',
        toneNote: 'Profondeur & authenticité',
        accentHex: '#B88A44',
      },
    ],
  },
  {
    id: 'new_relation',
    title: 'Nouvelle relation',
    subtitle: 'Sessions guidées pour se découvrir vraiment, aligner ses valeurs et oser parler sans tabou.',
    themes: [
      {
        id: 'new_know',
        track: 'new_relation',
        label: 'Apprendre à se connaître & construire',
        subtitle: 'Histoire, langages d’amour, attentes, rythmes et projets.',
        toneNote: 'Fondations saines',
        accentHex: '#2E5A46',
      },
      {
        id: 'new_intimacy',
        track: 'new_relation',
        label: 'Sexe & Intimité (18+)',
        subtitle: 'Consentement, rythme, limites, envies et chimie intime.',
        adultOnly: true,
        toneNote: 'Respect & complicité',
        accentHex: '#7C223D',
      },
      {
        id: 'new_choices',
        track: 'new_relation',
        label: 'Grands choix & Foi',
        subtitle: 'Spiritualité, vision du mariage, enfants, argent et liberté.',
        toneNote: 'Cap commun',
        accentHex: '#B88A44',
      },
      {
        id: 'new_taboo',
        track: 'new_relation',
        label: 'Questions sans tabous',
        subtitle: 'Passé, peurs cachées, jalousie, fidélité et vérités brutes.',
        toneNote: 'Transparence totale',
        accentHex: '#63434E',
      },
    ],
  },
  {
    id: 'couple100',
    title: '100 Questions & Défis',
    subtitle: '5 niveaux + 3 tours spéciaux + 20 questions profondes et 15 défis · Numéro surprise & 2 « Passe » gratuits.',
    themes: COUPLE_100_CATEGORIES.map((cat) => ({
      id: cat.id,
      track: 'couple100' as const,
      label: cat.label,
      subtitle: cat.subtitle,
      adultOnly: cat.adultOnly,
      toneNote: cat.toneNote,
      accentHex: cat.accentHex,
    })),
  },
  {
    id: 'classic',
    title: 'Parcours Classique (5 chapitres)',
    subtitle: 'L’itinéraire complet de réconciliation et de reconnexion (50 cartes).',
    themes: CHAPTERS.map((ch) => ({
      id: ch.id,
      track: 'classic' as const,
      label: `${ch.number} · ${ch.title}`,
      subtitle: ch.subtitle,
      toneNote: ch.tone,
      accentHex: CHAPTER_ACCENTS[ch.id],
    })),
  },
];

function makeCard(
  id: string,
  index: number,
  chapterId: ChapterId,
  chapterTitle: string,
  chapterNumber: number,
  prompt: string,
  hint = 'Répondez avec authenticité, sans jugement ni défense immédiate.',
): GameCard {
  return { id, index, chapterId, chapterTitle, chapterNumber, type: 'QUESTION', prompt, hint };
}

export const THEMED_CARDS: GameCard[] = [
  // ---- MARRIED: AVEC ENFANTS ----
  makeCard('mk01', 100, 'ch1', 'Avec enfants', 1, 'Depuis l’arrivée des enfants (ou dans notre projet parental), qu’est-ce qui te manque le plus dans notre vie de couple ?', 'Écoutez sans vous justifier.'),
  makeCard('mk02', 101, 'ch1', 'Avec enfants', 1, 'Quelle tâche liée aux enfants te pèse le plus en ce moment et comment puis-je vraiment te soulager dès cette semaine ?', 'Proposez une action concrète.'),
  makeCard('mk03', 102, 'ch1', 'Avec enfants', 1, 'Sur quel point d’éducation avons-nous parfois du mal à rester unis devant eux ?', 'Cherchez une règle commune simple.'),
  makeCard('mk04', 103, 'ch1', 'Avec enfants', 1, 'De quoi as-tu besoin quand tu te sens au bout de ta patience en fin de journée ?', 'Un signal simple évite les disputes.'),
  makeCard('mk05', 104, 'ch1', 'Avec enfants', 1, 'Quel moment à deux sans parler des enfants aimerais-tu protéger chaque semaine ?', 'Notez-le ensuite dans le Calendrier.'),
  makeCard('mk06', 105, 'ch1', 'Avec enfants', 1, 'Quelle valeur essentielle aimerais-tu absolument transmettre à nos enfants par notre exemple de couple ?'),
  makeCard('mk07', 106, 'ch1', 'Avec enfants', 1, 'T’arrive-t-il de te sentir relégué(e) au second plan derrière le rôle de parent ? Quand le ressens-tu le plus ?'),
  makeCard('mk08', 107, 'ch1', 'Avec enfants', 1, 'Qu’est-ce que tu admires le plus chez moi dans ma façon d’être parent (ou d’envisager la famille) ?'),

  // ---- MARRIED: VIE A DEUX & FOYER ----
  makeCard('mh01', 110, 'ch2', 'Vie à deux & Foyer', 2, 'Quelle routine du quotidien éteint le plus notre complicité et comment pourrions-nous la casser ?'),
  makeCard('mh02', 111, 'ch2', 'Vie à deux & Foyer', 2, 'Sur la question de l’argent et du budget, quelle peur ou frustration n’oses-tu pas toujours formuler ?', 'Parlez en chiffres simples, sans reproche.'),
  makeCard('mh03', 112, 'ch2', 'Vie à deux & Foyer', 2, 'Quelle est la charge invisible (organisation, appels, rendez-vous) que tu aimerais partager différemment ?'),
  makeCard('mh04', 113, 'ch2', 'Vie à deux & Foyer', 2, 'Comment nos familles ou nos proches influencent-ils notre équilibre ? Y a-t-il une limite à poser ?'),
  makeCard('mh05', 114, 'ch2', 'Vie à deux & Foyer', 2, 'Quand avons-nous réellement collaboré comme une équipe imbattable récemment ?'),
  makeCard('mh06', 115, 'ch2', 'Vie à deux & Foyer', 2, 'Quelle habitude de maison te rend secrètement fou/folle que je pourrais changer par amour pour toi ?'),
  makeCard('mh07', 116, 'ch2', 'Vie à deux & Foyer', 2, 'Quel projet commun pour notre foyer te ferait vraiment vibrer dans les 12 prochains mois ?'),
  makeCard('mh08', 117, 'ch2', 'Vie à deux & Foyer', 2, 'Si nous devions simplifier une chose dans notre semaine pour respirer davantage, laquelle choisirais-tu ?'),

  // ---- MARRIED: DESIR & INTIMITE (18+) ----
  makeCard('md01', 120, 'ch4', 'Désir & Intimité (18+)', 4, 'Qu’est-ce qui te met le plus naturellement dans un état de désir envers moi en dehors de la chambre ?', 'Soyez précis(e) et bienveillant(e).'),
  makeCard('md02', 121, 'ch4', 'Désir & Intimité (18+)', 4, 'Comment aimerais-tu qu’on parle de la fréquence de notre intimité sans que l’un ne se sente coupable ou rejeté ?'),
  makeCard('md03', 122, 'ch4', 'Désir & Intimité (18+)', 4, 'Quel geste, caresse ou parole pendant l’intimité te fait te sentir le/la plus désiré(e) ?'),
  makeCard('md04', 123, 'ch4', 'Désir & Intimité (18+)', 4, 'Y a-t-il une envie, un scénario ou un fantasme que tu n’as encore jamais osé me partager clairement ?'),
  makeCard('md05', 124, 'ch4', 'Désir & Intimité (18+)', 4, 'Qu’est-ce qui coupe instantanément ton désir et comment puis-je mieux le respecter ?'),
  makeCard('md06', 125, 'ch4', 'Désir & Intimité (18+)', 4, 'Comment te sens-tu dans ton corps en ce moment, et comment puis-je t’aider à te sentir aimé(e) et séduisant(e) ?'),
  makeCard('md07', 126, 'ch4', 'Désir & Intimité (18+)', 4, 'Quelle initiative de ma part te surprendrait agréablement pour raviver notre flamme cette semaine ?'),
  makeCard('md08', 127, 'ch4', 'Désir & Intimité (18+)', 4, 'Qu’est-ce que l’intimité émotionnelle apporte à ton désir physique ?'),

  // ---- MARRIED: FOI, VALEURS & VERITES ----
  makeCard('mf01', 130, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Quelle place souhaites-tu donner à la foi, à la spiritualité ou à nos valeurs fondatrices dans notre foyer aujourd’hui ?'),
  makeCard('mf02', 131, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Y a-t-il une blessure ancienne entre nous que tu penses pardonnée mais qui refait encore surface ?'),
  makeCard('mf03', 132, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Quelle vérité difficile as-tu gardée pour toi récemment par peur de déclencher un conflit ?'),
  makeCard('mf04', 133, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Sur quel grand choix de vie (travail, ville, famille, engagement) sens-tu que nos envies divergent peut-être ?'),
  makeCard('mf05', 134, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Pour quoi as-tu le plus besoin que je te demande sincèrement pardon ou que je te rassure ?'),
  makeCard('mf06', 135, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Comment pouvons-nous nourrir notre paix intérieure et notre sens du sacré ensemble ?'),
  makeCard('mf07', 136, 'ch5', 'Foi, Valeurs & Vérités', 5, 'À quoi reconnais-tu concrètement que nous sommes fidèles à nos promesses de départ ?'),
  makeCard('mf08', 137, 'ch5', 'Foi, Valeurs & Vérités', 5, 'Quel engagement simple veux-tu renouveler aujourd’hui devant moi ?'),

  // ---- NEW RELATION: APPRENDRE A SE CONNAITRE & CONSTRUIRE ----
  makeCard('nk01', 200, 'ch1', 'Se connaître & construire', 1, 'Quelle est la chose la plus importante à comprendre sur ta façon de fonctionner quand tu es stressé(e) ?'),
  makeCard('nk02', 201, 'ch1', 'Se connaître & construire', 1, 'Qu’est-ce qui te fait te sentir immédiatement en sécurité et respecté(e) avec quelqu’un ?'),
  makeCard('nk03', 202, 'ch1', 'Se connaître & construire', 1, 'Quel est ton principal langage d’amour (mots, temps de qualité, services, cadeaux, toucher) et un exemple précis ?'),
  makeCard('nk04', 203, 'ch1', 'Se connaître & construire', 1, 'Quelle blessure de tes expériences passées ne veux-tu absolument plus revivre dans cette relation ?'),
  makeCard('nk05', 204, 'ch1', 'Se connaître & construire', 1, 'À quel rythme aimes-tu construire une relation sérieuse (présentation aux proches, vie commune, exclusivité) ?'),
  makeCard('nk06', 205, 'ch1', 'Se connaître & construire', 1, 'Comment gères-tu un désaccord : tu préfères parler tout de suite ou prendre du recul avant de revenir ?'),
  makeCard('nk07', 206, 'ch1', 'Se connaître & construire', 1, 'Qu’est-ce qui t’a le plus touché(e) ou attiré(e) chez moi depuis nos premiers échanges ?'),
  makeCard('nk08', 207, 'ch1', 'Se connaître & construire', 1, 'À quoi ressemblerait pour toi une équipe de couple réussie dans 2 ans ?'),

  // ---- NEW RELATION: SEXE & INTIMITE (18+) ----
  makeCard('ni01', 210, 'ch4', 'Sexe & Intimité (18+)', 4, 'Quel est ton rapport à l’intimité en début de relation : rythme idéal, attentes et place de la tendresse ?'),
  makeCard('ni02', 211, 'ch4', 'Sexe & Intimité (18+)', 4, 'Quelle est la limite claire ou la règle de consentement la plus importante pour toi ?'),
  makeCard('ni03', 212, 'ch4', 'Sexe & Intimité (18+)', 4, 'Qu’est-ce qui te séduit le plus chez un(e) partenaire avant même tout contact physique ?'),
  makeCard('ni04', 213, 'ch4', 'Sexe & Intimité (18+)', 4, 'Comment préfères-tu qu’on se dise ce qu’on aime — ou ce qu’on n’aime pas — sans gêne ?'),
  makeCard('ni05', 214, 'ch4', 'Sexe & Intimité (18+)', 4, 'As-tu une curiosité ou une envie que tu aimerais explorer en confiance un jour ?'),
  makeCard('ni06', 215, 'ch4', 'Sexe & Intimité (18+)', 4, 'Après un moment intime, de quoi as-tu le plus besoin (câlins, rire, silence, mots doux) ?'),
  makeCard('ni07', 216, 'ch4', 'Sexe & Intimité (18+)', 4, 'Quelle définition donnes-tu à la fidélité émotionnelle et physique dans une relation ?'),
  makeCard('ni08', 217, 'ch4', 'Sexe & Intimité (18+)', 4, 'Qu’est-ce qui rend un baiser ou une étreinte inoubliable pour toi ?'),

  // ---- NEW RELATION: GRANDS CHOIX & FOI ----
  makeCard('nc01', 220, 'ch5', 'Grands choix & Foi', 5, 'Quelle place occupent la foi, les croyances ou tes convictions éthiques dans tes décisions du quotidien ?'),
  makeCard('nc02', 221, 'ch5', 'Grands choix & Foi', 5, 'Quelle est ta vision du mariage ou de l’engagement durable sur le long terme ?'),
  makeCard('nc03', 222, 'ch5', 'Grands choix & Foi', 5, 'Comment vois-tu le désir d’avoir (ou non) des enfants, et quelle serait ta façon idéale de les élever ?'),
  makeCard('nc04', 223, 'ch5', 'Grands choix & Foi', 5, 'Quelle est ta philosophie face à l’argent : sécurité, projets, générosité ou liberté ?'),
  makeCard('nc05', 224, 'ch5', 'Grands choix & Foi', 5, 'Serais-tu prêt(e) à changer de ville ou de pays pour une belle opportunité commune ?'),
  makeCard('nc06', 225, 'ch5', 'Grands choix & Foi', 5, 'Quelle est la valeur non négociable sans laquelle une relation ne peut pas fonctionner pour toi ?'),
  makeCard('nc07', 226, 'ch5', 'Grands choix & Foi', 5, 'Si nos familles ne partageaient pas exactement nos choix, comment souhaites-tu gérer cela ?'),
  makeCard('nc08', 227, 'ch5', 'Grands choix & Foi', 5, 'Quel héritage humain ou spirituel aimerais-tu laisser dans ta vie ?'),

  // ---- NEW RELATION: QUESTIONS SANS TABOUS ----
  makeCard('nt01', 230, 'ch3', 'Questions sans tabous', 3, 'Quelle est la chose la plus honnête que tu pourrais me dire sur tes peurs amoureuses actuelles ?'),
  makeCard('nt02', 231, 'ch3', 'Questions sans tabous', 3, 'Es-tu plutôt jaloux(se), possessif(ve) ou détaché(e) ? Quel comportement te rassure ou t’alarme ?'),
  makeCard('nt03', 232, 'ch3', 'Questions sans tabous', 3, 'Quelle est ta relation avec tes ex ou les amitiés ambiguës : qu’est-ce qui te paraît sain ?'),
  makeCard('nt04', 233, 'ch3', 'Questions sans tabous', 3, 'As-tu un défaut que tout le monde finit par découvrir sur toi au bout de quelques mois ?'),
  makeCard('nt05', 234, 'ch3', 'Questions sans tabous', 3, 'Quel sujet sensible as-tu souvent tendance à éviter au début d’une histoire ?'),
  makeCard('nt06', 235, 'ch3', 'Questions sans tabous', 3, 'Qu’est-ce qui te ferait immédiatement perdre confiance en un(e) partenaire ?'),
  makeCard('nt07', 236, 'ch3', 'Questions sans tabous', 3, 'As-tu un secret bénin, un regret ou une fierté personnelle que peu de gens connaissent ?'),
  makeCard('nt08', 237, 'ch3', 'Questions sans tabous', 3, 'Quelle question brûles-tu de me poser depuis notre rencontre sans avoir encore osé ?'),
];

const THEME_PREFIX_MAP: Record<string, string> = {
  married_children: 'mk',
  married_home: 'mh',
  married_desire: 'md',
  married_faith: 'mf',
  new_know: 'nk',
  new_intimacy: 'ni',
  new_choices: 'nc',
  new_taboo: 'nt',
  ...COUPLE_100_PREFIX_MAP,
};

export const ALL_THEME_IDS: ThemeId[] = [
  'ch1', 'ch2', 'ch3', 'ch4', 'ch5',
  'married_children', 'married_home', 'married_desire', 'married_faith',
  'new_know', 'new_intimacy', 'new_choices', 'new_taboo',
  'c100_doux', 'c100_romantique', 'c100_sans_filtre', 'c100_intime', 'c100_avenir',
  'c100_choix', 'c100_verite', 'c100_nous', 'c100_profondes',
];

export function isClassicChapterId(id: string): id is ChapterId {
  return id === 'ch1' || id === 'ch2' || id === 'ch3' || id === 'ch4' || id === 'ch5';
}

export function isValidThemeId(id: string): id is ThemeId {
  return ALL_THEME_IDS.includes(id as ThemeId);
}

export function getThemeLabel(id: string): string {
  for (const track of RELATIONSHIP_TRACKS) {
    const found = track.themes.find((t) => t.id === id);
    if (found) return found.label;
  }
  return id;
}

export function resolveDeckFromThemes(selectedIds: string[]): GameCard[] {
  const valid = selectedIds.filter(isValidThemeId);
  const chosen: ThemeId[] = valid.length > 0 ? valid : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
  const cards: GameCard[] = [];

  for (const id of chosen) {
    if (isClassicChapterId(id)) {
      cards.push(...DECK.filter((c) => c.chapterId === id));
    } else if (id.startsWith('c100_')) {
      const prefix = COUPLE_100_PREFIX_MAP[id as Couple100ThemeId];
      if (prefix) {
        cards.push(...COUPLE_100_CARDS.filter((c) => c.id.startsWith(prefix)));
      }
    } else {
      const prefix = THEME_PREFIX_MAP[id];
      if (prefix) {
        cards.push(...THEMED_CARDS.filter((c) => c.id.startsWith(prefix)));
      }
    }
  }
  return cards.length > 0 ? cards : [...DECK];
}

export function getCardById(cardId: string): GameCard | undefined {
  return (
    DECK.find((c) => c.id === cardId) ||
    THEMED_CARDS.find((c) => c.id === cardId) ||
    COUPLE_100_CARDS.find((c) => c.id === cardId)
  );
}
