// CODE D'INSTALLATION DE LA BASE — tables techniques du domaine PARAM_ : magasin des valeurs du site, catalogue des
// tables et des colonnes, partitions (une par profil), journal des commandes, limites de débit, catalogues des objets
// SQL et des lectures nommées. Le site les lit et les écrit ; il ne les crée jamais.
import { NULL_FIELDS } from '../../api/src/socle/data/engines/pg-payload.mjs';
import { q } from '../../api/src/socle/data/engines/tables.mjs';

export const TABLES_DE_BASE = `
CREATE TABLE "PARAM_store" (key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE "PARAM_tables" (collection text PRIMARY KEY, table_name text NOT NULL UNIQUE, section text NOT NULL, space text,
  systeme boolean NOT NULL DEFAULT false, kind text, ord bigserial);
CREATE TABLE "PARAM_entites" (
  table_name text PRIMARY KEY REFERENCES "PARAM_tables"(table_name),
  obligatoires text[] NOT NULL, parent boolean NOT NULL);
CREATE TABLE "PARAM_relations" (
  nom text PRIMARY KEY, table_name text NOT NULL REFERENCES "PARAM_entites",
  field_key text NOT NULL, column_name text NOT NULL, target_table text NOT NULL REFERENCES "PARAM_entites",
  UNIQUE (table_name, field_key));
CREATE INDEX "PARAM_relations_cible" ON "PARAM_relations" (target_table);
CREATE TABLE "PARAM_journal" (seq bigserial PRIMARY KEY, at text, command text, user_id text, outcome text,
  ${q(NULL_FIELDS)} text[] NOT NULL DEFAULT '{}');
CREATE INDEX "PARAM_journal_user" ON "PARAM_journal" (user_id, seq);
CREATE TABLE "PARAM_limites" (id bigserial PRIMARY KEY, key text NOT NULL, at bigint NOT NULL);
CREATE INDEX "PARAM_limites_key" ON "PARAM_limites" (key, at);
CREATE INDEX "PARAM_limites_at" ON "PARAM_limites" (at);
CREATE TABLE "PARAM_partitions" (user_id text PRIMARY KEY, revision bigint NOT NULL, updated_at text,
  journal_from bigint NOT NULL DEFAULT 0, ord bigserial);
CREATE TABLE "PARAM_colonnes" (table_name text NOT NULL, field_key text NOT NULL, column_name text NOT NULL,
  column_type text NOT NULL, stockage text NOT NULL DEFAULT 'colonne', PRIMARY KEY (table_name, field_key));
CREATE TABLE "PARAM_objet_meta" (
  table_name text NOT NULL REFERENCES "PARAM_tables"(table_name),
  object_id text NOT NULL,
  user_id text,
  provenance jsonb,
  "lastChange" jsonb,
  null_fields text[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (table_name, object_id)
);
CREATE INDEX "PARAM_objet_meta_user" ON "PARAM_objet_meta" (user_id, table_name);
CREATE TABLE "PARAM_details" (
  table_name text NOT NULL REFERENCES "PARAM_tables"(table_name),
  field_key text NOT NULL,
  detail_table text NOT NULL UNIQUE,
  read_fn text NOT NULL,
  write_proc text NOT NULL,
  detail_type text NOT NULL CHECK (detail_type IN ('object', 'array')),
  PRIMARY KEY (table_name, field_key)
);
CREATE TABLE "PARAM_objets_sql" (nom text NOT NULL, sorte text NOT NULL, fichier text NOT NULL, version text NOT NULL,
  "installeLe" timestamptz NOT NULL, PRIMARY KEY (sorte, nom));
CREATE TABLE "PARAM_lectures" (nom text PRIMARY KEY, procedure text, parametres text NOT NULL, texte text NOT NULL,
  version text NOT NULL, "installeLe" timestamptz NOT NULL);
CREATE TABLE "PARAM_formules" (cle text NOT NULL, formule text NOT NULL, "sql" text NOT NULL,
  origine boolean NOT NULL DEFAULT false, sorte text NOT NULL, decimales integer, entrees text[] NOT NULL,
  PRIMARY KEY (cle, formule));
CREATE TABLE "PARAM_reglages" (cle text PRIMARY KEY, type text NOT NULL, portee text NOT NULL, origine jsonb);
CREATE UNIQUE INDEX "PARAM_formules_origine" ON "PARAM_formules" (cle) WHERE origine;
CREATE TABLE "PARAM_etats" (entite text NOT NULL, "table" text NOT NULL, champ text NOT NULL, code text NOT NULL,
  "cleListe" text NOT NULL, libelle text NOT NULL, groupes text[] NOT NULL DEFAULT '{}', ordre integer NOT NULL,
  initial boolean NOT NULL DEFAULT false, terminal boolean NOT NULL DEFAULT false, PRIMARY KEY ("table", champ, code));
CREATE TABLE "PARAM_transitions" ("table" text NOT NULL, champ text NOT NULL, depuis text NOT NULL, vers text NOT NULL,
  condition text, PRIMARY KEY ("table", champ, depuis, vers),
  FOREIGN KEY ("table", champ, depuis) REFERENCES "PARAM_etats" ("table", champ, code),
  FOREIGN KEY ("table", champ, vers) REFERENCES "PARAM_etats" ("table", champ, code));
CREATE TABLE "PARAM_diagnostics" (cle text PRIMARY KEY, domaine text NOT NULL, famille text NOT NULL, titre text NOT NULL,
  ou text NOT NULL, priorite integer NOT NULL CHECK (priorite > 0),
  ton text NOT NULL CHECK (ton IN ('alert', 'watch', 'unknown', 'ok', 'blocking', 'warning', 'info')),
  "cleTexte" text, cible text, quand text NOT NULL, formule text, reglage text, source text NOT NULL,
  actif boolean NOT NULL DEFAULT true, UNIQUE (domaine, priorite));
CREATE TABLE "PARAM_listes" (cle text NOT NULL, famille text NOT NULL, libelle_liste text NOT NULL,
  ordre_liste integer NOT NULL CHECK (ordre_liste > 0), code text NOT NULL, libelle text NOT NULL,
  ordre integer NOT NULL CHECK (ordre > 0), table_etat text, champ_etat text, application text,
  PRIMARY KEY (cle, code), UNIQUE (cle, ordre),
  CHECK ((table_etat IS NULL) = (champ_etat IS NULL)),
  FOREIGN KEY (table_etat, champ_etat, code) REFERENCES "PARAM_etats" ("table", champ, code));
`;

/** Colonnes techniques de chaque table de collection (zéro plomberie OM dupliquée : les colonnes métier viennent après). */
export const COLONNES_TECHNIQUES = ['id', 'user_id', 'revision', 'ord'];
export const COLONNES_TECHNIQUES_DU_JOURNAL = ['seq', 'at', 'command', 'user_id', 'outcome', NULL_FIELDS];
