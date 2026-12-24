// L'image d'un objectif : celle de son projet, sinon un petit dessin choisi d'après son nom (« Vélo de Dany » : 🚲). Un enfant
// reconnaît l'objectif avant de savoir lire ; sans mot connu, c'est une étoile.
import type { Objectif } from './famille-modeles';
import { imageDuProjet } from './famille-portraits';

/** Le premier mot reconnu gagne : du plus précis au plus général, sans accent ni majuscule. */
const MOTS: readonly [mots: RegExp, image: string][] = [
  [/\b(velo|vtt|trottinette)/, '🚲'], [/\b(moto|scooter)/, '🛵'], [/\b(voiture|auto|permis|vehicule|camion)/, '🚗'], [/\b(avion|billets?|vol)\b/, '✈️'],
  [/\b(ski|neige|montagne)/, '⛷️'], [/\b(camping|tente|randonnee)/, '🏕️'], [/\b(week-?end|escapade|valise|londres|paris|rome)/, '🧳'], [/\b(vacances|voyage|sejour|plage|mer|croisiere)/, '🏖️'],
  [/\b(noel|cadeaux?)/, '🎁'], [/\b(mariage|fete|anniversaire|bapteme|communion)/, '🎉'], [/\b(naissance|bebe)/, '🍼'], [/\b(reserve|securite|imprevus?|coups? durs?|precaution|secours)/, '🛟'],
  [/\b(jardin|cabane|piscine|terrasse|balcon)/, '🌳'], [/\b(travaux|cuisine|salle de bains?|toiture|chaudiere|peinture)/, '🛠️'], [/\b(canape|meubles?|lit|matelas)/, '🛋️'], [/\b(maison|appartement|apport|logement|immobilier|demenagement)/, '🏡'],
  [/\b(etudes?|ecole|rentree|universite|diplome|formation)/, '🎓'], [/\b(piano|guitare|violon|musique|batterie)/, '🎵'], [/\b(judo|danse|foot|football|tennis|sport|stage)/, '⚽'],
  [/\b(ordinateur|tablette|telephone|console|ecran)/, '💻'], [/\b(chien|chat|chiot|chaton|animal|poney|cheval)/, '🐾'], [/\b(dentiste|dents?|lunettes|sante|soins?|operation)/, '🩺'], [/\bretraite/, '🌅'], [/\b(impots?|taxes?)/, '📄'],
];
const simplifier = (nom: string): string => nom.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');

export function imageDeLObjectif({ nom, gabarit }: Pick<Objectif, 'nom' | 'gabarit'>): string {
  if (gabarit) return imageDuProjet(gabarit);
  const lu = simplifier(nom);
  return MOTS.find(([mots]) => mots.test(lu))?.[1] ?? imageDuProjet(null);
}
