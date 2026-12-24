// Les jours de l'agenda : aujourd'hui, et la période qu'une vue du calendrier demande au serveur. Aucun montant ici.
import { dateEnClair, plageDeDates } from '../../core/format';

export type VueDuCalendrier = 'semaine' | 'mois' | 'annee';
export interface Periode { debut: string; fin: string }

export const jourLocal = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lire = (jour: string): Date => { const [a, m, j] = jour.split('-').map(Number); return new Date(a, m - 1, j); };
export const decaler = (jour: string, jours: number): string => { const d = lire(jour); d.setDate(d.getDate() + jours); return jourLocal(d); };
const rangDansLaSemaine = (jour: string): number => (lire(jour).getDay() + 6) % 7;
const lundi = (jour: string): string => decaler(jour, -rangDansLaSemaine(jour));

/** La période d'une vue autour d'un jour ; un mois s'étend aux semaines entières qui le couvrent. */
export function periodeDe(vue: VueDuCalendrier, jour: string): Periode {
  const d = lire(jour);
  if (vue === 'semaine') return { debut: lundi(jour), fin: decaler(lundi(jour), 6) };
  if (vue === 'annee') return { debut: jourLocal(new Date(d.getFullYear(), 0, 1)), fin: jourLocal(new Date(d.getFullYear(), 11, 31)) };
  const dernier = jourLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return { debut: lundi(jourLocal(new Date(d.getFullYear(), d.getMonth(), 1))), fin: decaler(lundi(dernier), 6) };
}
export function joursDe({ debut, fin }: Periode): string[] {
  const jours: string[] = [];
  for (let jour = debut; jour <= fin; jour = decaler(jour, 1)) jours.push(jour);
  return jours;
}
/** Le même jour, une vue plus loin (`sens` 1) ou plus tôt (-1). */
export function avancer(vue: VueDuCalendrier, jour: string, sens: number): string {
  const d = lire(jour);
  if (vue === 'semaine') return decaler(jour, 7 * sens);
  return jourLocal(vue === 'mois' ? new Date(d.getFullYear(), d.getMonth() + sens, 1) : new Date(d.getFullYear() + sens, 0, 1));
}
export function titreDe(vue: VueDuCalendrier, jour: string): string {
  const { debut, fin } = periodeDe(vue, jour);
  if (vue === 'semaine') return plageDeDates(debut, fin, 'jourMoisAnnee');
  return dateEnClair(jour, vue === 'mois' ? 'moisAnnee' : 'annee', { majuscule: true });
}
/** « 2026-12 » : Décembre 2026, le mois où commence un cycle. */
export const moisDuCycle = (cle: string): string => dateEnClair(cle + '-01', 'moisAnnee', { majuscule: true });

/** « du 1 au 31 décembre » : un cycle se nomme par ses dates. */
export const nomDuCycle = (cycle: Periode): string => plageDeDates(cycle.debut, cycle.fin, 'jourMoisAnnee');

/** Combien de jours avant une date, depuis aujourd'hui : négatif si elle est passée, `null` sans date. */
export function joursAvant(jour: string | null | undefined): number | null {
  return jour ? Math.round((lire(jour).getTime() - lire(jourLocal()).getTime()) / 86_400_000) : null;
}

/** Une date déjà passée : une tâche qui la porte est en retard tant qu'elle n'est pas faite. */
export const estPasse = (jour: string | null): boolean => jour !== null && jour < jourLocal();
