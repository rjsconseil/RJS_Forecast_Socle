// Lot 2C & 2D — Parité des seuils de jauge SQL (`seuil.jauges`) dans `budget-partage` / `famille`
// et garde PostgreSQL natif sur `M_transitions` (`M_PROC_attach_transition_triggers`).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { makeUser } from './helpers.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

test('Lot 2D · trigger SQL M_transitions actif en base Forecast : un UPDATE sauvage hors OM est rejeté (23514)', async () => {
  const essai = await ouvrirBaseEssai({ frais: true });
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const client = new pg.Client({ connectionString: essai.url });
  await client.connect();
  try {
    // 1. Vérifier que les 16 triggers M_TRIG_transition_* sont posés sur les tables à transitions de Forecast.
    const { rows: trigs } = await client.query(`
      SELECT c.relname AS tab, tg.tgname AS trg
      FROM pg_trigger tg
      JOIN pg_class c ON c.oid = tg.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = current_schema() AND NOT tg.tgisinternal AND tg.tgname LIKE 'M\\_TRIG\\_transition\\_%'
      ORDER BY 1, 2
    `);
    assert.ok(trigs.length >= 16, `Attendu >= 16 triggers de transition, trouvé ${trigs.length}`);
    assert.ok(trigs.some((r) => r.tab === 'MP_tasks' && r.trg === 'M_TRIG_transition_status'));
    assert.ok(trigs.some((r) => r.tab === 'MQ_operations' && r.trg === 'M_TRIG_transition_status'));
    assert.ok(trigs.some((r) => r.tab === 'M_envelopes' && r.trg === 'M_TRIG_transition_status'));

    // 2. Créer un profil et une enveloppe réelle via OM, puis tester les deux portes SQL natives :
    //    - Porte 1 (CHECK de liste fermée) : un état inconnu est rejeté avant le trigger (g_M_envelopes_status_liste).
    //    - Porte 2 (AFTER UPDATE M_TRIG_transition_status) : un passage valide (`active -> closed`) passe,
    //      puis un passage interdit vers un état pourtant valide (`closed -> active`) est rejeté par `M_transitions` (23514).
    const { ctx } = await makeUser(socle, { label: 'Test Trigger' });
    const p = (await socle.modules.core.createCoreProject(ctx, { title: 'Projet test', requestKey: 'p-trig-1' })).project;
    const { envelope } = await socle.modules.financement.createEnvelope(ctx, {
      targetType: 'coreProject',
      targetId: p.id,
      amountCents: 10000,
      allocationDate: '2026-11-01',
      fundingSource: 'cycle',
      requestKey: 'env-trig-1',
    });

    // Porte 1 : état hors liste fermée → rejeté par la contrainte CHECK native.
    await assert.rejects(
      () => client.query(`UPDATE "M_envelopes" SET status = 'etat_inconnu' WHERE id = $1`, [envelope.id]),
      (err) => err?.code === '23514' && err?.constraint === 'g_M_envelopes_status_liste',
    );

    // Transition autorisée (`active -> closed`) : passe en SQL direct.
    await client.query(`UPDATE "M_envelopes" SET status = 'closed' WHERE id = $1`, [envelope.id]);

    // Porte 2 : transition interdite (`closed -> active`, deux états valides) → rejetée par M_TRIG_transition_status (23514).
    await assert.rejects(
      () => client.query(`UPDATE "M_envelopes" SET status = 'active' WHERE id = $1`, [envelope.id]),
      (err) => err?.code === '23514' && /M_transitions/.test(err?.message ?? ''),
    );
  } finally {
    await client.end();
    await socle.close();
    await essai.supprimer();
  }
});

test('Lot 2C · parité des seuils de jauge SQL : modifier seuil.jauges change immédiatement budget-partage et famille', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire } = site;
  const { compte, membre, poste } = await creerFoyer(site);
  const { Alice } = compte;

  // 1. Poste Courses plafonné à 1 000 € avec 600 € dépensés (60 %) ; projet de 1 000 € avec 600 € dépensés (60 %).
  await dire(Alice, 'POSTES.MODIFIER', { entree: { id: poste.Courses.id, plafond: 1000 }, contexte: { expectedRevision: poste.Courses.revision } });
  await creer(Alice, 'MOUVEMENTS.CREER', {
    libelle: 'Courses 60 %',
    montant: 600,
    datePrevue: '2026-11-02',
    posteId: poste.Courses.id,
    payeurId: membre.Alice,
    statut: 'regle',
    datePaiement: '2026-11-02',
  });
  const { projetId } = await creer(Alice, 'PROJETS.CREER', {
    titre: 'Projet Jauge',
    gabarit: 'voyage',
    debut: '2026-11-01',
    fin: '2026-11-30',
    enveloppeCycle: 1000,
    enveloppePatrimoine: 0,
  });
  await creer(Alice, 'MOUVEMENTS.CREER', {
    libelle: 'Dépense projet 60 %',
    montant: 600,
    datePrevue: '2026-11-02',
    projetId,
    payeurId: membre.Alice,
    statut: 'regle',
    datePaiement: '2026-11-02',
  });

  const lireNiveaux = async () => {
    const budget = await lire(Alice, 'BUDGET.LIRE');
    const courses = budget.postes.find((p) => p.nom === 'Courses').chiffres;
    const projet = (await lire(Alice, 'PROJETS.LIRE', { id: projetId })).projet.chiffres;
    return {
      poste: courses.niveau,
      plafondTotal: budget.plafonds.niveau,
      aSurveiller: budget.plafonds.aSurveiller,
      projet: projet.niveau,
    };
  };

  // Par défaut (50 / 75 / 90 %) : 60 % → `mid` partout et 0 poste à surveiller.
  assert.deepEqual(await lireNiveaux(), { poste: 'mid', plafondTotal: 'mid', aSurveiller: 0, projet: 'mid' });

  // Réglage abaissé à (20 / 50 / 80 %) via Réglages : 60 % passe immédiatement à `high` + 1 poste à surveiller !
  await site.socle.modules.administration.setParameter('seuil.jauges', {
    value: { mid: 20, high: 50, near: 80 },
    expectedRevision: 0,
    note: 'Test parité SQL jauges',
  });
  assert.deepEqual(await lireNiveaux(), { poste: 'high', plafondTotal: 'high', aSurveiller: 1, projet: 'high' });

  // Réglage abaissé à (10 / 30 / 55 %) : 60 % passe immédiatement à `near` partout !
  await site.socle.modules.administration.setParameter('seuil.jauges', {
    value: { mid: 10, high: 30, near: 55 },
    expectedRevision: 1,
    note: 'Test parité SQL jauges proche',
  });
  assert.deepEqual(await lireNiveaux(), { poste: 'near', plafondTotal: 'near', aSurveiller: 1, projet: 'near' });
});
