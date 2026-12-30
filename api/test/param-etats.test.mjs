import assert from 'node:assert/strict';
import test from 'node:test';
import { FICHIERS, filtresEtat } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import {
  CATALOGUE_ETATS, CATALOGUE_TRANSITIONS, estDansGroupe, indexerTransitions, lignesParamEtats, lignesParamTransitions,
  transitionPermise, valeursDeGroupe,
} from '../../shared/produit/etats.mjs';
import { LISTES_SYSTEME } from '../../m_moteur/api/m_settings/m_system_lists.mjs';
import { key, makeSocle, makeUser, rejects, sqlEssai } from './helpers.mjs';

test('PARAM_etats & PARAM_transitions · source unique alignée sur CHECK, filtres IMMUTABLE, transitions SQL et listes système', async () => {
  const { pgUrl } = await makeSocle();

  // 1. Exhaustivité du peuplement PostgreSQL
  const etatsDb = await sqlEssai(pgUrl, `SELECT entite, "table", champ, code, "cleListe", libelle, groupes, ordre, initial, terminal FROM \"M_states\" ORDER BY "table", champ, ordre`);
  const transDb = await sqlEssai(pgUrl, `SELECT "table", champ, depuis, vers, condition FROM \"M_transitions\" ORDER BY "table", champ, depuis, vers`);
  assert.equal(etatsDb.length, lignesParamEtats().length);
  assert.equal(transDb.length, lignesParamTransitions().length);

  // 2. Alignement strict avec toutes les contraintes CHECK `*_liste` de la base
  const garanties = await sqlEssai(pgUrl, `SELECT "table", garantie, regle, validee FROM "M_VIEW_guarantees" WHERE garantie LIKE '%\\_liste'`);
  const parTableChamp = new Map();
  for (const e of etatsDb) {
    const k = `${e.table}.${e.champ}`;
    if (!parTableChamp.has(k)) parTableChamp.set(k, []);
    parTableChamp.get(k).push(e.code);
  }
  assert.ok(garanties.length >= 25, `garanties *_liste attendues >= 25, lu ${garanties.length}`);
  for (const g of garanties) {
    assert.equal(g.validee, true, `garantie non validée : ${g.garantie}`);
    const prefix = `g_${g.table}_`;
    const champ = g.garantie.slice(prefix.length, -'_liste'.length);
    const attendus = parTableChamp.get(`${g.table}.${champ}`);
    assert.ok(attendus?.length, `contrainte CHECK ${g.garantie} absente de PARAM_etats`);
    for (const code of attendus) {
      assert.ok(g.regle.includes(`'${code}'`), `contrainte ${g.garantie} ne contient pas '${code}'`);
    }
  }

  // 3. Table de vérité de chaque filtre compilé, y compris les codes absents et inconnus.
  const filtres = FICHIERS.flatMap(filtresEtat);
  assert.ok(filtres.length >= 14);
  for (const { nom: fn, table, champ, groupe } of filtres) {
    const codes = [...(parTableChamp.get(`${table}.${champ}`) ?? []), 'inconnu_s3c', null];
    for (const code of codes) {
      const [{ imm, dyn }] = await sqlEssai(
        pgUrl,
        `SELECT "${fn}"($1::text) AS imm, "M_FUNC_state_in_group"($2, $3, $1::text, $4) AS dyn`,
        [code, table, champ, groupe],
      );
      assert.equal(imm, dyn, `divergence ${fn}(${code}) vs PARAM_etats ${table}.${champ}.${groupe}`);
      assert.equal(imm, estDansGroupe(table, champ, code, groupe), `divergence JS estDansGroupe(${table}.${champ}, ${code}, ${groupe})`);
    }
    assert.ok(valeursDeGroupe(table, champ, groupe).length >= 1);
  }

  // 4. Concordance exacte `outils.FUNC_transition_permise` ↔ JS `transitionPermise` sur tous les couples d'états
  for (const tc of parTableChamp.keys()) {
    const [table, champ] = tc.split('.');
    const codes = parTableChamp.get(tc);
    for (const depuis of codes) {
      for (const vers of codes) {
        const [{ ok }] = await sqlEssai(
          pgUrl,
          `SELECT "M_FUNC_transition_allowed"($1, $2, $3, $4) AS ok`,
          [table, champ, depuis, vers],
        );
        assert.equal(ok, transitionPermise(table, champ, depuis, vers), `transition ${tc} ${depuis} → ${vers}`);
      }
    }
  }

  // 5. Alignement 1-à-1 avec LISTES_SYSTEME pour chaque liste liée
  for (const def of CATALOGUE_ETATS.filter((e) => e.listeSysteme)) {
    const sys = LISTES_SYSTEME.find((l) => l.key === def.listeSysteme);
    assert.ok(sys, `liste système manquante : ${def.listeSysteme}`);
    assert.deepEqual(
      sys.valeurs.map((x) => [x.cle, x.libelle]),
      def.valeurs.map((x) => [x.code, x.libelle]),
    );
  }
});

test('PARAM_transitions · Object Management refuse mécaniquement toute transition d’état interdite', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await makeUser(socle, { label: 'Test Transitions', openingStock: 5000, anchorDay: 1, cycleStartDate: '2026-10-01' });

  // Créer une enveloppe FN_ puis la clôturer (`active → closed` : terminal)
  const created = await socle.modules.financement.createEnvelope(ctx, {
    requestKey: key('env-trans'),
    targetType: 'coreProject',
    amount: 500,
    allocationDate: '2026-11-01',
    fundingSource: 'cycle',
  });
  const envId = created.envelope.id;
  await socle.modules.financement.closeEnvelope(ctx, envId, { requestKey: key('env-close'), expectedRevision: created.envelope.revision });

  // Tentative de contourner vers 'active' par une mise à jour directe OM (`closed → active` interdite dans PARAM_transitions)
  await rejects(
    socle.om.command('testIllegalTransition', ctx, { requestKey: key('illegal-tr') }, (tx) => {
      const env = socle.om.owned(tx.draft, 'envelope', envId, tx.userId);
      socle.om.update(tx, env, { status: 'active' });
      return {};
    }),
    'FORBIDDEN_BY_RULE',
  );
});

test('Une machine à états incohérente est rejetée avant toute installation', () => {
  const verifier = (transitions) => indexerTransitions(CATALOGUE_ETATS, transitions);
  const origine = CATALOGUE_TRANSITIONS[0];
  assert.throws(() => verifier([...CATALOGUE_TRANSITIONS, origine]), /redondante/);
  assert.throws(() => verifier([{ ...origine, vers: 'hors-catalogue' }]), /état inconnu/);
  assert.throws(() => verifier([{ table: 'M_envelopes', champ: 'status', depuis: 'closed', vers: 'active' }]), /terminal/);
  assert.throws(() => verifier(CATALOGUE_TRANSITIONS.filter((t) => t.table !== 'MP_tasks' || t.vers !== 'doing')), /inaccessible/);
  assert.throws(() => verifier(CATALOGUE_TRANSITIONS.filter((t) => t.table !== 'MP_tasks' || t.depuis !== 'doing')), /sans issue/);
});
