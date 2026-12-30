-- MOTEUR 2IAM (2M9) — Protocole Amont & Preuve 100 % ISO (Versant 2).
-- 1 table persistante multi-projets (`keeps_data = true`) et 3 index couvrants `"2M_IDX_*"` :
--   `"2M_ihm_captures"` : contrats exacts d'appel amont (`IHM ≡ 2IAM → Passerelle`), alimente nativement `2M_EXT_0_captures`.

CREATE TABLE IF NOT EXISTS "2M_ihm_captures" (
  id_projet text NOT NULL
    REFERENCES "2M_projets_hotes"(id_projet) ON UPDATE CASCADE ON DELETE RESTRICT,
  id_capture text NOT NULL
    CHECK (length(trim(id_capture)) >= 2),
  seq_code integer
    CHECK (seq_code IS NULL OR seq_code >= 1),
  id_2iam text
    CHECK (id_2iam IS NULL OR id_2iam ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$'),
  ecran text,
  methode text NOT NULL
    CHECK (methode IN ('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'NAV', 'CMD')),
  cible_amont text NOT NULL
    CHECK (length(trim(cible_amont)) >= 1),
  entetes_json jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(entetes_json) = 'object'),
  requete_json jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(requete_json) = 'object'),
  reponse_json jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(reponse_json) = 'object'),
  statut_sortie integer NOT NULL DEFAULT 200
    CHECK (statut_sortie BETWEEN 100 AND 599),
  classe_interaction text NOT NULL DEFAULT 'B'
    CHECK (classe_interaction IN ('A', 'B')),
  est_reference boolean NOT NULL DEFAULT true,
  iso_verifie boolean NOT NULL DEFAULT false,
  horodate timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, id_capture)
);

CREATE INDEX IF NOT EXISTS "2M_IDX_ihm_captures_seq"
  ON "2M_ihm_captures" (id_projet, seq_code)
  WHERE seq_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS "2M_IDX_ihm_captures_id2iam"
  ON "2M_ihm_captures" (id_projet, id_2iam)
  WHERE id_2iam IS NOT NULL;

CREATE INDEX IF NOT EXISTS "2M_IDX_ihm_captures_ecran"
  ON "2M_ihm_captures" (id_projet, ecran, est_reference);
