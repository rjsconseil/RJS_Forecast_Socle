// Budget/Patrimoine Management (niveau 3, application). Compose les middlewares Budget et
// Patrimoine sur le noyau : création du user et de son triplet, projets de la vie, cycle et
// clôtures, parcours métier. Chaque chiffre présenté est une métrique dont la formule est
// administrée (`metric.<clé>`) et dont l'explication remonte jusqu'aux objets sources.
import { BPM_VARIABLES } from './variables.mjs';
import { bpmConsommationsLectures, bpmLectures } from './lectures.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { M_EXT_L_freeze, m_snapshotRows } from '../../../../m_moteur/api/m_cycles/m_snapshots.mjs';
import { budgetOfEnvelope, closuresOf, cyclePeriodsOf, exigerRelecture, today } from '../budget/api.mjs';
import { calcul } from '../../produit/calculs/index.mjs';
import { joursRestants } from '../../../../m_moteur/api/m_clock.mjs';
import { cents, euros } from './format.mjs';
import { createReads } from './reads.mjs';
import { createLife } from './life.mjs';
import { createBilans } from './bilans.mjs';
import { createMeteo } from './meteo.mjs';
import { createImportBancaire } from './import-bancaire.mjs';
import { seuilOf } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { createCalendarSources } from './calendar-sources.mjs';
import { closureCapitalizationOf, closureSnapshotOf, compositionOf, cycleOf } from './composition.mjs';
import { DEFAULT_DASHBOARD, METRICS, RESULT_METRIC } from './metrics.mjs';
import { BPM_MIGRATIONS } from './migrations.mjs';
import { bpmRoutes } from './routes.mjs';
import { bpmServices } from './services.mjs';
import { essentialsParameter } from './natures.mjs';
import { createProjects } from './projects.mjs';
import { createReglementsParCycle } from './reglements-par-cycle.mjs';
import { awaitingClosure, cloturesActives, createClosing, LOCK_PARAMETER, verrouActif } from './closing.mjs';
import { preparationOf, cycleState as cycleStateCalcule, metricContext, closingContract, legacyResultFigure, collectSources } from './cycle-state.mjs';
import { bpmCompositions, bpmExtensions } from './extensions.mjs';
import { principalCommands } from './principal.mjs';
import { bpmInspection } from './inspection.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { CODES_LISTES } from '../../../../shared/produit/listes.mjs';
import { m_declareFamilyParameter } from '../../../../m_moteur/api/m_settings/m_rights.mjs';

m_declareFamilyParameter('bpm.chargesIndispensables', 'formats');

/** Calcul pur de la dotation de clôture d'une enveloppe étalée (formules administrées Financement). */
function dotationEtalement(ligne, doter) {
  const periodDotationCents = doter ? (ligne.periodProvisionCents ?? 0) : 0;
  const nextProvisionedCents = doter
    ? calcul('financement.provisionCumulee', {
      provisionne: ligne.provisionedCents ?? 0,
      dotation: periodDotationCents,
      plafond: ligne.ceilingCents ?? 0,
      paye: ligne.paidCents ?? 0,
    })
    : (ligne.provisionedCents ?? 0);
  const earmarkedAfterCents = calcul('financement.epargneAffectee', {
    provisionne: nextProvisionedCents,
    plafond: ligne.ceilingCents ?? 0,
    paye: ligne.paidCents ?? 0,
  });
  return { periodDotationCents, nextProvisionedCents, earmarkedAfterCents };
}

/** Somme pure d'un champ entier sur une liste de lignes. */
const sommeChamp = (lignes, champ) => lignes.reduce((acc, r) => acc + (r[champ] ?? 0), 0);

export default {
  id: 'mon-projet-de-vie',
  // Lectures nommées : chaque lot calculé par la base, déclaré ici (socle/data/lectures.mjs).
  lectures: bpmLectures,
  consommationsLectures: bpmConsommationsLectures,
  // Pistons d'admission M_EXT_0_points vers l'organe moteur M7 (`M_EXT_2_points`, DAG étage 0).
  M_EXT_sql: [
    {
      bus: 'M_EXT_0_points',
      tablesRequises: ['M_cycle_links', 'CL_bpm_compositions', 'MB_budgets', 'MP_core_projects', 'M_envelopes', 'MQ_operations'],
      sql: `SELECT l.user_id, l.id AS lien_id, NULL::text AS periode_cle,
                   coalesce(o."recurrenceId" || '@' || to_char(o."occurrenceDate", 'YYYY-MM-DD'), o.id) AS point_id,
                   'line'::text AS sorte,
                   CASE WHEN (b.id <> m."budgetId") THEN 'projects' WHEN o.direction = 'income' THEN 'income' ELSE 'charges' END AS groupe,
                   'skipped'::text AS statut,
                   o."amountCents" AS montant,
                   o.date AS date_prevue,
                   NULL::text AS decision_id,
                   jsonb_build_object(
                     'lineId', o.id, 'lineKind', 'operation', 'operationId', o.id,
                     'recurrenceId', o."recurrenceId", 'occurrenceDate', to_char(o."occurrenceDate", 'YYYY-MM-DD'),
                     'budgetId', o."budgetId", 'direction', o.direction, 'label', o.label,
                     'costCenterId', o."costCenterId", 'standardCostCenter', o."standardCostCenter",
                     'categoryId', o."categoryId", 'taskId', o."taskId",
                     'herite', (o."carriedFromLineId" IS NOT NULL)
                   ) AS payload
            FROM "M_cycle_links" l
            JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = (l.user_id, l."budgetId")
            JOIN "MB_budgets" b ON b.user_id = l.user_id
            LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
            LEFT JOIN "M_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
            JOIN "MQ_operations" o ON (o.user_id, o."budgetId") = (b.user_id, b.id)
            WHERE l.state = 'active'
              AND (b.id = m."budgetId"
                   OR (b.role = 'standard' AND b."parentBudgetId" = m."budgetId"
                       AND e."amountCents" IS NOT NULL AND e."allocationDate" IS NOT NULL))
              AND o.status = 'cancelled' AND o."cancelledFrom" = 'planned' AND o."carriedToPeriodKey" IS NULL
              AND coalesce(o."cancelReason", '') NOT LIKE 'Reportée%'
              AND o.date IS NOT NULL
              AND (b.id = m."budgetId" OR coalesce(o."fundingSource", o."plannedFundingSource", e."fundingSource", 'cycle') <> 'patrimoine')`,
    },
    {
      bus: 'M_EXT_0_points',
      tablesRequises: ['M_cycle_links', 'CL_bpm_compositions', 'MB_budgets', 'MP_core_projects', 'M_envelope_overruns'],
      sql: `SELECT l.user_id, l.id AS lien_id, NULL::text AS periode_cle,
                   'overrun:' || x.id AS point_id,
                   'decision'::text AS sorte, 'decisions'::text AS groupe,
                   CASE WHEN x.status = 'pending' THEN 'awaiting' ELSE x.status END AS statut,
                   x."amountCents" AS montant, x."requestedAt" AS date_prevue, x.id AS decision_id,
                   jsonb_build_object(
                     'budgetId', b.id,
                     'taskId', CASE WHEN x."requesterType" = 'task' THEN x."requesterId" END,
                     'decisionKind', 'overrun',
                     'decidedAt', to_char(x."decidedAt", 'YYYY-MM-DD')
                   ) AS payload
            FROM "M_cycle_links" l
            JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = (l.user_id, l."budgetId")
            JOIN "MB_budgets" b ON b.user_id = l.user_id AND b.role = 'standard' AND b."parentBudgetId" = m."budgetId"
            JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId") AND p."envelopeId" IS NOT NULL
            JOIN "M_envelope_overruns" x ON (x.user_id, x."envelopeId") = (p.user_id, p."envelopeId")
            WHERE l.state = 'active'`,
    },
    {
      bus: 'M_EXT_0_points',
      tablesRequises: ['M_cycle_links', 'CL_bpm_compositions', 'MB_budgets', 'MP_core_projects', 'M_envelope_requests'],
      sql: `SELECT l.user_id, l.id AS lien_id, NULL::text AS periode_cle,
                   'request:' || x.id AS point_id,
                   'decision'::text AS sorte, 'decisions'::text AS groupe,
                   CASE WHEN x.status = 'pending' THEN 'awaiting' ELSE x.status END AS statut,
                   x."amountCents" AS montant, x."requestedAt" AS date_prevue, x.id AS decision_id,
                   jsonb_build_object(
                     'budgetId', b.id,
                     'taskId', x."requesterId",
                     'decisionKind', 'request',
                     'decidedAt', to_char(x."decidedAt", 'YYYY-MM-DD')
                   ) AS payload
            FROM "M_cycle_links" l
            JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = (l.user_id, l."budgetId")
            JOIN "MB_budgets" b ON b.user_id = l.user_id AND b.role = 'standard' AND b."parentBudgetId" = m."budgetId"
            JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId") AND p."envelopeId" IS NOT NULL
            JOIN "M_envelope_requests" x ON (x.user_id, x."envelopeId") = (p.user_id, p."envelopeId")
             AND x."overrunId" IS NULL AND x."requesterType" = 'task'
            WHERE l.state = 'active'`,
    },
  ],
  label: 'Mon projet de vie',
  level: 3,
  dependsOn: ['users', 'core', 'budget', 'patrimoine', 'calendar', 'financement'],
  ...bpmServices,
  // P4 · Lecture déclarée : l'application assemble ses pages en lisant ces natures des couches inférieures.
  reads: ['user', 'coreProject', 'task', 'budget', 'cycleLink', 'cyclePeriod', 'closure', 'budgetCap', 'operation', 'recurrence', 'costCenter', 'envelope', 'envelopeOverrun', 'envelopeRequest', 'envelopeReturn', 'patrimoine', 'capitalization', 'lifeGoal', 'asset', 'assetValuation'],
  kinds: {
    bpmComposition: {
      collection: 'bpmCompositions',
      prefix: 'bpm',
      label: 'Composition BPM',
      references: { budgetId: { kind: 'budget', required: true }, patrimoineId: { kind: 'patrimoine', required: true }, coreProjectId: { kind: 'coreProject', required: true } },
    },
    closingDecision: {
      collection: 'closingDecisions',
      prefix: 'cldc',
      label: 'Décision de clôture',
      references: { cycleLinkId: { kind: 'cycleLink', required: true } },
    },
  },

  parameters: [
    {
      key: 'bpm.tableauDeBord',
      label: 'Sections du tableau de bord',
      group: 'Mon projet de vie',
      type: 'list',
      description: 'Sections et chiffres présentés sur le tableau de bord, dans l’ordre. Chaque chiffre est une métrique administrable.',
      default: DEFAULT_DASHBOARD,
      validate(value, state, socle) {
        for (const s of value) {
          if (typeof s?.title !== 'string' || !Array.isArray(s.metrics) || !s.metrics.length) fail('VALIDATION', 'Chaque section a un titre et au moins un chiffre.');
          for (const k of s.metrics) if (!socle.metrics.metrics.has(k)) fail('VALIDATION', `Chiffre inconnu : ${k}.`, { metric: k });
        }
      },
    },
    // Nature des charges du projet de vie (indispensables / courantes / projets) : voir natures.mjs.
    essentialsParameter,
    {
      key: LOCK_PARAMETER,
      label: 'Verrou du cycle suivant',
      group: 'Mon projet de vie',
      type: 'boolean',
      default: true,
      description: 'Quand un cycle terminé attend sa clôture, il est en clôture (ses points sont figés : aucune nouvelle prévision n’y entre) et le cycle suivant attend d’être lancé (aucune entrée datée de lui ou après avant la clôture). Désactivé, les saisies restent libres et la clôture reste à faire.',
    },
  ],


  metrics: METRICS,
  variables: BPM_VARIABLES,

  extensions: bpmExtensions,

  compositions: bpmCompositions,

  migrations: BPM_MIGRATIONS,

  setup(socle) {
    const { om, metrics, parameters } = socle;
    // État du cycle : identifiants et ouverture des périodes lus dans la lecture `periodes` quand la base l'a préparée.
    const cycleState = (state, cycle, now) => cycleStateCalcule(state, cycle, now, { periodes: socle.lecture(state, 'periodes') });

    function requireComposition(state, ctx) {
      const userId = om.requireUser(state, ctx);
      const prep = preparationOf(state, userId);
      if (prep.status !== 'ready') {
        fail('FORBIDDEN_BY_RULE', prep.status === 'to-prepare' ? `Espace BPM à préparer : manque ${prep.missing.map((m) => m.label).join(', ')}.` : 'Espace BPM incohérent : voir le diagnostic Object Management.', { userId, preparation: prep });
      }
      const comp = compositionOf(state, userId);
      return { userId, comp, cycle: cycleOf(state, comp.id) };
    }

    function lifeProjects(state, comp) {
      const core = socle.modules.core;
      return om
        .list(state, 'budget', (b) => PREDICATS_ETATS.estBudgetDeProjet(b.role) && b.parentBudgetId === comp.budgetId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((b) => {
          const s = core.projectSummary(state, b.coreProjectId);
          return { budgetId: b.id, name: b.name, coreProjectId: b.coreProjectId, project: s.project, view: s.view };
        });
    }

    /** Carte `{ [costCenterRef]: capCents }` des plafonds figés d'une clôture (instantané moteur M7 `M_snapshot_items`). */
    function closureCapsMapOf(state, closureId) {
      if (!closureId) return {};
      const out = {};
      for (const row of m_snapshotRows(state, 'closure', closureId, 'cap')) {
        if (row.payload?.capCents != null) out[row.item_key] = row.payload.capCents;
      }
      return out;
    }

    /** Vue d'une clôture ; projette aussi l'instantané figé `M_snapshots` (`calculation`, `figures`, `bilan`, `journey`, patrimoine) et la capitalisation associée. */
    function closureView(c, state = null) {
      const idCycle = c.idCycle ?? (state ? cyclePeriodsOf(state, c.cycleLinkId).get(c.periodKey)?.idCycle : null) ?? null;
      const capsCents = c.capsFrozen ? closureCapsMapOf(state, c.id) : (c.capsCents ?? {});
      const snap = closureSnapshotOf(state, c);
      const cap = state ? closureCapitalizationOf(state, c) : null;
      const patrimoineId = cap?.patrimoineId ?? snap?.patrimoineId ?? (state ? compositionOf(state, c.userId)?.patrimoineId : null) ?? null;
      const capitalizationId = cap?.id ?? snap?.capitalizationId ?? null;
      return {
        ...c,
        patrimoineId,
        capitalizationId,
        ...(snap?.stockBeforeCents !== undefined ? { stockBeforeCents: snap.stockBeforeCents } : {}),
        ...(snap?.stockAfterCents !== undefined ? { stockAfterCents: snap.stockAfterCents } : {}),
        ...(snap?.projectsCents !== undefined ? { projectsCents: snap.projectsCents } : {}),
        ...(snap?.withdrawnCents !== undefined ? { withdrawnCents: snap.withdrawnCents } : {}),
        ...(snap?.calculation !== undefined ? { calculation: snap.calculation } : {}),
        ...(snap?.figures !== undefined ? { figures: snap.figures } : {}),
        ...(snap?.bilan !== undefined ? { bilan: snap.bilan } : {}),
        ...(snap?.journey !== undefined ? { journey: snap.journey } : {}),
        idCycle,
        capsCents,
        result: euros(c.resultCents),
      };
    }

    /**
     * Chiffres d'une période (C01) : une période close présente les évaluations ENREGISTRÉES à sa
     * clôture (formule, révision, valeurs, sources), jamais une réévaluation avec la formule courante.
     * Un recalcul comparatif éventuel est rendu séparément (`comparison`).
     */
    function figuresFor(state, userId, keys, { periodKey } = {}) {
      const mctx = metricContext(state, userId, socle, { periodKey });
      const closure = mctx.period?.closureId ? om.get(state, 'closure', mctx.period.closureId) : null;
      if (!closure) return { figures: metrics.evaluateMany(mctx, keys), comparison: [], recorded: false };
      const snap = closureSnapshotOf(state, closure);
      const snapFigures = snap?.figures ?? closure.figures;
      const snapCalc = snap?.calculation ?? closure.calculation;
      const figures = {};
      const comparison = [];
      for (const k of keys) {
        const current = metrics.evaluate(mctx, k);
        const stored = snapFigures?.[k] ?? (k === RESULT_METRIC ? legacyResultFigure(closure, current, snapCalc) : null);
        if (stored) {
          figures[k] = { ...stored, recorded: true, recordedAt: closure.createdAt, closureId: closure.id };
          if (stored.value !== current.value || stored.formula !== current.formula) {
            comparison.push({ key: k, label: stored.label, recorded: stored.value, recomputed: current.value, recordedFormula: stored.formula, currentFormula: current.formula, currentParameter: current.parameter });
          }
        } else {
          figures[k] = { ...current, recorded: false, note: 'Chiffre non enregistré à la clôture : calculé avec la formule courante.' };
        }
      }
      return { figures, comparison, recorded: true, closure };
    }

    function evaluateFigure(ctx, key, { periodKey } = {}) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      if (!metrics.metrics.has(key)) fail('NOT_FOUND', 'Chiffre inconnu.', { key });
      const { figures, comparison } = figuresFor(state, userId, [key], { periodKey });
      return { ...figures[key], comparison: comparison[0] ?? null };
    }

    function closingOf(state, userId, period, cs) {
      if (!period) return { possible: false, reason: 'Cycle à configurer', preview: null };
      if (period.status === CODES_LISTES['bilans.statut'].closed) return { possible: false, reason: 'Période déjà close', preview: null };
      if (period.status !== 'ended') return { possible: false, reason: `La période n’est pas terminée (fin le ${period.end})`, preview: null };
      try {
        return { possible: true, reason: null, preview: closingContract(state, userId, socle, period.key).preview };
      } catch (err) {
        if (!err.code) throw err;
        return { possible: false, reason: err.message, preview: null, firstOpenKey: cs?.firstOpen.key ?? null };
      }
    }

    const reads = createReads(socle, {
      requireComposition,
      figuresFor,
      metricContext: (state, userId, options) => metricContext(state, userId, socle, options),
      cycleState,
      closuresOf,
      closureCapsMapOf,
      closureSnapshotOf,
    });

    // Projets de la vie : budget attribué, ventilation, dépassements, retours (voir projects.mjs).
    const projects = createProjects(socle, { requireComposition, cycleState, figuresFor });

    // Règlements par cycle : projets de la vie × derniers cycles, séparés budget / patrimoine (voir reglements-par-cycle.mjs).
    const reglementsParCycle = createReglementsParCycle(socle, { requireComposition, cycleState }, reads, projects);

    // Gestion du projet de vie : lecture de pilotage du projet unique (voir life.mjs).
    const life = createLife(socle, { figuresFor, closuresOf, closingOf }, reads, projects);

    // Bilans des cycles : tous les faits de chaque période et ses faits marquants (voir bilans.mjs).
    const bilans = createBilans(socle, { requireComposition, cycleState, figuresFor }, reads);

    /**
     * Écriture de la clôture d'une période (dans une commande) : clôture avec l'instantané des chiffres et le bilan,
     * capitalisation unique du résultat. `journey` garde le parcours suivi sur la page, s'il existe.
     */
    function recordClosure(tx, input, { journey } = {}) {
      // Chaque tentative relit sa vue gelée avant la première écriture. Deux soldes égaux peuvent
      // provenir de mouvements différents, donc aucun bilan ne survit à un conflit de révision.
      const { comp, cycle, period, mctx, result, preview } = closingContract(tx.before, tx.userId, socle, input.periodKey);
      const resultCents = preview.resultCents;
      // Le montant confirmé doit être celui qui sera capitalisé : sinon relecture demandée (C02).
      exigerRelecture(input.expectedResultCents, resultCents, () => fail('CLOSING_PREVIEW_STALE', 'Les données ont changé depuis l’aperçu : relire le montant avant de confirmer.', { expectedResultCents: input.expectedResultCents, preview }));
      const figures = metrics.evaluateMany(mctx, [...metrics.metrics.keys()]);
      // Étalement multi-cycles (Évolution C, actif uniquement si financement.etalementActif = true) :
      // dote les enveloppes étalées éligibles et consigne l'épargne affectée au patrimoine, sans toucher à resultCents.
      let provisionsCloture = null;
      if (socle.modules.financement.etalementActif(tx.before)) {
        const details = [];
        for (const e of socle.lecture(tx.before, 'fnEnveloppes').toutes().values()) {
          if (e.provisionPeriods == null || !e.regime || e.released) continue;
          const eligible = e.periodProvisionCents > 0 && (!e.provisionStartKey || e.provisionStartKey <= period.key);
          const { periodDotationCents, nextProvisionedCents, earmarkedAfterCents } = dotationEtalement(e, eligible);
          if (eligible && nextProvisionedCents !== (e.provisionedCents ?? 0)) {
            socle.modules.financement.patchEnvelope(tx, e.id, { provisionedCents: nextProvisionedCents });
          }
          if (periodDotationCents > 0 || earmarkedAfterCents > 0) {
            const proj = budgetOfEnvelope(tx.before, e.id);
            details.push({
              envelopeId: e.id,
              budgetId: proj?.id ?? null,
              name: proj?.name ?? e.id,
              periodDotationCents,
              provisionedCents: nextProvisionedCents,
              earmarkedCents: earmarkedAfterCents,
              ceilingCents: e.ceilingCents ?? 0,
              paidCents: e.paidCents ?? 0,
            });
          }
        }
        if (details.length) {
          provisionsCloture = {
            epargneAffecteeProjetsCents: sommeChamp(details, 'earmarkedCents'),
            provisionsDotationPeriodeCents: sommeChamp(details, 'periodDotationCents'),
            epargneAffecteeDetails: details,
          };
        }
      }
      const bilan = { ...bilans.forClosure(tx, period, resultCents, figures, provisionsCloture), recordedAt: journey?.finalizedAt ?? today() };
      const sourceOperationIds = [...new Set(collectSources(result.inputs).filter((s) => s.kind === 'operation').map((s) => s.id))];
      // Le cycle clos et celui que sa clôture lance sont enregistrés avec leur ID_CYCLE (CL_cycles).
      const { cycles } = socle.modules.budget;
      cycles.ouvrirPeriodes(tx, cycle, { upToIndex: period.index + 1 });
      const frozenCaps = socle.modules.budget.capsMapOf(tx.before, comp.budgetId);
      const calculation = { metric: RESULT_METRIC, formula: result.formula, parameter: result.parameter, explanation: result.explanation, inputs: result.inputs.map((i) => ({ name: i.name, label: i.label, value: i.value })) };
      const stockBeforeCents = cents(preview.stockBefore);
      const stockAfterCents = bilan.patrimoine?.stockAfterCents ?? null;
      const projectsCents = bilan.patrimoine?.projectsCents ?? 0;
      const withdrawnCents = bilan.patrimoine?.withdrawnCents ?? 0;
      const closure = cycles.clore(tx, cycle, period, {
        periodLabel: period.label,
        resultCents,
        budgetBalanceAfterCents: 0,
        sourceOperationIds,
        // Plafonds des postes figés à la clôture dans M_snapshot_items (indicateur booléen sur la clôture).
        capsFrozen: true,
        // Colonnes scalaires financières de la clôture ; les instantanés métier/patrimoine vivent dans M_snapshots.
        bilanRecorded: true,
        capitalizedCents: bilan.patrimoine?.capitalizedCents ?? resultCents,
        receivedCents: bilan.flows?.receivedCents ?? 0,
        spentCents: bilan.flows?.spentCents ?? 0,
        deferredCount: journey?.deferred?.length ?? 0,
        // Épargne visée figée à la clôture : le cycle se juge partout sur elle, même si elle change ensuite.
        savingsTargetCents: bilan.flows.savingsTargetCents,
      });
      const cap = socle.modules.patrimoine.buildCapitalization(tx, {
        patrimoineId: comp.patrimoineId,
        amountCents: resultCents,
        date: period.end,
        label: `Résultat ${period.label}`,
        source: { kind: 'closure', id: closure.id },
      });
      M_EXT_L_freeze(tx, {
        id: closure.id,
        scope: 'closure',
        entityId: closure.id,
        payload: {
          cycleLinkId: cycle.id,
          periodKey: period.key,
          patrimoineId: comp.patrimoineId,
          capitalizationId: cap.id,
          resultCents,
          stockBeforeCents,
          stockAfterCents,
          projectsCents,
          withdrawnCents,
          ...(provisionsCloture ? {
            epargneAffecteeProjetsCents: provisionsCloture.epargneAffecteeProjetsCents,
            provisionsDotationPeriodeCents: provisionsCloture.provisionsDotationPeriodeCents,
          } : {}),
          calculation,
          figures,
          bilan,
          ...(journey ? { journey } : {}),
        },
        items: [
          ...Object.entries(frozenCaps).map(([costCenterRef, capCents], idx) => ({
            kind: 'cap',
            item_key: costCenterRef,
            rang: idx + 1,
            payload: { capCents },
          })),
          ...(bilan.projects ?? []).map((p, idx) => ({
            kind: 'project',
            item_key: `${idx + 1}:${p.budgetId ?? ''}`,
            rang: idx + 1,
            payload: {
              fundingSource: p.fundingSource ?? ETATS.source.cycle,
              budgetId: p.budgetId,
              coreProjectId: p.coreProjectId ?? null,
              name: p.name ?? '',
              paidCents: p.paidCents ?? 0,
              paymentCount: p.paymentCount ?? 0,
              allocationCents: p.allocationCents ?? null,
              allocationDate: p.allocationDate ?? null,
              allocatedInPeriod: Boolean(p.allocatedInPeriod),
              paidToDateCents: p.paidToDateCents ?? 0,
            },
          })),
          ...(provisionsCloture?.epargneAffecteeDetails ?? []).map((pr, idx) => ({
            kind: 'provision',
            item_key: pr.envelopeId,
            rang: idx + 1,
            payload: pr,
          })),
        ],
      });
      return { closureId: closure.id, capitalizationId: cap.id };
    }

    // Parcours de clôture : complétude du cycle, décisions, finalisation qui lance le cycle suivant (voir closing.mjs).
    const closing = createClosing(
      socle,
      {
        requireComposition, compositionOf, cycleOf, closuresOf, closingOf, figuresFor, recordClosure, closureView,
        cycleState: (state, cycle) => cycleState(state, cycle),
      },
      reads,
    );

    // Météo BPM : l'état des deux sections, les prévisions et les tendances, lus dans les lectures ci-dessus (voir meteo.mjs).
    const calendarReads = createCalendarSources({ reads, projects });
    const meteo = createMeteo({ life, projects, bilans, reads, calendar: () => socle.modules.calendar,
      seuils: (ctx) => { const state = socle.stateOf(ctx); return Object.fromEntries(['meteoOrage', 'horizonPrevisions', 'horizonObjectifs', 'epargneAtteinte'].map((f) => [f, seuilOf(parameters, state, f)])); } });

    // Une écriture atomique compose les deux middlewares ; la révision de composition
    // protège le formulaire agrégé existant, sans stocker ses règles financières dans BPM.
    function applyVision(tx, comp, input, { touch = true } = {}) {
      socle.modules.budget.patchObjectives(tx, comp.budgetId, input);
      socle.modules.patrimoine.patchProjectionSettings(tx, comp.patrimoineId, input);
      if (touch) om.update(tx, comp, {});
    }

    /**
     * Horloge commune des sections : une seule lecture de l'état du cycle (période, phase, jours restants, verrou),
     * la même pour toutes les sections. Le verrou reste une garde sur les écritures (operationGuard) : cette lecture
     * ne fait que le dire. Phases : `to_configure` (pas de cycle), `running` (en cours), `to_close` (un cycle terminé
     * attend sa clôture : il est en clôture et le suivant attend).
     */
    function cycleClock(ctx) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      const comp = compositionOf(state, userId);
      const cycle = comp ? cycleOf(state, comp.id) : null;
      const cs = PREDICATS_ETATS.estCycleActif(cycle?.state) ? cycleState(state, cycle) : null;
      if (!cs) return { phase: 'to_configure', period: null, current: null, daysLeft: null, lock: { enabled: verrouActif(socle, state), active: false, from: null, periodKey: null } };
      const pending = cloturesActives(socle, state) ? awaitingClosure(cs) : null;
      const lockEnabled = verrouActif(socle, state);
      const view = (p) => ({ key: p.key, idCycle: p.idCycle, label: p.label, start: p.start, end: p.end, status: p.status, opened: p.opened });
      const current = view(cs.current);
      const daysLeft = joursRestants(cs.current.end, today());
      return {
        phase: pending ? 'to_close' : 'running',
        period: pending ? view(cs.firstOpen) : current,
        current,
        daysLeft,
        lock: { enabled: lockEnabled, active: !!pending && lockEnabled, from: pending && lockEnabled ? pending.from : null, periodKey: pending?.periodKey ?? null },
      };
    }

    const kit = { om, metrics, parameters, requireComposition, lifeProjects, closureView, figuresFor, evaluateFigure, closingOf, reads, projects, life, bilans, recordClosure, closing, calendarReads, meteo, applyVision };
    const importBancaire = createImportBancaire(socle, kit);
    return {
      compositionOf,
      cycleClock,
      metricContext: (state, userId, options) => metricContext(state, userId, socle, options),
      reads,
      projects,
      reglementsParCycle,
      life,
      bilans,
      meteo,
      importBancaire,
      calendarSources: calendarReads,

      ...principalCommands(socle, kit),
    };
  },

  ...bpmInspection,

  routes: bpmRoutes,
};
