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
  treatments text[] NOT NULL
);

-- L'empreinte sous laquelle les résultats d'une lecture sont gardés, par profil.
CREATE TABLE "F_fingerprints" (
  procedure text NOT NULL,
  user_id text NOT NULL,
  day date NOT NULL,
  fingerprint text NOT NULL,
  rows integer NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (procedure, user_id)
);
