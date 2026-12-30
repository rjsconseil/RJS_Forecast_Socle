// Le plan des entités joint une seule fois les déclarations des modules et du socle.
// Le catalogue, les contraintes et les contrôles utilisent exactement les mêmes liens.
import { q } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';

const requis = {
  envelopeOverruns: ['envelopeId'], envelopeRequests: ['envelopeId'], envelopeReturns: ['envelopeId'],
  closureCaps: ['closureId'], closureProjects: ['closureId'], closingDecisions: ['cycleLinkId'],
  cycles: ['cycleLinkId'], capitalizations: ['patrimoineId'], budgetCaps: ['budgetId'],
};

export function decrireEntites(plan) {
  const parTable = new Map(plan.map(t => [t.table, t]));
  if (parTable.size !== plan.length) throw new Error('Deux entités partagent la même table.');
  const parents = new Set();
  for (const t of plan) {
    t.foreignKeys = t.foreignKeys.filter(fk => parTable.has(fk.targetTable));
    for (const fk of t.foreignKeys) {
      const cible = parTable.get(fk.targetTable);
      if (cible.collection !== fk.targetCollection || t.champs.get(fk.field)?.type !== 'text') {
        throw new Error('Relation incohérente : ' + fk.name);
      }
      parents.add(cible);
    }
    t.obligatoires = (requis[t.collection] ?? []).map(champ => {
      if (!t.champs.has(champ)) throw new Error('Champ obligatoire inconnu : ' + champ);
      if (t.requiredReferences && !t.requiredReferences.has(champ)) {
        throw new Error(`Champ obligatoire en base non marqué required dans le module : ${t.collection}.${champ}`);
      }
      return t.champs.get(champ).col;
    });
    // Sur les entités du cœur, un lien ne peut pas contourner la FK composite par un profil NULL.
    if (t.foreignKeys.length) t.obligatoires.unshift('user_id');
  }
  for (const t of plan) t.uniqueTenant = parents.has(t);
  return plan;
}

const refSql = (table, schema = null) => (schema ? `${q(schema)}.${q(table)}` : q(table));

export function controlesRelations(relations, litteral) {
  return relations.map(r => `SELECT o.user_id, ${litteral(r.collection)}::text AS collection,
      ${litteral(r.field_key)}::text AS champ, o.id, o.${q(r.column_name)} AS cible
    FROM ${refSql(r.table_name, r.schema_name)} o WHERE o.${q(r.column_name)} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${refSql(r.target_table, r.target_schema_name)} x
        WHERE (x.user_id, x.id) = (o.user_id, o.${q(r.column_name)}))`).join('\nUNION ALL\n')
    || 'SELECT NULL::text AS user_id, NULL::text AS collection, NULL::text AS champ, NULL::text AS id, NULL::text AS cible WHERE false';
}

// Les lignes anciennes incomplètes restent consultables. Les nouvelles sont contrôlées immédiatement.
// Le NOT NULL natif remplace le CHECK transitoire dès qu'aucune ancienne ligne ne le contredit.
export async function imposerPresence(client, t, col) {
  const table = refSql(t.table, t.schemaName), champ = q(col), nom = q('g_' + t.table + '_' + col + '_requis');
  const { rows: [etat] } = await client.query(`SELECT EXISTS (SELECT 1 FROM ${table} WHERE ${champ} IS NULL) AS manque`);
  await client.query(etat.manque
    ? `ALTER TABLE ${table} ADD CONSTRAINT ${nom} CHECK (${champ} IS NOT NULL) NOT VALID`
    : `ALTER TABLE ${table} ALTER COLUMN ${champ} SET NOT NULL`);
  return etat.manque ? 1 : 0;
}
