// MOTEUR DE FINANCEMENT F2 — Stockage : la base du moteur, ses objets et ses boîtes d'entrée.
import { f_createNames } from '../../base-de-donnees/f_names.mjs';
import { f_createScript } from '../../base-de-donnees/f_script.mjs';
import { f_createDatabase, f_query } from './f_database.mjs';
import { f_createIntake } from './f_intake.mjs';
import { f_createRows } from './f_rows.mjs';

export function f_mount({ registry }, { assembly, pool, schema, sensors }) {
  const names = f_createNames(schema);
  const expectedVersion = () => f_createScript({ assembly, schema, sensors }).version;
  const database = f_createDatabase({ pool, schema, expectedVersion, registry });
  const { feed, feedBatch, applyBatchOnClient, intakeContract } = f_createIntake({ assembly, names, database, registry });

  /** Purge les entrées de `F_journal` au-delà de `retentionDays` jours (défaut : 30, garde-fou >= 1). */
  async function purgeJournal(retentionDays = 30) {
    const days = registry.checks.integer('retentionDays', retentionDays, { min: 1, max: 36500 });
    const { rows: [row] } = await database.transaction((client) => f_query(
      client,
      names.sql('CALL "F_PROC_purge_journal"($1::integer, NULL)'),
      [days],
    ));
    return { deleted: Number(row?.p_deleted ?? 0), retentionDays: days };
  }

  return { names, database, rows: f_createRows({ assembly, names }), feed, feedBatch, applyBatchOnClient, intakeContract, purgeJournal };
}
