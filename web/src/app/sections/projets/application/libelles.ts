import { listeDApplication, type Priority, type ProjectStatus, type TaskStatus, type ValeurDeListe } from '../../../platform/grand-noyau';
import type { Health } from '../fonctionnalites/portfolio';

/**
 * Libellés anglais de l'application autonome Mes projets (PRINCE2 est né en anglais). Les fonctionnalités partagées avec
 * la page Pilotage de BPM-Astra gardent leurs libellés français ; l'application lit leurs codes et les nomme ici.
 */
const v = (cle: string, libelle: string): ValeurDeListe => ({ cle, libelle });
/** Valeurs d'origine des listes anglaises de l'application (listes du donnees.json, vérifiées par un test). */
export const ORIGINES: Record<'statutsProjetEn' | 'statutsTacheEn' | 'santeEn' | 'prioritesEn', ValeurDeListe[]> = {
  statutsProjetEn: [v('planned', 'To do'), v('active', 'In progress'), v('paused', 'To prioritize'), v('onHold', 'On hold'), v('toResume', 'To resume'), v('toFinish', 'To finish'), v('done', 'Done')],
  statutsTacheEn: [v('todo', 'To do'), v('doing', 'In progress'), v('blocked', 'To prioritize'), v('done', 'Done')],
  santeEn: [v('done', 'Done'), v('late', 'Late'), v('watch', 'Watch'), v('ok', 'On track'), v('idle', 'Not started')],
  prioritesEn: [v('high', 'High'), v('medium', 'Medium'), v('low', 'Low')],
};
// Listes de l'application, réglables dans Réglages › Formats et listes (famille « Application My Projects »).
export const PROJECT_STATUS = listeDApplication<ProjectStatus>('projets', 'statutsProjetEn', ORIGINES.statutsProjetEn);
export const TASK_STATUS = listeDApplication<TaskStatus>('projets', 'statutsTacheEn', ORIGINES.statutsTacheEn);
export const HEALTH = listeDApplication<Health>('projets', 'santeEn', ORIGINES.santeEn);
export const PRIORITY = listeDApplication<Priority>('projets', 'prioritesEn', ORIGINES.prioritesEn);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** « 27 Nov 2026 » pour une date ISO (AAAA-MM-JJ…). */
export function dateEn(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
}
/** « 4.5 h » ; un tiret sans valeur. */
export const hoursEn = (h: number | null | undefined) => (h === null || h === undefined ? '—' : `${Math.round(h * 10) / 10} h`);
/** « 3 tasks », « 1 task ». */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
