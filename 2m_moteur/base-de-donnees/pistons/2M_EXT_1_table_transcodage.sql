-- PISTON NATIF ÉTAGE 1 (2M6) — Table de transcodage bidirectionnelle `id2IAM ↔ numSeq` (lit uniquement l'étage 0).
CREATE VIEW "2M_EXT_1_table_transcodage" AS
SELECT
  s.id_projet,
  s.seq_code,
  s.id_2iam,
  (s.id_2iam || ' / ' || s.seq_code::text) AS couple_lisible,
  (s.seq_code = 0) AS est_sentinelle,
  "2M_FUNC_est_seq_vivant"(s.statut) AS est_actif,
  s.fichier_source,
  s.statut
FROM "2M_EXT_0_seq_mapping" s;
