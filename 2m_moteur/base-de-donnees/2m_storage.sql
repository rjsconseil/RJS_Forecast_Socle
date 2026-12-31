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
CREATE INDEX IF NOT EXISTS "2M_IDX_journal_at" ON "2M_journal" (at);

-- Compteurs statistiques sharded O(1) du journal ACID `2M_journal` (16 shards par backend PG : zéro contention, zéro seq_scan).
CREATE TABLE IF NOT EXISTS "2M_journal_stats" (
  scope_id text NOT NULL,
  action text NOT NULL,
  bucket smallint NOT NULL,
  total bigint NOT NULL DEFAULT 0,
  first_at timestamptz NOT NULL,
  last_at timestamptz NOT NULL,
  PRIMARY KEY (scope_id, action, bucket)
) WITH (fillfactor = 70);

-- Rattrapage unique et idempotent lors de la mise à niveau d'un schéma existant déjà peuplé.
INSERT INTO "2M_journal_stats" (scope_id, action, bucket, total, first_at, last_at)
SELECT scope_id, action, 0::smallint, count(*)::bigint, min(at), max(at)
FROM "2M_journal"
WHERE NOT EXISTS (SELECT 1 FROM "2M_journal_stats" LIMIT 1)
GROUP BY scope_id, action;

-- Maintien incrémental O(1) de `2M_journal_stats` par instruction d'insertion (bucket = pg_backend_pid() & 15).
CREATE FUNCTION "2M_FUNC_journal_stats_ins"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_bucket constant smallint := (pg_backend_pid() & 15)::smallint;
BEGIN
  INSERT INTO "2M_journal_stats" AS s (scope_id, action, bucket, total, first_at, last_at)
  SELECT scope_id, action, v_bucket, count(*)::bigint, min(at), max(at)
  FROM lignes_nouvelles
  GROUP BY scope_id, action
  ORDER BY scope_id, action
  ON CONFLICT (scope_id, action, bucket) DO UPDATE SET
    total = s.total + excluded.total,
    first_at = LEAST(s.first_at, excluded.first_at),
    last_at = GREATEST(s.last_at, excluded.last_at);
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS "2M_TRIG_journal_stats_ins" ON "2M_journal";
CREATE TRIGGER "2M_TRIG_journal_stats_ins"
  AFTER INSERT ON "2M_journal"
  REFERENCING NEW TABLE AS lignes_nouvelles
  FOR EACH STATEMENT EXECUTE FUNCTION "2M_FUNC_journal_stats_ins"();

-- Purge contrôlée du journal ACID (garde-fou >= 1 jour, par lots bornés) et resynchronisation atomique de `2M_journal_stats`.
CREATE PROCEDURE "2M_PROC_purger_journal"(
  p_retention_days integer DEFAULT 30,
  INOUT p_deleted bigint DEFAULT 0,
  p_lot integer DEFAULT 50000
)
LANGUAGE plpgsql AS $$
DECLARE
  v_seuil timestamptz;
  v_lot integer := GREATEST(1, coalesce(p_lot, 50000));
  v_n bigint;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 1 THEN
    RAISE EXCEPTION '2M_PROC_purge_journal : p_retention_days doit être >= 1 (reçu : %).', p_retention_days;
  END IF;
  p_deleted := 0;
  v_seuil := now() - make_interval(days => p_retention_days);
  -- Les écritures du journal attendent la fin de la purge : une ligne n'est ainsi jamais comptée deux fois, et la
  -- resynchronisation ne heurte pas un compteur posé entre-temps.
  LOCK TABLE "2M_journal_stats" IN SHARE ROW EXCLUSIVE MODE;
  LOOP
    DELETE FROM "2M_journal"
    WHERE id IN (
      SELECT id FROM "2M_journal"
      WHERE at < v_seuil
      LIMIT v_lot
    );
    GET DIAGNOSTICS v_n = ROW_COUNT;
    p_deleted := p_deleted + v_n;
    EXIT WHEN v_n < v_lot;
  END LOOP;
  IF p_deleted > 0 THEN
    DELETE FROM "2M_journal_stats";
    INSERT INTO "2M_journal_stats" (scope_id, action, bucket, total, first_at, last_at)
    SELECT scope_id, action, 0::smallint, count(*)::bigint, min(at), max(at)
    FROM "2M_journal"
    GROUP BY scope_id, action;
  END IF;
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
