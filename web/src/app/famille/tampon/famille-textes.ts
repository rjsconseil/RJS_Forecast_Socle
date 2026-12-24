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
  bloc: {
    revenus: 'libelle.budget.parametres.revenus', depenses: 'libelle.famille.bloc.depenses', solde: 'libelle.famille.bloc.solde', projets_cycle: 'libelle.famille.bloc.projets-du-cycle', poste: 'libelle.famille.bloc.poste',
    membre: 'libelle.famille.bloc.membre', equilibre: 'libelle.famille.bloc.equilibre', projet: 'libelle.commun.projet', patrimoine: 'libelle.bpm.posting-impact.axe-patrimoine',
  },
  // Lot Projets : l'échéance d'une tâche, et le groupe de celles qui n'ont ni responsable ni lot.
  echeance: {
    retard: 'libelle.site.calendar.en-retard', aujourdhui: 'libelle.commun.aujourdhui', semaine: 'libelle.quotidien.indicateurs.cette-semaine', plus_tard: 'libelle.famille.echeance.plus-tard',
    sans_date: 'libelle.famille.programme.sans-date', faite: 'libelle.projets.fiche.terminees',
  },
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
