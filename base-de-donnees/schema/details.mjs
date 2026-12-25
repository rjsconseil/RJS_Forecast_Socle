// Les détails appartiennent à leur parent. L'identifiant du parent est sa clé primaire globale, le profil
// reste porté par le seul parent. Les JSON ne franchissent que la frontière de lecture et d'écriture.
// Les mêmes procédures vérifient le retour à l'identique pendant la reprise et les opérations courantes.
import { q } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';

// Deux formes d'aperçu coexistent (Budget et Financement). Une propriété nulle, par exemple un dépassement
// non retaillé, doit rester distincte d'une propriété absente de la variante déclarée par l'appelant.
const abandon = {
  regime: 'boolean', allocationBeforeCents: 'bigint', allocationAfterCents: 'bigint', releasedCents: 'bigint',
  paidCents: 'bigint', toPayCents: 'bigint', cancelledEntries: 'integer', stoppedRecurrences: 'integer',
  cancelledRequests: 'integer', cancelledOverruns: 'integer', cancelledOverrunCount: 'integer',
  trimmedOverrunId: 'text', trimmedOverrunCents: 'bigint', cancelledRequestCount: 'integer',
  refusedPendingOverrunCount: 'integer', cancelledReturnCount: 'integer',
};
const noms = Object.keys(abandon);
const colonnes = Object.entries(abandon).map(([nom, type]) =>
  q(nom) + ' ' + type + (type === 'integer' ? ' CHECK (' + q(nom) + ' >= 0)' : '')).join(',\n  ');

/** Les comportements d'une enveloppe, reçus à sa création du réglage de l'application qui l'ouvre (`financement.*`). */
const COMPORTEMENTS = {
  allowMultiplePendingOverruns: { type: 'boolean', defaut: 'false' },
  overrunBillingMode: { type: 'text', defaut: "'cycle'", parmi: "'cycle', 'none'" },
  overrunFundingSource: { type: 'text', defaut: "'cycle'" },
  allowZeroAllocation: { type: 'boolean', defaut: 'false' },
  subItemReservationMode: { type: 'text', defaut: "'declared'", parmi: "'declared', 'covered'" },
  releaseOnInactive: { type: 'boolean', defaut: 'false' },
};

/** Les mêmes, en valeurs : ce que reçoit une enveloppe d'avant ces réglages. */
export const COMPORTEMENTS_PAR_DEFAUT = Object.freeze(Object.fromEntries(
  Object.entries(COMPORTEMENTS).map(([nom, c]) => [nom, c.type === 'boolean' ? c.defaut === 'true' : c.defaut.replaceAll("'", '')])));

const details = [
  {
    parent: 'SY_credentials', champ: 'revokedSessions', table: 'SY_revoked_sessions', type: 'object',
    colonnes: `
      "sessionId" text NOT NULL CHECK ("sessionId" <> ''),
      "expiresAt" bigint NOT NULL CHECK ("expiresAt" >= 0),
      PRIMARY KEY (parent_id, "sessionId")`,
    lecture: 'jsonb_object_agg(d."sessionId", d."expiresAt")',
    champs: '"sessionId", "expiresAt"',
    valeurs: 's.key, s.value::bigint',
    lignes: 'CROSS JOIN LATERAL jsonb_each_text(l.valeur) s',
  },
  {
    parent: 'M_envelopes', champ: 'abandonment', table: 'M_envelope_abandonments', type: 'object',
    colonnes: `
      PRIMARY KEY (parent_id),
      ${colonnes},
      nuls text[] NOT NULL CHECK (nuls <@ ARRAY[${noms.map((n) => "'" + n + "'").join(', ')}]::text[])`,
    lecture: `jsonb_strip_nulls(jsonb_build_object(${noms.map((n) => "'" + n + "', d." + q(n)).join(', ')}))
      || coalesce((SELECT jsonb_object_agg(k, NULL::text) FROM unnest(d.nuls) k), '{}'::jsonb)`,
    champs: noms.map(q).join(', ') + ', nuls',
    valeurs: `${noms.map((n) => 'a.' + q(n)).join(', ')},
      ARRAY(SELECT key FROM jsonb_each(l.valeur) WHERE value = 'null'::jsonb ORDER BY key)`,
    lignes: 'CROSS JOIN LATERAL jsonb_to_record(l.valeur) AS a('
      + Object.entries(abandon).map(([n, t]) => q(n) + ' ' + t).join(', ') + ')',
  },
  {
    parent: 'M_envelopes', champ: 'rules', table: 'FN_envelope_rules', type: 'object',
    colonnes: `
      PRIMARY KEY (parent_id),
      "taskFundingRequired" boolean NOT NULL DEFAULT false,
      "taskCostMode" text NOT NULL DEFAULT 'time-left' CHECK ("taskCostMode" IN ('time-left', 'time-spent')),
      "hourlyRateCents" bigint CHECK ("hourlyRateCents" IS NULL OR "hourlyRateCents" >= 0),
      essential boolean NOT NULL DEFAULT false,
      "projectKind" text NOT NULL DEFAULT 'consumption' CHECK ("projectKind" IN ('consumption', 'investment')),
      ${Object.entries(COMPORTEMENTS).map(([nom, c]) => q(nom) + ' ' + c.type + ' NOT NULL DEFAULT ' + c.defaut + (c.parmi ? ' CHECK (' + q(nom) + ' IN (' + c.parmi + '))' : '')).join(',\n      ')}`,
    lecture: `jsonb_build_object(
      'taskFundingRequired', d."taskFundingRequired",
      'taskCostMode', d."taskCostMode",
      'hourlyRateCents', d."hourlyRateCents",
      'essential', d.essential,
      'projectKind', d."projectKind",
      ${Object.keys(COMPORTEMENTS).map((nom) => "'" + nom + "', d." + q(nom)).join(', ')}
    )`,
    champs: `"taskFundingRequired", "taskCostMode", "hourlyRateCents", essential, "projectKind", ${Object.keys(COMPORTEMENTS).map(q).join(', ')}`,
    valeurs: `coalesce(a."taskFundingRequired", false), coalesce(a."taskCostMode", 'time-left'), a."hourlyRateCents", coalesce(a.essential, false), coalesce(a."projectKind", 'consumption'),
      ${Object.entries(COMPORTEMENTS).map(([nom, c]) => 'coalesce(a.' + q(nom) + ', ' + c.defaut + ')').join(', ')}`,
    lignes: `CROSS JOIN LATERAL jsonb_to_record(l.valeur) AS a("taskFundingRequired" boolean, "taskCostMode" text, "hourlyRateCents" bigint, essential boolean, "projectKind" text,
      ${Object.entries(COMPORTEMENTS).map(([nom, c]) => q(nom) + ' ' + c.type).join(', ')})`,
  },
  // Une enveloppe qui réunit plusieurs sources : ce que chacune apporte. Son montant en est la somme ; une enveloppe à une
  // seule source n'a pas de ligne ici.
  {
    parent: 'M_envelopes', champ: 'sources', table: 'M_envelope_sources', type: 'object',
    colonnes: `
      source text NOT NULL CHECK (source <> ''),
      "amountCents" bigint NOT NULL CHECK ("amountCents" >= 0),
      PRIMARY KEY (parent_id, source)`,
    lecture: 'jsonb_object_agg(d.source, d."amountCents")',
    champs: 'source, "amountCents"',
    valeurs: 's.key, s.value::bigint',
    lignes: 'CROSS JOIN LATERAL jsonb_each_text(l.valeur) s',
  },
  {
    parent: 'PT_patrimoines', champ: 'corrections', table: 'PT_corrections', type: 'array',
    colonnes: `
      rang bigint NOT NULL CHECK (rang > 0),
      champ text NOT NULL, field text NOT NULL,
      "ancienneDate" date, "nouvelleDate" date, "ancienneCents" bigint, "nouvelleCents" bigint,
      motif text NOT NULL, "auteurId" text, "auteurLibelle" text, "corrigeLe" timestamptz(3) NOT NULL,
      PRIMARY KEY (parent_id, rang),
      CHECK ("auteurId" IS NOT NULL OR "auteurLibelle" IS NULL),
      CHECK ((champ = 'openingStock' AND field = 'openingStockCents' AND "ancienneDate" IS NULL AND "nouvelleDate" IS NULL)
          OR (champ = 'openingDate' AND field = 'openingDate' AND "ancienneCents" IS NULL AND "nouvelleCents" IS NULL))`,
    lecture: `jsonb_agg(jsonb_build_object(
      'champ', d.champ, 'field', d.field,
      'ancienne', CASE WHEN d.champ = 'openingDate' THEN to_jsonb(d."ancienneDate") ELSE to_jsonb(d."ancienneCents") END,
      'nouvelle', CASE WHEN d.champ = 'openingDate' THEN to_jsonb(d."nouvelleDate") ELSE to_jsonb(d."nouvelleCents") END,
      'motif', d.motif,
      'by', CASE WHEN d."auteurId" IS NOT NULL THEN jsonb_build_object('id', d."auteurId", 'label', d."auteurLibelle") END,
      'at', to_char(d."corrigeLe" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) ORDER BY d.rang)`,
    champs: 'rang, champ, field, "ancienneDate", "nouvelleDate", "ancienneCents", "nouvelleCents", motif, "auteurId", "auteurLibelle", "corrigeLe"',
    valeurs: `c.rang, c.v->>'champ', c.v->>'field',
      CASE WHEN c.v->>'champ' = 'openingDate' THEN (c.v->>'ancienne')::date END,
      CASE WHEN c.v->>'champ' = 'openingDate' THEN (c.v->>'nouvelle')::date END,
      CASE WHEN c.v->>'champ' = 'openingStock' THEN (c.v->>'ancienne')::bigint END,
      CASE WHEN c.v->>'champ' = 'openingStock' THEN (c.v->>'nouvelle')::bigint END,
      c.v->>'motif', c.v#>>'{by,id}', c.v#>>'{by,label}', (c.v->>'at')::timestamptz`,
    lignes: 'CROSS JOIN LATERAL jsonb_array_elements(l.valeur) WITH ORDINALITY c(v, rang)',
  },
];

const litteral = (s) => "'" + String(s).replaceAll("'", "''") + "'";

const nomFonctionDetail = (table) => (table.startsWith('M_') ? 'M_FUNC_' + table.slice(2) : 'FUNC_' + table);
const nomProcedureDetail = (table) => (table.startsWith('M_') ? 'M_PROC_' + table.slice(2) : 'PROC_' + table);

export const DETAILS = Object.freeze(details.map((d) => Object.freeze({
  parent: d.parent,
  champ: d.champ,
  table: d.table,
  type: d.type,
  readFn: nomFonctionDetail(d.table),
  writeProc: nomProcedureDetail(d.table),
})));

export const DETAILS_PAR_PARENT = new Map();
for (const d of DETAILS) {
  if (!DETAILS_PAR_PARENT.has(d.parent)) DETAILS_PAR_PARENT.set(d.parent, []);
  DETAILS_PAR_PARENT.get(d.parent).push(d);
}

function scriptDetail({ parent, champ, table, type, colonnes, lecture, champs, valeurs, lignes }) {
  const readFn = nomFonctionDetail(table);
  const writeProc = nomProcedureDetail(table);
  const fonction = q(readFn);
  const procedure = q(writeProc);
  const source = 'ROWS FROM (unnest(ids), jsonb_array_elements(valeurs)) AS lot(cle, contenu)';
  const vide = type === 'array' ? '[]' : '{}';
  return `
    CREATE TABLE ${q(table)} (
      parent_id text NOT NULL REFERENCES ${q(parent)}(id) ON DELETE CASCADE,
      ${colonnes}
    );

    INSERT INTO "M_details" (table_name, field_key, detail_table, read_fn, write_proc, detail_type)
    VALUES (${litteral(parent)}, ${litteral(champ)}, ${litteral(table)}, ${litteral(readFn)}, ${litteral(writeProc)}, ${litteral(type)});

    CREATE FUNCTION ${fonction}(id text) RETURNS jsonb LANGUAGE sql STABLE AS $lecture$
      SELECT ${lecture} FROM ${q(table)} d WHERE d.parent_id = $1
    $lecture$;

    CREATE PROCEDURE ${procedure}(ids text[], valeurs jsonb) LANGUAGE plpgsql AS $ecriture$
    DECLARE
      nb integer;
    BEGIN
      IF ids IS NULL OR array_ndims(ids) > 1 OR jsonb_typeof(valeurs) IS DISTINCT FROM 'array'
          OR cardinality(ids) <> jsonb_array_length(valeurs) THEN
        RAISE EXCEPTION '${table} : lot de taille ou de type incorrect';
      END IF;
      IF cardinality(ids) = 0 THEN RETURN; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(valeurs) v WHERE jsonb_typeof(v) NOT IN ('null', '${type}')) THEN
        RAISE EXCEPTION '${table} : type de détail incorrect';
      END IF;

      -- Même ordre pour deux lots concurrents. Un id absent, nul ou répété ne doit jamais réduire le lot.
      PERFORM id FROM ${q(parent)} WHERE id = ANY(ids) ORDER BY id FOR UPDATE;
      GET DIAGNOSTICS nb = ROW_COUNT;
      IF nb <> cardinality(ids) THEN RAISE EXCEPTION '${table} : parent absent ou répété'; END IF;
      DELETE FROM ${q(table)} WHERE parent_id = ANY(ids);
      WITH donnees AS (
        SELECT cle, nullif(contenu, 'null'::jsonb) AS valeur FROM ${source}
      )
      INSERT INTO ${q(table)} (parent_id, ${champs})
      SELECT l.cle, ${valeurs} FROM donnees l ${lignes} WHERE l.valeur IS NOT NULL;

      -- Toute perte (attribut nouveau, conversion d'un type, arrondi, ordre) annule le lot complet.
      IF EXISTS (
        SELECT 1 FROM ${source}
        WHERE nullif(contenu, 'null'::jsonb) IS DISTINCT FROM
          CASE WHEN contenu = '${vide}'::jsonb THEN coalesce(${fonction}(cle), '${vide}'::jsonb) ELSE ${fonction}(cle) END
      ) THEN
        RAISE EXCEPTION '${table} : relecture différente après normalisation du champ ${champ}';
      END IF;
    END $ecriture$;
  `;
}

/** Crée les tables de détails normalisés, leurs fonctions/procédures et les inscrit dans PARAM_details. */
export async function installerDetails(client, plan) {
  const parents = new Set(plan.map((t) => t.table));
  for (const detail of details) {
    if (parents.has(detail.parent)) await client.query(scriptDetail(detail));
  }
}
