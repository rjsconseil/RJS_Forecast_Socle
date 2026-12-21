// Formules de Réglages en base : le catalogue PARAM_formules (traductions SQL) est tenu par le site — origines à
// l'ouverture, formule réglée dans la transaction qui l'enregistre — et outils."FUNC_calcul" applique la formule en
// vigueur avec le même résultat que calcul() en JavaScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, makeUser, sqlEssai, vue } from './helpers.mjs';
import { calcul, calculsDeclares } from '../src/socle/calc/catalogue/index.mjs';

const enBase = async (pgUrl, cle, valeurs) => {
  const noms = Object.keys(valeurs);
  const [r] = await sqlEssai(pgUrl, 'SELECT outils."FUNC_calcul"($1::text, $2::text[], $3::numeric[])::text AS v',
    [cle, noms, noms.map((n) => valeurs[n])]);
  return r.v === null ? null : Number(r.v);
};

test('formules en base : origines à l’installation (calculs + métriques), formule réglée enregistrée avec sa traduction, même résultat', async () => {
  const { socle, pgUrl } = await makeSocle();
  try {
    const origines = await sqlEssai(pgUrl, 'SELECT cle, formule, sorte FROM "PARAM_formules" WHERE origine');
    const originesCalculs = origines.filter((o) => o.sorte !== 'metrique');
    const originesMetriques = origines.filter((o) => o.sorte === 'metrique');
    assert.equal(originesCalculs.length, calculsDeclares().length);
    assert.equal(originesMetriques.length, socle.metrics.metrics.size);
    assert.equal(origines.length, calculsDeclares().length + socle.metrics.metrics.size);
    for (const o of originesCalculs) assert.equal(o.formule, calculsDeclares().find((d) => d.key === o.cle).formule);
    for (const o of originesMetriques) assert.equal(o.formule, socle.metrics.metrics.get(o.cle).formula);

    // Chaque calcul à formule, sur ses valeurs d'exemple (en centimes) : même résultat arrondi qu'en JavaScript.
    for (const d of calculsDeclares().filter((x) => x.sorte === 'formule')) {
      const valeurs = Object.fromEntries(Object.entries(d.entrees).map(([n, e]) => [n, e.exemple === undefined || e.exemple === null ? null : (e.unite ?? d.unite) === 'EUR' ? e.exemple * 100 : e.exemple]));
      // Sans arrondi (taux, indices), la base calcule en numeric exact et le JavaScript en double : écart < 1e-12.
      const [sql, js] = [await enBase(pgUrl, d.key, valeurs), calcul(d.key, valeurs)];
      if (sql === null || js === null) assert.equal(sql, js, d.key);
      else assert.ok(Math.abs(sql - js) <= 1e-12 * Math.max(1, Math.abs(js)), `${d.key} : SQL ${sql}, JS ${js}`);
    }

    const admin = socle.modules.administration;
    const valeurs = { plafond: 100000, paye: 30000, aPayer: 20000 };
    await admin.setParameter('calcul.budget.marge', { value: 'plafond - paye', expectedRevision: 0 });
    const [reglee] = await sqlEssai(pgUrl, 'SELECT origine, "sql" FROM "PARAM_formules" WHERE cle = $1 AND formule = $2', ['budget.marge', 'plafond - paye']);
    assert.equal(reglee.origine, false);
    assert.equal(await enBase(pgUrl, 'budget.marge', valeurs), 70000);
    // Le JavaScript lit la formule en vigueur dans le contexte du socle, après lecture de l'état.
    const enJs = async (v) => { await vue(socle); return socle.withRuntime(() => calcul('budget.marge', v)); };
    assert.equal(await enJs(valeurs), 70000);

    await admin.resetParameter('calcul.budget.marge', { expectedRevision: 1 });
    assert.equal(await enBase(pgUrl, 'budget.marge', valeurs), 50000);
    assert.equal(await enJs(valeurs), 50000);

    // Valeur absente : inconnue, comme en JavaScript.
    assert.equal(await enBase(pgUrl, 'budget.marge', { plafond: 1 }), null);
    assert.equal(await enJs({ plafond: 1 }), null);
  } finally {
    await socle.close();
  }
});

test('réglages lus en base : origine, valeur du site, valeur du profil, types forcés', async () => {
  const { socle, pgUrl } = await makeSocle();
  try {
    const lire = async (sql, params) => (await sqlEssai(pgUrl, `SELECT ${sql} AS v`, params))[0].v;
    // Origine du code (écrite à l'ouverture), type forcé.
    assert.equal(await lire('outils."FUNC_reglage_entier"($1::text)', ['seuil.horizon.engage']), 365);
    assert.equal(await lire('outils."FUNC_reglage_booleen"($1::text)', ['bpm.verrouCycleSuivant']), false);
    assert.equal(await lire('outils."FUNC_reglage_texte"($1::text)', ['inconnu.du.site']), null);

    const admin = socle.modules.administration;
    await admin.setParameter('seuil.horizon.engage', { value: 400, expectedRevision: 0 });
    assert.equal(await lire('outils."FUNC_reglage_nombre"($1::text)', ['seuil.horizon.engage']), '400');

    // Préférence d'un profil (portée profil) : la sienne d'abord, sinon celle du site.
    const cle = 'format.pourcentage.decimales';
    const site = await lire('outils."FUNC_reglage_entier"($1::text)', [cle]);
    const { ctx } = await makeUser(socle);
    await admin.setPreference(ctx, cle, { value: site === 2 ? 0 : 2, expectedRevision: 0 });
    assert.equal(await lire('outils."FUNC_reglage_entier"($1::text, $2::text)', [cle, ctx.userId]), site === 2 ? 0 : 2);
    assert.equal(await lire('outils."FUNC_reglage_entier"($1::text, $2::text)', [cle, 'usr_autre']), site);
  } finally {
    await socle.close();
  }
});

test('Diagnostics de budget et patrimoine · les formules en vigueur pilotent la décision et les montants', async () => {
  const { calculDiagnostic } = await import('../src/modules/bpm/diagnostic.mjs');
  const { manqueSurLeBudgetInitial } = await import('../src/modules/bpm/life-helpers.mjs');
  const { socle, pgUrl } = await makeSocle();
  try {
    assert.equal(manqueSurLeBudgetInitial(-1000, null), null);
    assert.equal(manqueSurLeBudgetInitial(-1001, null), 1001);
    assert.equal(manqueSurLeBudgetInitial(-4000, 200000), null);
    assert.equal(manqueSurLeBudgetInitial(-4001, 200000), 4001);
    assert.equal(calculDiagnostic('meteo.patrimoine.capReste', { stock: 60000, objectif: 55000 }), 0);
    const valeurs = { stock: 10000, aRecevoir: 800, aRegler: 300 };
    assert.equal(calculDiagnostic('meteo.patrimoine.mouvements', valeurs), 10500);
    assert.equal(calculDiagnostic('meteo.patrimoine.mouvements', { ...valeurs, stock: null }), null);
    await socle.modules.administration.setParameter('calcul.patrimoine.apresAnnonces', { value: 'stock - aRegler', expectedRevision: 0 });
    await vue(socle);
    assert.equal(socle.withRuntime(() => calculDiagnostic('meteo.patrimoine.mouvements', valeurs)), 9700);
    assert.equal(await enBase(pgUrl, 'patrimoine.apresAnnonces', valeurs), 9700);
  } finally {
    await socle.close();
  }
});
