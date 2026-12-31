// MOTEUR FERRARI V3 — Point d'entrée officiel et manifeste du moteur extractible (`M_` / `m_` / `M_EXT_`).
// Exporte tous les organes M1→M10 nécessaires pour embarquer le moteur dans n'importe quelle application
// financière / forecast (ou applicative générique) sans aucune dépendance au produit RJS Forecast.
export const M_ENGINE_VERSION = '3.0.0';

export const M_ENGINE_ORGANS = Object.freeze([
  Object.freeze({ code: 'M1', nom: 'Registre de modules, portée d’isolation P1–P6, erreurs, validation & horloge', dossier: 'm_moteur/api/m_registry.mjs' }),
  Object.freeze({ code: 'M2', nom: 'Stockage PostgreSQL partitionné, cache LRU, M_versions O(1) & protocole 2-RTT', dossier: 'm_moteur/api/m_storage/' }),
  Object.freeze({ code: 'M3', nom: 'Object Management, identité, transitions, M_EXT_L_mutate / G / H, flux & cibles', dossier: 'm_moteur/api/m_objects/' }),
  Object.freeze({ code: 'M4', nom: 'Noyau SQL, pré-compilateur @formule, procédures auto-générées, réglages & RBAC', dossier: 'm_moteur/base-de-donnees/m_core.sql' }),
  Object.freeze({ code: 'M5', nom: 'Services transverses (HTTP, auth, SSE, CHUB générique, RJSF Texte & introspection Angular)', dossier: 'm_moteur/api/m_services/' }),
  Object.freeze({ code: 'M6', nom: 'Temps civil UTC, occurrences récurrentes, flux M_EXT_1_flows & vue calendrier', dossier: 'm_moteur/base-de-donnees/m_time.sql' }),
  Object.freeze({ code: 'M7', nom: 'Cycles, clôtures, checklist M_EXT_2_points & instantanés figés M_snapshots', dossier: 'm_moteur/api/m_cycles/' }),
  Object.freeze({ code: 'M8', nom: 'Enveloppes financières M_EXT_2_envelopes & adaptateur M_EXT_T_envelope', dossier: 'm_moteur/api/m_envelopes/' }),
  Object.freeze({ code: 'M9', nom: 'Primitives de calcul SQL, taxonomie M_EXT_1_taxonomy & moteur de plafonds M_EXT_L_cap', dossier: 'm_moteur/api/m_services/m_caps.mjs' }),
  Object.freeze({ code: 'M10', nom: 'Hiérarchie parent←enfants, simulateur composé M10b & agrégateur de signaux', dossier: 'm_moteur/api/m_services/' }),
]);

// Assemblage, cycle de vie autonome & HTTP
export { createSocle, m_createEngine } from './m_index.mjs';
export { m_uninstall, m_uninstallStandalone, m_installStandalone, m_reloadFrom, m_urlWithSchema } from '../base-de-donnees/m_standalone.mjs';
export { M_Registry, Registry } from './m_registry.mjs';
export { M_ObjectManager, ObjectManager } from './m_objects/m_om.mjs';
export { createHttpHandler } from './m_services/m_http.mjs';
export { DomainError, fail } from './m_errors.mjs';

// Leviers & adaptateurs M_EXT_
export { M_EXT_T_envelope, m_envelopeInForce, m_validateEnvelopeTargetType } from './m_envelopes/m_rules.mjs';
export { M_EXT_L_freeze, m_isFrozen, m_readSnapshot, m_snapshotRows } from './m_cycles/m_snapshots.mjs';
export { M_EXT_L_close, M_EXT_L_carryOver, m_rebuildActions, m_closureChecksSummary } from './m_cycles/m_closure.mjs';
export { M_EXT_L_cap, m_activeCapsMap, m_isNearCap, m_capsIndexByRef, m_capLevel } from './m_services/m_caps.mjs';

// Primitives M7 & M10
export { m_cycleIdOf, m_periodContaining, m_periodAtRank, m_periodByIndex } from './m_cycles/m_periods.mjs';
export { m_aggregateUnits, m_deriveParentState } from './m_services/m_hierarchy.mjs';
export { m_simulateTrajectory } from './m_services/m_simulator.mjs';
export { m_aggregateSignals, m_prioritizedPath } from './m_services/m_signals.mjs';

// Grammaire M_EXT_ & compilateur de formules (m_moteur/shared)
export { estNomMExtValide, RE_EXT_BUS, RE_EXT_ETAGE, RE_EXT_TYPED } from '../shared/m_grammar.mjs';
export { parseFormula } from '../shared/m_formulas.mjs';
export { versSql } from '../shared/m_formulas_sql.mjs';
