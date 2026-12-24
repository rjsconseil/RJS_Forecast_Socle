import { inject } from '@angular/core';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleFoyer } from './famille-foyer';
import { codesDe } from './famille-textes';
import type { ChiffresPoste, GroupeDeMouvements, Membre, Mouvement, Poste } from './famille-modeles';
import { avecLien, relaisLecture, renseignes } from './famille-relais';

const parGroupe = <T extends { groupe: string }>(objets: readonly T[]) =>
  codesDe('groupe').map((groupe) => ({ groupe, postes: objets.filter((o) => o.groupe === groupe) })).filter((g) => g.postes.length);

export function relaisBudget() {
  const cycle = inject(BpmPageContext).q('cycle');
  return relaisLecture('CHUB.FAMILLE.BUDGET.LIRE', () => renseignes({ cycle: cycle() }), (brut) => {
    const utiles = (sens: string) => brut.postes.filter((p) => p.sens === sens && !p.archive);
    return {
      ...brut, revenus: brut.series.filter((s) => s.sens === 'recette'), charges: brut.series.filter((s) => s.sens === 'depense'),
      groupesDeDepenses: parGroupe<Poste>(utiles('depense')), postesDeRevenus: utiles('recette'), archives: brut.postes.filter((p) => p.archive),
    };
  });
}

export interface GroupeDePlafonds { cle: 'avec' | 'sans'; postes: Poste[] }
/** Les plafonds du cycle : les postes de dépenses qui en ont un, puis ceux qui n'en ont pas. */
export function relaisPlafonds() {
  const cycle = inject(BpmPageContext).q('cycle');
  return relaisLecture('CHUB.FAMILLE.BUDGET.LIRE', () => renseignes({ cycle: cycle() }), (brut) => {
    const postes = brut.postes.filter((p) => p.sens === 'depense' && !p.archive);
    // Sans le détail du budget, la personne ne reçoit que le niveau de chaque poste, jamais ses montants.
    const avec = (p: Poste) => p.plafondCents !== null || (!brut.detail && !!p.niveau && p.niveau !== 'none');
    const groupes: GroupeDePlafonds[] = [{ cle: 'avec', postes: postes.filter(avec) }, { cle: 'sans', postes: postes.filter((p) => !avec(p)) }];
    return { ...brut, postesDeDepenses: postes, groupes };
  });
}

/** « Pourquoi ce poste dépasse-t-il son plafond ? » : le poste ouvert vient de l'adresse. */
export function relaisExplication() {
  const ctx = inject(BpmPageContext);
  const poste = ctx.q('poste'), cycle = ctx.q('cycle');
  return relaisLecture('CHUB.FAMILLE.POSTES.EXPLIQUER', () => (poste() ? { id: poste(), ...renseignes({ cycle: cycle() }) } : null));
}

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
  const ctx = inject(BpmPageContext), foyer = inject(FamilleFoyer);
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
  const fiche = inject(BpmPageContext).q('fiche');
  return relaisLecture('CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE', () => (fiche() ? { id: fiche() } : null));
}

/** Ce que l'adresse du récapitulatif choisit : une date de coupe, un cycle et les projets comptés. */
export const lectureDuRecapitulatif = (q: { get(nom: string): string | null }) => renseignes({ jour: q.get('jour') ?? undefined, cycle: q.get('cycle') ?? undefined, perimetre: q.get('perimetre') ?? undefined });
export function relaisRecapitulatif() {
  const ctx = inject(BpmPageContext);
  return relaisLecture('CHUB.FAMILLE.RECAPITULATIF.LIRE', () => lectureDuRecapitulatif(ctx.query()), (brut) => ({
    ...brut, alertes: avecLien(brut.alertes), depensesParGroupe: parGroupe<ChiffresPoste>(brut.postes.filter((p) => p.sens === 'depense')), revenusParPoste: brut.postes.filter((p) => p.sens === 'recette'),
  }));
}
export const relaisPhotos = () => relaisLecture('CHUB.FAMILLE.PHOTOS.LISTER');
export function relaisComparaison() {
  const ctx = inject(BpmPageContext);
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
