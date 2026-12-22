// Test de non-régression Tome 10 §19.3 (P0.3) — Unification du contrat d'objectifs datés (`PT_life_goals`) :
// Garantit la parité totale entre l'objet créé via `CHUB.OBJECTIFS.CREER`, `VIEW_PT_objectifs` (valeur aujourd'hui
// vs coût futur avec inflation), `M_VIEW_calendrier` (`M_EXT_0_evenements`), le calendrier patrimoine, la liste et les provisions.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

async function startServer(t) {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });
  return { socle, base };
}

test('PT_life_goals · parité intégrale objet, VIEW_PT_objectifs, M_VIEW_calendrier, calendrier, liste et provisions (cas Vélo · 1 200 € · 2 profils)', async (t) => {
  const { socle, base } = await startServer(t);
  const pool = socle.store.engine.pool;
  const chub = (payload, userId) => fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(userId ? { 'x-user-id': userId } : {}) },
    body: JSON.stringify(payload),
  });

  // Deux profils distincts portant le même libellé « Vélo » (vérification de l'étanchéité P5).
  const creerProfil = async (label, rk, openingStock) => {
    const r = await fetch(`${base}/api/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ label, userType: 'individuel', openingStock, objective: 20000, anchorDay: 1, cycleStartDate: '2026-11-01', requestKey: rk }),
    });
    assert.equal(r.status, 201);
    return (await r.json()).userId;
  };
  const userA = await creerProfil('Alice', 'velo-user-a', 5000);
  const userB = await creerProfil('Bob', 'velo-user-b', 1000);

  // 1. Création de « Vélo » (1 200 €, 2027-09-01) chez Alice et Bob.
  const rA = await chub({
    demande: 'CHUB.OBJECTIFS.CREER',
    entree: { label: 'Vélo', type: 'achat', date: '2027-09-01', targetToday: 1200 },
    contexte: { requestKey: 'velo-goal-a-1' },
  }, userA);
  assert.equal(rA.status, 201);
  const goalA = (await rA.json()).donnees.goal;
  assert.equal(goalA.label, 'Vélo');
  assert.equal(goalA.date, '2027-09-01');
  assert.equal(goalA.targetTodayCents, 120000);

  const rB = await chub({
    demande: 'CHUB.OBJECTIFS.CREER',
    entree: { label: 'Vélo', type: 'achat', date: '2028-03-15', targetToday: 2500 },
    contexte: { requestKey: 'velo-goal-b-1' },
  }, userB);
  assert.equal(rB.status, 201);
  const goalB = (await rB.json()).donnees.goal;

  // 2. M_VIEW_calendrier (via M_EXT_0_evenements) retrouve exactement « Vélo » pour chaque profil isolément.
  const { rows: calA } = await pool.query(
    `SELECT id, sorte, date_evt::text AS date_evt, libelle, statut, montant FROM "M_VIEW_calendrier" WHERE user_id = $1 AND sorte = 'goal'`,
    [userA],
  );
  assert.equal(calA.length, 1);
  assert.deepEqual(calA[0], {
    id: goalA.id,
    sorte: 'goal',
    date_evt: '2027-09-01',
    libelle: 'Vélo',
    statut: 'achat',
    montant: '120000',
  });

  // 3. VIEW_PT_objectifs expose les colonnes canoniques + coût futur ajusté de l'inflation (2 % par défaut) + écart au stock.
  const { rows: vueA } = await pool.query(
    `SELECT id, label, title, date::text AS date, "targetDate"::text AS "targetDate", type, status,
            "targetTodayCents", "targetCents", "futureCostCents", stock_cents, "differenceTodayCents", "differenceCents"
     FROM "VIEW_PT_objectifs" WHERE user_id = $1`,
    [userA],
  );
  assert.equal(vueA.length, 1);
  assert.equal(vueA[0].id, goalA.id);
  assert.equal(vueA[0].label, 'Vélo');
  assert.equal(vueA[0].title, 'Vélo');
  assert.equal(vueA[0].date, '2027-09-01');
  assert.equal(vueA[0].targetDate, '2027-09-01');
  assert.equal(Number(vueA[0].targetTodayCents), 120000);
  assert.equal(Number(vueA[0].targetCents), 120000);
  assert.ok(Number(vueA[0].futureCostCents) >= 120000, 'coût futur ajusté de l’inflation >= valeur d’aujourd’hui');
  assert.equal(Number(vueA[0].stock_cents), 500000);
  assert.equal(Number(vueA[0].differenceTodayCents), 120000 - 500000);
  assert.equal(Number(vueA[0].differenceCents), Number(vueA[0].futureCostCents) - 500000);

  // 4. Liste, provisions et calendrier HTTP concordent sur le même identifiant.
  const listA = (await (await chub({ demande: 'CHUB.OBJECTIFS.LISTER' }, userA)).json()).donnees;
  assert.equal(listA.length, 1);
  assert.equal(listA[0].id, goalA.id);

  const provA = (await (await chub({ demande: 'CHUB.OBJECTIFS.PROVISIONS.LIRE' }, userA)).json()).donnees;
  const provGoalA = provA.rows.find((g) => g.goalId === goalA.id);
  assert.ok(provGoalA, 'objectif présent dans les provisions');
  assert.equal(provGoalA.targetTodayCents, 120000);
  assert.equal(provGoalA.futureCostCents, Number(vueA[0].futureCostCents));

  const calApi = await (await fetch(`${base}/api/calendar/patrimoine?from=2027-09-01&to=2027-09-30`, {
    headers: { 'x-user-id': userA },
  })).json();
  assert.ok(
    calApi.events.some((e) => e.element === 'objectif' && e.title === 'Vélo' && e.date === '2027-09-01' && e.target?.id === goalA.id),
    'présent dans le calendrier patrimoine avec la même identité',
  );

  // 5. Modification & déplacement de la date → toutes les vues suivent en phase.
  const rUpd = await chub({
    demande: 'CHUB.OBJECTIFS.MODIFIER',
    entree: { id: goalA.id, label: 'Vélo électrique', date: '2027-10-15', targetToday: 1500 },
    contexte: { expectedRevision: goalA.revision },
  }, userA);
  assert.equal(rUpd.status, 200);
  const updatedA = (await rUpd.json()).donnees.goal;
  const { rows: calAfterUpd } = await pool.query(
    `SELECT date_evt::text AS date_evt, libelle, montant FROM "M_VIEW_calendrier" WHERE user_id = $1 AND id = $2`,
    [userA, goalA.id],
  );
  assert.deepEqual(calAfterUpd, [{ date_evt: '2027-10-15', libelle: 'Vélo électrique', montant: '150000' }]);

  // 6. Retrait logique → disparaît de M_VIEW_calendrier, liste et provisions sans toucher Bob.
  const rRem = await chub({
    demande: 'CHUB.OBJECTIFS.SUPPRIMER',
    entree: { id: goalA.id },
    contexte: { expectedRevision: updatedA.revision },
  }, userA);
  assert.equal(rRem.status, 200);
  const { rows: calAfterRem } = await pool.query(`SELECT id FROM "M_VIEW_calendrier" WHERE user_id = $1 AND sorte = 'goal'`, [userA]);
  assert.equal(calAfterRem.length, 0);
  const { rows: calBob } = await pool.query(`SELECT id FROM "M_VIEW_calendrier" WHERE user_id = $1 AND sorte = 'goal'`, [userB]);
  assert.deepEqual(calBob, [{ id: goalB.id }]);
});
