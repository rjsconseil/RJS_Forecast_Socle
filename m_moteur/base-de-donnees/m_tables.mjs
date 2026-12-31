// CODE D'INSTALLATION DU MOTEUR — tables techniques M_* sur le schéma courant (schéma unique, A2).
// Regroupe : magasin clé/valeur (M_store), catalogues schéma/entités/relations/colonnes/détails (M_tables, M_entities,
// M_relations, M_columns, M_details), métadonnées OM (M_object_meta), partitions & journal & limites (M_partitions,
// M_journal, M_limits), catalogues SQL/calculs/états/diagnostics/listes (M_sql_objects, M_readings, M_formulas,
// M_settings, M_states, M_transitions, M_diagnostics, M_lists), moteur de versions O(1) et pré-compilateur @formule
// (M_versions, M_treatments, M_procedures, M_fingerprints, M_runs) et instantanés figés (M_snapshots,
// M_snapshot_items). Le site les lit et les écrit ; seul l'installateur les crée.
import { NULL_FIELDS } from '../api/m_storage/m_payload.mjs';
import { q } from '../api/m_storage/m_table_names.mjs';

export const M_BASE_TABLES = `
CREATE TABLE "M_store" (key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE "M_tables" (collection text PRIMARY KEY, table_name text NOT NULL UNIQUE, section text NOT NULL, space text,
  systeme boolean NOT NULL DEFAULT false, kind text, schema_name text, ord bigserial);
CREATE TABLE "M_entities" (
  table_name text PRIMARY KEY REFERENCES "M_tables"(table_name),
  obligatoires text[] NOT NULL, parent boolean NOT NULL);
CREATE TABLE "M_relations" (
  nom text PRIMARY KEY, table_name text NOT NULL REFERENCES "M_entities",
  field_key text NOT NULL, column_name text NOT NULL, target_table text NOT NULL REFERENCES "M_entities",
  UNIQUE (table_name, field_key));
CREATE INDEX "M_relations_target" ON "M_relations" (target_table);
CREATE TABLE "M_journal" (seq bigserial PRIMARY KEY, at text, command text, user_id text, outcome text,
  ${q(NULL_FIELDS)} text[] NOT NULL DEFAULT '{}');
CREATE INDEX "M_journal_user" ON "M_journal" (user_id, seq);
CREATE INDEX "M_journal_at" ON "M_journal" (at);
CREATE TABLE "M_limits" (id bigserial PRIMARY KEY, key text NOT NULL, at bigint NOT NULL);
CREATE INDEX "M_limits_key" ON "M_limits" (key, at);
CREATE INDEX "M_limits_at" ON "M_limits" (at);
CREATE TABLE "M_partitions" (user_id text PRIMARY KEY, revision bigint NOT NULL, updated_at text,
  journal_from bigint NOT NULL DEFAULT 0, ord bigserial)
  WITH (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);
CREATE TABLE "M_columns" (table_name text NOT NULL, field_key text NOT NULL, column_name text NOT NULL,
  column_type text NOT NULL, stockage text NOT NULL DEFAULT 'colonne', PRIMARY KEY (table_name, field_key));
CREATE TABLE "M_object_meta" (
  table_name text NOT NULL REFERENCES "M_tables"(table_name),
  object_id text NOT NULL,
  user_id text,
  provenance jsonb,
  "lastChange" jsonb,
  null_fields text[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (table_name, object_id)
) WITH (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);
CREATE INDEX "M_object_meta_user" ON "M_object_meta" (user_id, table_name);
CREATE TABLE "M_details" (
  table_name text NOT NULL REFERENCES "M_tables"(table_name),
  field_key text NOT NULL,
  detail_table text NOT NULL UNIQUE,
  read_fn text NOT NULL,
  write_proc text NOT NULL,
  detail_type text NOT NULL CHECK (detail_type IN ('object', 'array')),
  PRIMARY KEY (table_name, field_key)
);
CREATE TABLE "M_sql_objects" (nom text NOT NULL, sorte text NOT NULL, fichier text NOT NULL, version text NOT NULL,
  "installeLe" timestamptz NOT NULL, PRIMARY KEY (sorte, nom));
CREATE TABLE "M_readings" (nom text PRIMARY KEY, procedure text, parametres text NOT NULL, texte text NOT NULL,
  version text NOT NULL, "installeLe" timestamptz NOT NULL);
CREATE TABLE "M_formulas" (cle text NOT NULL, formule text NOT NULL, "sql" text NOT NULL,
  origine boolean NOT NULL DEFAULT false, sorte text NOT NULL, decimales integer, entrees text[] NOT NULL,
  PRIMARY KEY (cle, formule));
CREATE UNIQUE INDEX "M_formulas_default" ON "M_formulas" (cle) WHERE origine;
CREATE TABLE "M_settings" (cle text PRIMARY KEY, type text NOT NULL, portee text NOT NULL, origine jsonb);
CREATE TABLE "M_states" (entite text NOT NULL, "table" text NOT NULL, champ text NOT NULL, code text NOT NULL,
  "cleListe" text NOT NULL, libelle text NOT NULL, groupes text[] NOT NULL DEFAULT '{}', ordre integer NOT NULL,
  initial boolean NOT NULL DEFAULT false, terminal boolean NOT NULL DEFAULT false, PRIMARY KEY ("table", champ, code));
CREATE TABLE "M_transitions" ("table" text NOT NULL, champ text NOT NULL, depuis text NOT NULL, vers text NOT NULL,
  condition text, PRIMARY KEY ("table", champ, depuis, vers),
  FOREIGN KEY ("table", champ, depuis) REFERENCES "M_states" ("table", champ, code),
  FOREIGN KEY ("table", champ, vers) REFERENCES "M_states" ("table", champ, code));
CREATE TABLE "M_diagnostics" (cle text PRIMARY KEY, domaine text NOT NULL, famille text NOT NULL, titre text NOT NULL,
  ou text NOT NULL, priorite integer NOT NULL CHECK (priorite > 0),
  ton text NOT NULL CHECK (ton IN ('alert', 'watch', 'unknown', 'ok', 'blocking', 'warning', 'info')),
  "cleTexte" text, cible text, quand text NOT NULL, formule text, reglage text, source text NOT NULL,
  actif boolean NOT NULL DEFAULT true, UNIQUE (domaine, priorite));
CREATE TABLE "M_lists" (cle text NOT NULL, famille text NOT NULL, libelle_liste text NOT NULL,
  ordre_liste integer NOT NULL CHECK (ordre_liste > 0), code text NOT NULL, libelle text NOT NULL,
  ordre integer NOT NULL CHECK (ordre > 0), table_etat text, champ_etat text, application text,
  PRIMARY KEY (cle, code), UNIQUE (cle, ordre),
  CHECK ((table_etat IS NULL) = (champ_etat IS NULL)),
  FOREIGN KEY (table_etat, champ_etat, code) REFERENCES "M_states" ("table", champ, code));

-- Innovation 1 : versions O(1) par (user_id, table_name), incrémentées par triggers statement-level.
-- fillfactor = 80 + autovacuum agressif (0.02) : maximise les mises à jour HOT sans gonfler l'index PK sur >1M profils.
CREATE TABLE "M_versions" (
  user_id text NOT NULL,
  table_name text NOT NULL,
  ver bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, table_name)
) WITH (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);

-- Innovation 2 : modèles @formule pré-compilés en fonctions SQL natives LANGUAGE sql STABLE.
CREATE TABLE "M_treatments" (
  nom text PRIMARY KEY,
  args text NOT NULL,
  retour text NOT NULL,
  modele text NOT NULL,
  formules text[] NOT NULL DEFAULT '{}',
  options text NOT NULL DEFAULT '',
  fichier text NOT NULL,
  "compileLe" timestamptz
);

-- Registre unique des procédures de calcul auto-générées par M_PROC_declare_procedure.
CREATE TABLE "M_procedures" (
  nom text PRIMARY KEY,
  section text NOT NULL,
  traitement text NOT NULL,
  ordre integer NOT NULL,
  "fonctionCalcul" text NOT NULL,
  -- NULL : lecture simple (p_enregistrer => false), relue à chaque fois, sans résultat gardé.
  "tableResultat" text,
  "colonnesResultat" text[] NOT NULL,
  "idExpr" text,
  "ordreResultat" text,
  lecture text,
  "tablesLues" text[] NOT NULL DEFAULT '{}',
  "formulesLues" text[] NOT NULL DEFAULT '{}',
  "reglagesLus" text[] NOT NULL DEFAULT '{}',
  "tablesVersionnees" text[] NOT NULL DEFAULT '{}',
  "sqlResSelect" text,
  "sqlCalcSelect" text NOT NULL,
  "sqlResDelete" text,
  "sqlResInsert" text,
  fichier text NOT NULL
);

-- Table de paramétrage d'exception de matérialisation : par défaut toutes les procédures à table de résultat
-- enregistrent leurs résultats (<SEC>_res_* + M_fingerprints) ; toute procédure listée ici avec actif = true
-- court-circuite la matérialisation et calcule directement à la volée (issue = 'direct').
CREATE TABLE "M_materialization_exclusions" (
  procedure text PRIMARY KEY,
  actif boolean NOT NULL DEFAULT true,
  raison text NOT NULL DEFAULT '',
  "modifieLe" timestamptz NOT NULL DEFAULT now()
);

-- Empreintes et journal des exécutions de procédures.
CREATE TABLE "M_fingerprints" (
  procedure text NOT NULL,
  user_id text NOT NULL,
  parametres text,
  "empreinteEntrees" text,
  "entreesLe" timestamptz,
  "empreinteResultat" text,
  "resultatLe" timestamptz,
  lignes integer,
  PRIMARY KEY (procedure, user_id)
) WITH (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);
CREATE INDEX "M_fingerprints_user" ON "M_fingerprints" (user_id);
CREATE TABLE "M_runs" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  procedure text NOT NULL,
  user_id text NOT NULL,
  mode text NOT NULL,
  parametres text,
  empreinte text,
  issue text NOT NULL,
  "lanceLe" timestamptz NOT NULL DEFAULT now(),
  "dureeMs" numeric(12, 3),
  lignes integer
);
CREATE INDEX "M_runs_procedure" ON "M_runs" (procedure, "lanceLe");
CREATE INDEX "M_runs_started_at" ON "M_runs" ("lanceLe");

-- Moteur générique d'instantanés figés (« Live-or-Frozen », A7).
CREATE TABLE "M_snapshots" (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  scope text NOT NULL,
  entity_id text NOT NULL,
  frozen_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (user_id, scope, entity_id)
);
CREATE TABLE "M_snapshot_items" (
  snapshot_id text NOT NULL REFERENCES "M_snapshots"(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  kind text NOT NULL,
  item_key text NOT NULL,
  rang integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (snapshot_id, kind, item_key)
);
CREATE INDEX "M_snapshot_items_user" ON "M_snapshot_items" (user_id, snapshot_id, kind, rang);

-- Table de paramétrage statique des interfaces CHUB (id entier positif >= 1, au plus une ligne actif = true).
CREATE TABLE "M_interfaces" (
  id integer PRIMARY KEY CHECK (id >= 1),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z][a-z0-9-]*$'),
  libelle text NOT NULL,
  role text NOT NULL CHECK (role IN ('standard', 'specifique')),
  "basePath" text NOT NULL UNIQUE CHECK ("basePath" ~ '^/[a-z][a-z0-9/-]*$'),
  description text NOT NULL DEFAULT '',
  actif boolean NOT NULL DEFAULT false,
  parametres jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "M_interfaces_single_active_uniq" ON "M_interfaces" ((1)) WHERE actif;

-- Signature de chaque application (niveau 3) : ce qu'un appel vers un service porte pour dire qui appelle.
CREATE TABLE "M_app_signatures" (
  signature text PRIMARY KEY CHECK (signature ~ '^[a-z0-9][a-z0-9:_-]{2,63}$'),
  "appId" text NOT NULL UNIQUE CHECK ("appId" ~ '^[a-z][a-z0-9-]*$'),
  libelle text NOT NULL,
  niveau integer NOT NULL DEFAULT 3 CHECK (niveau >= 1),
  actif boolean NOT NULL DEFAULT true,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

-- Groupes d'applications autorisées à s'appeler entre elles : hors d'un groupe commun actif, l'appel est refusé.
CREATE TABLE "M_app_groups" (
  id text PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9_-]{1,63}$'),
  libelle text NOT NULL,
  description text NOT NULL DEFAULT '',
  actif boolean NOT NULL DEFAULT true,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE "M_app_group_members" (
  "groupId" text NOT NULL REFERENCES "M_app_groups"(id) ON DELETE CASCADE,
  "appId" text NOT NULL REFERENCES "M_app_signatures"("appId") ON DELETE CASCADE,
  "addedAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("groupId", "appId")
);
CREATE INDEX "M_app_group_members_app" ON "M_app_group_members" ("appId", "groupId");

-- Profil d'une application pour chaque service qu'elle appelle : les comportements communs à TOUS ses appels, jamais une
-- donnée propre à un cas (montant, date de départ d'un cycle…). "isDefault" : valeur livrée avec le code.
CREATE TABLE "M_app_module_params" (
  "appId" text NOT NULL REFERENCES "M_app_signatures"("appId") ON DELETE CASCADE,
  "moduleId" text NOT NULL CHECK ("moduleId" ~ '^[a-z][a-z0-9-]*$'),
  "paramKey" text NOT NULL,
  value jsonb NOT NULL,
  "isDefault" boolean NOT NULL DEFAULT false,
  revision bigint NOT NULL DEFAULT 1 CHECK (revision >= 1),
  note text,
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("appId", "moduleId", "paramKey")
);
CREATE INDEX "M_app_module_params_module" ON "M_app_module_params" ("moduleId", "appId");
`;

/** Tables catalogue installées par le moteur (conservées lors d'une réinitialisation du pool d'essais). */
export const M_CATALOG_TABLES = Object.freeze([
  'M_tables', 'M_entities', 'M_relations', 'M_columns', 'M_details', 'M_sql_objects', 'M_readings',
  'M_store', 'M_treatments', 'M_procedures', 'M_states', 'M_transitions', 'M_diagnostics',
  'M_formulas', 'M_settings', 'M_lists',
]);

/** Réglages tenus en base par l'administration (interfaces, applications, matérialisation) : repris tels quels lors d'un rechargement. */
export const M_MANAGED_TABLES = Object.freeze([
  'M_interfaces', 'M_app_signatures', 'M_app_groups', 'M_app_group_members', 'M_app_module_params',
  'M_materialization_exclusions',
]);

/** Tables techniques régénérées à l'installation (non reprises d'une ancienne base lors d'un rechargement). */
export const M_TABLES_NOT_RELOADED = new Set([
  ...M_CATALOG_TABLES,
  'M_limits', 'M_fingerprints', 'M_runs', 'M_versions',
  // Anciens noms PARAM_* (migration atomique depuis une base pré-M_).
  'PARAM_tables', 'PARAM_entites', 'PARAM_relations', 'PARAM_colonnes', 'PARAM_details',
  'PARAM_objets_sql', 'PARAM_lectures', 'PARAM_limites', 'PARAM_empreintes', 'PARAM_lancements',
  'PARAM_formules', 'PARAM_reglages', 'PARAM_listes', 'PARAM_familles_entrees', 'PARAM_procedures',
  'PARAM_etats', 'PARAM_transitions', 'PARAM_diagnostics',
  // Anciens noms français M_* (avant le passage du moteur à l'anglais).
  'M_entites', 'M_relations', 'M_colonnes', 'M_objets_sql', 'M_lectures', 'M_limites', 'M_empreintes', 'M_lancements',
  'M_formules', 'M_reglages', 'M_listes', 'M_traitements', 'M_etats',
]);

/** Correspondance ancien nom de table → nouveau nom de table (migration transparente de base vivante). */
export const M_TABLE_RENAMES = Object.freeze({
  PARAM_objet_meta: 'M_object_meta',
  M_objet_meta: 'M_object_meta',
  M_materialisation_exclusions: 'M_materialization_exclusions',
  PARAM_partitions: 'M_partitions',
  PARAM_journal: 'M_journal',
  PARAM_store: 'M_store',
  MQ_calendar_preferences: 'M_calendar_preferences',
  FN_envelopes: 'M_envelopes',
  FN_envelope_requests: 'M_envelope_requests',
  FN_envelope_overruns: 'M_envelope_overruns',
  FN_envelope_returns: 'M_envelope_returns',
  FN_abandons: 'M_envelope_abandonments',
  CL_cycle_links: 'M_cycle_links',
  CL_cycles: 'M_cycles',
  CL_closures: 'M_closures',
  CL_closing_decisions: 'M_closing_decisions',
  MB_budget_caps: 'M_budget_caps',
});

/** Colonnes techniques de chaque table de collection (zéro plomberie OM dupliquée : les colonnes métier viennent après). */
export const M_TECHNICAL_COLUMNS = ['id', 'user_id', 'revision', 'ord'];
export const M_JOURNAL_TECHNICAL_COLUMNS = ['seq', 'at', 'command', 'user_id', 'outcome', NULL_FIELDS];
