// MOTEUR FERRARI V3 — Point d'entrée officiel et manifeste du moteur extractible (`M_` / `m_` / `M_EXT_`).
// Exporte tous les organes M1→M10 nécessaires pour embarquer le moteur dans n'importe quelle application
// financière / forecast (ou applicative générique) sans aucune dépendance au produit RJS Forecast.
export const M_ENGINE_VERSION = '3.0.0';

export const M_ENGINE_ORGANS = Object.freeze([
  Object.freeze({ code: 'M1', nom: 'Registre de modules, portée d’isolation P1–P6, erreurs, validation & horloge', dossier: 'api/src/moteur/m_registre.mjs' }),
  Object.freeze({ code: 'M2', nom: 'Stockage PostgreSQL partitionné, cache LRU, M_versions O(1) & protocole 2-RTT', dossier: 'api/src/moteur/m_stockage/' }),
  Object.freeze({ code: 'M3', nom: 'Object Management, identité, transitions, M_EXT_L_muter / G / H, flux & cibles', dossier: 'api/src/moteur/m_objets/' }),
  Object.freeze({ code: 'M4', nom: 'Noyau SQL, pré-compilateur @formule, procédures auto-générées, réglages & RBAC', dossier: 'base-de-donnees/moteur/m_noyau.sql' }),
  Object.freeze({ code: 'M5', nom: 'Services transverses (HTTP, auth, SSE, CHUB générique, RJSF Texte & introspection Angular)', dossier: 'api/src/moteur/m_services/' }),
  Object.freeze({ code: 'M6', nom: 'Temps civil UTC, occurrences récurrentes, flux M_EXT_1_flux & vue calendrier', dossier: 'base-de-donnees/moteur/m_temps.sql' }),
  Object.freeze({ code: 'M7', nom: 'Cycles, clôtures, checklist M_EXT_2_points & instantanés figés M_snapshots', dossier: 'api/src/moteur/m_cycles/' }),
  Object.freeze({ code: 'M8', nom: 'Enveloppes financières M_EXT_2_enveloppes & adaptateur M_EXT_T_enveloppe', dossier: 'api/src/moteur/m_enveloppes/' }),
  Object.freeze({ code: 'M9', nom: 'Primitives de calcul SQL, taxonomie M_EXT_1_taxonomie & moteur de plafonds M_EXT_L_plafond', dossier: 'api/src/moteur/m_services/m_plafonds.mjs' }),
  Object.freeze({ code: 'M10', nom: 'Hiérarchie parent←enfants, simulateur composé M10b & agrégateur de signaux', dossier: 'api/src/moteur/m_services/' }),
]);

// Assemblage, cycle de vie autonome & HTTP
export { createSocle, m_creerMoteur } from './m_index.mjs';
export { m_desinstaller, m_desinstallerAutonome, m_installerAutonome, m_rechargerDepuis, m_urlAvecSchema } from '../../../base-de-donnees/moteur/m_autonome.mjs';
export { M_Registry, Registry } from './m_registre.mjs';
export { M_ObjectManager, ObjectManager } from './m_objets/m_om.mjs';
export { createHttpHandler } from './m_services/m_http.mjs';
export { DomainError, fail } from './m_erreurs.mjs';

// Leviers & adaptateurs M_EXT_
export { M_EXT_T_enveloppe, m_enveloppeEnRegime, m_validerTypeCibleEnveloppe } from './m_enveloppes/m_regles.mjs';
export { M_EXT_L_figer, m_estFige, m_lireInstantane, m_lignesInstantane } from './m_cycles/m_snapshots.mjs';
export { M_EXT_L_cloturer, M_EXT_L_reporter, m_reconstituerActions, m_syntheseControlesCloture } from './m_cycles/m_cloture.mjs';
export { M_EXT_L_plafond, m_cartePlafondsActifs, m_estProchePlafond, m_indexPlafondsParRef, m_niveauPlafond } from './m_services/m_plafonds.mjs';

// Primitives M7 & M10
export { m_idCycleDe, m_periodeContenant, m_periodeDuRang, m_periodeParIndex } from './m_cycles/m_periodes.mjs';
export { m_agregerUnites, m_deriverEtatParent } from './m_services/m_hierarchie.mjs';
export { m_simulerTrajectoire } from './m_services/m_simulateur.mjs';
export { m_agregerSignaux, m_parcoursPriorise } from './m_services/m_signaux.mjs';

// Grammaire M_EXT_ & compilateur de formules (shared/moteur)
export { estNomMExtValide, RE_EXT_BUS, RE_EXT_ETAGE, RE_EXT_TYPED } from '../../../shared/moteur/m_grammaire.mjs';
export { parseFormula } from '../../../shared/moteur/m_formules.mjs';
export { versSql } from '../../../shared/moteur/m_formules_sql.mjs';
