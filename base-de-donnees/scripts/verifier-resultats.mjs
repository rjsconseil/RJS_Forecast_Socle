// CODE D'INSTALLATION DE LA BASE — contrôle des résultats gardés. Une procédure sert son résultat gardé (`<SEC>_res_*`)
// quand son empreinte dit que rien n'a changé. Ce contrôle refait le calcul de chaque résultat encore servi et compare
// ligne à ligne : un écart signifie qu'une donnée a changé sans que le moteur l'ait vu. Il ne fait que lire.
import { avecClient } from './sauvegarde.mjs';

/** Lignes de `gauche` absentes de `droite` et l'inverse, doublons compris. */
function ecartsEntre(gauche, droite) {
  const compte = new Map();
  for (const l of gauche) compte.set(l, (compte.get(l) ?? 0) + 1);
  for (const l of droite) compte.set(l, (compte.get(l) ?? 0) - 1);
  return [...compte.values()].reduce((n, v) => n + Math.abs(v), 0);
}

/**
 * @param {string} url
 * @returns {Promise<{ controles: number, perimes: number, ecarts: { procedure: string, profil: string, lignes: number }[] }>}
 *   `controles` : résultats encore servis et recalculés ; `perimes` : résultats que le moteur recalcule déjà de lui-même.
 */
export async function verifierResultats(url) {
  return avecClient(url, async (client) => {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    // Les résultats gardés, avec le jour de leur calcul et l'empreinte que les données d'aujourd'hui leur donneraient.
    const { rows } = await client.query(`
      SELECT e.procedure, e.user_id AS profil, substr(e.parametres, 6)::date::text AS jour,
             p."sqlResSelect" AS garde, p."sqlCalcSelect" AS calcul,
             e."empreinteResultat" = "M_FUNC_fingerprint"(e.parametres, "M_FUNC_table_fingerprint"(e.user_id, p."tablesVersionnees")) AS servi
      FROM "M_fingerprints" e
      JOIN "M_procedures" p ON p.nom = e.procedure
      WHERE e."empreinteResultat" IS NOT NULL AND p."tableResultat" IS NOT NULL AND e.parametres LIKE 'jour=%'
      ORDER BY e.procedure, e.user_id`);
    const servis = rows.filter((r) => r.servi);
    const ecarts = [];
    for (const r of servis) {
      const gardees = (await client.query(r.garde, [r.profil])).rows.map((l) => JSON.stringify(l));
      const calculees = (await client.query(r.calcul, [r.profil, r.jour])).rows.map((l) => JSON.stringify(l));
      const lignes = ecartsEntre(gardees, calculees);
      if (lignes) ecarts.push({ procedure: r.procedure, profil: r.profil, lignes });
    }
    await client.query('COMMIT');
    return { controles: servis.length, perimes: rows.length - servis.length, ecarts };
  });
}
