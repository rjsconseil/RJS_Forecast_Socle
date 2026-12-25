// MOTEUR DE FINANCEMENT F2 — Stockage : la base du moteur, ses objets et ses boîtes d'entrée.
import { f_createNames } from '../../base-de-donnees/f_names.mjs';
import { f_createScript } from '../../base-de-donnees/f_script.mjs';
import { f_createDatabase } from './f_database.mjs';
import { f_createIntake } from './f_intake.mjs';
import { f_createRows } from './f_rows.mjs';

export function f_mount({ registry }, { assembly, pool, schema, sensors }) {
  const names = f_createNames(schema);
  const expectedVersion = () => f_createScript({ assembly, schema, sensors }).version;
  const database = f_createDatabase({ pool, schema, expectedVersion, registry });
  const { feed } = f_createIntake({ assembly, names, database, registry });
  return { names, database, rows: f_createRows({ assembly, names }), feed };
}
