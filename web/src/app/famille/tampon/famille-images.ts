// L'image d'un poste suit son nom, le premier mot reconnu gagne : un poste ajouté par la famille (« Le chat », « Cantine ») trouve la sienne.
const PAR_NOM: readonly (readonly [RegExp, string])[] = [
  [/argent de poche|tirelire/, '🪙'], [/salaire|paie|prime/, '💼'], [/alloc|aides?\b|caf\b/, '🤝'], [/restau|sortie|cinema/, '🍽️'], [/course|aliment|marche/, '🛒'],
  [/transport|voiture|essence|train/, '🚌'], [/abonne|telephon|internet/, '📱'], [/ecole|creche|cantine|etude/, '🎒'], [/activite|sport|judo|danse|musique/, '⚽'],
  [/sante|medec|pharma|dentiste/, '🩺'], [/vetement|habit|chaussure/, '👕'], [/cadeau|fete|noel|anniversaire/, '🎁'], [/vacance|voyage|loisir/, '🏖️'],
  [/energie|electric|gaz|\beau\b/, '💡'], [/assurance|mutuelle/, '🛡️'], [/imprevu|urgence/, '☂️'], [/chat|chien|animal|animaux/, '🐾'], [/impot|taxe/, '🧾'], [/loyer|logement|maison|credit/, '🏠'],
];
const PAR_GROUPE: Record<string, string> = { revenus: '💶', logement: '🏠', quotidien: '☀️', enfants: '🧒', sante: '🩺', loisirs: '🎈', imprevus: '☂️' };
const sansAccents = (nom: string) => nom.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

/** D'après son nom, sinon d'après sa famille de postes ; un carton quand rien ne dit ce que c'est. */
export function imageDuPoste(nom: string | null | undefined, groupe?: string | null): string {
  const lu = sansAccents(nom ?? '');
  return PAR_NOM.find(([mots]) => mots.test(lu))?.[1] ?? PAR_GROUPE[groupe ?? ''] ?? '📦';
}
