import { type ChapterId, type GameCard } from './deck';

export type Couple100ThemeId =
  | 'c100_doux'
  | 'c100_romantique'
  | 'c100_sans_filtre'
  | 'c100_intime'
  | 'c100_avenir'
  | 'c100_choix'
  | 'c100_verite'
  | 'c100_nous'
  | 'c100_profondes';

export const FREE_PASSES_PER_PLAYER = 2;

export interface Couple100CategoryMeta {
  id: Couple100ThemeId;
  prefix: string;
  label: string;
  subtitle: string;
  toneNote: string;
  accentHex: string;
  adultOnly?: boolean;
}

export const COUPLE_100_CATEGORIES: Couple100CategoryMeta[] = [
  {
    id: 'c100_doux',
    prefix: 'c100_l1_',
    label: 'Niveau 1 · Doux',
    subtitle: 'Questions 1 à 10 + 3 défis tendres pour ouvrir le dialogue avec légèreté.',
    toneNote: 'Complicité douce',
    accentHex: '#2E5A46',
  },
  {
    id: 'c100_romantique',
    prefix: 'c100_l2_',
    label: 'Niveau 2 · Romantique',
    subtitle: 'Questions 11 à 20 + 3 défis autour de vos sentiments et souvenirs.',
    toneNote: 'Tendresse & émotions',
    accentHex: '#B88A44',
  },
  {
    id: 'c100_sans_filtre',
    prefix: 'c100_l3_',
    label: 'Niveau 3 · Sans filtre',
    subtitle: 'Questions 21 à 30 + 3 défis francs sur l’attirance, la jalousie et le désir.',
    toneNote: 'Franchise & séduction',
    accentHex: '#63434E',
  },
  {
    id: 'c100_intime',
    prefix: 'c100_l4_',
    label: 'Niveau 4 · Intime (18+)',
    subtitle: 'Questions 31 à 40 + 3 défis dédiés à la confiance, la passion et vos besoins.',
    toneNote: 'Intimité & respect',
    accentHex: '#7C223D',
    adultOnly: true,
  },
  {
    id: 'c100_avenir',
    prefix: 'c100_l5_',
    label: 'Niveau 5 · Notre avenir',
    subtitle: 'Questions 41 à 50 + 3 défis pour rêver et construire les prochaines années.',
    toneNote: 'Projets communs',
    accentHex: '#1E1821',
  },
  {
    id: 'c100_choix',
    prefix: 'c100_ch_',
    label: 'Tour · Choix impossible',
    subtitle: 'Questions 51 à 60 : deux options tentantes, un seul choix spontané.',
    toneNote: 'Spontanéité & jeu',
    accentHex: '#8E6524',
  },
  {
    id: 'c100_verite',
    prefix: 'c100_ve_',
    label: 'Tour · Ose dire la vérité',
    subtitle: 'Questions 61 à 70 : vérités bienveillantes et petites confidences sans détour.',
    toneNote: 'Honnêteté totale',
    accentHex: '#7C223D',
  },
  {
    id: 'c100_nous',
    prefix: 'c100_nu_',
    label: 'Tour final · Nous deux',
    subtitle: 'Questions 71 à 80 : célébrer votre lien, vos forces et vos petits rituels.',
    toneNote: 'Unité du couple',
    accentHex: '#2E5A46',
  },
  {
    id: 'c100_profondes',
    prefix: 'c100_pr_',
    label: 'Les 20 dernières · Profondes',
    subtitle: 'Questions 81 à 100 : l’essentiel, la vulnérabilité et l’amour durable.',
    toneNote: 'Cœur ouvert',
    accentHex: '#1E1821',
  },
];

function q(
  prefix: string,
  num: number,
  chapterId: ChapterId,
  chapterTitle: string,
  chapterNumber: number,
  prompt: string,
  hint = 'Règle bonus : choisissez à tour de rôle ou tirez un numéro surprise. Chacun a droit à 2 « Passe » gratuits.',
): GameCard {
  return {
    id: `${prefix}q${String(num).padStart(3, '0')}`,
    index: 1000 + num,
    chapterId,
    chapterTitle,
    chapterNumber,
    type: 'QUESTION',
    prompt: `Question ${num} · ${prompt}`,
    hint,
  };
}

function d(
  prefix: string,
  num: number,
  chapterId: ChapterId,
  chapterTitle: string,
  chapterNumber: number,
  prompt: string,
): GameCard {
  return {
    id: `${prefix}d${String(num).padStart(2, '0')}`,
    index: 2000 + num,
    chapterId,
    chapterTitle,
    chapterNumber,
    type: 'DEFI',
    prompt: `Défi ${num} · ${prompt}`,
    hint: 'Relevez ce défi avec complicité (à distance, adaptez-le par appel vidéo ou message sincère).',
  };
}

export const COUPLE_100_CARDS: GameCard[] = [
  // ---- NIVEAU 1 — DOUX (Q1–10 + Défis 1–3) ----
  q('c100_l1_', 1, 'ch1', 'Niveau 1 · Doux', 1, 'Quelle a été ta première impression de moi ?'),
  q('c100_l1_', 2, 'ch1', 'Niveau 1 · Doux', 1, 'Qu’est-ce qui t’a attiré(e) chez moi ?'),
  q('c100_l1_', 3, 'ch1', 'Niveau 1 · Doux', 1, 'Quel est ton souvenir préféré avec moi ?'),
  q('c100_l1_', 4, 'ch1', 'Niveau 1 · Doux', 1, 'Quelle est ma qualité que tu préfères ?'),
  q('c100_l1_', 5, 'ch1', 'Niveau 1 · Doux', 1, 'Quel petit défaut chez moi te fait sourire ?'),
  q('c100_l1_', 6, 'ch1', 'Niveau 1 · Doux', 1, 'Quelle chanson te fait penser à moi ?'),
  q('c100_l1_', 7, 'ch1', 'Niveau 1 · Doux', 1, 'Quel est ton surnom préféré ?'),
  q('c100_l1_', 8, 'ch1', 'Niveau 1 · Doux', 1, 'Quel serait notre rendez-vous idéal ?'),
  q('c100_l1_', 9, 'ch1', 'Niveau 1 · Doux', 1, 'Quelle activité aimerais-tu faire plus souvent avec moi ?'),
  q('c100_l1_', 10, 'ch1', 'Niveau 1 · Doux', 1, 'Quel moment avec moi t’a rendu(e) particulièrement heureux(se) ?'),
  d('c100_l1_', 1, 'ch1', 'Niveau 1 · Doux', 1, 'Regarde-moi dans les yeux pendant 20 secondes sans parler.'),
  d('c100_l1_', 2, 'ch1', 'Niveau 1 · Doux', 1, 'Fais-moi un compliment sincère.'),
  d('c100_l1_', 3, 'ch1', 'Niveau 1 · Doux', 1, 'Donne-moi un câlin de 30 secondes.'),

  // ---- NIVEAU 2 — ROMANTIQUE (Q11–20 + Défis 4–6) ----
  q('c100_l2_', 11, 'ch2', 'Niveau 2 · Romantique', 2, 'Quand as-tu commencé à avoir de vrais sentiments pour moi ?'),
  q('c100_l2_', 12, 'ch2', 'Niveau 2 · Romantique', 2, 'Qu’est-ce qui te fait te sentir aimé(e) ?'),
  q('c100_l2_', 13, 'ch2', 'Niveau 2 · Romantique', 2, 'Quelle est la chose que je fais et qui te touche le plus ?'),
  q('c100_l2_', 14, 'ch2', 'Niveau 2 · Romantique', 2, 'Quelle est ta plus belle qualité en amour ?'),
  q('c100_l2_', 15, 'ch2', 'Niveau 2 · Romantique', 2, 'Quel souvenir de nous voudrais-tu revivre ?'),
  q('c100_l2_', 16, 'ch2', 'Niveau 2 · Romantique', 2, 'Qu’est-ce que tu aimerais qu’on améliore dans notre relation ?'),
  q('c100_l2_', 17, 'ch2', 'Niveau 2 · Romantique', 2, 'Quelle chanson représenterait notre couple ?'),
  q('c100_l2_', 18, 'ch2', 'Niveau 2 · Romantique', 2, 'Où aimerais-tu partir avec moi ?'),
  q('c100_l2_', 19, 'ch2', 'Niveau 2 · Romantique', 2, 'Quel projet aimerais-tu construire avec moi ?'),
  q('c100_l2_', 20, 'ch2', 'Niveau 2 · Romantique', 2, 'Qu’est-ce que tu ne voudrais jamais perdre entre nous ?'),
  d('c100_l2_', 4, 'ch2', 'Niveau 2 · Romantique', 2, 'Embrasse-moi sur le front.'),
  d('c100_l2_', 5, 'ch2', 'Niveau 2 · Romantique', 2, 'Dis-moi trois choses que tu apprécies chez moi.'),
  d('c100_l2_', 6, 'ch2', 'Niveau 2 · Romantique', 2, 'Fais-moi une déclaration d’amour improvisée de 30 secondes.'),

  // ---- NIVEAU 3 — SANS FILTRE (Q21–30 + Défis 7–9) ----
  q('c100_l3_', 21, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Es-tu facilement jaloux(se) ?'),
  q('c100_l3_', 22, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Qu’est-ce qui pourrait te rendre jaloux(se) dans notre relation ?'),
  q('c100_l3_', 23, 'ch3', 'Niveau 3 · Sans filtre', 3, 'As-tu déjà eu peur de me perdre ?'),
  q('c100_l3_', 24, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Quelle est ta plus grande faiblesse en amour ?'),
  q('c100_l3_', 25, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Qu’est-ce qui peut immédiatement te faire craquer ?'),
  q('c100_l3_', 26, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Quelle partie de mon physique préfères-tu ?'),
  q('c100_l3_', 27, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Quel type de baiser préfères-tu ?'),
  q('c100_l3_', 28, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Qu’est-ce qui te fait te sentir désiré(e) ?'),
  q('c100_l3_', 29, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Quelle tenue de moi te plaît particulièrement ?'),
  q('c100_l3_', 30, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Quel est le moment où tu m’as trouvé(e) le/la plus attirant(e) ?'),
  d('c100_l3_', 7, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Donne-moi un bisou où tu veux.'),
  d('c100_l3_', 8, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Chuchote-moi quelque chose de romantique à l’oreille.'),
  d('c100_l3_', 9, 'ch3', 'Niveau 3 · Sans filtre', 3, 'Fais-moi un câlin sans me lâcher pendant 1 minute.'),

  // ---- NIVEAU 4 — INTIME (18+) (Q31–40 + Défis 10–12) ----
  q('c100_l4_', 31, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Qu’est-ce qui te met le plus à l’aise dans l’intimité ?'),
  q('c100_l4_', 32, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Préfères-tu prendre les initiatives ou être surpris(e) ?'),
  q('c100_l4_', 33, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Qu’est-ce qui te fait te sentir vraiment désiré(e) ?'),
  q('c100_l4_', 34, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Quelle ambiance romantique préfères-tu ?'),
  q('c100_l4_', 35, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Quel moment intime entre nous t’a le plus marqué(e) ?'),
  q('c100_l4_', 36, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Y a-t-il quelque chose de nouveau que tu aimerais découvrir à deux ?'),
  q('c100_l4_', 37, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Quelle est ta limite absolue dans une relation ?'),
  q('c100_l4_', 38, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Quelle place la passion occupe-t-elle pour toi dans un couple ?'),
  q('c100_l4_', 39, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Qu’est-ce que tu aimerais que je comprenne mieux sur tes besoins affectifs ?'),
  q('c100_l4_', 40, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Quelle est la chose la plus importante pour toi pendant un moment intime : confiance, tendresse, communication ou passion ?'),
  d('c100_l4_', 10, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Fais-moi un baiser tendre de 10 secondes.'),
  d('c100_l4_', 11, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Prends-moi dans tes bras et dis-moi ce que tu ressens actuellement.'),
  d('c100_l4_', 12, 'ch4', 'Niveau 4 · Intime (18+)', 4, 'Choisis une musique et invite-moi à danser lentement avec toi.'),

  // ---- NIVEAU 5 — NOTRE AVENIR (Q41–50 + Défis 13–15) ----
  q('c100_l5_', 41, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Où nous imagines-tu dans 5 ans ?'),
  q('c100_l5_', 42, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quel grand projet aimerais-tu réaliser avec moi ?'),
  q('c100_l5_', 43, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quelle destination aimerais-tu découvrir avec moi ?'),
  q('c100_l5_', 44, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quel serait notre logement idéal ?'),
  q('c100_l5_', 45, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quelle tradition aimerais-tu créer dans notre couple ?'),
  q('c100_l5_', 46, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Qu’aimerais-tu qu’on fasse chaque année ensemble ?'),
  q('c100_l5_', 47, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quelle difficulté aimerais-tu qu’on apprenne à surmonter ensemble ?'),
  q('c100_l5_', 48, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Qu’est-ce que tu voudrais qu’on transmette à nos enfants ?'),
  q('c100_l5_', 49, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quelle promesse aimerais-tu qu’on se fasse ?'),
  q('c100_l5_', 50, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Quel rêve aimerais-tu absolument réaliser à mes côtés ?'),
  d('c100_l5_', 13, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Fais une promesse sincère à ton/ta partenaire.'),
  d('c100_l5_', 14, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Raconte votre avenir idéal en 1 minute.'),
  d('c100_l5_', 15, 'ch5', 'Niveau 5 · Notre avenir', 5, 'Faites une photo souvenir ensemble.'),

  // ---- TOUR « CHOIX IMPOSSIBLE » (Q51–60) ----
  q('c100_ch_', 51, 'ch1', 'Tour · Choix impossible', 1, 'Câlin ou baiser ?'),
  q('c100_ch_', 52, 'ch1', 'Tour · Choix impossible', 1, 'Soirée romantique ou voyage à deux ?'),
  q('c100_ch_', 53, 'ch1', 'Tour · Choix impossible', 1, 'Film sous la couverture ou sortie nocturne ?'),
  q('c100_ch_', 54, 'ch1', 'Tour · Choix impossible', 1, 'Recevoir des mots doux ou des cadeaux surprise ?'),
  q('c100_ch_', 55, 'ch1', 'Tour · Choix impossible', 1, 'Lever de soleil ensemble ou dîner aux chandelles tard le soir ?'),
  q('c100_ch_', 56, 'ch1', 'Tour · Choix impossible', 1, 'Rire aux larmes ensemble ou longue conversation à cœur ouvert ?'),
  q('c100_ch_', 57, 'ch1', 'Tour · Choix impossible', 1, 'Un week-end surprise organisé par moi ou choisir ensemble chaque étape ?'),
  q('c100_ch_', 58, 'ch1', 'Tour · Choix impossible', 1, 'Un « je t’aime » chuchoté chaque jour ou un grand geste inoubliable par mois ?'),
  q('c100_ch_', 59, 'ch1', 'Tour · Choix impossible', 1, 'Maison au calme près de la nature ou appartement animé en cœur de ville ?'),
  q('c100_ch_', 60, 'ch1', 'Tour · Choix impossible', 1, 'Tout savoir à l’avance sur notre avenir ou garder la magie des surprises ?'),

  // ---- TOUR « OSE DIRE LA VÉRITÉ » (Q61–70) ----
  q('c100_ve_', 61, 'ch3', 'Tour · Ose dire la vérité', 3, 'Y a-t-il quelque chose que tu aurais aimé me dire plus tôt sans oser ?'),
  q('c100_ve_', 62, 'ch3', 'Tour · Ose dire la vérité', 3, 'Quand te sens-tu parfois incompris(e) par moi ?'),
  q('c100_ve_', 63, 'ch3', 'Tour · Ose dire la vérité', 3, 'Quelle habitude de ma part te déstabilise le plus sans que tu en parles toujours ?'),
  q('c100_ve_', 64, 'ch3', 'Tour · Ose dire la vérité', 3, 'As-tu déjà gardé un doute pour ne pas gâcher un beau moment ?'),
  q('c100_ve_', 65, 'ch3', 'Tour · Ose dire la vérité', 3, 'Quelle est la chose que tu fais parfois pour me faire plaisir même si tu n’en as pas vraiment envie ?'),
  q('c100_ve_', 66, 'ch3', 'Tour · Ose dire la vérité', 3, 'Quelle réaction de ma part te blesse le plus vite lors d’un désaccord ?'),
  q('c100_ve_', 67, 'ch3', 'Tour · Ose dire la vérité', 3, 'Dans quel domaine de notre relation aimerais-tu plus de transparence ?'),
  q('c100_ve_', 68, 'ch3', 'Tour · Ose dire la vérité', 3, 'Quelle critique constructive m’aiderait vraiment à devenir un(e) meilleur(e) partenaire ?'),
  q('c100_ve_', 69, 'ch3', 'Tour · Ose dire la vérité', 3, 'T’est-il déjà arrivé de te sentir seul(e) alors qu’on était dans la même pièce ?'),
  q('c100_ve_', 70, 'ch3', 'Tour · Ose dire la vérité', 3, 'Quelle vérité simple pourrait apaiser immédiatement une petite tension entre nous ?'),

  // ---- TOUR FINAL — « NOUS DEUX » (Q71–80) ----
  q('c100_nu_', 71, 'ch2', 'Tour final · Nous deux', 2, 'Qu’est-ce qui rend notre couple unique selon toi ?'),
  q('c100_nu_', 72, 'ch2', 'Tour final · Nous deux', 2, 'Quelle est notre plus grande force quand les choses deviennent difficiles ?'),
  q('c100_nu_', 73, 'ch2', 'Tour final · Nous deux', 2, 'Quel petit rituel du quotidien te manquerait le plus s’il disparaissait ?'),
  q('c100_nu_', 74, 'ch2', 'Tour final · Nous deux', 2, 'De quoi es-tu le/la plus fier(e) dans le chemin que nous avons parcouru ?'),
  q('c100_nu_', 75, 'ch2', 'Tour final · Nous deux', 2, 'Quelle blague ou expression ne comprendrait que nous deux ?'),
  q('c100_nu_', 76, 'ch2', 'Tour final · Nous deux', 2, 'Comment as-tu senti que tu as grandi à mes côtés ?'),
  q('c100_nu_', 77, 'ch2', 'Tour final · Nous deux', 2, 'Quel moment banal est devenu magique juste parce qu’on était ensemble ?'),
  q('c100_nu_', 78, 'ch2', 'Tour final · Nous deux', 2, 'Si tu devais résumer notre histoire en trois mots, lesquels choisirais-tu ?'),
  q('c100_nu_', 79, 'ch2', 'Tour final · Nous deux', 2, 'Qu’est-ce que tu veux remercier chez moi aujourd’hui ?'),
  q('c100_nu_', 80, 'ch2', 'Tour final · Nous deux', 2, 'Quelle petite attention pourrais-je faire dès demain pour te rappeler combien tu comptes ?'),

  // ---- LES 20 DERNIÈRES — QUESTIONS PROFONDES (Q81–100) ----
  q('c100_pr_', 81, 'ch5', 'Questions profondes', 5, 'Qu’est-ce que l’amour vrai signifie vraiment pour toi aujourd’hui ?'),
  q('c100_pr_', 82, 'ch5', 'Questions profondes', 5, 'Quelle est la plus grande peur que tu portes en toi à propos de l’avenir ?'),
  q('c100_pr_', 83, 'ch5', 'Questions profondes', 5, 'Quel événement de ton passé explique le mieux ta façon d’aimer ?'),
  q('c100_pr_', 84, 'ch5', 'Questions profondes', 5, 'De quoi as-tu besoin pour pardonner sincèrement après une blessure ?'),
  q('c100_pr_', 85, 'ch5', 'Questions profondes', 5, 'Quand te sens-tu le/la plus vulnérable face à moi ?'),
  q('c100_pr_', 86, 'ch5', 'Questions profondes', 5, 'Quelle part de toi aimerais-tu que je protège avec encore plus de douceur ?'),
  q('c100_pr_', 87, 'ch5', 'Questions profondes', 5, 'Qu’est-ce qui te redonne confiance quand tu traverses un moment de doute ?'),
  q('c100_pr_', 88, 'ch5', 'Questions profondes', 5, 'Comment définirais-tu la loyauté dans les petits gestes de tous les jours ?'),
  q('c100_pr_', 89, 'ch5', 'Questions profondes', 5, 'Y a-t-il un sacrifice ou un effort que tu as fait pour nous dont tu aimerais que je mesure la valeur ?'),
  q('c100_pr_', 90, 'ch5', 'Questions profondes', 5, 'Qu’est-ce qui te fait te sentir véritablement choisi(e) par moi ?'),
  q('c100_pr_', 91, 'ch5', 'Questions profondes', 5, 'Quelle leçon essentielle la vie t’a-t-elle apprise sur la patience en couple ?'),
  q('c100_pr_', 92, 'ch5', 'Questions profondes', 5, 'Qu’est-ce que tu n’as jamais eu le courage de demander à quelqu’un que tu aimes ?'),
  q('c100_pr_', 93, 'ch5', 'Questions profondes', 5, 'Quelle place souhaites-tu que la paix et la gratitude occupent dans notre foyer ?'),
  q('c100_pr_', 94, 'ch5', 'Questions profondes', 5, 'Quand nous traversons une épreuve, comment aimerais-tu qu’on reste unis quoi qu’il arrive ?'),
  q('c100_pr_', 95, 'ch5', 'Questions profondes', 5, 'Qu’est-ce qui te donne le sentiment d’être chez toi dans mes bras ?'),
  q('c100_pr_', 96, 'ch5', 'Questions profondes', 5, 'Si cette soirée était une lettre pour nous dans 10 ans, quel conseil écrirais-tu ?'),
  q('c100_pr_', 97, 'ch5', 'Questions profondes', 5, 'Quel regret veux-tu définitivement laisser derrière nous ce soir ?'),
  q('c100_pr_', 98, 'ch5', 'Questions profondes', 5, 'Quelle promesse silencieuse me fais-tu quand tu penses à nous ?'),
  q('c100_pr_', 99, 'ch5', 'Questions profondes', 5, 'Qu’est-ce que tu admires le plus dans la personne que je deviens ?'),
  q('c100_pr_', 100, 'ch5', 'Questions profondes', 5, 'Pourquoi choisirais-tu encore « nous deux » aujourd’hui, même en sachant tout ?'),
];

export const COUPLE_100_PREFIX_MAP: Record<Couple100ThemeId, string> = {
  c100_doux: 'c100_l1_',
  c100_romantique: 'c100_l2_',
  c100_sans_filtre: 'c100_l3_',
  c100_intime: 'c100_l4_',
  c100_avenir: 'c100_l5_',
  c100_choix: 'c100_ch_',
  c100_verite: 'c100_ve_',
  c100_nous: 'c100_nu_',
  c100_profondes: 'c100_pr_',
};

export function isCouple100CardId(id: string): boolean {
  return id.startsWith('c100_');
}

export function getCouple100BadgeLabel(card: GameCard): string | null {
  if (!isCouple100CardId(card.id)) return null;
  if (card.type === 'DEFI') {
    const m = /d(\d+)$/.exec(card.id);
    return m ? `Défi #${Number(m[1])}` : 'Défi';
  }
  const m = /q(\d+)$/.exec(card.id);
  return m ? `Question #${Number(m[1])} / 100` : 'Question';
}

export function pickRandomCardIndex(length: number, excludeIndex: number): number {
  if (length <= 1) return 0;
  let candidate = Math.floor(Math.random() * length);
  if (candidate === excludeIndex) {
    candidate = (candidate + 1) % length;
  }
  return candidate;
}
