// Noms des codes que la base calcule sans les déclarer comme états : phases d'un cycle, avancement d'un mouvement,
// groupes de postes, types d'alerte et d'événement. Chaque code désigne la clé de son texte.
import { Pipe, type PipeTransform } from '@angular/core';
import { texteDuSite } from '../../core/textes';

const CLES = {
  groupe: {
    revenus: 'libelle.budget.parametres.revenus', logement: 'libelle.famille.groupe.logement', quotidien: 'libelle.famille.groupe.quotidien', enfants: 'libelle.famille.groupe.enfants',
    sante: 'libelle.famille.groupe.sante', loisirs: 'libelle.famille.groupe.loisirs', imprevus: 'libelle.famille.groupe.imprevus', autre: 'libelle.famille.groupe.autre',
  },
  phase: { passe: 'libelle.projets.reglements.etat-a-cloturer', courant: 'libelle.projets.reglements.etat-en-cours', futur: 'libelle.famille.phase.futur', clos: 'libelle.famille.phase.clos' },
  etat: { regle: 'libelle.patrimoine.situation.regle', engage: 'libelle.calendrier.taches.engage', prevu: 'libelle.commun.prevu-2', retard: 'libelle.site.calendar.en-retard' },
  alerte: {
    retard: 'libelle.site.calendar.en-retard', echeance7: 'libelle.famille.alerte.echeance7', echeance30: 'libelle.famille.alerte.echeance30', vote: 'libelle.famille.alerte.vote', plafond: 'libelle.famille.alerte.plafond',
    projet: 'libelle.famille.alerte.projet', depassement: 'libelle.famille.alerte.depassement', cloture: 'libelle.famille.alerte.cloture',
  },
  evenement: {
    recette: 'libelle.famille.evenement.recette', depense: 'libelle.famille.evenement.depense', versement: 'libelle.famille.evenement.versement', remboursement: 'libelle.famille.evenement.remboursement',
    fin_cycle: 'libelle.famille.evenement.fin-de-cycle', tache: 'libelle.famille.evenement.tache', jalon: 'libelle.famille.evenement.jalon', activite: 'libelle.famille.evenement.activite',
    vote: 'libelle.famille.evenement.vote', objectif: 'libelle.commun.objectif',
  },
  /** Les quatre familles d'événements du calendrier. */
  genre: { argent: 'libelle.famille.genre.argent', faire: 'libelle.famille.cockpit.tache', votes: 'libelle.famille.genre.votes', reperes: 'libelle.famille.genre.reperes' },
  /** Ce que veut dire une façon de partager les charges, et ce que chaque rôle peut faire. */
  partage: {
    parts_egales: 'libelle.famille.partage.parts-egales', prorata: 'libelle.famille.partage.prorata',
    montant_fixe: 'libelle.famille.partage.montant-fixe', pourcentages: 'libelle.famille.partage.pourcentages', personnel: 'libelle.famille.partage.personnel',
  },
  role: {
    parent_pilote: 'libelle.famille.role.parent-pilote', co_pilote: 'libelle.famille.role.co-pilote',
    membre_contributeur: 'libelle.famille.role.membre-contributeur', observateur: 'libelle.famille.role.observateur',
  },
  vue: { synthese: 'libelle.famille.vue.synthese', complete: 'libelle.famille.vue.complete' },
  bloc: {
    revenus: 'libelle.budget.parametres.revenus', depenses: 'libelle.famille.bloc.depenses', solde: 'libelle.famille.bloc.solde', projets_cycle: 'libelle.famille.bloc.projets-du-cycle', poste: 'libelle.famille.bloc.poste',
    membre: 'libelle.famille.bloc.membre', equilibre: 'libelle.famille.bloc.equilibre', projet: 'libelle.commun.projet', patrimoine: 'libelle.bpm.posting-impact.axe-patrimoine',
  },
  // Lot Projets : l'échéance d'une tâche, et le groupe de celles qui n'ont ni responsable ni lot.
  echeance: {
    retard: 'libelle.site.calendar.en-retard', aujourdhui: 'libelle.commun.aujourdhui', semaine: 'libelle.quotidien.indicateurs.cette-semaine', plus_tard: 'libelle.famille.echeance.plus-tard',
    sans_date: 'libelle.famille.programme.sans-date', faite: 'libelle.projets.fiche.terminees',
  },
  periode: { passe: 'libelle.famille.programme.passe', avant: 'libelle.famille.programme.preparatifs', a_venir: 'libelle.famille.phase.futur', pendant: 'libelle.famille.programme.pendant', apres: 'libelle.famille.programme.apres', sans_date: 'libelle.famille.programme.sans-date' },
  groupement: { personne: 'libelle.famille.tache.sans-responsable', aucun: 'libelle.famille.vide.hors-lot' },
} as const;
export type FamilleDeCodes = keyof typeof CLES;

export function texteDuCode(famille: FamilleDeCodes, code: string | null | undefined): string {
  const cle = code ? (CLES[famille] as Record<string, string>)[code] : undefined;
  return cle ? texteDuSite(cle) : code ?? '';
}
export const codesDe = (famille: FamilleDeCodes): string[] => Object.keys(CLES[famille]);
export const groupesAuChoix = () => codesDe('groupe').map((valeur) => ({ valeur, libelle: texteDuCode('groupe', valeur) }));

/** `{{ m.etat | familleTexte: 'etat' }}` : le nom d'un code calculé par la base. */
@Pipe({ name: 'familleTexte' })
export class FamilleTextePipe implements PipeTransform {
  transform(code: string | null | undefined, famille: FamilleDeCodes): string { return texteDuCode(famille, code); }
}
