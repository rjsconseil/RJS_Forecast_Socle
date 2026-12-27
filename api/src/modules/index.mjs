// Modules intégrés au socle, dans l'ordre des niveaux. Un module ne dépend que de niveaux
// inférieurs ou transverses ; les niveaux supérieurs enrichissent les inférieurs par extensions.
import navigationModule from './navigation/index.mjs';
import usersModule from './users/index.mjs';
import administrationModule from './administration/index.mjs';
import objectManagementModule from '../moteur/m_objets/m_inspecteur.mjs';
import calendarModule from './calendar/index.mjs';
import financementModule from './financement/index.mjs';
import coreModule from './core/index.mjs';
import cycleModule from './cycle/index.mjs';
import budgetModule from './budget/index.mjs';
import patrimoineModule from './patrimoine/index.mjs';
import applicationsModule from './applications/index.mjs';
import { FICHES, chargerPiece } from '../../../shared/moteur/m_inscriptions.mjs';

/** Les applications (niveau 3), chacune inscrite par sa fiche `shared/applications/<id>.json`. */
const fichesAvecModules = await Promise.all(FICHES.map(async (f) => ({ fiche: f, module: await chargerPiece(f.module) })));
const applicationsPrincipales = fichesAvecModules.filter(({ fiche }) => fiche.moteur === 'principal').map(({ module }) => module);

/** Modules des moteurs secondaires (ex. `exploitation` sur "Program" + "Operations"), regroupés par identifiant de moteur. */
export const MOTEURS_SECONDAIRES_MODULES = Object.freeze(
  fichesAvecModules
    .filter(({ fiche }) => fiche.moteur !== 'principal')
    .reduce((acc, { fiche, module }) => {
      (acc[fiche.moteur] ??= []).push(module);
      return acc;
    }, /** @type {Record<string, any[]>} */ ({})),
);

// Niveau 2 : middleware technique (sert les middlewares métier), transverse (sert métier et applications), métier.
export const SOCLE_MODULES = [usersModule, administrationModule, objectManagementModule, coreModule, cycleModule, calendarModule, navigationModule, financementModule, budgetModule, patrimoineModule, ...applicationsPrincipales, applicationsModule];

/** Ensemble complet des modules (Moteur 1 principal + moteurs secondaires) pour l'introspection statique. */
export const TOUS_LES_MODULES = [...SOCLE_MODULES, ...Object.values(MOTEURS_SECONDAIRES_MODULES).flat()];
