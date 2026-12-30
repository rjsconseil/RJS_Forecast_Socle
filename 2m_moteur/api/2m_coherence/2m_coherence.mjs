// MOTEUR 2IAM (2M10) — Cohérence, Intégrité, Audit unifié étage 6 & Projection consolidée O(1) runtime (Partie II).

export function _2m_mount({ registry, storage, objects, calculations, mapping, reconciliation, cartographie, protocole }) {
  const { checks } = registry;
  const { database, names, query } = storage;
  const sql = names.sql;

  /** 2M_EXT_L_checkIntegrity — Vérifie la vue SQL `"2M_VIEW_integrite"` (`scope = 'schema'` par défaut ou `'all'`). */
  async function checkIntegrity(_ctx = {}, { scope = 'schema' } = {}) {
    const anomalies = await database.transaction(async (client) => {
      const clause = scope === 'all' ? '' : " WHERE i.scope = 'schema'";
      const { rows } = await query(
        client,
        sql(`SELECT i.problem, i.kind, i.signature, i.scope FROM "2M_VIEW_integrite" i${clause} ORDER BY i.problem, i.signature`),
      );
      return rows;
    });
    return {
      schema: names.schema,
      scope,
      ok: anomalies.length === 0,
      anomalies,
    };
  }

  /** 2M_EXT_L_auditerCoherence — Lit la vue étage 6 `"2M_EXT_6_audit_coherence"` pour un projet (0 ligne = parfait). */
  async function auditerCoherence(_ctx = {}, idProjet) {
    const proj = checks.requiredId('idProjet', idProjet);
    const anomalies = await database.transaction(async (client) => {
      const { rows } = await query(
        client,
        sql(`SELECT id_projet, code_anomalie, severite, objet_cible, detail
FROM "2M_EXT_6_audit_coherence"
WHERE id_projet = $1::text
ORDER BY CASE severite WHEN 'erreur' THEN 0 ELSE 1 END, code_anomalie ASC, objet_cible ASC`),
        [proj],
      );
      return rows;
    });
    const nbErreurs = anomalies.filter((a) => a.severite === 'erreur').length;
    const nbAvertissements = anomalies.filter((a) => a.severite !== 'erreur').length;
    return {
      idProjet: proj,
      ok: nbErreurs === 0,
      parfait: anomalies.length === 0,
      nbErreurs,
      nbAvertissements,
      anomalies,
    };
  }

  /** 2M_EXT_L_lireProjectionO1 — Lecture 2-RTT étage 6 `projectionO1` (séquences, écrans, couverture ISO & santé). */
  async function lireProjectionO1(_ctx = {}, idProjet) {
    const proj = checks.requiredId('idProjet', idProjet);
    const rows = await objects.read({ scopeId: proj }, (view) => calculations.reading(view, 'projectionO1').all());
    const row = rows[0] ?? null;
    if (!row) return null;
    return {
      idProjet: row.id_projet,
      prochainSeq: Number(row.prochain_seq),
      checksumSeq: Number(row.checksum_seq),
      checksumSha256: row.checksum_sha256,
      nbActifs: Number(row.nb_actifs),
      nbAnomaliesStructurelles: Number(row.nb_anomalies_structurelles),
      couvertureIso: {
        politiqueIsoStrict: Boolean(row.politique_iso_strict),
        nbEcrans: Number(row.nb_ecrans),
        nbControles: Number(row.nb_controles),
        nbControlesActifs: Number(row.nb_controles_actifs),
        nbControlesContrats: Number(row.nb_controles_contrats),
        nbControlesIso: Number(row.nb_controles_iso),
        tauxCouvertureContrats: Number(row.taux_couverture_contrats),
        tauxCouvertureIso: Number(row.taux_couverture_iso),
      },
      entries: Array.isArray(row.entries) ? row.entries : [],
    };
  }

  function probe(_view) {
    const mounted = [
      ...reconciliation.listReconcilers(),
      ...cartographie.listReconcilers(),
      ...protocole.listReconcilers(),
    ].sort();
    return {
      label: 'Sonde protocole 2IAM',
      ok: true,
      seen: mounted.length,
      anomalies: [],
      reconcilersMounted: mounted,
      projectionPlugged: mapping.hasProjectionPlug(),
    };
  }

  return {
    checkIntegrity,
    auditerCoherence,
    lireProjectionO1,
    probe,
  };
}
