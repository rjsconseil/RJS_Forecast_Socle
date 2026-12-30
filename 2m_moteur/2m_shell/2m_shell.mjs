// MOTEUR 2IAM (2M_) — Coquille publique fermée (`2m_shell`) : unique porte d'entrée autorisée de la boîte noire `2m_moteur/`.
// Expose exclusivement le contrat moteur (cycle de vie, erreurs publiques, métadonnées en lecture seule, prédicats de grammaire).
// Aucune tuyauterie interne SQL ou runtime (`_2m_query`, `_2m_dropSql`, `_2m_createScript`, etc.) n'est exposée vers l'extérieur.

// Cycle de vie : assemblage, montage runtime (avec isolation Proxy) et installation PG 17 autonome.
export { _2m_assemble } from '../shared/2m_assembly.mjs';
export { _2m_createEngine } from '../api/2m_engine.mjs';
export { _2m_install, _2m_uninstall } from '../base-de-donnees/2m_installer.mjs';
export { _2m_installedVersion } from '../base-de-donnees/2m_version.mjs';

// Erreurs publiques neutres.
export { _2M_EngineError, _2M_ERROR_STATUS } from '../api/2m_registry/2m_errors.mjs';

// Métadonnées figées et prédicats de grammaire (lecture seule).
export { _2M_DEFAULT_SCHEMA } from '../base-de-donnees/2m_names.mjs';
export {
  _2M_ENGINE_ORGANS,
  _2M_ENGINE_VERSION,
  _2M_GENERAL_ORGANS,
  _2M_PARTS,
  _2M_PROTOCOLE_ORGANS,
} from '../shared/2m_manifest.mjs';
export {
  _2M_LETTERS,
  _2m_isExtensionName,
  _2m_isValidSqlIdent,
  _2m_isValidSqlObjectName,
  _2m_letterOf,
  _2m_stageOf,
  _2m_stageViolations,
} from '../shared/2m_grammar.mjs';

// Codec pur JS de la grammaire ID 2IAM auto-délimitée, couple id2IAM / numSeq et checksum Σ(seq).
export {
  _2M_MAX_SEQUENCE,
  _2M_SENTINEL_ID,
  _2m_checksumSeq,
  _2m_decodeSeqPart,
  _2m_encodeSeqPart,
  _2m_formatId2iam,
  _2m_isValidId2iam,
  _2m_parseCouple,
  _2m_parseId2iam,
} from '../shared/2m_codec.mjs';

// Utilitaires purs de projection RAM O(1), réconciliation code (2M7), cartographie Versant 1 (2M8) et protocole Versant 2 (2M9).
export { _2m_createProjection } from '../api/2m_mapping/2m_projection.mjs';
export { _2M_LOCKFILE_SCHEMA, _2m_parseLockfile, _2m_projectionFromLockfile } from '../api/2m_reconciliation/2m_lockfile.mjs';
export { _2m_parseAttributes, _2m_rewriteAttributes } from '../api/2m_reconciliation/2m_parseur_attributs.mjs';
export { _2M_SHADOW_MANIFEST_FILE } from '../api/2m_reconciliation/2m_shadow_workspace.mjs';
export {
  _2M_CORPUS_3D_SCHEMA,
  _2M_SITEMAP_SCHEMA,
  _2m_buildCorpus3dJson,
  _2m_buildSitemapJson,
  _2m_findShortestPath,
} from '../api/2m_cartographie/2m_architecture3d.mjs';
export { _2m_indexMarkdown3d } from '../api/2m_cartographie/2m_indexer_3d.mjs';
export {
  _2M_ECRAN_ANNOTE_SCHEMA,
  _2m_buildScreenDescriptor,
  _2m_renderAnnotatedScreenMd,
  _2m_renderAnnotatedScreenSvg,
} from '../api/2m_cartographie/2m_ecrans_annotes.mjs';
export {
  _2M_DEFAULT_VOLATILE_KEYS,
  _2m_canonicalNormalize,
  _2m_compareIsoExchange,
  _2m_diffCanonical,
} from '../api/2m_protocole/2m_capture_iso.mjs';
export { _2m_createProtocolClient } from '../api/2m_protocole/2m_client_protocole.mjs';
