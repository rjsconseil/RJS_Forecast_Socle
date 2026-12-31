// Modules intégrés au socle, dans l'ordre des niveaux. Un module ne dépend que de niveaux
// inférieurs ou transverses ; les niveaux supérieurs enrichissent les inférieurs par extensions.
import navigationModule from './navigation/index.mjs';
import usersModule from './users/index.mjs';
import administrationModule from './administration/index.mjs';
import objectManagementModule from '../../../m_moteur/api/m_objects/m_inspector.mjs';
import calendarModule from './calendar/index.mjs';
import financementModule from './financement/index.mjs';
import coreModule from './core/index.mjs';
import cycleModule from './cycle/index.mjs';
import budgetModule from './budget/index.mjs';
import patrimoineModule from './patrimoine/index.mjs';
import applicationsModule from './applications/index.mjs';
import { MIDDLEWARES_EXPLOITATION_N2 } from './exploitation/index.mjs';
import { FICHES, chargerPiece } from '../../../m_moteur/shared/m_registrations.mjs';

/** Les applications (niveau 3), chacune inscrite par sa fiche `shared/applications/<id>.json`. */
const fichesAvecModules = await Promise.all(FICHES.map(async (f) => ({ fiche: f, module: await chargerPiece(f.module) })));
const applicationsPrincipales = fichesAvecModules.filter(({ fiche }) => fiche.moteur === 'principal').map(({ module }) => module);

/**
 * Socle nu N0→N2 (transverses N0, noyau projets/tâches N1 et les 7 middlewares N2 historiques :
 * cycle, calendar, navigation, financement, budget, patrimoine, applications), sans aucune
 * application N3 historique de la Jambe 1.
 */
export const SOCLE_N0_N2 = [
  usersModule,
  administrationModule,
  objectManagementModule,
  coreModule,
  cycleModule,
  calendarModule,
  navigationModule,
  financementModule,
  budgetModule,
  patrimoineModule,
  applicationsModule,
];

/**
 * Copie greffée d'un module N0→N2 sur un moteur secondaire (Jambe 2) :
 * - conserve 100 % des natures, services, lectures nommées, paramètres, métriques, gardes/hooks et pistons SQL ;
 * - ne modifie pas la Jambe 1 et ne duplique ni les routes HTTP directes ni le catalogue CHUB global.
 */
function grefferModuleSurMoteurSecondaire(mod) {
  const { extensions, ...reste } = mod;
  let extFiltrees = extensions;
  if (extensions && mod.id === 'administration') {
    // Le catalogue CHUB global reste unique sur le Moteur #1 (goulet d'entrée CHUB).
    const { chubCatalogue, chubExpositions, chubChamps, chubFormulaires, ...autresExt } = extensions;
    extFiltrees = Object.keys(autresExt).length ? autresExt : undefined;
  }
  return {
    ...reste,
    ...(extFiltrees ? { extensions: extFiltrees } : {}),
    // Les routes HTTP/CHUB des N0→N2 historiques restent portées par la Jambe 1 ; sur la Jambe 2,
    // ces modules sont consommés directement par les applications N3 de la suite Exploitation.
    routes: () => [],
  };
}

/** Copie greffée du socle N0→N2 historique destinée au Moteur #2 (Jambe 2). */
export const SOCLE_N0_N2_JAMBE2 = Object.freeze(SOCLE_N0_N2.map(grefferModuleSurMoteurSecondaire));

/** Applications N3 rattachées à la Jambe 2 (`moteur: "exploitation"`). */
const applicationsExploitation = fichesAvecModules
  .filter(({ fiche }) => fiche.moteur === 'exploitation')
  .map(({ module }) => module);

/**
 * Assemblage complet de la Jambe 2 en autonomie totale (`SOCLE_MODE=jambe2-seule`, Jambe 1 coupée temporairement) :
 * socle N0→N2 complet avec ses routes HTTP/CHUB actives (auth/SSO local, /admin, M_interfaces, core, cycle,
 * calendar, navigation, financement → unique F_, budget, patrimoine, applications) + applications N3 de la Jambe 2,
 * sans aucune application N3 de la Jambe 1.
 */
export const SOCLE_MODULES_JAMBE2_AUTONOME = [
  ...SOCLE_N0_N2,
  ...MIDDLEWARES_EXPLOITATION_N2,
  ...applicationsExploitation,
];

/**
 * Modules des moteurs secondaires (ex. `exploitation` sur "Program" + "Operations"), regroupés par identifiant
 * de moteur : chaque moteur secondaire embarque la copie greffée du socle N0→N2 historique, les middlewares N2
 * dédiés à la Jambe 2 (`MIDDLEWARES_EXPLOITATION_N2`) plus ses propres applications N3 (jamais celles de la Jambe 1).
 */
export const MOTEURS_SECONDAIRES_MODULES = Object.freeze(
  fichesAvecModules
    .filter(({ fiche }) => fiche.moteur !== 'principal')
    .reduce((acc, { fiche, module }) => {
      if (!acc[fiche.moteur]) {
        acc[fiche.moteur] = [
          ...SOCLE_N0_N2_JAMBE2,
          ...(fiche.moteur === 'exploitation' ? MIDDLEWARES_EXPLOITATION_N2 : []),
        ];
      }
      acc[fiche.moteur].push(module);
      return acc;
    }, /** @type {Record<string, any[]>} */ ({})),
);

// Jambe 1 historique (inchangée) : N0, N1, middlewares N2 (technique, transverse, métier) et applications N3 historiques.
export const SOCLE_MODULES = [usersModule, administrationModule, objectManagementModule, coreModule, cycleModule, calendarModule, navigationModule, financementModule, budgetModule, patrimoineModule, ...applicationsPrincipales, applicationsModule];

/** Ensemble dédupliqué des modules (Moteur 1 principal + applications propres aux moteurs secondaires) pour l'introspection statique. */
export const TOUS_LES_MODULES = [
  ...SOCLE_MODULES,
  ...Object.values(MOTEURS_SECONDAIRES_MODULES)
    .flat()
    .filter((m) => !SOCLE_MODULES.some((s) => s.id === m.id)),
];
