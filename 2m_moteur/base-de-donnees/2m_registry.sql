-- MOTEUR 2IAM (2M1) — Registre SQL (Partie I · Général) : version installée, états/transitions et contrôle d'intégrité.

CREATE FUNCTION "2M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '@version'::text $$;

CREATE TABLE "2M_etats" (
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

CREATE TABLE "2M_transitions" (
  list text NOT NULL,
  from_code text NOT NULL,
  to_code text NOT NULL,
  PRIMARY KEY (list, from_code, to_code),
  FOREIGN KEY (list, from_code) REFERENCES "2M_etats" (list, code),
  FOREIGN KEY (list, to_code) REFERENCES "2M_etats" (list, code)
);

-- Recense tous les objets préfixés `2M_` / `2m_` dans le schéma du moteur et dans les schémas externes sans registre `2M_objects`.
CREATE FUNCTION "2M_FUNC_objets_presents"()
RETURNS TABLE (kind text, name text, signature text, in_own_schema boolean)
LANGUAGE sql STABLE AS $$
  WITH places AS (
    SELECT n.oid, n.nspname, n.nspname = @schema AS own
    FROM pg_namespace n
    WHERE n.nspname = @schema
       OR (n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
           AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = n.oid AND c.relname = '2M_objets'))
  )
  SELECT CASE
           WHEN c.relkind = 'm' THEN 'materialized view'
           WHEN c.relkind = 'v' THEN 'view'
           WHEN c.relkind IN ('i', 'I') THEN 'index'
           WHEN c.relkind = 'S' THEN 'sequence'
           ELSE 'table'
         END,
         c.relname::text,
         format('%I.%I', s.nspname, c.relname),
         s.own
  FROM places s
  JOIN pg_class c ON c.relnamespace = s.oid AND c.relname ~ '^2[Mm]_'
  WHERE c.relkind IN ('r', 'p', 'f', 'v', 'm') OR (c.relkind IN ('i', 'I', 'S') AND NOT s.own)
  UNION ALL
  SELECT CASE p.prokind WHEN 'p' THEN 'procedure' ELSE 'function' END,
         p.proname::text,
         format('%I.%I(%s)', s.nspname, p.proname, pg_get_function_identity_arguments(p.oid)),
         s.own
  FROM places s
  JOIN pg_proc p ON p.pronamespace = s.oid AND p.proname ~ '^2[Mm]_'
  UNION ALL
  SELECT 'trigger',
         t.tgname::text,
         format('%I ON %I.%I', t.tgname, n.nspname, c.relname),
         (n.nspname = @schema OR nf.nspname = @schema)
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_proc pf ON pf.oid = t.tgfoid
  JOIN pg_namespace nf ON nf.oid = pf.pronamespace
  WHERE NOT t.tgisinternal
    AND t.tgname ~ '^2[Mm]_'
    AND (
      nf.nspname = @schema
      OR (
        n.oid IN (SELECT s.oid FROM places s)
        AND NOT EXISTS (SELECT 1 FROM pg_class c2 WHERE c2.relnamespace = nf.oid AND c2.relname = '2M_objets')
      )
    )
$$;

-- Contrôle d'intégrité : `missing` (objet inscrit absent) et `intruder` (objet `2M_` non inscrit). Vide sur `scope = 'schema'` : sain.
CREATE VIEW "2M_VIEW_integrite" AS
SELECT 'missing'::text AS problem, o.kind, o.signature, 'schema'::text AS scope
FROM "2M_objets" o
WHERE NOT EXISTS (
  SELECT 1 FROM "2M_FUNC_objets_presents"() p
  WHERE (p.kind, p.signature) = (o.kind, o.signature)
)
UNION ALL
SELECT 'intruder'::text AS problem, p.kind, p.signature,
       CASE WHEN p.in_own_schema THEN 'schema'::text ELSE 'external'::text END AS scope
FROM "2M_FUNC_objets_presents"() p
WHERE NOT EXISTS (
  SELECT 1 FROM "2M_objets" o
  WHERE (o.kind, o.signature) = (p.kind, p.signature)
);
