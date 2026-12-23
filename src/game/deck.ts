export type ChapterId = 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';

export type CardType = 'QUESTION' | 'DEFI';

export interface ChapterMeta {
  id: ChapterId;
  number: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  tone: string;
}

export interface GameCard {
  id: string; // c01 .. c50
  index: number; // 0 .. 49 in full deck
  chapterId: ChapterId;
  chapterTitle: string;
  chapterNumber: number;
  type: CardType;
  prompt: string;
  hint: string;
}

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 'ch1',
    number: 1,
    title: 'Nous retrouver',
    subtitle: 'Renouer avec les souvenirs fondateurs et ce qui vous a réunis.',
    estimatedMinutes: 15,
    tone: 'Lumière & mémoire',
  },
  {
    id: 'ch2',
    number: 2,
    title: 'Ce qui nous a blessés',
    subtitle: 'Déposer ce qui pèse avec douceur, écoute et sans se défendre.',
    estimatedMinutes: 25,
    tone: 'Vérité & écoute',
  },
  {
    id: 'ch3',
    number: 3,
    title: 'Nous, au-delà de la routine',
    subtitle: 'Retrouver l’élan du duo face au rythme du quotidien.',
    estimatedMinutes: 15,
    tone: 'Élan & équipe',
  },
  {
    id: 'ch4',
    number: 4,
    title: 'Amour, complicité & intimité',
    subtitle: 'Explorer la tendresse, les besoins affectifs et la confiance.',
    estimatedMinutes: 20,
    tone: 'Tendresse & proximité',
  },
  {
    id: 'ch5',
    number: 5,
    title: 'Notre nouveau chapitre',
    subtitle: 'Choisir ensemble les valeurs, projets et promesses à venir.',
    estimatedMinutes: 20,
    tone: 'Avenir & promesses',
  },
];

export const DECK: GameCard[] = [
  // Chapitre 1 — Nous retrouver
  { id: 'c01', index: 0, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Quelle a été ta première impression de moi ?", hint: "Raconte le souvenir comme tu t'en souviens." },
  { id: 'c02', index: 1, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Qu'est-ce qui t'a attiré(e) chez moi au début ?", hint: '' },
  { id: 'c03', index: 2, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Quel souvenir de nos premières années te fait encore sourire ?", hint: '' },
  { id: 'c04', index: 3, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Qu'est-ce que nous faisions autrefois que tu aimerais retrouver ?", hint: '' },
  { id: 'c05', index: 4, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Qu'est-ce que tu penses que nous avons réussi à construire malgré les difficultés ?", hint: '' },
  { id: 'c06', index: 5, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'DEFI', prompt: "Décris-moi en trois mots sans parler de mon physique.", hint: "Explique pourquoi tu as choisi ces mots." },
  { id: 'c07', index: 6, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Quel moment de notre histoire voudrais-tu revivre ?", hint: '' },
  { id: 'c08', index: 7, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Quand te sens-tu le/la plus proche de moi ?", hint: '' },
  { id: 'c09', index: 8, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'QUESTION', prompt: "Qu'est-ce qui te fait encore sourire quand tu penses à nous ?", hint: '' },
  { id: 'c10', index: 9, chapterId: 'ch1', chapterTitle: 'Nous retrouver', chapterNumber: 1, type: 'DEFI', prompt: "Regardez-vous pendant 30 secondes sans téléphone.", hint: "Puis dites chacun ce que vous avez ressenti." },

  // Chapitre 2 — Ce qui nous a blessés
  { id: 'c11', index: 10, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Quelle période de notre couple a été la plus difficile pour toi ?", hint: "Parle surtout de ton ressenti." },
  { id: 'c12', index: 11, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Y a-t-il une chose que tu as gardée en toi trop longtemps ?", hint: '' },
  { id: 'c13', index: 12, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "À quel moment t'es-tu senti(e) incompris(e) par moi ?", hint: '' },
  { id: 'c14', index: 13, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Qu'aurais-tu aimé recevoir de moi pendant une période difficile ?", hint: '' },
  { id: 'c15', index: 14, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Quelle erreur de ma part t'a le plus marqué(e) ?", hint: '' },
  { id: 'c16', index: 15, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Quelle erreur de ta part aimerais-tu pouvoir réparer ?", hint: '' },
  { id: 'c17', index: 16, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Qu'aimerais-tu que je comprenne enfin sur ta souffrance ?", hint: '' },
  { id: 'c18', index: 17, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "Qu'est-ce qui te fait encore peur aujourd'hui dans notre relation ?", hint: '' },
  { id: 'c19', index: 18, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'DEFI', prompt: "Écoute l'autre deux minutes sans te défendre ni l'interrompre.", hint: "À la fin, reformule ce que tu as compris." },
  { id: 'c20', index: 19, chapterId: 'ch2', chapterTitle: 'Ce qui nous a blessés', chapterNumber: 2, type: 'QUESTION', prompt: "De quoi as-tu besoin pour te sentir davantage en sécurité avec moi ?", hint: '' },

  // Chapitre 3 — Nous, au-delà de la routine
  { id: 'c21', index: 20, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Qu'est-ce qui te manque de la personne que tu étais avant toutes nos responsabilités ?", hint: '' },
  { id: 'c22', index: 21, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Qu'est-ce qui te manque de nous deux ?", hint: '' },
  { id: 'c23', index: 22, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Qu'aimerais-tu que nous recommencions à faire ensemble ?", hint: '' },
  { id: 'c24', index: 23, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Quelle petite attention de ma part aurait beaucoup d'importance pour toi ?", hint: '' },
  { id: 'c25', index: 24, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Quel rendez-vous aimerais-tu que nous ayons régulièrement ?", hint: '' },
  { id: 'c26', index: 25, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'DEFI', prompt: "Faites chacun un compliment que vous ne dites presque jamais.", hint: "Il doit être sincère et précis." },
  { id: 'c27', index: 26, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Si nous avions une soirée rien que pour nous demain, comment voudrais-tu la passer ?", hint: '' },
  { id: 'c28', index: 27, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Qu'est-ce qui pourrait nous aider à redevenir une équipe ?", hint: '' },
  { id: 'c29', index: 28, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'DEFI', prompt: "Choisissez ensemble une petite chose à faire à deux cette semaine.", hint: "Quelque chose de réaliste." },
  { id: 'c30', index: 29, chapterId: 'ch3', chapterTitle: 'Nous, au-delà de la routine', chapterNumber: 3, type: 'QUESTION', prompt: "Quelle habitude aimerais-tu créer pour protéger notre couple ?", hint: '' },

  // Chapitre 4 — Amour, complicité & intimité
  { id: 'c31', index: 30, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Qu'est-ce qui te fait te sentir aimé(e) par moi ?", hint: '' },
  { id: 'c32', index: 31, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Qu'est-ce qui te fait te sentir désiré(e) par moi ?", hint: '' },
  { id: 'c33', index: 32, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Quelle forme de tendresse aimerais-tu recevoir davantage ?", hint: '' },
  { id: 'c34', index: 33, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Quelle partie de notre complicité aimerais-tu retrouver ?", hint: '' },
  { id: 'c35', index: 34, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Quelle est ta manière préférée de recevoir de l'affection ?", hint: '' },
  { id: 'c36', index: 35, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Qu'est-ce qui te permet de te sentir suffisamment en confiance pour être vulnérable avec moi ?", hint: '' },
  { id: 'c37', index: 36, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Y a-t-il une nouvelle expérience romantique que tu aimerais vivre avec moi ?", hint: "Aucune réponse n'implique une obligation." },
  { id: 'c38', index: 37, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'DEFI', prompt: "Faites-vous un câlin de 60 secondes.", hint: "Si l'un de vous ne souhaite pas le faire, tenez-vous simplement la main." },
  { id: 'c39', index: 38, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Qu'est-ce qui pourrait raviver notre complicité ?", hint: '' },
  { id: 'c40', index: 39, chapterId: 'ch4', chapterTitle: 'Amour, complicité & intimité', chapterNumber: 4, type: 'QUESTION', prompt: "Aujourd'hui, qu'aimerais-tu que je sache sur tes besoins affectifs ?", hint: '' },

  // Chapitre 5 — Notre nouveau chapitre
  { id: 'c41', index: 40, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Où aimerais-tu nous voir dans cinq ans ?", hint: '' },
  { id: 'c42', index: 41, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Quel rêve aimerais-tu construire avec moi ?", hint: '' },
  { id: 'c43', index: 42, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Quel projet familial aimerais-tu réaliser avec nos filles ?", hint: '' },
  { id: 'c44', index: 43, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Quelle valeur aimerais-tu que nos filles voient dans notre couple ?", hint: '' },
  { id: 'c45', index: 44, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Qu'aimerais-tu que nous protégions toujours, même lorsque la vie devient difficile ?", hint: '' },
  { id: 'c46', index: 45, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Quelle habitude pourrait changer positivement notre quotidien ?", hint: '' },
  { id: 'c47', index: 46, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Qu'es-tu prêt(e) à faire différemment pour notre couple ?", hint: '' },
  { id: 'c48', index: 47, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "De quoi as-tu besoin de ma part pour croire davantage en notre avenir ?", hint: '' },
  { id: 'c49', index: 48, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'DEFI', prompt: "Chacun fait une promesse réaliste pour les 30 prochains jours.", hint: "Une promesse que l'on peut réellement tenir." },
  { id: 'c50', index: 49, chapterId: 'ch5', chapterTitle: 'Notre nouveau chapitre', chapterNumber: 5, type: 'QUESTION', prompt: "Après tout ce que nous avons vécu, pourquoi veux-tu encore essayer avec moi ?", hint: "Prenez le temps de répondre sans vous interrompre." },
];

export const MISSION_SUGGESTIONS: string[] = [
  'Un dîner sans téléphone cette semaine, à écouter chacun sa journée.',
  'Une promenade de 30 minutes main dans la main ce week-end.',
  'Tenir une petite promesse concrète née d’une carte du jeu.',
  'Prendre 15 minutes chaque soir pour un moment de tendresse calme.',
];

export function getAllChapterIds(): ChapterId[] {
  return CHAPTERS.map((ch) => ch.id);
}
