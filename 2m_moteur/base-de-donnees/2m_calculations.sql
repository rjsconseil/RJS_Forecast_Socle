-- MOTEUR 2IAM (2M4) — Catalogues de calculs SQL (Partie I · Général).
-- Réglages, formules, traitements compilés, procédures de lectures nommées et empreintes.
-- Les tables `*_valeurs` et `*_historique` survivent aux mises à niveau (`IF NOT EXISTS`).

CREATE TABLE "2M_reglages" (
  key text PRIMARY KEY,
  type text NOT NULL,
  default_value jsonb NOT NULL,
  label text NOT NULL,
  purpose text NOT NULL
);

CREATE TABLE IF NOT EXISTS "2M_reglages_valeurs" (
  scope_id text NOT NULL DEFAULT '*',
  key text NOT NULL,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope_id, key)
);

CREATE TABLE IF NOT EXISTS "2M_reglages_historique" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  scope_id text NOT NULL,
  key text NOT NULL,
  previous_value jsonb,
  new_value jsonb,
  changed_by text,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "2M_IDX_reglages_historique_lecture" ON "2M_reglages_historique" (scope_id, key, id DESC);

CREATE TABLE "2M_formules" (
  key text PRIMARY KEY,
  expression text NOT NULL,
  sql text NOT NULL,
  inputs text[] NOT NULL,
  decimals integer,
  unit text,
  label text NOT NULL,
  purpose text NOT NULL
);

CREATE TABLE IF NOT EXISTS "2M_formules_valeurs" (
  key text PRIMARY KEY,
  expression text NOT NULL,
  sql text NOT NULL
);

-- Un traitement : la requête d'un piston fonction compilé ; chaque repère @{n} reçoit la formule en vigueur au rang n.
CREATE TABLE "2M_traitements" (
  name text PRIMARY KEY,
  args text NOT NULL,
  returns text NOT NULL,
  template text NOT NULL,
  calls jsonb NOT NULL,
  hash text
);

-- Procédures de lectures nommées générées automatiquement avec le graphe exact de leurs dépendances.
CREATE TABLE "2M_procedures" (
  reading text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  treatment text NOT NULL REFERENCES "2M_traitements" (name),
  position integer NOT NULL,
  columns text[] NOT NULL,
  tables text[] NOT NULL,
  treatments text[] NOT NULL
);

-- Empreintes des résultats conservés par lecture et par périmètre.
CREATE TABLE "2M_empreintes" (
  procedure text NOT NULL,
  scope_id text NOT NULL,
  day date NOT NULL,
  fingerprint text NOT NULL,
  rows integer NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (procedure, scope_id)
);
