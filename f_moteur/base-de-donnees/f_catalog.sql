-- MOTEUR DE FINANCEMENT F4 — Catalogue des réglages, des formules et des lectures, réécrit à chaque installation.
-- Les deux tables *_values gardent ce que l'hôte règle : une réinstallation ne les touche pas.

CREATE TABLE "F_settings" (
  key text PRIMARY KEY,
  type text NOT NULL,
  default_value jsonb NOT NULL,
  label text NOT NULL,
  purpose text NOT NULL
);

-- Valeur réglée pour un profil ; '*' la règle pour tous.
CREATE TABLE IF NOT EXISTS "F_setting_values" (
  user_id text NOT NULL DEFAULT '*',
  key text NOT NULL,
  value jsonb NOT NULL,
  PRIMARY KEY (user_id, key)
);

-- Historique optionnel des changements de réglages (`changeSetting`) : conservé entre mises à niveau.
CREATE TABLE IF NOT EXISTS "F_setting_history" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL,
  key text NOT NULL,
  previous_value jsonb,
  new_value jsonb,
  changed_by text,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "F_setting_history_lookup" ON "F_setting_history" (user_id, key, id DESC);

CREATE TABLE "F_formulas" (
  key text PRIMARY KEY,
  expression text NOT NULL,
  sql text NOT NULL,
  inputs text[] NOT NULL,
  decimals integer,
  unit text,
  label text NOT NULL,
  purpose text NOT NULL
);

CREATE TABLE IF NOT EXISTS "F_formula_values" (
  key text PRIMARY KEY,
  expression text NOT NULL,
  sql text NOT NULL
);

-- Un traitement : la requête d'un piston. Chaque repère @{n} de `template` attend la formule décrite au rang n de `calls`.
CREATE TABLE "F_treatments" (
  name text PRIMARY KEY,
  args text NOT NULL,
  returns text NOT NULL,
  template text NOT NULL,
  calls jsonb NOT NULL,
  hash text
);

CREATE TABLE "F_procedures" (
  reading text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  treatment text NOT NULL REFERENCES "F_treatments" (name),
  position integer NOT NULL,
  columns text[] NOT NULL,
  tables text[] NOT NULL,
  treatments text[] NOT NULL,
  supports_shared boolean NOT NULL DEFAULT false
);

-- L'empreinte sous laquelle les résultats d'une lecture sont gardés, par profil et mode partagé.
CREATE TABLE "F_fingerprints" (
  procedure text NOT NULL,
  user_id text NOT NULL,
  shared boolean NOT NULL DEFAULT false,
  day date NOT NULL,
  fingerprint text NOT NULL,
  rows integer NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (procedure, user_id, shared)
) WITH (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);
CREATE INDEX IF NOT EXISTS "F_fingerprints_user" ON "F_fingerprints" (user_id);
