// Ce que montre un aperçu : les mêmes chiffres de la base, avant et après. Rien n'est calculé ici, on choisit des lignes.
import { texteDuSite } from '../../core/textes';
import { shortDate } from '../../core/format';
import type { Effets, LigneEffet } from './famille-formulaire';
import type { ApercuMouvement, ApercuSujet, ChiffresLot, ChiffresProjet, Patrimoine, SimulationPatrimoine } from './famille-modeles';

const change = (l: LigneEffet) => l.avantCents !== l.apresCents;
/** Une ligne par champ demandé, quand au moins un des deux côtés le connaît. */
function lignes<T>(avant: T | null, apres: T | null, champs: readonly [champ: keyof T, cle: string, texte?: string][]): LigneEffet[] {
  if (!avant && !apres) return [];
  const lire = (cote: T | null, champ: keyof T) => (cote?.[champ] as number | null | undefined) ?? null;
  return champs.map(([champ, cle, texte]) => ({ libelle: texte ?? texteDuSite(cle), avantCents: lire(avant, champ), apresCents: lire(apres, champ) }));
}
const duProjet = (avant: ChiffresProjet | null, apres: ChiffresProjet | null) => lignes(avant, apres, [
  ['nonRegleCents', 'libelle.famille.effet.projet-non-regle'], ['disponibleCents', 'libelle.bpm.funding-dialogs.disponible-a-repartir'], ['engageCents', 'libelle.famille.effet.projet-engage'], ['regleCents', 'libelle.famille.effet.projet-regle'],
]);
const duLot = (avant: ChiffresLot | null, apres: ChiffresLot | null) => lignes(avant, apres, [['montantCents', 'libelle.famille.effet.lot-budget'], ['libreCents', 'libelle.famille.effet.lot-reste'], ['regleCents', 'libelle.famille.effet.lot-regle']]);
const duPatrimoine = (avant: Patrimoine | null, apres: Patrimoine | null) => lignes(avant, apres, [['stockCents', 'libelle.famille.effet.patrimoine-stock'], ['libreCents', 'libelle.famille.effet.patrimoine-libre']]);

export function effetsDuMouvement({ mouvement, decale, avant, apres }: ApercuMouvement, nomDe: (id: string) => string): Effets {
  const membres = apres.membres.flatMap((m) => lignes(avant.membres.find((x) => x.membreId === m.membreId) ?? null, m, [['cumulCents', 'libelle.famille.effet.solde-du-membre', texteDuSite('libelle.famille.effet.solde-du-membre', { nom: nomDe(m.membreId) })]]));
  const cycle = apres.cycle;
  return {
    lignes: [
      ...lignes(avant.cycle, cycle, [['soldeProjeteCents', 'libelle.famille.effet.solde-prevu'], ['soldeRealiseCents', 'libelle.famille.effet.solde-realise']]),
      ...lignes(avant.poste, apres.poste, [
        ['totalCents', 'libelle.famille.effet.poste-total', texteDuSite('libelle.famille.effet.poste-total', { nom: apres.poste?.nom ?? '' })],
        ['margeCents', 'libelle.famille.effet.poste-marge', texteDuSite('libelle.famille.effet.poste-marge', { nom: apres.poste?.nom ?? '' })],
      ]),
      ...membres, ...duProjet(avant.projet, apres.projet), ...duLot(avant.lot, apres.lot), ...duPatrimoine(avant.patrimoine, apres.patrimoine).filter(change),
    ].filter((l) => l.avantCents !== null || l.apresCents !== null),
    notes: [
      ...(cycle ? [texteDuSite('libelle.famille.effet.cycle-impute', { debut: shortDate(cycle.debut), fin: shortDate(cycle.fin) })] : []),
      ...(decale && mouvement.datePaiement ? [texteDuSite('libelle.famille.effet.paiement-decale', { date: shortDate(mouvement.datePaiement) })] : []),
    ],
    alertes: [
      ...(apres.poste && apres.poste.depassementCents > 0 ? [texteDuSite('libelle.famille.effet.plafond-depasse', { montant: apres.poste.depassementCents })] : []),
      ...(apres.projet && (apres.projet.depassementCents ?? 0) > 0 ? [texteDuSite('libelle.famille.effet.enveloppe-depassee', { montant: apres.projet.depassementCents })] : []),
      ...(apres.lot && (apres.lot.depassementCents ?? 0) > 0 ? [texteDuSite('libelle.famille.effet.lot-depasse', { montant: apres.lot.depassementCents })] : []),
    ],
  };
}

export function effetsDeLaDecision({ avant, apres }: ApercuSujet): Effets {
  return {
    lignes: [...duLot(avant.lot, apres.lot), ...duProjet(avant.projet, apres.projet)], notes: [],
    alertes: (apres.projet.depassementCents ?? 0) > 0 ? [texteDuSite('libelle.famille.effet.enveloppe-depassee', { montant: apres.projet.depassementCents })] : [],
  };
}

export function effetsDeLaSimulation({ possible, avant, apres }: SimulationPatrimoine): Effets {
  return {
    lignes: [
      ...duPatrimoine(avant.patrimoine, apres.patrimoine), ...duProjet(avant.projet, apres.projet),
      ...lignes(avant.objectif, apres.objectif, [['placeCents', 'libelle.famille.effet.objectif-place'], ['resteCents', 'libelle.famille.effet.objectif-reste'], ['effortMensuelCents', 'libelle.famille.effet.objectif-effort']]),
    ],
    notes: possible ? [texteDuSite('libelle.famille.effet.simulation-possible')] : [],
    alertes: possible ? [] : [texteDuSite('libelle.famille.effet.simulation-impossible')],
  };
}
