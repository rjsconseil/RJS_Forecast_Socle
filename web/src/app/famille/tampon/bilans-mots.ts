// Les bilans, dits en mots : le nom d'une photo, ce qu'un cycle a de remarquable, et deux photos rangées par sens.
// Les écarts, leur sens et le meilleur cycle viennent de la base.
import { texteDuSite } from '../../core/textes';
import type { LigneComparee, NatureDuCycle, Photo, BilanCycle } from './famille-modeles';
import { nomDeLaNature } from './epargne-mots';
import { moisDuCycle } from './famille-jours';
import { texteDuCode } from './famille-textes';
import { type PartDeRepartition, type TonDeRepartition } from './famille-tuiles';

/** La photo d'une clôture porte le nom de son cycle ; les autres, celui que la famille leur a donné. */
export const nomDeLaPhoto = (p: Photo): string => (p.titre === p.cycleCle ? moisDuCycle(p.cycleCle) : p.titre);
/** D'où vient une photo : une clôture, un Conseil de famille, ou un jour choisi. */
export const sorteDePhoto = (p: Photo): string => {
  if (p.type === 'conseil') return texteDuSite('libelle.famille.page.conseil');
  return texteDuSite(p.type === 'cloture' ? 'libelle.famille.photo.sorte.cloture' : 'libelle.famille.photo.sorte.jour');
};
export const imageDeLaPhoto = (p: Photo): string => ({ conseil: '💬', cloture: '🗓️' })[p.type] ?? '📷';

// Chaque nature garde sa teinte d'un cycle à l'autre.
const TEINTE_DE_LA_NATURE: Record<string, TonDeRepartition> = { logement: 't1', quotidien: 't2', enfants: 't3', sante: 't4', projets: 't5', loisirs: 't6', imprevus: 't7' };
export const partsDesNatures = (natures: readonly NatureDuCycle[]): PartDeRepartition[] =>
  natures.map((n) => ({ cle: n.cle, libelle: nomDeLaNature(n.cle), montantCents: n.montantCents, part: n.partDesDepenses, ton: TEINTE_DE_LA_NATURE[n.cle] ?? 't8' }));
/** « 131 € de moins qu'avant » : l'écart d'une dépense avec le cycle précédent. */
export function ecartDeDepense(ecartCents: number | null): string {
  if (!ecartCents) return texteDuSite('libelle.famille.bilan.ecart.pareil');
  return texteDuSite(ecartCents < 0 ? 'libelle.famille.bilan.ecart.moins' : 'libelle.famille.bilan.ecart.plus', { montant: Math.abs(ecartCents) });
}

export interface PointFort { cle: string; image: string; texte: string }
/** Ce que la famille peut retenir d'un cycle, du plus réjouissant au plus simple. */
export function pointsForts({ suivi: s, visee: v }: BilanCycle): PointFort[] {
  if (!s) return [];
  const forts: (PointFort | false)[] = [
    s.meilleur && { cle: 'meilleur', image: '🏆', texte: texteDuSite('libelle.famille.bilan.fort.meilleur') },
    (s.partConservee ?? 0) > 0 && { cle: 'garde', image: '🐷', texte: texteDuSite('libelle.famille.bilan.fort.garde', { part: s.partConservee }) },
    !!s.ecartDepensesCents && s.ecartDepensesCents < 0 && { cle: 'moins', image: '👏', texte: texteDuSite('libelle.famille.bilan.fort.moins', { montant: Math.abs(s.ecartDepensesCents) }) },
    !!v?.viseeCents && v.tenu && { cle: 'visee', image: '🎯', texte: texteDuSite('libelle.famille.bilan.fort.visee') },
    s.taches > 0 && { cle: 'taches', image: '✅', texte: texteDuSite('libelle.famille.bilan.fort.taches', { nombre: s.taches }) },
    s.votes > 0 && { cle: 'votes', image: '🗳️', texte: texteDuSite('libelle.famille.bilan.fort.votes', { nombre: s.votes }) },
  ];
  return forts.filter((f) => f !== false);
}

const GROUPES = [
  { cle: 'mieux', ton: 'succes', titre: 'libelle.famille.comparaison.mieux' },
  { cle: 'moins_bien', ton: 'danger', titre: 'libelle.famille.comparaison.moins-bien' },
  { cle: 'neutre', ton: null, titre: 'libelle.famille.comparaison.neutre' },
  { cle: 'egal', ton: null, titre: 'libelle.famille.comparaison.egal' },
];
/** Les chiffres « sans les projets » redisent ceux du cycle entier : on ne garde que ces derniers. */
const DOUBLONS = ['revenus', 'depenses', 'solde', 'projets_cycle'];
export function groupesDeLaComparaison(lignes: readonly LigneComparee[]) {
  const utiles = lignes.filter((l) => !(l.cle === 'hors_projets' && DOUBLONS.includes(l.bloc)) && (l.avantCents || l.apresCents));
  // Un chiffre absent d'une des deux photos n'est pas « pareil » : il a changé.
  const sens = (l: LigneComparee) => (l.ecartCents === null && l.sens === 'egal' ? 'neutre' : l.sens);
  return GROUPES.map((g) => ({ ...g, lignes: utiles.filter((l) => sens(l) === g.cle) })).filter((g) => g.lignes.length);
}
/** « Poste · Courses », ou le nom du chiffre quand il n'a pas d'objet. */
export const nomDeLaLigne = (l: LigneComparee): { nom: string; famille: string } => {
  const famille = texteDuCode('bloc', l.bloc);
  return l.libelle ? { nom: l.libelle, famille } : { nom: famille, famille: '' };
};
