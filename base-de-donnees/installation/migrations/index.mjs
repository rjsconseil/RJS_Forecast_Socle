// CODE D'INSTALLATION DE LA BASE — registre ordonné des migrations déclaratives exécutées lors d'un rechargement.
// Chaque migration déclare :
//   - id               : identifiant unique de la migration ;
//   - estActive(set)   : indique si la base neuve attend cette migration ;
//   - tablesMigrees    : Set<string> de tables historiques reprises ailleurs (acceptées comme disparues) ;
//   - colonnesMigrees  : Map<string, Set<string>> de colonnes historiques reprises ailleurs (acceptées si non nulles) ;
//   - executer(ctx)    : fonction idempotente qui peuple les nouvelles structures dans la transaction d'installation.
import { MIGRATION_FINANCEMENT } from './financement-fn.mjs';
import { MIGRATION_NORMALISATION_JSONB } from './normalisation-jsonb.mjs';

export const MIGRATIONS = [
  MIGRATION_FINANCEMENT,
  MIGRATION_NORMALISATION_JSONB,
];

/**
 * Agrège les tables et colonnes historiques autorisées à disparaître pour l'ensemble des migrations actives
 * dans le plan d'installation courant. Toute autre colonne portant une valeur continue d'arrêter le rechargement.
 */
export function collecterAutorisationsMigrations(tablesDuPlan) {
  const tablesAutorisees = new Set();
  const colonnesAutorisees = new Map();
  for (const migration of MIGRATIONS) {
    if (!migration.estActive(tablesDuPlan)) continue;
    for (const t of migration.tablesMigrees ?? []) tablesAutorisees.add(t);
    for (const [table, cols] of migration.colonnesMigrees ?? []) {
      let existantes = colonnesAutorisees.get(table);
      if (!existantes) {
        existantes = new Set();
        colonnesAutorisees.set(table, existantes);
      }
      for (const c of cols) existantes.add(c);
    }
  }
  return { tablesAutorisees, colonnesAutorisees };
}
