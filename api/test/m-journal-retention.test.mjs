// Lot 2B — Archivage / purge maîtrisée de `M_journal` (`M_PROC_archive_journal`, réglage `moteur.journalRetentionJours`).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { archiverJournal } from '../../m_moteur/base-de-donnees/m_prepare.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

test('Lot 2B · M_PROC_archive_journal : dry_run, purge exacte, 0 = tout garder, refus < 7 et pilotage par réglage', async () => {
  const essai = await ouvrirBaseEssai({ frais: true });
  const client = new pg.Client({ connectionString: essai.url });
  await client.connect();
  try {
    const j = (jours) => new Date(Date.now() - jours * 86400 * 1000).toISOString();
    // 2 anciennes entrées (400 j, 90 j) et 2 récentes (10 j, 1 j).
    await client.query(
      `INSERT INTO "M_journal" (at, command, user_id, outcome) VALUES
        ($1, 'old.a', 'u1', 'committed'),
        ($2, 'old.b', 'u1', 'committed'),
        ($3, 'recent.a', 'u1', 'committed'),
        ($4, 'recent.b', 'u1', 'committed')`,
      [j(400), j(90), j(10), j(1)],
    );

    // 1. Rétention = 0 : désactivé (aucune suppression).
    const { rows: [r0] } = await client.query('CALL "M_PROC_archive_journal"(0, false, NULL)');
    assert.equal(Number(r0.supprimees), 0);

    // 2. Rétention invalide (< 7 hors 0) : refusée par PostgreSQL (SQLSTATE 22023).
    for (const invalide of [-5, 1, 6]) {
      await assert.rejects(
        () => client.query('CALL "M_PROC_archive_journal"($1::integer, false, NULL)', [invalide]),
        (err) => err?.code === '22023',
      );
    }

    // 3. Mode dry_run sur 30 jours : compte les 2 anciennes sans rien supprimer.
    const { rows: [rdry] } = await client.query('CALL "M_PROC_archive_journal"(30, true, NULL)');
    assert.equal(Number(rdry.supprimees), 2);
    const { rows: [cAvant] } = await client.query('SELECT count(*)::int AS n FROM "M_journal"');
    assert.equal(cAvant.n, 4);

    // 4. Exécution réelle sur 30 jours : supprime exactement les 2 anciennes et conserve les 2 récentes.
    const { rows: [rReel] } = await client.query('CALL "M_PROC_archive_journal"(30, false, NULL)');
    assert.equal(Number(rReel.supprimees), 2);
    const { rows: restantes } = await client.query('SELECT command FROM "M_journal" ORDER BY seq');
    assert.deepEqual(restantes.map((r) => r.command), ['recent.a', 'recent.b']);

    // 5. Réglage `moteur.journalRetentionJours` : défaut 0 (aucune purge), refus 1..6, prise en compte par archiverJournal().
    const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
    try {
      const admin = socle.modules.administration;
      const def = await socle.store.withinSystem(() =>
        socle.parameters.effective(socle.stateOf({}), 'moteur.journalRetentionJours'));
      assert.equal(def.value, 0);

      // Par défaut (0), archiverJournal() ne supprime rien.
      const sansPurge = await archiverJournal(essai.url);
      assert.deepEqual(sansPurge, { retentionJours: 0, dryRun: false, supprimees: 0 });

      // Valeurs 1..6 refusées au réglage.
      await assert.rejects(
        () => admin.setParameter('moteur.journalRetentionJours', { value: 3, expectedRevision: 0 }),
        (err) => err?.code === 'VALIDATION',
      );

      // Réglage à 7 jours → supprime l'entrée de 10 jours, conserve celle de 1 jour (+ les écritures du réglage lui-même).
      await admin.setParameter('moteur.journalRetentionJours', { value: 7, expectedRevision: 0, note: 'Test rétention' });
      const purge = await archiverJournal(essai.url);
      assert.equal(purge.retentionJours, 7);
      assert.equal(purge.supprimees, 1);

      const { rows: apres } = await client.query(`SELECT command FROM "M_journal" WHERE command IN ('recent.a', 'recent.b') ORDER BY seq`);
      assert.deepEqual(apres.map((r) => r.command), ['recent.b']);
    } finally {
      await socle.close();
    }
  } finally {
    await client.end();
    await essai.supprimer();
  }
});
