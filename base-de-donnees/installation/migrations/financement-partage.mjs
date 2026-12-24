// CODE D'INSTALLATION DE LA BASE — Migration du financement partagé :
//   Budget Famille gardait l'enveloppe de chaque projet dans trois colonnes de FB_projets et ses dépassements dans FB_depassements.
//   Le middleware Financement les tient désormais : une enveloppe par projet (M_envelopes, ses sources, ses règles), et les
//   dépassements dans M_envelope_overruns, tous marqués `shared`. Chaque ligne reprise garde son numéro et change de préfixe.
import { colonnes, existe } from './introspection.mjs';
import { reprendre } from './budget-partage.mjs';
import { q } from '../../../api/src/moteur/m_stockage/m_tables_noms.mjs';

const repris = (vers, de, expression) => `regexp_replace(${expression}, '^${de}_', '${vers}_')`;
const membre = (colonne) => repris('bpa', 'fme', `a.${q(colonne)}`);
const enveloppe = (expression) => repris('env', 'fpr', expression);

/** Les trois parts d'une enveloppe et la source de chacune. */
const PARTS = { cycle: 'enveloppeCycleCents', patrimoine: 'enveloppePatrimoineCents', cagnotte: 'enveloppeCagnotteCents' };
const part = (source) => `coalesce(a.${q(PARTS[source])}, 0)`;

/** Les comportements que Budget Famille donne à ses enveloppes : ceux que ses projets suivaient déjà. */
const REGLES = {
  taskFundingRequired: false, taskCostMode: 'time-left', essential: false,
  allowMultiplePendingOverruns: true, overrunBillingMode: 'none', overrunFundingSource: 'cycle', allowZeroAllocation: true,
  subItemReservationMode: 'covered', releaseOnInactive: true,
};

/** Un projet terminé libère son enveloppe, un projet abandonné l'abandonne ; les autres la gardent active. */
const ENVELOPPES = {
  vers: 'M_envelopes', de: 'FB_projets', id: enveloppe('a.id'), valeurs: {
    revision: '1', shared: 'true', targetType: `'familleProjet'`, fundingSource: `'multi'`, amountCents: Object.keys(PARTS).map(part).join(' + '), allocationDate: 'a."createdAt"::date',
    status: `CASE a.statut WHEN 'termine' THEN 'released' WHEN 'abandonne' THEN 'abandoned' ELSE 'active' END`,
    abandonedAt: `CASE a.statut WHEN 'abandonne' THEN coalesce(a."updatedAt", a."createdAt")::date END`,
  },
};

const DEPASSEMENTS = {
  vers: 'M_envelope_overruns', de: 'FB_depassements', id: repris('fno', 'fde', 'a.id'), valeurs: {
    shared: 'true', allowConcurrent: 'true', envelopeId: enveloppe('a."projetId"'), requesterType: `CASE WHEN a."sujetId" IS NOT NULL THEN 'sujet' END`, requesterId: 'a."sujetId"',
    amountCents: 'a."montantCents"', status: `CASE a.statut WHEN 'accorde' THEN 'approved' WHEN 'refuse' THEN 'refused' ELSE 'pending' END`, reason: `'enveloppe'`, note: 'a.motif',
    requestedAt: 'a."createdAt"::date', decidedAt: 'a."decideLe"', requestedBy: membre('demandeurId'), decidedBy: membre('decideurId'), decisionNote: 'a.reponse',
  },
};

const ancienneForme = async (ancienne) => (await colonnes(ancienne, 'FB_projets')).some((c) => c.col === PARTS.cycle);

async function executerFinancementPartage({ ancienne, neuve }) {
  if (!(await ancienneForme(ancienne))) return null;
  const financementPartage = {
    'FB_projets → M_envelopes': await reprendre(ancienne, neuve, ENVELOPPES),
    'FB_depassements → M_envelope_overruns': await reprendre(ancienne, neuve, DEPASSEMENTS),
  };

  // Ce que chaque source apporte, puis les comportements de l'enveloppe.
  const { rows: [{ parts }] } = await ancienne.query(`SELECT coalesce(jsonb_agg(jsonb_build_object('id', ${enveloppe('a.id')}, 'source', s.source, 'cents', s.cents)), '[]')::text AS parts
    FROM "FB_projets" a CROSS JOIN LATERAL (VALUES ${Object.keys(PARTS).map((source) => `('${source}', ${part(source)})`).join(', ')}) AS s(source, cents)`);
  financementPartage['parts → M_envelope_sources'] = (await neuve.query(`INSERT INTO "M_envelope_sources" (parent_id, source, "amountCents")
    SELECT s.id, s.source, s.cents FROM jsonb_to_recordset($1::jsonb) AS s(id text, source text, cents bigint)`, [parts])).rowCount;
  const regles = Object.keys(REGLES);
  await neuve.query(`INSERT INTO "FN_envelope_rules" (parent_id, ${regles.map(q).join(', ')})
    SELECT e.id, ${regles.map((_, i) => `$${i + 1}`).join(', ')} FROM "M_envelopes" e WHERE e.shared AND e."targetType" = 'familleProjet'`, Object.values(REGLES));

  // Les projets, avec leurs colonnes d'avant, désignent leur enveloppe ; leur fiche technique ne cite plus les colonnes parties.
  const retirees = Object.values(PARTS);
  const gardees = (await colonnes(neuve, 'FB_projets')).map((c) => c.col).filter((c) => c !== 'ord');
  const { rows: [{ projets }] } = await ancienne.query(`SELECT coalesce(jsonb_agg((to_jsonb(a) - $1::text[])
      || jsonb_build_object('envelopeId', ${enveloppe('a.id')}, 'responsableId', ${membre('responsableId')}) ORDER BY a.ord), '[]')::text AS projets
    FROM "FB_projets" a`, [retirees]);
  financementPartage.FB_projets = (await neuve.query(`INSERT INTO "FB_projets" (${gardees.map(q).join(', ')})
    SELECT ${gardees.map(q).join(', ')} FROM jsonb_populate_recordset(NULL::"FB_projets", $1::jsonb)`, [projets])).rowCount;
  await neuve.query(`UPDATE "M_objet_meta" SET null_fields = ARRAY(SELECT c FROM unnest(null_fields) AS c WHERE c <> ALL($1::text[]))
    WHERE table_name = 'FB_projets' AND null_fields && $1::text[]`, [retirees]);
  await neuve.query(`DELETE FROM "M_objet_meta" WHERE table_name = 'FB_depassements'`);

  // Une demande déjà traitée, rejouée, rend la même réponse avec le nouvel identifiant.
  if (await existe(neuve, 'SY_creation_requests')) {
    const traduit = (colonne) => `replace(regexp_replace(${q(colonne)}::text, '"fde_', '"fno_', 'g'), '"kind": "depassement"', '"kind": "envelopeOverrun"')::jsonb`;
    await neuve.query(`UPDATE "SY_creation_requests" SET result = ${traduit('result')}, "createdObjects" = ${traduit('createdObjects')} WHERE command LIKE 'famille%'`);
  }
  return { financementPartage };
}

export const MIGRATION_FINANCEMENT_PARTAGE = Object.freeze({
  id: 'financement-partage',
  estActive: (tablesDuPlan) => tablesDuPlan.has('M_envelopes') && tablesDuPlan.has('FB_projets'),
  tablesMigrees: new Set(['FB_depassements']),
  colonnesMigrees: new Map([['FB_projets', new Set(Object.values(PARTS))]]),
  // Un projet ne s'écrit pas sans son enveloppe : la migration l'écrit elle-même quand l'ancienne base garde encore les trois parts.
  tablesReecrites: async (ancienne) => ((await ancienneForme(ancienne)) ? ['FB_projets'] : []),
  executer: executerFinancementPartage,
});
