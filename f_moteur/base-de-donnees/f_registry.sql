-- MOTEUR DE FINANCEMENT F1 — Registre : version installée, mots du moteur, et contrôle de ce qui porte son préfixe.

-- Version installée : le serveur refuse de travailler sur une base d'une autre version.
CREATE FUNCTION "F_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '@version'::text $$;

CREATE TABLE "F_states" (
  list text NOT NULL,
  key text NOT NULL,
  code text NOT NULL,
  label text NOT NULL,
  groups text[] NOT NULL,
  position integer NOT NULL,
  initial boolean NOT NULL,
  terminal boolean NOT NULL,
  PRIMARY KEY (list, key),
  UNIQUE (list, code)
);

CREATE TABLE "F_transitions" (
  list text NOT NULL,
  from_code text NOT NULL,
  to_code text NOT NULL,
  PRIMARY KEY (list, from_code, to_code),
  FOREIGN KEY (list, from_code) REFERENCES "F_states" (list, code),
  FOREIGN KEY (list, to_code) REFERENCES "F_states" (list, code)
);

-- Tout ce qui se nomme « F_… » dans la base. Dans un schéma qui porte lui-même un moteur installé, c'est l'affaire de ce moteur-là.
CREATE FUNCTION "F_FUNC_present_objects"() RETURNS TABLE (kind text, name text, signature text)
LANGUAGE sql STABLE AS $$
  WITH places AS (
    SELECT n.oid, n.nspname, n.nspname = @schema AS own FROM pg_namespace n
    WHERE n.nspname = @schema
       OR (n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
           AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = n.oid AND c.relname = 'F_objects'))
  )
  SELECT CASE WHEN c.relkind IN ('v', 'm') THEN 'view' WHEN c.relkind IN ('i', 'I') THEN 'index' WHEN c.relkind = 'S' THEN 'sequence' ELSE 'table' END,
         c.relname::text, format('%I.%I', s.nspname, c.relname)
  FROM places s
  JOIN pg_class c ON c.relnamespace = s.oid AND c.relname ~ '^[Ff]_'
  -- Dans le schéma du moteur, un index ou une séquence appartient à une de ses tables, déjà comptée.
  WHERE c.relkind IN ('r', 'p', 'f', 'v', 'm') OR (c.relkind IN ('i', 'I', 'S') AND NOT s.own)
  UNION ALL
  SELECT CASE p.prokind WHEN 'p' THEN 'procedure' ELSE 'function' END, p.proname::text,
         format('%I.%I(%s)', s.nspname, p.proname, pg_get_function_identity_arguments(p.oid))
  FROM places s JOIN pg_proc p ON p.pronamespace = s.oid AND p.proname ~ '^[Ff]_'
  UNION ALL
  SELECT 'trigger', t.tgname::text, format('%I ON %I.%I', t.tgname, n.nspname, c.relname)
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE NOT t.tgisinternal AND t.tgname ~ '^[Ff]_'
    AND (n.oid IN (SELECT s.oid FROM places s) OR t.tgfoid IN (SELECT p.oid FROM pg_proc p JOIN places s ON s.oid = p.pronamespace AND s.own)) $$;

-- Ce qui manque au moteur installé (`missing`), et ce qui porte son préfixe sans venir de lui (`intruder`). Vide : tout est en ordre.
CREATE VIEW "F_VIEW_integrity" AS
SELECT 'missing' AS problem, o.kind, o.signature
FROM "F_objects" o
WHERE NOT EXISTS (SELECT 1 FROM "F_FUNC_present_objects"() p WHERE (p.kind, p.signature) = (o.kind, o.signature))
UNION ALL
SELECT 'intruder', p.kind, p.signature
FROM "F_FUNC_present_objects"() p
WHERE NOT EXISTS (SELECT 1 FROM "F_objects" o WHERE (o.kind, o.signature) = (p.kind, p.signature));
