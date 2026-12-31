// Lot S3d — Catalogue déclaratif PARAM_diagnostics, cadre unique evaluerDiagnostic, 0 phrase enDur et activation
// 100 % PostgreSQL du contrôle OM PRJ-01 en vue globale multi-profils.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOGUE_DIAGNOSTICS,
  controlesClotureDuCatalogue,
  evaluerDiagnostic,
  lignesParamDiagnostics,
  regleDeDiagnostic,
  reglesDuDomaine,
} from '../../shared/produit/diagnostics.mjs';
import { SITUATIONS, situationsDeclarees, TEXTES_ORIGINE, texteDuSite } from '../../m_moteur/api/m_services/m_text/m_index.mjs';
import { weatherRule } from '../src/modules/mon-projet-de-vie/meteo.mjs';
import { camille, key, makeSocle, makeUser, operation, sqlEssai, TODAY } from './helpers.mjs';

test('PARAM_diagnostics · table PostgreSQL alignée avec shared/diagnostics.mjs, TEXTES_ORIGINE, PARAM_reglages et PARAM_formules', async (t) => {
  const { socle, pgUrl } = await makeSocle();
  t.after(() => socle.close());

  const rows = await sqlEssai(
    pgUrl,
    `SELECT cle, domaine, famille, titre, ou, priorite, ton, "cleTexte", cible, quand, formule, reglage, source, actif
     FROM \"M_diagnostics\" ORDER BY domaine, priorite`,
  );
  const attendues = [...lignesParamDiagnostics()].sort(
    (a, b) => a.domaine.localeCompare(b.domaine) || a.priorite - b.priorite,
  );
  assert.equal(rows.length, attendues.length, 'nombre exact de règles en base');
  assert.ok(rows.length >= 100, `attendu ≥ 100 règles de diagnostic, reçu ${rows.length}`);
  assert.deepEqual(rows, attendues);

  // Chaque cleTexte non nulle existe dans le catalogue RJSF TM.
  const clesTexte = new Set(TEXTES_ORIGINE.map((x) => x.cle));
  for (const r of rows) {
    if (r.cleTexte) assert.ok(clesTexte.has(r.cleTexte), `${r.cle} : cleTexte inconnue « ${r.cleTexte} »`);
  }

  // Chaque reglage référencé existe dans le registre des paramètres ; chaque formule existe dans PARAM_formules.
  const formulesDb = new Set((await sqlEssai(pgUrl, 'SELECT DISTINCT cle FROM \"M_formulas\"')).map((r) => r.cle));
  for (const r of rows) {
    if (r.reglage) assert.ok(socle.parameters.defs.has(r.reglage), `${r.cle} : reglage inconnu « ${r.reglage} »`);
    if (r.formule) assert.ok(formulesDb.has(r.formule), `${r.cle} : formule inconnue « ${r.formule} »`);
  }

  // Contraintes PostgreSQL natives : priorité > 0, unicité (domaine, priorite), domaine de ton fermé.
  await assert.rejects(
    () => sqlEssai(pgUrl, `INSERT INTO \"M_diagnostics\" (cle, domaine, famille, titre, ou, priorite, ton, quand, source)
      VALUES ('test.dup', 'sante.cycle', 'f', 't', 'o', 1, 'ok', 'q', 's')`),
    /unique|duplicate/i,
  );
  await assert.rejects(
    () => sqlEssai(pgUrl, `INSERT INTO \"M_diagnostics\" (cle, domaine, famille, titre, ou, priorite, ton, quand, source)
      VALUES ('test.ton', 'sante.cycle', 'f', 't', 'o', 999, 'invalide', 'q', 's')`),
    /check/i,
  );
});

test('RJSF TM · 0 phrase écrite en dur (enDur === 0) et accords grammaticaux sur toutes les anciennes phrases', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  await camille(socle);

  const declarees = situationsDeclarees((cle) => texteDuSite(cle));
  const totalEnDur = declarees.reduce((n, s) => n + s.enDur, 0);
  assert.equal(totalEnDur, 0, `enDur doit valoir 0, trouvé ${totalEnDur}`);
  assert.equal(SITUATIONS.length, CATALOGUE_DIAGNOSTICS.filter((d) => d.dansSituations).length);

  const pageRjsf = socle.modules.administration.rjsfTexte({});
  assert.equal(pageRjsf.situations.reduce((n, s) => n + s.enDur, 0), 0);

  // Accords grammaticaux vérifiés sur les nouvelles clés (zéro « (s) » / « (nt) »).
  assert.equal(texteDuSite('message.sante.indispensables.plafondDepasse', { nombre: 1 }), '1 poste indispensable au-delà de son plafond.');
  assert.equal(texteDuSite('message.sante.indispensables.plafondDepasse', { nombre: 3 }), '3 postes indispensables au-delà de leur plafond.');
  assert.equal(texteDuSite('message.sante.courantes.plafondDepassePeriode', { nombre: 1 }), '1 poste courant au-delà de son plafond sur cette période.');
  assert.equal(texteDuSite('meteo.echeances.retardEtSemaine', { nombre: 1, autres: 2 }), '1 règlement en retard, 2 autres d’ici 7 jours.');
  assert.equal(texteDuSite('meteo.echeances.semaine', { nombre: 1 }), '1 règlement attendu d’ici 7 jours.');
  assert.equal(texteDuSite('meteo.taches.semaine', { nombre: 1 }), '1 tâche arrive à échéance cette semaine.');
  assert.equal(texteDuSite('meteo.taches.semaine', { nombre: 4 }), '4 tâches arrivent à échéance cette semaine.');

  // Règle météo : tous les cas de seuil (1, 2, 3, 5) passent par RJSF TM sans texte en dur.
  assert.equal(weatherRule(1)[0].when, 'Un signal en alerte ou plus.');
  assert.equal(weatherRule(2)[1].when, 'Un signal en alerte.');
  assert.equal(weatherRule(3)[1].when, 'Un ou deux signaux en alerte.');
  assert.equal(weatherRule(5)[1].when, 'De un à quatre signaux en alerte.');
});

test('cadre unique evaluerDiagnostic · priorité du catalogue, évaluation paresseuse et contrôles de clôture', () => {
  // Même passées dans le désordre, les propositions sont évaluées selon la priorité de CATALOGUE_DIAGNOSTICS.
  let evalueePerdante = false;
  const res = evaluerDiagnostic('sante.projets', [
    { cle: 'sante.projets.ok', si: true, texte: () => { evalueePerdante = true; return 'ok'; } },
    { cle: 'sante.projets.deficit', si: true, texte: () => 'déficit' },
    { cle: 'sante.projets.decisions', si: true, texte: () => 'décisions' },
  ]);
  assert.equal(res.cle, 'sante.projets.decisions');
  assert.equal(res.ton, 'alert');
  assert.equal(res.priorite, 1);
  assert.equal(res.texte, 'décisions');
  assert.equal(evalueePerdante, false, 'la closure texte() des règles perdantes ne doit pas être évaluée');

  assert.throws(() => evaluerDiagnostic('domaine.inexistant', []), /domaine inconnu/);
  assert.throws(
    () => evaluerDiagnostic('sante.projets', [{ cle: 'sante.cycle.ok', si: true }]),
    /absente du domaine/,
  );

  assert.equal(regleDeDiagnostic('sante.cycle.aConfigurer').ton, 'unknown');
  assert.equal(reglesDuDomaine('cloture.controles').length, 6);
  const cloture = controlesClotureDuCatalogue();
  assert.deepEqual(Object.keys(cloture), ['points', 'integrity', 'result', 'centers', 'variances', 'late']);
  assert.equal(cloture.points.level, 'blocking');
  assert.equal(cloture.centers.level, 'warning');
  assert.equal(cloture.late.level, 'info');
});

test('OM PRJ-01 · exécuté 100 % depuis PostgreSQL en vue globale multi-profils (/api/om/checks) sans not-run', async (t) => {
  const { socle, reload } = await makeSocle();
  t.after(() => socle.close());

  const { ctx } = await camille(socle);
  await makeUser(socle, { label: 'Profil sans projet' });
  await operation(socle, ctx, { direction: 'income', amount: 3000, date: '2026-11-01' });

  const P = socle.modules['mon-projet-de-vie'].projects;
  const p = await P.createProject(ctx, { requestKey: key('prj'), title: 'Rénovation', amount: 1200 });
  const task = await P.createTask(ctx, { requestKey: key('tsk'), title: 'Matériaux', projectId: p.coreProjectId });
  await P.setTaskShare(ctx, p.budgetId, task.task.id, { amount: 500, expectedRevision: p.detail.budget.revision });

  // Rechargement à froid (simule un démarrage serveur où aucune vue utilisateur n'a encore ses lots en mémoire).
  const fresh = await reload();
  t.after(() => fresh.close());

  const checks = await fresh.store.within(
    null,
    () => fresh.inspector.checks(fresh.stateOf(null)),
    { screens: '/api/om/checks' },
  );
  const prj01 = checks.filter((c) => c.rule === 'PRJ-01');
  assert.equal(prj01.length, 1, 'PRJ-01 évalué pour le projet financé');
  assert.equal(prj01[0].execution, 'executed', 'PRJ-01 ne doit plus être not-run sur /api/om/checks');
  assert.equal(prj01[0].result, 'passed');
  assert.match(prj01[0].observed, /500 € sur 1200 €/);

  // Vérification que la vue globale conserve aussi PRJ-01 en cours de session quand un autre profil n'a pas de lots.
  await fresh.store.within(ctx.userId, () => {
    const userChecks = fresh.inspector.checks(fresh.stateOf(ctx)).filter((c) => c.rule === 'PRJ-01');
    assert.equal(userChecks[0].result, 'passed');
  }, { screens: '/api/om/checks' });
  assert.ok(TODAY);
});

test('Le moteur de diagnostic choisit seul la clé, le ton et les variables à interpoler', () => {
  const appels = [];
  const jamais = () => { throw new Error('Évaluation prématurée'); };
  const d = evaluerDiagnostic('controles.budget-de-vie', [
    { cle: 'controles.budget-de-vie.cycleEnCours', si: jamais, parametres: jamais },
    { cle: 'controles.budget-de-vie.cycleACloturer', si: true, parametres: () => ({ periodes: '2 périodes' }),
      ton: 'ok', cleTexte: 'faux', cible: 'faux', code: 'faux' },
  ], (cle, valeurs) => {
    appels.push([cle, valeurs]);
    return 'texte rendu';
  });
  assert.deepEqual(appels, [['message.controle.cycle.aCloturer', { periodes: '2 périodes' }]]);
  assert.equal(d.texte, 'texte rendu');
  assert.equal(d.code, 'cycle');
  assert.equal(d.ton, 'watch');
  assert.equal(d.cible, 'cloture');
  assert.equal(d.cleTexte, 'message.controle.cycle.aCloturer');
  const doublon = { cle: 'sante.projets.ok', si: true };
  assert.throws(() => evaluerDiagnostic('sante.projets', [doublon, doublon]), /dupliquée/);
});

test('Contrôles du budget de vie · les codes et niveaux historiques suivent la priorité de chaque groupe', async () => {
  const { lifeChecks } = await import('../src/modules/mon-projet-de-vie/projects.mjs');
  const controles = (fig, options) => lifeChecks({}, fig, options).map((x) => [x.code, x.level]);
  assert.deepEqual(controles({ regime: false }), [['cycle', 'warning']]);
  const fig = { regime: true, life: { children: [], fundedCount: 0, period: { label: 'Novembre' } }, sharesCents: 0 };
  assert.deepEqual(controles(fig), [['cycle', 'ok'], ['expected', 'ok'], ['shares', 'ok']]);
  assert.deepEqual(controles({ ...fig, deficit: true, life: { ...fig.life, expectedCents: -600 }, pendingRequestsCents: 500 },
    { toCloseCount: 2 }), [['cycle', 'warning'], ['expected', 'warning'], ['shares', 'ok'], ['requests', 'info']]);
});
