export type CoupleProfile = 'mf' | 'ff' | 'mm' | 'inclusive';

export interface CoupleProfileOption {
  id: CoupleProfile;
  label: string;
  shortLabel: string;
  description: string;
  partnerNoun: string;
}

export const COUPLE_PROFILES: CoupleProfileOption[] = [
  {
    id: 'mf',
    label: 'Homme & Femme',
    shortLabel: 'H & F',
    description: 'Accords adaptés naturellement à un couple femme et homme.',
    partnerNoun: 'ta moitié',
  },
  {
    id: 'ff',
    label: 'Femme & Femme',
    shortLabel: 'F & F',
    description: 'Accords au féminin pensés pour deux femmes.',
    partnerNoun: 'ta partenaire',
  },
  {
    id: 'mm',
    label: 'Homme & Homme',
    shortLabel: 'H & H',
    description: 'Accords au masculin pensés pour deux hommes.',
    partnerNoun: 'ton partenaire',
  },
  {
    id: 'inclusive',
    label: 'Tout le monde / Libre',
    shortLabel: 'Libre',
    description: 'Formulations inclusives ouvertes à tous les couples et identités.',
    partnerNoun: 'ton amour',
  },
];

export interface PersonalizeOptions {
  profile: CoupleProfile;
  /** Role of the person currently reading the card, used for H/F agreements when known. */
  readerGender?: 'f' | 'm' | 'n';
  /** Whether to keep questions mentioning children/family ("nos filles") or adapt them universally ("nos proches / notre foyer"). */
  includeChildrenPrompts: boolean;
}

export function getPartnerTerm(profile: CoupleProfile): string {
  switch (profile) {
    case 'ff':
      return 'ta partenaire';
    case 'mm':
      return 'ton partenaire';
    case 'mf':
      return 'ta moitié';
    case 'inclusive':
    default:
      return 'ton amour';
  }
}

export function getDefaultPlaceholders(profile: CoupleProfile): { p1: string; p2: string } {
  switch (profile) {
    case 'ff':
      return { p1: 'Ex. Claire', p2: 'Ex. Nadia' };
    case 'mm':
      return { p1: 'Ex. Lucas', p2: 'Ex. Thomas' };
    case 'mf':
      return { p1: 'Ex. Prospère', p2: 'Ex. Claire' };
    case 'inclusive':
    default:
      return { p1: 'Ex. Alex', p2: 'Ex. Sam' };
  }
}

/**
 * Adapts French card text smoothly according to couple configuration and family preference.
 * Zero mutation of source DECK strings.
 */
export function personalizeCardText(text: string, opts: PersonalizeOptions): string {
  let out = text;

  // Determine grammatical form for reader-directed past participles
  const form: 'f' | 'm' | 'n' =
    opts.profile === 'ff'
      ? 'f'
      : opts.profile === 'mm'
        ? 'm'
        : opts.profile === 'mf'
          ? opts.readerGender === 'f'
            ? 'f'
            : opts.readerGender === 'm'
              ? 'm'
              : 'n'
          : 'n';

  const replaceWord = (pattern: RegExp, fem: string, masc: string, incl: string) => {
    out = out.replace(pattern, form === 'f' ? fem : form === 'm' ? masc : incl);
  };

  replaceWord(/\battiré\(e\)/g, 'attirée', 'attiré', 'attiré·e');
  replaceWord(/\ble\/la plus proche/g, 'la plus proche', 'le plus proche', 'le·la plus proche');
  replaceWord(/\bincompris\(e\)/g, 'incomprise', 'incompris', 'incompris·e');
  replaceWord(/\bmarqué\(e\)/g, 'marquée', 'marqué', 'marqué·e');
  replaceWord(/\baimé\(e\)/g, 'aimée', 'aimé', 'aimé·e');
  replaceWord(/\bdésiré\(e\)/g, 'désirée', 'désiré', 'désiré·e');
  replaceWord(/\bprêt\(e\)/g, 'prête', 'prêt', 'prêt·e');
  replaceWord(/\bsenti\(e\)/g, 'sentie', 'senti', 'senti·e');

  if (!opts.includeChildrenPrompts) {
    out = out
      .replace(/Quel projet familial aimerais-tu réaliser avec nos filles \?/g, 'Quel grand projet de vie aimerais-tu réaliser ensemble ?')
      .replace(/Quelle valeur aimerais-tu que nos filles voient dans notre couple \?/g, 'Quelle valeur aimerais-tu que notre entourage voie dans notre couple ?');
  }

  return out;
}
