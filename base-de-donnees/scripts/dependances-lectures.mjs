// Inventaire reproductible des lectures du socle. Ne copie ni SQL ni données, uniquement le graphe de dépendances.
// node base-de-donnees/scripts/dependances-lectures.mjs [--maj] sur une base d'essai dédiée.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { ouvrirBaseEssai } from '../installation/base-essai.mjs';

const fichier = new URL('../../shared/dependances-lectures.json', import.meta.url);

export async function dependancesLectures(client) {
  const { rows } = await client.query(`
    SELECT l.nom, l.procedure, CASE WHEN l.procedure IS NULL THEN g.tables_lues ELSE p."tablesLues" END AS "tablesLues",
           CASE WHEN l.procedure IS NULL THEN g.formules_lues ELSE p."formulesLues" END AS "formulesLues",
           CASE WHEN l.procedure IS NULL THEN g.reglages_lus ELSE p."reglagesLus" END AS "reglagesLus"
    FROM "PARAM_lectures" l
    LEFT JOIN "PARAM_procedures" p ON p.nom = l.procedure
    LEFT JOIN LATERAL outils."FUNC_graphe_sql"(l.texte) g ON l.procedure IS NULL
    ORDER BY l.nom COLLATE "C"
  `);
  if (!rows.length) throw new Error('Aucune lecture nommée installée');
  return Object.fromEntries(rows.map(({ nom, procedure, tablesLues, formulesLues, reglagesLus }) => {
    if (!tablesLues?.length) throw new Error('Lecture sans dépendances identifiées : ' + nom);
    return [nom, { procedure, tablesLues: tablesLues.sort(), formulesLues: formulesLues.sort(), reglagesLus: reglagesLus.sort() }];
  }));
}

async function generer() {
  const essai = await ouvrirBaseEssai({ frais: true });
  const client = new pg.Client({ connectionString: essai.url });
  try {
    await client.connect();
    const graphe = await dependancesLectures(client);
    const contenu = JSON.stringify(graphe, null, 2) + '\n';
    if (process.argv.includes('--maj')) writeFileSync(fichier, contenu);
    else if (contenu !== readFileSync(fichier, 'utf8')) throw new Error('Graphe périmé, relancer avec --maj');
    console.log(Object.keys(graphe).length + ' lectures nommées alignées sur la base.');
  } finally {
    await client.end();
    await essai.supprimer();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await generer();
