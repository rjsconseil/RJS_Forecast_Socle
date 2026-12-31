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
 * @param {{ dureeMaxMs?: number | null }} [options] au-delà, le contrôle s'arrête et compte ce qu'il n'a pas vu
 * @returns {Promise<{ controles: number, perimes: number, nonControles: number, ecarts: { procedure: string, profil: string, lignes: number }[] }>}
 *   `controles` : résultats encore servis et recalculés ; `perimes` : résultats que le moteur recalcule déjà de lui-même.
 */
export async function verifierResultats(url, { dureeMaxMs = null } = {}) {
  const fin = dureeMaxMs === null ? Infinity : Date.now() + dureeMaxMs;
  return avecClient(url, async (client) => {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    // Les deux requêtes de chaque procédure : relire son résultat gardé, et refaire son calcul.
    const { rows: procedures } = await client.query('SELECT p.nom, p."sqlResSelect" AS garde, p."sqlCalcSelect" AS calcul FROM "M_procedures" p WHERE p."tableResultat" IS NOT NULL');
    const requetes = new Map(procedures.map((p) => [p.nom, p]));
    // Les résultats gardés, avec le jour de leur calcul et l'empreinte que les données d'aujourd'hui leur donneraient.
    // Du plus récent au plus ancien, par paquets : une base de plusieurs millions de profils tient en mémoire.
    const depuis = `
      FROM "M_fingerprints" e
      JOIN "M_procedures" p ON p.nom = e.procedure
      WHERE e."empreinteResultat" IS NOT NULL AND p."tableResultat" IS NOT NULL AND e.parametres LIKE 'jour=%'`;
    const { rows: [{ total }] } = await client.query(`SELECT count(*)::bigint AS total ${depuis}`);
    await client.query(`DECLARE resultats_gardes NO SCROLL CURSOR FOR
      SELECT e.procedure, e.user_id AS profil, substr(e.parametres, 6)::date::text AS jour,
             e."empreinteResultat" = "M_FUNC_fingerprint"(e.parametres, "M_FUNC_table_fingerprint"(e.user_id, p."tablesVersionnees")) AS servi
      ${depuis}
      ORDER BY e."resultatLe" DESC NULLS LAST, e.procedure, e.user_id`);
    const ecarts = [];
    let [controles, perimes] = [0, 0];
    for (let fini = false; !fini && Date.now() < fin;) {
      const { rows } = await client.query('FETCH 500 FROM resultats_gardes');
      fini = rows.length < 500;
      for (const r of rows) {
        if (Date.now() >= fin) break;
        if (!r.servi) { perimes += 1; continue; }
        const { garde, calcul } = requetes.get(r.procedure);
        const gardees = (await client.query(garde, [r.profil])).rows.map((l) => JSON.stringify(l));
        const calculees = (await client.query(calcul, [r.profil, r.jour])).rows.map((l) => JSON.stringify(l));
        controles += 1;
        const lignes = ecartsEntre(gardees, calculees);
        if (lignes) ecarts.push({ procedure: r.procedure, profil: r.profil, lignes });
      }
    }
    await client.query('COMMIT');
    return { controles, perimes, nonControles: Number(total) - controles - perimes, ecarts };
  });
}
