import { ASTRA_APPLICATION } from "../astra/astra.application";
import { MPV_APPLICATION } from "../mon-projet-de-vie/mpv.application";
/**
 * Les applications du site. Ajouter une application = écrire sa déclaration (`platform/application.ts`)
 * et l'inscrire ici : c'est la seule ligne à toucher hors du dossier de l'application.
 */
import type { Type } from '@angular/core';
import { ApplicationDeclaration } from './application';
import { APPLICATIONS_INSCRITES } from '../sections/inscriptions';
import { espacesAutonomes } from './applications-autonomes';

export const ESPACES_AUTONOMES = espacesAutonomes(APPLICATIONS_INSCRITES);

/** Un espace peut se proposer dans la palette MPV sans dupliquer sa route ou son écran. */
const MPV_AVEC_ESPACES_APPLICATION: ApplicationDeclaration = {
  ...MPV_APPLICATION,
  quickActions(context) {
    const actions = MPV_APPLICATION.quickActions?.(context) ?? [];
    if (!context.connected) return actions;
    for (const espace of ESPACES_AUTONOMES) {
      if (!espace.raccourciMpv) continue;
      actions.push({
        id: 'mpv-autonome:' + espace.cle, group: 'action', kind: 'action', label: espace.raccourciMpv,
        link: '/' + espace.chemin, query: {}, carries: false, mark: espace.symbole, tone: context.tone,
        zone: MPV_APPLICATION.id, hint: espace.titre, keywords: espace.description,
      });
    }
    return actions;
  },
};

// BPM-Astra est l'application BPM du site : elle présente les écrans métier de `bpm/` (catalogue `bpm.screens.ts`).
// Mon projet de vie est une autre interface des mêmes écrans et fonctions, organisée en parcours autour de « Mon quotidien ».
// La première application reste celle qui s'ouvre par défaut.
export const APPLICATIONS: ApplicationDeclaration[] = [ASTRA_APPLICATION, MPV_AVEC_ESPACES_APPLICATION];

export const applicationOf = (id: string | null | undefined): ApplicationDeclaration | null => APPLICATIONS.find((application) => application.id === id) ?? null;
/** Un lien direct vers la zone partagée garde un menu même dans un nouvel onglet. */
export function settingsMenuApplication(id?: string | null): ApplicationDeclaration {
  const app = applicationOf(id);
  return app?.presentation === 'forecast' ? app : MPV_AVEC_ESPACES_APPLICATION;
}
/** L'écran de création d'utilisateur : point d'extension des applications, ou écran neutre du socle (`users/onboarding`). */
export const loadUserCreation = (): Promise<Type<unknown>> =>
  APPLICATIONS.find((application) => application.userCreation)?.userCreation?.()
  ?? import('../users/onboarding').then((m) => m.UsersOnboarding);
/** L'application ouverte par défaut dans les ateliers (Navigation system). */
export const defaultApplicationId = (): string => APPLICATIONS[0]?.id ?? '';
/** L'accueil de l'application par défaut : la racine du site l'ouvre (sinon le portail des modules). */
export const defaultApplicationHome = (): string => APPLICATIONS[0]?.zone.home ?? '/modules';
