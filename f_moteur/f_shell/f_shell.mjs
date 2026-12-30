// MOTEUR DE FINANCEMENT — Enveloppe officielle (`f_shell`) : point d'entrée unique pour tout hôte, adaptateur Pivot ou outil.
// Miroir symétrique de `2m_moteur/2m_shell/2m_shell.mjs` : ré-exporte le contrat public du moteur sans exposer ses entrailles.
export { F_DEFAULT_SCHEMA } from '../base-de-donnees/f_names.mjs';
export { F_ENGINE_ORGANS, F_ENGINE_VERSION, F_FORECAST_ORGANS, F_GENERAL_ORGANS, F_PARTS } from '../shared/f_manifest.mjs';
export { f_assemble } from '../shared/f_assembly.mjs';
export { f_spreadPerPeriod } from '../shared/f_fields.mjs';
export { f_createEngine, f_leverName } from '../api/f_engine.mjs';
export { f_createScript, f_dropSql } from '../base-de-donnees/f_script.mjs';
export { f_install, f_uninstall } from '../base-de-donnees/f_installer.mjs';
export { f_installedVersion } from '../base-de-donnees/f_version.mjs';
export { f_tablesOf } from '../base-de-donnees/f_schema.mjs';
export { f_controlSources } from '../f_control.mjs';
