// Fiche projet : la phrase de tête (focus) et le libellé de la prochaine action, tirés de la lecture du projet.
// Fonctions pures : la page leur passe ce qu'elle a déjà calculé (sélection, décisions, prochain règlement, tâche).
import { cents, shortDate } from '../../../core/format';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { BpmPageFocus } from '../ui/page-focus';
import { BpmProjectDetail, BpmTaskCard, ProjectChargeLine } from '../../../platform/connexion';
import { displayDate } from '../../../projects/workspace-parts';

export interface ProjectFocusInput {
  data: BpmProjectDetail | null;
  error: string | null;
  hasSelection: boolean;
  visibleCount: number;
  pendingCount: number;
  nextCharge: ProjectChargeLine | null;
  nextTask: BpmTaskCard | null;
  isLate: (t: BpmTaskCard) => boolean;
  doneCount: number;
}

/** Libellé de l'action principale de la fiche (« Attribuer l’enveloppe », « Préparer le prochain règlement »…). */
export function projectNextActionLabel(s: ProjectFocusInput): string {
  const d = s.data;
  if (d?.budget?.abandoned) return texteDuSite('libelle.projets.priorite.reprendre-le-projet');
  if (!d?.budget?.regime) return 'Attribuer l’enveloppe';
  if (s.pendingCount)
    return texteDuSite('libelle.projets.priorite.accorder-ou-refuser-les-financements');
  if (s.nextCharge) return texteDuSite('libelle.projets.priorite.preparer-le-prochain-reglement');
  if (s.hasSelection && !s.visibleCount) return texteDuSite('libelle.projets.priorite.reinitialiser-la-selection');
  const t = s.nextTask;
  if (t?.task.status === 'blocked') return texteDuSite('libelle.projets.priorite.revoir-une-tache-bloquee');
  if (t && s.isLate(t)) return texteDuSite('libelle.projets.priorite.revoir-une-tache-en-retard');
  if (t?.task.status === 'done') return texteDuSite('libelle.projets.priorite.liberer-une-part-non-consommee');
  if (t) return texteDuSite('libelle.projets.priorite.poursuivre-une-tache');
  return d?.tasks.length ? texteDuSite('libelle.projets.priorite.verifier-la-fin-de-cycle') : texteDuSite('libelle.projets.priorite.creer-la-premiere-tache');
  }

/** Phrase de tête de la fiche : la situation la plus urgente du projet, sinon son avancement. */
export function projectPageFocus(s: ProjectFocusInput): BpmPageFocus {
  const d = s.data;
  if (!d) return { title: texteDuSite('libelle.projets.priorite.lecture-du-projet'), tone: 'info' };
  if (s.error)
    return { title: texteDuSite('libelle.projets.priorite.lactualisation-du-projet-a-echoue'), detail: s.error, tone: 'danger' };
  const gone = d.budget?.abandoned;
  if (gone)
    return {
      title: `Projet abandonné le ${shortDate(gone.at)}${gone.reason ? ` · ${gone.reason}` : ''}`,
      detail: gone.releasedCents
        ? `${cents(gone.releasedCents)} sont revenus au budget de vie ; l’enveloppe garde ${cents(gone.allocationAfterCents ?? 0)}, ce qui a été réglé. Reprenez le projet pour y saisir de nouveau.`
        : texteDuSite('libelle.projets.priorite.ses-depenses-reglees-restent-dans-son'),
      tone: 'info',
    };
  if (d.role === 'standard' && !d.budget?.regime)
    return {
      title: texteDuSite('libelle.projets.priorite.lenveloppe-de-ce-projet-reste-a'),
      detail:
        texteDuSite('libelle.projets.priorite.attribuez-un-budget-avant-daccorder-les'),
      tone: 'warning',
    };
  if (d.role === 'standard' && s.hasSelection && !s.visibleCount)
    return { title: texteDuSite('libelle.projets.priorite.aucune-tache-ne-correspond-a-cette'), detail: texteDuSite('libelle.projets.priorite.adaptez-la-recherche-et-la-priorite'), tone: 'info' };
  const decisions = s.pendingCount;
  if (decisions)
    return {
      title: texteDuSite('libelle.projets.priorite.nombre-accord-nombre-decision-decisions-de', { nombre: decisions }),
      detail:
        texteDuSite('libelle.projets.priorite.accordez-les-montants-des-taches-et'),
      tone: 'warning',
    };
  if (d.role === 'life')
    return {
      title: texteDuSite('libelle.projets.priorite.projets-avec-une-enveloppe', { nombre: d.life?.fundedCount ?? 0 }),
      detail:
        texteDuSite('libelle.projets.priorite.gerez-les-ressources-les-echeances-et'),
      tone: 'info',
    };
  const charge = s.nextCharge;
  if (charge)
    return {
      title: `Règlement à préparer : ${charge.label}`,
      detail: texteDuSite('libelle.projets.priorite.montant-prevus-le-date-validez-seulement', { montant: cents(charge.plannedCents), date: displayDate(charge.plannedDate) }),
      tone: 'warning',
    };
  const task = s.nextTask;
  if (task?.task.status === 'blocked')
    return {
      title: texteDuSite('libelle.projets.priorite.tache-bloquee-titre', { titre: task.task.title }),
      detail: texteDuSite('libelle.projets.priorite.ouvrez-la-tache-pour-revoir-sa'),
      tone: 'warning',
    };
  if (task && s.isLate(task))
    return {
      title: texteDuSite('libelle.projets.priorite.echeance-depassee-titre', { titre: task.task.title }),
      detail: texteDuSite('libelle.projets.priorite.verifiez-son-avancement-ou-ajustez-sa'),
      tone: 'warning',
    };
  if (task?.task.status === 'done')
    return {
      title: texteDuSite('libelle.projets.priorite.peuvent-revenir-a-lenveloppe', { montant: cents(task.budget?.unusedCents ?? 0) }),
      detail: `« ${task.task.title} » est terminée ; vérifiez les règlements puis libérez sa part inutilisée.`,
      tone: 'info',
    };
  if (!d.tasks.length)
    return {
      title: 'L’enveloppe est attribuée ; préparez la première tâche',
      detail: texteDuSite('libelle.projets.priorite.creez-une-tache-ou-rattachez-en'),
      tone: 'info',
    };
  return {
    title: texteDuSite('libelle.projets.priorite.nombre-nombre2-taches-terminees-libelle', { nombre: s.doneCount, nombreB: d.tasks.length, libelle: d.project.view.statusLabel }),
    detail: task
      ? texteDuSite('libelle.projets.priorite.a-poursuivre-titre-les-montants-portent', { titre: task.task.title })
      : texteDuSite('libelle.projets.priorite.toutes-les-taches-sont-terminees-verifiez'),
    tone: 'success',
  };
  }
