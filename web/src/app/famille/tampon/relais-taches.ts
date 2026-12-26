// Ranger des tâches : par statut, échéance, personne, lot ou projet. La fiche d'un projet et la page Tâches montrent le même
// tableau, et l'adresse garde les mêmes choix. Les sous-totaux viennent de la base : aucun montant ne se calcule ici.
import { computed, inject, type Signal } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { familleUrl } from '../famille-parcours';
import type { Groupe, Jalon, Nomme } from './famille-modeles';
import type { ActionVue } from './projets-actions';
import { groupeDe } from './relais-projets';

/** Une tâche ; `projetId` et `projet` seulement quand la page en mélange plusieurs. */
export type TacheVue = Jalon & { projetId?: string; projet?: string };
/** Ce qu'il faut du projet d'une tâche pour la modifier : ses lots et son équipe. */
export interface ProjetDeLaTache { lots: readonly Nomme[]; participantIds: readonly string[] }
export type AxeDeTaches = 'statut' | 'echeance' | 'personne' | 'lot' | 'projet';
/** Les échéances calculées par la base, de la plus pressante à la plus lointaine. */
export const ECHEANCES = ['retard', 'aujourdhui', 'semaine', 'plus_tard', 'sans_date'] as const;

const CLE_DE: Record<AxeDeTaches, (t: TacheVue) => string> = {
  statut: (t) => t.statut, echeance: (t) => t.echeance, personne: (t) => t.responsableId ?? 'personne', lot: (t) => t.lotId ?? 'aucun', projet: (t) => t.projetId ?? '',
};
const estFaite = (t: TacheVue): boolean => t.echeance === 'faite';

/** Un groupe de tâches ; `total` porte ses sous-totaux de la base, sauf quand un filtre ne montre qu'une partie du groupe. */
export interface GroupeDeTaches { cle: string; ouvertes: TacheVue[]; faites: TacheVue[]; total: Groupe | null }
export function grouperTaches(taches: readonly TacheVue[], axe: AxeDeTaches, cles: readonly string[], groupes: readonly Groupe[], filtre: boolean): GroupeDeTaches[] {
  return cles.map((cle) => {
    const duGroupe = taches.filter((t) => CLE_DE[axe](t) === cle);
    return { cle, ouvertes: duGroupe.filter((t) => !estFaite(t)), faites: duGroupe.filter(estFaite), total: filtre ? null : groupeDe(groupes, axe, cle) };
  });
}

/** Les choix de l'adresse pour un tableau de tâches, et les tâches qu'ils gardent. */
export function rangementDesTaches(taches: Signal<readonly TacheVue[]>, axes: Signal<readonly AxeDeTaches[]>) {
  const ctx = inject(TamponContextePage);
  const par = ctx.q('par'), membre = ctx.q('membre'), echeance = ctx.q('echeance'), vise = ctx.q('tache');
  const axe = computed(() => axes().find((a) => a === par()) ?? axes()[0]);
  /** Avant de choisir une échéance : ce que comptent les compteurs. */
  const siennes = computed(() => taches().filter((t) => !membre() || t.responsableId === membre()));
  const montrees = computed(() => siennes().filter((t) => !echeance() || t.echeance === echeance()));
  const compteurs = computed(() => ECHEANCES.map((cle) => ({ cle, nombre: siennes().filter((t) => t.echeance === cle).length })));
  const filtre = computed(() => !!(membre() || echeance()));
  const choisir = (choix: Record<string, string | null>) => void ctx.setQuery(Object.fromEntries(Object.entries(choix).map(([cle, valeur]) => [cle, valeur || null])));
  return { axe, membre, echeance, vise, montrees, compteurs, filtre, choisir, effacer: () => choisir({ membre: null, echeance: null, tache: null }) };
}

const t = texteDuSite;
/**
 * Ce qui presse parmi les tâches de la famille : mes retards, ce que je fais aujourd'hui, puis, pour un parent, les retards des
 * autres et ce que personne ne prend. Chaque point ouvre la liste, déjà réglée pour le montrer.
 */
export function prioritesDesTaches(taches: readonly TacheVue[], moi: string | undefined, gerer: boolean): ActionVue[] {
  const lien = familleUrl('taches');
  const retards = taches.filter((x) => x.echeance === 'retard'), [miens, autres] = [retards.filter((x) => x.responsableId === moi), retards.filter((x) => x.responsableId !== moi)];
  const jour = taches.filter((x) => x.echeance === 'aujourdhui' && x.responsableId === moi), orphelines = taches.filter((x) => !estFaite(x) && !x.responsableId && x.type === 'tache');
  const une = (x: TacheVue, cle: string, verbe: string, ton: ActionVue['ton'], detail: string): ActionVue => ({ cle, verbe, objet: x.titre, titre: `${verbe} · ${x.titre}`, ton, detail: t('libelle.famille.priorite.du-projet', { projet: x.projet ?? '', detail }), lien, requete: { tache: x.id } });
  const plusieurs = (cle: string, titre: string, ton: ActionVue['ton'], detail: string, requete: ActionVue['requete']): ActionVue => ({ cle, verbe: titre, titre, ton, detail, lien, requete });
  const ancienne = (liste: readonly TacheVue[]) => t('libelle.famille.action.retard-detail', { tache: liste[0].titre, date: liste[0].jour ?? '' });
  return [
    ...(miens.length > 1 ? [plusieurs('retard', t('libelle.famille.action.rattraper', { nombre: miens.length }), 'danger', ancienne(miens), { echeance: 'retard', membre: moi })] : miens.map((x) => une(x, 'retard', t('libelle.famille.action.rattraper-une'), 'danger', t('libelle.famille.action.prevue-le', { date: x.jour ?? '' })))),
    ...jour.slice(0, 1).map((x) => une(x, 'aujourdhui', t('libelle.commun.aujourdhui'), 'attente', t('libelle.famille.taches.a-faire-aujourdhui'))),
    ...(gerer && autres.length ? [plusieurs('autres', t('libelle.famille.taches.retard-famille', { nombre: autres.length }), 'attente', ancienne(autres), { echeance: 'retard' })] : []),
    ...(gerer && orphelines.length ? [plusieurs('orphelines', t('libelle.famille.taches.sans-responsable', { nombre: orphelines.length }), 'info', t('libelle.famille.taches.qui-s-en-charge'), { par: 'personne' })] : []),
  ];
}
