import { Injectable, signal } from '@angular/core';
import type { SuiteIcon } from '../../../suite-cadre';
import type { MpvTeinte } from '../mpv-types';

export type MpvCreation = 'income' | 'charge' | 'project' | 'task' | 'goal';

export interface MpvToast { text: string; link?: string; linkLabel?: string }

/**
 * Les créations de Mon projet de vie : une seule entrée, ouverte en fenêtre depuis n'importe quelle page du parcours.
 * `teinte` : la teinte de l'étape qui gère l'objet créé ; `label` : clé de texte.
 */
export const MPV_CREATIONS: readonly { kind: MpvCreation; label: string; icon: SuiteIcon; key: string; teinte: MpvTeinte }[] = [
  { kind: 'charge', label: 'libelle.astra.listes-standard.depense', icon: 'depense', key: 'D', teinte: 'quotidien' },
  { kind: 'income', label: 'libelle.mpv.cadre.creer-entree', icon: 'entree', key: 'E', teinte: 'quotidien' },
  { kind: 'project', label: 'libelle.budget.financement.projet-de-la-vie', icon: 'projets', key: 'P', teinte: 'projets' },
  { kind: 'task', label: 'libelle.budget.operation.tache', icon: 'taches', key: 'T', teinte: 'projets' },
  { kind: 'goal', label: 'libelle.mpv.cadre.creer-objectif', icon: 'objectifs', key: 'O', teinte: 'patrimoine' },
];

/**
 * Fourni par le cadre : l'écran présenté (page principale, pages propres) demande une création sans quitter la page ;
 * le cadre ouvre la fenêtre et confirme d'un message.
 */
@Injectable()
export class MpvActions {
  readonly creating = signal<{ kind: MpvCreation; projectId?: string } | null>(null);
  readonly toast = signal<MpvToast | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  create(kind: MpvCreation, opts: { projectId?: string } = {}): void {
    this.creating.set({ kind, ...opts });
  }

  close(): void {
    this.creating.set(null);
  }

  notify(toast: MpvToast): void {
    clearTimeout(this.timer);
    this.toast.set(toast);
    this.timer = setTimeout(() => this.toast.set(null), 6000);
  }
}

/** Paramètres d'adresse qui font d'un lien une action (ouvrir une fenêtre de saisie), pas une navigation. */
export const MPV_ACTION_PARAMS = ['entry', 'editProject', 'editTask', 'goal'] as const;

/**
 * Un lien des commandes d'un écran qui mène à une page déjà présente en onglet (sans ancre ni paramètre d'action)
 * double l'onglet : le cadre le masque (`data-astra-tab`). Un écran garde un lien visible en le déclarant
 * `data-astra-keep`. Fonction pure, testée.
 */
export function mpvLienDoubleUnOnglet(href: string, current: string, tabs: ReadonlySet<string>, keep = false): boolean {
  if (keep) return false;
  const url = new URL(href, current);
  const action = !!url.hash || MPV_ACTION_PARAMS.some(k => url.searchParams.has(k));
  return url.origin === new URL(current).origin && !action && tabs.has(url.pathname);
}
