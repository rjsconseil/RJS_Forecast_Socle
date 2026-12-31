// Noms du moteur en anglais : aucune base neuve ne porte d'ancien nom français, et une base aux anciens noms se reprend
// sans perte. La correspondance est celle de docs/socle/MOTEUR-NOMS-ANGLAIS.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { verifier } from '../../base-de-donnees/scripts/verifier.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { camille, sqlEssai } from './helpers.mjs';

const page = readFileSync(new URL('../../docs/socle/MOTEUR-NOMS-ANGLAIS.md', import.meta.url), 'utf8');
const NOMS = new Map([...page.matchAll(/^\| `(\w+)` \| `(\w+)` \|$/gm)].map((m) => [m[1], m[2]]));
const TABLES = ['M_objet_meta', 'M_materialisation_exclusions', 'M_entites', 'M_colonnes', 'M_objets_sql', 'M_lectures', 'M_formules',
  'M_reglages', 'M_etats', 'M_listes', 'M_traitements', 'M_limites', 'M_empreintes', 'M_lancements'];

test('Une base neuve ne porte aucun ancien nom français du moteur', async (t) => {
  const base = await ouvrirBaseEssai({ frais: true });
  t.after(() => base.supprimer());
  assert.ok(NOMS.size > 300, `${NOMS.size} noms lus`);
  const presents = (await sqlEssai(base.url, `SELECT relname AS nom FROM pg_class WHERE relnamespace = quote_ident(current_schema())::regnamespace
    UNION SELECT proname FROM pg_proc WHERE pronamespace = quote_ident(current_schema())::regnamespace`)).map((r) => r.nom);
  assert.deepEqual(presents.filter((nom) => NOMS.has(nom) && NOMS.get(nom) !== nom), []);
  // Le graphe des lectures reconnaît les fonctions par leur nom : un réglage ou une formule lus périment les résultats gardés.
  const [{ reglages, formules }] = await sqlEssai(base.url, `SELECT count(*) FILTER (WHERE cardinality("reglagesLus") > 0 AND 'M_settings' = ANY("tablesVersionnees"))::int AS reglages,
      count(*) FILTER (WHERE cardinality("formulesLues") > 0 AND 'M_formulas' = ANY("tablesVersionnees"))::int AS formules FROM "M_procedures"`);
  assert.ok(reglages >= 27, `${reglages} procédures suivent un réglage`);
  assert.ok(formules >= 27, `${formules} procédures suivent une formule`);
});

test('Une base aux anciens noms se vérifie encore, puis se reprend sans perte', async (t) => {
  const ancienne = await ouvrirBaseEssai({ frais: true });
  t.after(() => ancienne.supprimer());
  const socle = await createSocle({ pgUrl: ancienne.url, modules: SOCLE_MODULES });
  await camille(socle);
  await socle.close();
  await sqlEssai(ancienne.url, `INSERT INTO "M_materialization_exclusions" (procedure, raison) VALUES ('PROC_MB_parts', 'essai')`);
  const metas = await sqlEssai(ancienne.url, 'SELECT table_name, object_id, provenance, null_fields FROM "M_object_meta" ORDER BY 1, 2');
  assert.ok(metas.length > 0);
  await sqlEssai(ancienne.url, [
    ...TABLES.map((nom) => `ALTER TABLE "${NOMS.get(nom)}" RENAME TO "${nom}"`),
    'ALTER VIEW "M_VIEW_guarantees" RENAME TO "M_VIEW_garanties"', 'ALTER VIEW "M_VIEW_orphans" RENAME TO "M_VIEW_orphelins"',
  ].join(';'));

  const avant = await verifier(ancienne.url);
  assert.equal(avant.installee, true);
  assert.equal(avant.aJour, false);

  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(() => neuve.supprimer());
  const { recharge } = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.deepEqual(recharge.tablesRenommees, { M_objet_meta: 'M_object_meta', M_materialisation_exclusions: 'M_materialization_exclusions' });
  assert.deepEqual(await sqlEssai(neuve.url, 'SELECT table_name, object_id, provenance, null_fields FROM "M_object_meta" ORDER BY 1, 2'), metas);
  assert.deepEqual(await sqlEssai(neuve.url, 'SELECT procedure, raison FROM "M_materialization_exclusions"'), [{ procedure: 'PROC_MB_parts', raison: 'essai' }]);
});
