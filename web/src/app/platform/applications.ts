import { MPV_APPLICATION } from "../mon-projet-de-vie/mpv.application";
/**
 * Les applications du site. Une application s'inscrit par sa fiche `shared/applications/<id>.json`, qui dit où est sa
 * déclaration (`platform/application.ts`) ; `npm run chub:contrats` en tire `interfaces.gen.ts`. Rien à écrire ici.
 */
import { ApplicationDeclaration } from './application';
import { INTERFACES_INSCRITES } from './interfaces.gen';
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
// Budget Famille est une autre application métier, avec son propre module serveur (`CHUB.FAMILLE.*`) et ses propres écrans.
// La première interface inscrite reste celle qui s'ouvre par défaut.
export const APPLICATIONS: ApplicationDeclaration[] = INTERFACES_INSCRITES.map((a) => (a === MPV_APPLICATION ? MPV_AVEC_ESPACES_APPLICATION : a));

/** Les applications de la Jambe 2 : celles dont la fiche nomme un autre moteur que le principal. */
export const APPLICATIONS_JAMBE_2: readonly ApplicationDeclaration[] = APPLICATIONS.filter((a) => !!a.moteur && a.moteur !== 'principal');
export const estDeLaJambe2 = (id: string | null | undefined): boolean => APPLICATIONS_JAMBE_2.some((a) => a.id === id);

export const applicationOf = (id: string | null | undefined): ApplicationDeclaration | null => APPLICATIONS.find((application) => application.id === id) ?? null;
/** Un lien direct vers la zone partagée garde un menu même dans un nouvel onglet. */
export function settingsMenuApplication(id?: string | null): ApplicationDeclaration {
  const app = applicationOf(id);
  return app?.presentation === 'forecast' ? app : MPV_AVEC_ESPACES_APPLICATION;
}
/** L'application ouverte par défaut dans les ateliers (Navigation system). */
export const defaultApplicationId = (): string => APPLICATIONS[0]?.id ?? '';
/** L'accueil de l'application par défaut : la racine du site l'ouvre (sinon le portail des modules). */
export const defaultApplicationHome = (): string => APPLICATIONS[0]?.zone.home ?? '/modules';
