// Garde-fou de maintenabilité de la documentation SQL :
//   1. `docs/FORECAST-CHAMPS.csv` correspond octet pour octet au schéma installé par `base-de-donnees/` ;
//      s'il dérive après une évolution du schéma, lancer `npm run base:champs`.
//   2. `docs/FORECAST-CONTROLES.sql` s'exécute sans erreur contre le schéma courant (aucune vue ni colonne obsolète).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import {
  CHAMPS_CSV,
  ENTETE,
  celluleCsv,
  comparerChamps,
  executerCli,
  extraireChamps,
  formaterCsv,
  formaterTypeSql,
  resumerChamps,
} from '../../base-de-donnees/scripts/champs.mjs';

const CONTROLES_SQL = fileURLToPath(new URL('../../docs/FORECAST-CONTROLES.sql', import.meta.url));

test('champs-base : formatage CSV, types SQL et comparaison d’écarts', () => {
  assert.equal(celluleCsv(null), '');
  assert.equal(celluleCsv('text'), 'text');
  assert.equal(celluleCsv('numeric(12,3)'), '"numeric(12,3)"');
  assert.equal(celluleCsv('a"b'), '"a""b"');

  assert.equal(formaterTypeSql('timestamp with time zone'), 'timestamptz');
  assert.equal(formaterTypeSql('timestamp without time zone'), 'timestamp');
  assert.equal(formaterTypeSql('character varying'), 'varchar');
  assert.equal(formaterTypeSql('text[]'), 'text[]');

  const csv = formaterCsv([
    { objet: 'M_envelopes', categorie: 'collection', nature: 'BASE TABLE', position: 1, champ: 'id', type_sql: 'text', cle_stockage: '' },
    { objet: 'PARAM_lancements', categorie: 'technique', nature: 'BASE TABLE', position: 1, champ: 'dureeMs', type_sql: 'numeric(12,3)', cle_stockage: '' },
  ]);
  assert.equal(csv, `${ENTETE}\nM_envelopes,collection,BASE TABLE,1,id,text,\nPARAM_lancements,technique,BASE TABLE,1,dureeMs,"numeric(12,3)",\n`);
  assert.deepEqual(resumerChamps([
    { objet: 'M_envelopes', categorie: 'collection' },
    { objet: 'M_envelopes', categorie: 'collection' },
    { objet: 'M_VIEW_calendar', categorie: 'vue' },
  ]), { objets: 2, champs: 3, parCategorie: { collection: 1, vue: 1 } });

  assert.deepEqual(comparerChamps(csv, csv), []);
  assert.match(comparerChamps(csv, '')[0], /absent/);
  assert.ok(comparerChamps(csv, 'autre_entete\n').some((e) => e.includes('en-tête')));
  assert.ok(comparerChamps(csv, `${ENTETE}\nOLD_table,collection,BASE TABLE,1,id,text,\n`).some((e) => e.includes('+ objet M_envelopes')));
  assert.ok(comparerChamps(csv, `${ENTETE}\nOLD_table,collection,BASE TABLE,1,id,text,\n`).some((e) => e.includes('− objet OLD_table')));
  assert.ok(comparerChamps(csv, `${ENTETE}\nM_envelopes,collection,BASE TABLE,1,id,bigint,\nPARAM_lancements,technique,BASE TABLE,1,dureeMs,"numeric(12,3)",\n`).some((e) => e.includes('~ objet M_envelopes')));
  // Même ensemble de lignes mais ordre différent : détecté aussi
  const permute = `${ENTETE}\nPARAM_lancements,technique,BASE TABLE,1,dureeMs,"numeric(12,3)",\nM_envelopes,collection,BASE TABLE,1,id,text,\n`;
  assert.deepEqual(comparerChamps(csv, permute), ['ordre ou formatage des lignes différent']);
});

test('champs-base : docs/FORECAST-CHAMPS.csv et docs/FORECAST-CONTROLES.sql sont alignés avec le schéma installé', async () => {
  const essai = await ouvrirBaseEssai();
  const dir = mkdtempSync(join(tmpdir(), 'champs-base-'));
  try {
    // 1. Dictionnaire docs/FORECAST-CHAMPS.csv : exact match + invariants de catégorisation
    const { lignes, csv, resume } = await extraireChamps({ url: essai.url });
    assert.equal(resume.parCategorie.autre ?? 0, 0, 'Toute relation installée doit appartenir à une catégorie connue');
    const objets = new Set(lignes.map((l) => l.objet));
    for (const attendu of ['M_envelopes', 'M_envelope_requests', 'M_envelope_overruns', 'M_envelope_returns', 'M_budget_caps', 'M_snapshots', 'M_snapshot_items', 'M_closing_decisions', 'M_closures', 'M_cycles', 'M_cycle_links']) {
      assert.ok(objets.has(attendu), `Table attendue absente du dictionnaire : ${attendu}`);
    }
    for (const obsolete of ['MP_project_overruns', 'MP_task_budget_requests', 'SY_essai_dossiers']) {
      assert.ok(!objets.has(obsolete), `Table obsolète encore présente dans le dictionnaire : ${obsolete}`);
    }

    const verif = await executerCli(['--verifier', '--url', essai.url], { sortie: CHAMPS_CSV });
    assert.equal(verif.ok, true, verif.message);

    // 2. CLI génération + détection de dérive sur un fichier temporaire
    const copie = join(dir, 'FORECAST-CHAMPS.csv');
    const gen = await executerCli(['--url', essai.url], { sortie: copie });
    assert.equal(gen.ok, true);
    assert.equal(readFileSync(copie, 'utf8'), csv);
    writeFileSync(copie, csv.replace('M_envelopes', 'FN_obsolete'), 'utf8');
    const derive = await executerCli(['--verifier', '--url', essai.url], { sortie: copie });
    assert.equal(derive.ok, false);
    assert.match(derive.message, /npm run base:champs/);

    // 3. Rejet d'une base vide (non installée)
    const vide = await ouvrirBaseEssai({ installer: false });
    try {
      await assert.rejects(() => extraireChamps({ url: vide.url }), /Base non installée/);
    } finally {
      await vide.supprimer();
    }

    // 4. Contrôles SQL (docs/FORECAST-CONTROLES.sql) : chaque requête est valide sur le schéma courant
    const client = new pg.Client({ connectionString: essai.url });
    await client.connect();
    try {
      const texteSql = readFileSync(CONTROLES_SQL, 'utf8');
      const blocs = texteSql
        .split(/;\s*(?:\n|$)/)
        .map((b) => b.trim())
        .filter((b) => b && !b.split('\n').every((l) => !l.trim() || l.trim().startsWith('--')));
      assert.ok(blocs.length >= 7, `Attendu au moins 7 requêtes dans docs/FORECAST-CONTROLES.sql (trouvé ${blocs.length})`);
      const resultats = [];
      for (const bloc of blocs) {
        const res = await client.query(bloc.replace(/:profil\b/g, "'usr_essai'").replace(/:jour\b/g, "'2026-12-23'"));
        resultats.push(res);
      }
      const garanties = resultats.find((r) => r.fields.some((f) => f.name === 'garantie'));
      assert.ok(garanties && garanties.rowCount > 0, 'La requête M_VIEW_guarantees doit remonter les garanties installées');
      assert.equal(garanties.rows.filter((r) => !r.validee).length, 0);
      const vuesDict = resultats.find((r) => r.fields.some((f) => f.name === 'table_name'));
      const vuesTrouvees = new Set(vuesDict.rows.map((r) => r.table_name));
      assert.equal(vuesTrouvees.size, resume.parCategorie.vue, 'Le dictionnaire des vues de FORECAST-CONTROLES.sql doit couvrir toutes les vues installées');
    } finally {
      await client.end();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
    await essai.supprimer();
  }
});
