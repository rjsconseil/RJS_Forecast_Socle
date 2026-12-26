import { inject } from '@angular/core';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleFoyer } from './famille-foyer';
import { codesDe } from './famille-textes';
import type { AxeDesDepenses, ChiffresPoste, GroupeDeMouvements, LectureRecapitulatif, Membre, Mouvement, PartDuCycle, Poste } from './famille-modeles';
import { avecLien, relaisLecture, renseignes } from './famille-relais';

const parGroupe = <T extends { groupe: string }>(objets: readonly T[]) =>
  codesDe('groupe').map((groupe) => ({ groupe, postes: objets.filter((o) => o.groupe === groupe) })).filter((g) => g.postes.length);

/** Le budget du foyer : ce qui revient, réuni par sens et rangé du plus gros au plus petit, et les postes. La base dit ce qui court encore. */
export function relaisBudget() {
  const cycle = inject(TamponContextePage).q('cycle');
  return relaisLecture('CHUB.FAMILLE.BUDGET.LIRE', () => renseignes({ cycle: cycle() }), (brut) => {
    const utiles = (sens: string) => brut.postes.filter((p) => p.sens === sens && !p.archive);
    const enCours = brut.series.filter((s) => s.moyenneCents !== null).sort((a, b) => b.moyenneCents! - a.moyenneCents!);
    return {
      ...brut, revenus: enCours.filter((s) => s.sens === 'recette'), charges: enCours.filter((s) => s.sens === 'depense'), finies: [...brut.series.filter((s) => s.moyenneCents === null), ...brut.seriesArretees],
      groupesDeDepenses: parGroupe<Poste>(utiles('depense')), postesDeRevenus: utiles('recette'), archives: brut.postes.filter((p) => p.archive), urgences: parUrgence(brut.postes),
    };
  });
}

/** L'urgence d'un poste, de son plafond dépassé à l'absence de plafond ; c'est aussi l'ordre où on les lit. */
export const URGENCES_DES_PLAFONDS = ['depasses', 'a_surveiller', 'tenus', 'sans'] as const;
export type UrgenceDePlafond = (typeof URGENCES_DES_PLAFONDS)[number];
const URGENCE_DU_NIVEAU: Record<string, UrgenceDePlafond> = { over: 'depasses', near: 'a_surveiller', high: 'a_surveiller', mid: 'tenus', low: 'tenus' };

/** Les postes de dépenses rangés par urgence ; dans une même urgence, le plus entamé d'abord. */
function parUrgence(tous: readonly Poste[]): Record<UrgenceDePlafond, Poste[]> {
  const entame = (p: Poste) => p.suivi?.partConsommee ?? p.chiffres?.totalCents ?? 0;
  const postes = tous.filter((p) => p.sens === 'depense' && !p.archive).sort((a, b) => entame(b) - entame(a));
  // Sans le détail du budget, la personne reçoit le niveau de chaque poste, jamais ses montants : le rangement est le même.
  const de = (urgence: UrgenceDePlafond) => postes.filter((p) => (URGENCE_DU_NIVEAU[p.niveau ?? ''] ?? 'sans') === urgence);
  return Object.fromEntries(URGENCES_DES_PLAFONDS.map((u) => [u, de(u)])) as Record<UrgenceDePlafond, Poste[]>;
}
export function relaisPlafonds() {
  const cycle = inject(TamponContextePage).q('cycle');
  return relaisLecture('CHUB.FAMILLE.BUDGET.LIRE', () => renseignes({ cycle: cycle() }), (brut) => ({ ...brut, urgences: parUrgence(brut.postes) }));
}

/** Un poste expliqué : son plafond, qui le paie et ses mouvements. Rien n'est lu tant qu'aucun poste n'est demandé. */
export function relaisDuPoste(demande: () => string | null | undefined) {
  const cycle = inject(TamponContextePage).q('cycle');
  return relaisLecture('CHUB.FAMILLE.POSTES.EXPLIQUER', () => { const id = demande(); return id ? { id, ...renseignes({ cycle: cycle() }) } : null; });
}
/** « Pourquoi ce poste en est là ? » : le poste ouvert vient de l'adresse (`?poste=`). */
export const relaisExplication = () => relaisDuPoste(inject(TamponContextePage).q('poste'));

/** Ce que l'adresse du registre retient : des critères, une sorte de lignes (`vue`) et ce qui les réunit (`groupe`). */
export const FILTRES_DES_MOUVEMENTS = ['etat', 'nature', 'posteId', 'membreId', 'projetId', 'texte'] as const;
export const VUES_DES_MOUVEMENTS = ['tous', 'entrees', 'depenses', 'retards', 'a_payer'] as const;
export const AXES_DES_MOUVEMENTS = ['poste', 'date', 'personne', 'projet'] as const;
export type AxeDesMouvements = (typeof AXES_DES_MOUVEMENTS)[number];
const LIGNES_AU_PLUS = 500;

/** La sorte de lignes et le regroupement que l'adresse demande. Sans le détail du budget, un poste n'a pas de total à montrer : on lit par date. */
export function choixDuRegistre(q: { get(nom: string): string | null }, voirBudget: boolean): { vue: string; groupe: AxeDesMouvements } {
  const permis = <T extends string>(valeurs: readonly T[], nom: string) => valeurs.find((v) => v === q.get(nom));
  return { vue: permis(VUES_DES_MOUVEMENTS, 'vue') ?? 'tous', groupe: permis(AXES_DES_MOUVEMENTS, 'groupe') ?? (voirBudget ? 'poste' : 'date') };
}
/** Les personnes qui paient ou reçoivent dans ces lignes, chacune une fois. */
export const personnesDe = (lignes: readonly Mouvement[]): string[] => [...new Set(lignes.flatMap((m) => (m.nature === 'recette' ? m.beneficiaireId : m.payeurId) ?? []))];

/** Un groupe avec ses lignes, prêtes à être montrées. */
export type GroupeDeLignes = Omit<GroupeDeMouvements, 'lignes'> & { lignes: Mouvement[] };

export function relaisMouvements() {
  const ctx = inject(TamponContextePage), foyer = inject(FamilleFoyer);
  return relaisLecture('CHUB.FAMILLE.MOUVEMENTS.LISTER', () => {
    const q = ctx.query();
    return {
      ...renseignes(Object.fromEntries(['cycle', ...FILTRES_DES_MOUVEMENTS].map((cle) => [cle, q.get(cle) ?? undefined]))),
      ...choixDuRegistre(q, foyer.droits().voirBudget), taille: LIGNES_AU_PLUS,
    };
  }, (brut) => {
    const lignes = new Map(brut.mouvements.map((m) => [m.id, m]));
    return { ...brut, groupes: brut.groupes.map((g): GroupeDeLignes => ({ ...g, lignes: g.lignes.flatMap((id) => lignes.get(id) ?? []) })) };
  });
}
export function relaisFiche() {
  const fiche = inject(TamponContextePage).q('fiche');
  return relaisLecture('CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE', () => (fiche() ? { id: fiche() } : null));
}

/** Ce que l'adresse du récapitulatif choisit : une date de coupe, un cycle et les projets comptés. */
export const lectureDuRecapitulatif = (q: { get(nom: string): string | null }) => renseignes({ jour: q.get('jour') ?? undefined, cycle: q.get('cycle') ?? undefined, perimetre: q.get('perimetre') ?? undefined });
export function relaisRecapitulatif() {
  const ctx = inject(TamponContextePage), foyer = inject(FamilleFoyer);
  // Sans le budget complet, le serveur refuserait : on ne demande rien.
  return relaisLecture('CHUB.FAMILLE.RECAPITULATIF.LIRE', () => (foyer.droits().voirBudget ? lectureDuRecapitulatif(ctx.query()) : null), (brut) => ({
    ...brut, alertes: avecLien(brut.alertes),
  }));
}
/** Une part des dépenses avec les lignes qui la font. */
export interface PartDepensee extends PartDuCycle { id: string; axe: AxeDesDepenses; lignes: Mouvement[]; poste?: ChiffresPoste }
/** Où est parti l'argent d'un cycle, selon l'axe choisi : les parts de la base, chacune avec ses dépenses. */
export function depensesPar(d: LectureRecapitulatif, axe: AxeDesDepenses): PartDepensee[] {
  const nature = new Map(d.postes.map((p) => [p.posteId, p.groupe]));
  const cleDe: Record<AxeDesDepenses, (m: Mouvement) => string | null> = { poste: (m) => m.posteId, groupe: (m) => nature.get(m.posteId) ?? null, personne: (m) => m.payeurId, projet: (m) => m.projetId };
  const depenses = d.mouvements.filter((m) => m.nature === 'depense' && m.source === 'cycle');
  return d.repartitions[axe].map((p) => ({ ...p, axe, id: `${axe}|${p.cle ?? ''}`, lignes: depenses.filter((m) => cleDe[axe](m) === p.cle), poste: axe === 'poste' ? d.postes.find((x) => x.posteId === p.cle) : undefined }));
}
export const relaisPhotos = () => relaisLecture('CHUB.FAMILLE.PHOTOS.LISTER');
export function relaisComparaison() {
  const ctx = inject(TamponContextePage);
  const a = ctx.q('a'), b = ctx.q('b');
  return relaisLecture('CHUB.FAMILLE.PHOTOS.COMPARER', () => (a() && b() && a() !== b() ? { a: a(), b: b() } : null));
}

/** Les réglages : le foyer, ses clés de répartition et ses postes, lus ensemble. */
export function relaisReglages() {
  const budget = relaisBudget();
  const membres = relaisLecture('CHUB.FAMILLE.MEMBRES.LIRE', () => ({}), (brut) => ({
    parts: brut.parts, comptes: brut.comptes, contributeurs: brut.membres.filter((m: Membre) => m.contribue && m.statut === 'actif'), actifs: brut.membres.filter((m) => m.statut === 'actif'),
  }));
  return { budget, membres };
}
