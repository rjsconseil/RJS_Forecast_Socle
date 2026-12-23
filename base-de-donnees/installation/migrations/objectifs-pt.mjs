// CODE D'INSTALLATION DE LA BASE — Migration d'unification des colonnes canoniques de `PT_life_goals` (Tome 10 §19.3) :
// Rétro-remplit `(label, date, targetTodayCents, type)` depuis les anciennes colonnes héritées
// `(title, targetDate, targetCents, status)` lorsqu'une ligne historique n'avait renseigné que l'ancien jeu.
// Ne supprime aucune colonne et signale explicitement toute contradiction sans écrasement silencieux.
import { existe } from './introspection.mjs';

async function executerObjectifsPt({ neuve, plan }) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  if (!tablesDuPlan.has('PT_life_goals') || !(await existe(neuve, 'PT_life_goals'))) return null;

  const { rows: [contradictions] } = await neuve.query(`
    SELECT count(*)::integer AS nb
    FROM "PT_life_goals"
    WHERE (label IS NOT NULL AND title IS NOT NULL AND label <> title)
       OR (date IS NOT NULL AND "targetDate" IS NOT NULL AND date <> "targetDate")
       OR ("targetTodayCents" IS NOT NULL AND "targetCents" IS NOT NULL AND "targetTodayCents" <> "targetCents")
  `);

  const upd = await neuve.query(`
    UPDATE "PT_life_goals"
    SET label = coalesce(label, title),
        date = coalesce(date, "targetDate"),
        "targetTodayCents" = coalesce("targetTodayCents", "targetCents"),
        type = coalesce(type, status)
    WHERE shared IS NOT TRUE
      AND ((label IS NULL AND title IS NOT NULL)
       OR (date IS NULL AND "targetDate" IS NOT NULL)
       OR ("targetTodayCents" IS NULL AND "targetCents" IS NOT NULL)
       OR (type IS NULL AND status IS NOT NULL))
  `);

  if (!upd.rowCount && !contradictions?.nb) return null;
  return {
    objectifsPt: {
      lignesNormalisees: upd.rowCount,
      contradictionsDetectees: contradictions?.nb ?? 0,
    },
  };
}

export const MIGRATION_OBJECTIFS_PT = Object.freeze({
  id: 'objectifs-pt-canonique',
  estActive: (tablesDuPlan) => tablesDuPlan.has('PT_life_goals'),
  tablesMigrees: new Set(),
  colonnesMigrees: new Map(),
  executer: executerObjectifsPt,
});
