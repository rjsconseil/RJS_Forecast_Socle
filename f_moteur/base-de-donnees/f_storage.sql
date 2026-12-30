-- MOTEUR DE FINANCEMENT F2 — Stockage : versions des tables, reçus anti-doublon et journal.
-- Ces tables gardent leurs lignes d'une installation à l'autre.

-- Compteur par table et par profil ; '*' compte ce qui touche tous les profils.
CREATE TABLE IF NOT EXISTS "F_versions" (
  user_id text NOT NULL,
  table_name text NOT NULL,
  ver bigint NOT NULL,
  PRIMARY KEY (user_id, table_name)
) WITH (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);

-- Une création garde sa réponse sous la clé de la demande : la même demande rejouée ne crée rien de plus.
CREATE TABLE IF NOT EXISTS "F_receipts" (
  user_id text NOT NULL,
  request_key text NOT NULL,
  action text NOT NULL,
  content_hash text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, request_key)
);

CREATE TABLE IF NOT EXISTS "F_journal" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL,
  request_key text,
  created text[] NOT NULL,
  updated text[] NOT NULL
);
CREATE INDEX IF NOT EXISTS "F_journal_user" ON "F_journal" (user_id, id);

-- Purge les entrées de F_journal plus anciennes que `p_retention_days` jours (aligné sur la rétention 30 jours de F_receipts).
CREATE PROCEDURE "F_PROC_purge_journal"(p_retention_days integer DEFAULT 30, INOUT p_deleted bigint DEFAULT 0)
LANGUAGE plpgsql AS $$
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 1 THEN
    RAISE EXCEPTION 'F_PROC_purge_journal : p_retention_days doit être >= 1 (reçu : %).', p_retention_days;
  END IF;
  DELETE FROM "F_journal" WHERE at < now() - make_interval(days => p_retention_days);
  GET DIAGNOSTICS p_deleted = ROW_COUNT;
END $$;

-- Fait avancer le compteur d'une table après chaque écriture, une fois par instruction et par profil touché.
-- Arguments : nom du compteur, puis comment trouver le profil : `own` (colonne user_id), `parent` et la table parente, ou `all`.
CREATE FUNCTION "F_FUNC_bump_versions"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_profiles text;
BEGIN
  IF TG_OP = 'TRUNCATE' OR TG_ARGV[1] = 'all' THEN
    v_profiles := 'SELECT ''*''::text';
  ELSE
    v_profiles := CASE WHEN TG_ARGV[1] = 'own' THEN 'SELECT coalesce(r.user_id::text, ''*'') FROM %s r'
                       ELSE format('SELECT coalesce(p.user_id::text, ''*'') FROM %%s r JOIN %s p ON p.id = r.parent_id', TG_ARGV[2]) END;
    v_profiles := CASE TG_OP
      WHEN 'INSERT' THEN format(v_profiles, 'f_new')
      WHEN 'DELETE' THEN format(v_profiles, 'f_old')
      ELSE format(v_profiles, 'f_new') || ' UNION ' || format(v_profiles, 'f_old') END;
  END IF;
  EXECUTE format('INSERT INTO "F_versions" AS v (user_id, table_name, ver)
    SELECT DISTINCT x.user_id, $1, 1 FROM (%s) x(user_id) ORDER BY 1
    ON CONFLICT (user_id, table_name) DO UPDATE SET ver = v.ver + 1', v_profiles) USING TG_ARGV[0];
  RETURN NULL;
END $$;
