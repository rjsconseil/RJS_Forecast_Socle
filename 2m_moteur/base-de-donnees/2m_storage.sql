-- MOTEUR 2IAM (2M2) — Stockage SQL (Partie I · Général) : compteurs O(1), reçus d'idempotence et journal ACID.
-- Ces tables conservent leurs données lors des réinstallations (`IF NOT EXISTS`).

CREATE TABLE IF NOT EXISTS "2M_versions" (
  scope_id text NOT NULL,
  table_name text NOT NULL,
  ver bigint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope_id, table_name)
);

CREATE TABLE IF NOT EXISTS "2M_recus" (
  scope_id text NOT NULL,
  request_key text NOT NULL,
  action text NOT NULL,
  content_hash text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope_id, request_key)
);

CREATE TABLE IF NOT EXISTS "2M_journal" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  scope_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL,
  request_key text,
  created text[] NOT NULL DEFAULT ARRAY[]::text[],
  updated text[] NOT NULL DEFAULT ARRAY[]::text[]
);
CREATE INDEX IF NOT EXISTS "2M_IDX_journal_perimetre" ON "2M_journal" (scope_id, id DESC);
CREATE INDEX IF NOT EXISTS "2M_IDX_journal_action" ON "2M_journal" (scope_id, action, at);

-- Purge contrôlée du journal ACID (garde-fou >= 1 jour).
CREATE PROCEDURE "2M_PROC_purger_journal"(p_retention_days integer DEFAULT 30, INOUT p_deleted bigint DEFAULT 0)
LANGUAGE plpgsql AS $$
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 1 THEN
    RAISE EXCEPTION '2M_PROC_purge_journal : p_retention_days doit être >= 1 (reçu : %).', p_retention_days;
  END IF;
  DELETE FROM "2M_journal" WHERE at < now() - make_interval(days => p_retention_days);
  GET DIAGNOSTICS p_deleted = ROW_COUNT;
END $$;

-- Incrémente atomiquement en O(1) le compteur de version d'une table pour un périmètre (`*` = global).
CREATE FUNCTION "2M_FUNC_incrementer_version"(p_scope_id text, p_table_name text) RETURNS bigint
LANGUAGE sql AS $$
  INSERT INTO "2M_versions" AS v (scope_id, table_name, ver, updated_at)
  VALUES (coalesce(nullif(p_scope_id, ''), '*'), p_table_name, 1, now())
  ON CONFLICT (scope_id, table_name)
  DO UPDATE SET ver = v.ver + 1, updated_at = now()
  RETURNING ver;
$$;

-- Trigger de comptage par instruction (mode 'all', 'own' sur colonne scope_id, ou 'parent' via parent_id).
CREATE FUNCTION "2M_FUNC_incrementer_versions"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_scopes text;
  v_template text;
BEGIN
  IF TG_OP = 'TRUNCATE' OR TG_ARGV[1] = 'all' THEN
    v_scopes := 'SELECT ''*''::text';
  ELSE
    v_template := CASE
      WHEN TG_ARGV[1] = 'own' THEN 'SELECT coalesce(r.scope_id::text, ''*'') FROM %s r'
      ELSE format('SELECT coalesce(p.scope_id::text, ''*'') FROM %%s r JOIN %s p ON p.id = r.parent_id', TG_ARGV[2])
    END;
    v_scopes := CASE TG_OP
      WHEN 'INSERT' THEN format(v_template, 'lignes_nouvelles')
      WHEN 'DELETE' THEN format(v_template, 'lignes_anciennes')
      ELSE format(v_template, 'lignes_nouvelles') || ' UNION ' || format(v_template, 'lignes_anciennes')
    END;
  END IF;
  EXECUTE format('INSERT INTO "2M_versions" AS v (scope_id, table_name, ver, updated_at)
    SELECT DISTINCT x.scope_id, $1, 1, now() FROM (%s) x(scope_id) ORDER BY 1
    ON CONFLICT (scope_id, table_name) DO UPDATE SET ver = v.ver + 1, updated_at = now()', v_scopes)
  USING TG_ARGV[0];
  RETURN NULL;
END $$;
