// CODE D'INSTALLATION DE LA BASE — registre ordonné des migrations déclaratives exécutées lors d'un rechargement.
// Chaque migration déclare :
//   - id               : identifiant unique de la migration ;
//   - estActive(set)   : indique si la base neuve attend cette migration ;
//   - tablesMigrees    : Set<string> de tables historiques reprises ailleurs (acceptées comme disparues) ;
//   - colonnesMigrees  : Map<string, Set<string>> (ou fonction(tablesDuPlan) -> Map) de colonnes historiques reprises ailleurs ;
//   - tablesReecrites  : (facultatif) fonction(ancienne) -> tables qui changent de forme : la copie fidèle les laisse à la migration ;
//   - executer(ctx)    : fonction idempotente qui peuple les nouvelles structures dans la transaction d'installation.
import { MIGRATION_S5B_OBJETS } from './s5b-objets.mjs';
import { MIGRATION_FINANCEMENT } from './financement-fn.mjs';
import { MIGRATION_NORMALISATION_JSONB } from './normalisation-jsonb.mjs';
import { MIGRATION_V3_PURETE_MOTEUR } from './v3-purete-moteur.mjs';
import { MIGRATION_OBJECTIFS_PT } from './objectifs-pt.mjs';
import { MIGRATION_BUDGET_PARTAGE } from './budget-partage.mjs';
import { MIGRATION_DONNEES_UNIQUES } from './donnees-uniques.mjs';
import { MIGRATION_FINANCEMENT_PARTAGE } from './financement-partage.mjs';
import { MIGRATION_CONSOLIDATION_CHUB_MPV } from './consolidation-chub-mpv.mjs';

export const MIGRATIONS = [
  MIGRATION_S5B_OBJETS,
  MIGRATION_FINANCEMENT,
  MIGRATION_NORMALISATION_JSONB,
  MIGRATION_V3_PURETE_MOTEUR,
  MIGRATION_OBJECTIFS_PT,
  MIGRATION_BUDGET_PARTAGE,
  MIGRATION_DONNEES_UNIQUES,
  MIGRATION_FINANCEMENT_PARTAGE,
  MIGRATION_CONSOLIDATION_CHUB_MPV,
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
    const decls = typeof migration.colonnesMigrees === 'function'
      ? migration.colonnesMigrees(tablesDuPlan)
      : migration.colonnesMigrees;
    for (const [table, cols] of decls ?? []) {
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
