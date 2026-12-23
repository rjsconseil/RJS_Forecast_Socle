// Tâches de la vie : ce qui demande de l'attention (retard, blocage, budget à traiter), et la phrase du haut de page qui
// en découle. Fonctions pures : le contrôleur (`tasks.controller.ts`) leur donne les tâches de la vue.
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { BpmTaskCard } from '../../../platform/connexion';
import type { BpmPageFocus } from '../ui/page-focus';

export const isLate = (t: BpmTaskCard, today: string) =>
  t.task.status !== 'done' && !!t.task.dueDate && t.task.dueDate < today;

export const needsFunding = (t: BpmTaskCard) =>
  !!t.budget?.over || ['pending', 'awaiting-life'].includes(t.budget?.request?.status ?? '');

/** La tâche répond-elle au filtre « À surveiller » choisi (adresse `attention=`) ? */
export function needsAttention(t: BpmTaskCard, mode: string, today: string): boolean {
  if (mode === 'active') return t.task.status !== 'done';
  if (mode === 'blocked') return t.task.status === 'blocked';
  if (mode === 'late') return isLate(t, today);
  if (mode === 'funding') return needsFunding(t);
  if (mode === 'done') return t.task.status === 'done';
  return true;
}

export interface TasksFocusInput {
  error: string | null;
  loaded: boolean;
  visible: BpmTaskCard[];
  today: string;
  /** Tâches sans projet, à rattacher. */
  attachable: number;
  /** Une recherche ou un filtre réduit la vue. */
  narrowed: boolean;
}

/** La première chose à faire dans cette vue, de la plus pressante à la plus calme. */
export function tasksFocus({ error, loaded, visible, today, attachable, narrowed }: TasksFocusInput): BpmPageFocus {
  if (error) return { title: texteDuSite('libelle.calendrier.taches.les-taches-nont-pas-pu-etre'), detail: error, tone: 'danger' };
  if (!loaded) return { title: texteDuSite('libelle.calendrier.taches.lecture-des-taches-et-de-leur'), tone: 'info' };
  const blocked = visible.filter((t) => t.task.status === 'blocked').length;
  if (blocked)
    return {
      title: texteDuSite('libelle.calendrier.taches.nombre-accord-nombre-tache-taches-accord', { nombre: blocked }),
      detail: texteDuSite('libelle.calendrier.taches.revoyez-la-description-le-temps-prevu'),
      tone: 'warning',
    };
  const late = visible.filter((t) => isLate(t, today)).length;
  if (late)
    return {
      title: texteDuSite('libelle.calendrier.taches.nombre-accord-nombre-tache-taches-ont', { nombre: late }),
      detail: texteDuSite('libelle.calendrier.taches.ouvrez-une-tache-pour-ajuster-sa'),
      tone: 'warning',
    };
  const funding = visible.filter(needsFunding).length;
  if (funding)
    return {
      title: texteDuSite('libelle.calendrier.taches.nombre-accord-nombre-tache-taches-ont-2', { nombre: funding }),
      detail: texteDuSite('libelle.calendrier.taches.leur-fiche-projet-regroupe-les-demandes'),
      tone: 'warning',
    };
  if (attachable)
    return {
      title: texteDuSite('libelle.calendrier.taches.nombre-accord-nombre-tache-taches-accord-2', { nombre: attachable }),
      detail: texteDuSite('libelle.calendrier.taches.choisissez-sans-projet-puis-rattachez-chaque'),
      tone: 'info',
    };
  if (!visible.length && narrowed)
    return {
      title: texteDuSite('libelle.projets.priorite.aucune-tache-ne-correspond-a-cette'),
      detail: texteDuSite('libelle.calendrier.taches.reinitialisez-la-vue-ou-adaptez-les'),
      tone: 'info',
    };
  return {
    title: texteDuSite('libelle.calendrier.taches.taches-dans-cette-vue-a-poursuivre', {
      nombre: visible.length,
      reste: visible.filter((t) => t.task.status !== 'done').length,
    }),
    detail: visible.length
      ? texteDuSite('libelle.calendrier.taches.changez-un-statut-dans-le-tableau')
      : 'Créez une tâche ; son projet peut être choisi maintenant ou plus tard.',
    tone: 'success',
  };
}
