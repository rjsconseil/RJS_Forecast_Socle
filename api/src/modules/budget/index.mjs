// Budget Management (niveau 2, middleware). Budgets (« Projet de vie » unique par user,
// Budgets standards des projets de la vie), centres de coût et opérations prévues / réalisées.
// Il fournit les variables sources des calculs ; il ne présente aucun chiffre lui-même.
// Ses interfaces sont des interfaces de test : la création métier passe par le niveau applicatif.
import { projectVariables, fundingChecks } from './project-analysis.mjs';
import { tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { budgetConsommationsLectures, budgetLectures } from './lectures.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { check } from '../../../../m_moteur/api/m_objects/m_inspector.mjs';
import { entierPositif, integer, money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { TASK_COST_MODES, essentielDe } from './funding-rules.mjs';
import { budgetLines, CAP_LEVEL_PCT, capLevelOf, capReport, costCenterRefOf, isNearCap, NEAR_CAP_USED_PCT, periodSum } from './lines.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
export { budgetLines, CAP_LEVEL_PCT, capLevelOf, capReport, isNearCap, NEAR_CAP_USED_PCT };
import { createFunding } from './funding-commands.mjs';
import { fundingExtensions, reagirStatutTache, verifierDeplacementTache } from './funding-extensions.mjs';
import { financementBridgeExtensions, linkBudgetEnvelope } from './funding-fn-bridge.mjs';

import { createBudgetViews, DIRECTIONS, toEuros } from './views.mjs';
import { createBudgetGuards } from './guards.mjs';
import { operationCommands } from './operations.mjs';
import { recurrenceCommands } from './recurrence-commands.mjs';
import { capsMapOf, plafondCommands } from './plafonds.mjs';
import { structureCommands } from './structure.mjs';
import { cycleCommands } from './cycles.mjs';
import { gestesDuBudget } from './gestes.mjs';
import { porteePersonnelle } from './personnel.mjs';
import { ouvrirBudgetPartage } from './partage/index.mjs';
import { LIENS_PARTAGES, partageNatures, partageSchema } from './partage/schema.mjs';
import { limiteDeStructure } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { m_declareFamilyParameter } from '../../../../m_moteur/api/m_settings/m_rights.mjs';

m_declareFamilyParameter('budget.centresStandards', 'formats');

/** Limite de structure (montrée dans Réglages) : nombre de périodes d'un objectif de surplus. */
const PERIODES_SURPLUS = limiteDeStructure('objectif.periodesSurplus');
export { DIRECTIONS };
const LIFE_BUDGET_NAME = 'Projet de vie';

/** Centres standards par défaut [P] : administrables (C08), filtrés par type d'utilisateur. */
const DEFAULT_STANDARD_CENTERS = [
  { key: 'salaires', label: "Salaires et revenus d'activité", direction: 'income' },
  { key: 'autresRevenus', label: 'Autres revenus', direction: 'income' },
  { key: 'allocations', label: 'Allocations familiales', direction: 'income', userTypes: ['famille'] },
  { key: 'logement', label: 'Logement', direction: 'charge' },
  { key: 'alimentation', label: 'Alimentation', direction: 'charge' },
  { key: 'transport', label: 'Transport', direction: 'charge' },
  { key: 'sante', label: 'Santé', direction: 'charge' },
  { key: 'loisirs', label: 'Loisirs', direction: 'charge' },
  { key: 'enfants', label: 'Enfants et scolarité', direction: 'charge', userTypes: ['famille'] },
  { key: 'divers', label: 'Divers', direction: 'charge' },
];


export default {
  id: 'budget',
  // Lectures nommées : chaque lot calculé par la base, déclaré ici (m_readings.mjs).
  lectures: budgetLectures,
  consommationsLectures: budgetConsommationsLectures,
  // Pistons d'admission M_EXT_0_* vers les organes moteur M6→M9 (DAG étage 0).
  M_EXT_sql: [
    {
      bus: 'M_EXT_0_movements',
      tablesRequises: ['MQ_operations'],
      sql: `SELECT o.user_id, o.id, o."budgetId" AS conteneur_id,
                   CASE WHEN o."lineRef" IS NOT NULL THEN 'ligne' WHEN o."taskId" IS NOT NULL THEN 'task' END AS element_type,
                   coalesce(o."lineRef", o."taskId") AS element_id,
                   o.direction AS sens, o."realizedAmountCents" AS montant, o."amountCents" AS montant_prevu,
                   o.date AS date_prevue, o."realizedDate" AS date_effective,
                   coalesce(o."accountingDate", o."realizedDate") AS date_imputation,
                   (o.status = 'realized') AS regle, (o.status IN ('planned', 'realized')) AS compte,
                   (o.status = 'cancelled') AS annule,
                   CASE WHEN o.shared AND o.nature = 'versement' THEN 'cagnotte' ELSE coalesce(o."fundingSource", o."plannedFundingSource") END AS source_financement,
                   coalesce(o."costCenterId", CASE WHEN o."standardCostCenter" IS NOT NULL THEN 'std:' || o."standardCostCenter" END) AS poste_ref,
                   o.label AS libelle, o."recurrenceId" AS serie_id, o."occurrenceDate" AS occurrence_date,
                   coalesce(o."independentIncome", false) AS gain_independant, 'MQ_operations'::text AS origin_table,
                   o.shared AS partage,
                   -- Une dépense d'un budget partagé paie le projet qu'elle désigne ; un versement remplit la cagnotte de ce projet.
                   CASE WHEN o.shared AND o.nature IN ('depense', 'versement') THEN o."projectRef" END AS cible_id,
                   CASE WHEN o.shared AND o.nature = 'versement' THEN 'alimentation' ELSE 'courant' END AS sorte_flux
            FROM "MQ_operations" o`,
    },
    {
      bus: 'M_EXT_0_series',
      tablesRequises: ['MB_recurrences'],
      sql: `SELECT r.user_id, r.id, r."budgetId" AS conteneur_id,
                   CASE WHEN r."taskId" IS NOT NULL THEN 'task'::text END AS element_type,
                   r."taskId" AS element_id,
                   r.direction AS sens, r."amountCents" AS montant, r.cadence,
                   r."firstDate" AS date_debut, r."endDate" AS date_fin, r."cancelledAt" AS annulee,
                   NULL::text AS source_financement,
                   coalesce(r."costCenterId", CASE WHEN r."standardCostCenter" IS NOT NULL THEN 'std:' || r."standardCostCenter" END) AS poste_ref,
                   r.label AS libelle, 'MB_recurrences'::text AS origin_table,
                   r.shared AS partage
            FROM "MB_recurrences" r`,
    },
    {
      bus: 'M_EXT_0_events',
      tablesRequises: ['MQ_operations'],
      sql: `SELECT o.user_id, o.id, 'operation'::text AS sorte, o.date AS date_evt, o.label AS libelle,
                   o.status AS statut, o."budgetId" AS conteneur_id, o."taskId" AS element_id,
                   CASE WHEN o.status = 'realized' THEN coalesce(o."realizedAmountCents", o."amountCents") ELSE o."amountCents" END AS montant
            FROM "MQ_operations" o
            WHERE o.status IN ('planned', 'realized') AND o.shared IS NOT TRUE`,
    },
    {
      bus: 'M_EXT_0_envelope_links',
      tablesRequises: ['M_envelopes', 'MP_core_projects', 'MB_budgets'],
      sql: `SELECT e.user_id, e.id AS enveloppe_id, b.id AS conteneur_id
            FROM "M_envelopes" e
            JOIN "MP_core_projects" p ON (p.user_id, p."envelopeId") = (e.user_id, e.id)
            JOIN "MB_budgets" b ON (b.user_id, b."coreProjectId") = (p.user_id, p.id) AND b.role = 'standard'
            WHERE e."targetType" = 'coreProject'`,
    },
    {
      bus: 'M_EXT_0_items',
      tablesRequises: ['M_envelopes', 'MP_core_projects', 'MP_tasks'],
      sql: `SELECT e.user_id, e.id AS enveloppe_id, 'task'::text AS element_type, t.id AS element_id,
                   t."allocatedShareCents" AS part_allouee, t."plannedHours" AS unite_prevue,
                   coalesce(t."spentHours", 0) AS unite_passee, (t.status = 'done') AS termine,
                   t."budgetGaugeCents" AS jauge_stockee, t."effectiveSpentCents" AS depense_stockee
            FROM "M_envelopes" e
            JOIN "MP_core_projects" p ON (p.user_id, p."envelopeId") = (e.user_id, e.id)
            JOIN "MP_tasks" t ON (t.user_id, t."projectId") = (p.user_id, p.id)
            WHERE e."targetType" = 'coreProject'`,
    },
    {
      bus: 'M_EXT_0_taxonomy',
      tablesRequises: ['MB_cost_centers'],
      sql: `SELECT c.user_id, c.id AS ref, c.id AS cle, c.label AS libelle, c.direction AS sens,
                   (1000000 + c.ord)::integer AS ordre, 'MB_cost_centers'::text AS origin_table
            FROM "MB_cost_centers" c
            WHERE c.shared IS NOT TRUE`,
    },
  ],
  // Gardes M_EXT_G_* et hooks M_EXT_H_* déclaratifs exécutés automatiquement par M_EXT_L_mutate dans la portée P1.
  M_EXT_G_FundedTaskMove: {
    kind: 'task',
    mode: 'update',
    verifier: verifierDeplacementTache,
  },
  M_EXT_H_ReturnOnTaskDone: {
    kind: 'task',
    mode: 'update',
    apres: reagirStatutTache,
  },
  M_EXT_H_SyncBudgetNameToProject: {
    kind: 'coreProject',
    mode: 'update',
    apres(tx, project, _avant, socle) {
      // Un projet renommé renomme le Budget dont il est la racine : listes, registre et alertes gardent le même nom.
      for (const b of socle.om.list(tx.draft, 'budget', (x) => x.coreProjectId === project.id && PREDICATS_ETATS.estBudgetDeProjet(x.role) && x.name !== project.title)) {
        socle.om.update(tx, b, { name: project.title });
      }
    },
  },
  M_EXT_G_ValidExpenseCategory: {
    kind: 'chargeCategory',
    mode: '*',
    verifier(tx, donnees, courant, socle) {
      const ref = donnees.costCenterRef ?? courant?.costCenterRef;
      if (!courant) {
        const center = socle.modules.budget.costCentersOf(tx.draft, tx.userId).find((c) => c.ref === ref);
        if (!center) fail('REFERENCE_NOT_FOUND', 'Poste inconnu pour ce user.', { field: 'costCenterRef', ref });
        if (center.direction !== ETATS.sens.charge) fail('INCOMPATIBLE_REFERENCE', 'Une catégorie de dépense se range dans un centre de charges.', { field: 'costCenterRef' });
      }
      const archived = donnees.archived ?? courant?.archived ?? false;
      const label = donnees.label ?? courant?.label;
      if (!archived) {
        const same = (k) => k.id !== (courant?.id ?? null) && k.costCenterRef === ref && k.label.toLocaleLowerCase('fr') === label.toLocaleLowerCase('fr');
        if (socle.modules.budget.categoriesOf(tx.draft, tx.userId).some(same)) {
          fail('UNIQUENESS_VIOLATION', `La catégorie « ${label} » existe déjà dans ce centre.`, { field: 'label' });
        }
      }
    },
  },
  label: 'Budget Management',
  level: 2,
  role: 'metier',
  dependsOn: ['users', 'core', 'cycle', 'financement'],
  // Un budget partagé s'ouvre au nom de l'application qui le demande : tous ses gestes gardent sa signature.
  facades: ['ouvrirPartage'],
  // P4 · Lecture déclarée : les natures des dépendances que ce middleware lit.
  reads: ['user', 'coreProject', 'task', 'envelope', 'envelopeOverrun', 'envelopeRequest', 'envelopeReturn'],
  kinds: {
    budget: {
      collection: 'budgets',
      prefix: 'bud',
      // Une ligne d'un budget partagé n'appartient qu'à son service (partage/) : le reste du compte ne l'atteint pas.
      reserve: 'shared',
      label: 'Budget',
      // Un budget partagé n'a pas de racine dans le noyau ; les autres en ont toujours une (contrôle g_MB_budgets_racine).
      references: { coreProjectId: { kind: 'coreProject' }, parentBudgetId: { kind: 'budget' } },
    },
    budgetCap: {
      collection: 'budgetCaps',
      prefix: 'bcap',
      label: 'Plafond de poste',
      references: { budgetId: { kind: 'budget', required: true } },
    },
    // Le cadre du cycle d'un budget (cycles.mjs) : sa liaison, ses cycles ouverts avec leur ID_CYCLE, ses clôtures.
    cycleLink: { collection: 'cycleLinks', prefix: 'cyc', reserve: 'shared', label: 'Liaison de cycle', references: { budgetId: { kind: 'budget', required: true } } },
    cyclePeriod: { collection: 'cycles', prefix: 'cyp', label: 'Cycle', references: { cycleLinkId: { kind: 'cycleLink', required: true } } },
    closure: {
      collection: 'closures',
      prefix: 'clo',
      reserve: 'shared',
      label: 'Clôture de période',
      references: { cycleLinkId: { kind: 'cycleLink', required: true }, budgetId: { kind: 'budget', required: true }, ...LIENS_PARTAGES.closure },
    },
    costCenter: {
      collection: 'costCenters',
      prefix: 'cc',
      reserve: 'shared',
      label: 'Poste personnalisé',
      references: { budgetId: { kind: 'budget' } },
    },
    /** Catégorie personnalisée d'un centre de charges : regroupe des dépenses précises, avec un plafond facultatif. */
    chargeCategory: { collection: 'chargeCategories', prefix: 'cat', label: 'Catégorie de dépense' },
    operation: {
      collection: 'operations',
      prefix: 'op',
      reserve: 'shared',
      label: 'Opération',
      references: { budgetId: { kind: 'budget', required: true }, costCenterId: { kind: 'costCenter' }, categoryId: { kind: 'chargeCategory' }, recurrenceId: { kind: 'recurrence' }, taskId: { kind: 'task' }, ...LIENS_PARTAGES.operation },
    },
    recurrence: {
      collection: 'recurrences',
      prefix: 'rec',
      reserve: 'shared',
      label: 'Opération récurrente (définition)',
      references: { budgetId: { kind: 'budget', required: true }, costCenterId: { kind: 'costCenter' }, categoryId: { kind: 'chargeCategory' }, taskId: { kind: 'task' }, ...LIENS_PARTAGES.recurrence },
    },
    ...partageNatures,
  },
  M_EXT_C_schema: partageSchema,

  migrations: [
    {
      from: ['j1-store/0.2', 'socle-store/0.3', 'socle-store/0.4'],
      id: 'budget-recurrences-et-plafonds',
      description: 'Opérations : champs récurrence, occurrence, note et tâche ajoutés vides ; Budgets : plafonds par centre vides. Aucun montant ni date modifié.',
      apply(draft, tx) {
        const changes = [];
        for (const o of tous(draft.operations)) {
          if (!('recurrenceId' in o)) {
            Object.assign(o, { recurrenceId: null, occurrenceDate: null, note: null, taskId: null });
            tx.updated.push({ kind: 'operation', id: o.id });
            changes.push(`${o.id} : ponctuelle (aucune récurrence)`);
          }
        }
        return changes;
      },
    },
  ],

  parameters: [
    {
      key: 'budget.centresStandards',
      label: 'Postes standards',
      group: 'Budget',
      type: 'list',
      description: "[P] Centres proposés à tous les users. `userTypes` restreint un centre à certains types d'utilisateur (C08).",
      default: DEFAULT_STANDARD_CENTERS,
      validate(value) {
        const keys = value.map((c) => c?.key);
        for (const c of value) {
          if (typeof c?.key !== 'string' || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(c.key) || typeof c.label !== 'string' || !DIRECTIONS.includes(c.direction)) {
            fail('VALIDATION', 'Chaque centre standard a une clé, un libellé et un sens (income ou charge).', { center: c });
          }
        }
        if (new Set(keys).size !== keys.length) fail('VALIDATION', 'Clés de centre en double.');
      },
    },
    {
      key: 'budget.consolidationActive',
      label: 'Consolidation financière multi-budgets',
      group: 'Budget',
      type: 'boolean',
      scope: 'global',
      default: false,
      modulableParApplication: true,
      description: 'Oui : la vue d’impact publie deux consolidations distinctes (trésorerie bancaire à date réelle et comptable cycle à date d’imputation) et le contrôle C05 vérifie leur cohérence. Non : chaque budget reste présenté séparément sans total consolidé.',
    },
    {
      key: 'budget.categoriesChargesActives',
      label: 'Catégories de dépenses (sous-niveau de poste)',
      group: 'Budget',
      type: 'boolean',
      scope: 'global',
      default: false,
      modulableParApplication: true,
      description: 'Oui : active les catégories personnalisées (MB_charge_categories) comme sous-niveau optionnel des postes de charges dans les applications. Non : seuls les postes standards et personnalisés sont utilisés.',
    },
  ],

  variables: [
    ...projectVariables,
    { name: 'budget.revenusRealises', label: 'Revenus réalisés', unit: 'EUR', description: 'Somme des revenus réalisés datés dans la période, Budget « Projet de vie ».', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'income', realized: true }) },
    { name: 'budget.chargesRealisees', label: 'Charges réalisées', unit: 'EUR', description: 'Somme des charges réalisées datées dans la période, Budget « Projet de vie ».', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'charge', realized: true }) },
    { name: 'budget.revenusPrevus', label: 'Revenus prévus', unit: 'EUR', description: 'Somme des montants prévus des revenus (opérations et occurrences attendues) dont la date prévue est dans la période, réglés ou non.', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'income', realized: false }) },
    { name: 'budget.chargesPrevues', label: 'Charges prévues', unit: 'EUR', description: 'Somme des montants prévus des charges (opérations et occurrences attendues) dont la date prévue est dans la période, réglées ou non.', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'charge', realized: false }) },
    { name: 'budget.resteARecevoir', label: 'Revenus restant à recevoir', unit: 'EUR', description: 'Montants prévus des revenus non reçus (opérations et occurrences attendues) dont la date prévue est dans la période.', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'income', realized: false, remaining: true }) },
    { name: 'budget.revenusAnticipes', label: 'Revenus reçus d’avance', unit: 'EUR', description: 'Revenus prévus dans la période mais reçus avant son début : ils comptent dans le réalisé de la période où ils ont été reçus.', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'income', realized: false, advance: true }) },
    { name: 'budget.chargesAnticipees', label: 'Charges payées d’avance', unit: 'EUR', description: 'Charges prévues dans la période mais payées avant son début : elles comptent dans le réalisé de la période où elles ont été payées.', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'charge', realized: false, advance: true }) },
    { name: 'budget.resteAPayer', label: 'Dépenses restant à payer', unit: 'EUR', description: 'Montants prévus des dépenses non payées (opérations et occurrences attendues) dont la date prévue est dans la période.', resolve: (ctx, socle) => periodSum(ctx, socle, { direction: 'charge', realized: false, remaining: true }) },
  ],

  extensions: {
    /** L'ancre de vie d'un user : le Budget « Projet de vie » et sa racine noyau (consommé par Patrimoine, sans dépendance). */
    lifeAnchor(state, userId, socle) {
      const life = socle.om.list(state, 'budget', (b) => b.userId === userId && PREDICATS_ETATS.estBudgetDeVie(b.role))[0];
      return life ? { id: life.id, coreProjectId: life.coreProjectId } : null;
    },
    // Financement des projets : garde de règlement et spécialisation `coreProject` sur le middleware Financement.
    ...fundingExtensions,
    ...financementBridgeExtensions,
    /** Enrichit les projets noyau qui servent de racine à un Budget. */
    coreProjectContext(state, projectId, socle) {
      const budgets = socle.om.list(state, 'budget', (b) => b.coreProjectId === projectId);
      const life = budgets.find((b) => PREDICATS_ETATS.estBudgetDeVie(b.role));
      const standard = budgets.find((b) => PREDICATS_ETATS.estBudgetDeProjet(b.role));
      const financial = { status: 'not-implemented', note: 'Provision et consommation monétaires des projets : contexte C05 ouvert.' };
      if (life) {
        const branches = socle.om
          .list(state, 'budget', (b) => PREDICATS_ETATS.estBudgetDeProjet(b.role) && b.parentBudgetId === life.id)
          .map((b) => ({ budgetId: b.id, budgetName: b.name, coreProjectId: b.coreProjectId, projectTitle: socle.om.get(state, 'coreProject', b.coreProjectId)?.title ?? null }));
        return { enrichment: { kind: 'life', label: 'Racine principale (projet de vie)', budgetId: life.id, budgetName: life.name, parentBudgetId: null, branches, financial } };
      }
      if (standard) {
        const parent = socle.om.get(state, 'budget', standard.parentBudgetId) ?? null;
        return {
          enrichment: { kind: 'standard', label: 'Racine de branche (projet de la vie)', budgetId: standard.id, budgetName: standard.name, parentBudgetId: standard.parentBudgetId, parentBudgetName: parent?.name ?? null, financial },
        };
      }
      return {};
    },
  },

  setup(socle) {
    // Le service est assemblé par sujet, derrière la même façade : vues et références (views.mjs), gardes (guards.mjs),
    // financement des projets (funding.mjs), opérations (operations.mjs), définitions récurrentes
    // (recurrence-commands.mjs), structure du budget (structure.mjs).
    const { om } = socle;
    const views = createBudgetViews(socle);
    const { lifeBudgetOf, costCentersOf, categoriesOf, categoryView, operationsOf, operationView, recurrenceView, lineView } = views;
    const funding = createFunding(socle, { lifeBudgetOf });
    /** Cadre du cycle d'un budget : liaison, cycles ouverts, clôtures. */
    const cycles = cycleCommands(socle);
    const plafonds = plafondCommands(om);
    /** Les gestes sur un mouvement ou une échéance, communs à tous les budgets. */
    const gestes = gestesDuBudget(om, plafonds);
    const base = { om, funding, plafonds, gestes, ...views, ...createBudgetGuards(socle, funding) };
    const kit = { ...base, personnel: porteePersonnelle(socle, base) };

    return {
      DIRECTIONS,
      cycles,
      /** Vrai si la consolidation financière multi-budgets (Évolution D / C05) est activée pour l'appelant. */
      consolidationActive: (etat) => socle.configService(etat)['budget.consolidationActive'] === true,
      /** Vrai si les catégories de dépenses (MB_charge_categories, Évolution E) sont activées pour l'appelant. */
      categoriesActives: (etat) => socle.configService(etat)['budget.categoriesChargesActives'] === true,
      exigerCategoriesActives(etat) {
        if (socle.configService(etat)['budget.categoriesChargesActives'] !== true) {
          fail('FORBIDDEN_BY_RULE', 'Les catégories de dépenses (MB_charge_categories) sont désactivées pour cette application.', { parameter: 'budget.categoriesChargesActives' });
        }
      },
      /** Budget tenu à plusieurs, ouvert par une application (partage/index.mjs). */
      ouvrirPartage: ouvrirBudgetPartage(socle, { cycles, plafonds, gestes }),
      /** Financement des projets de la vie : règles et commandes (enveloppe, parts, retours, demandes, dépassements). */
      funding,
      /** Lignes de budget d'une fenêtre ; par date prévue, les occurrences attendues viennent de la base quand elle les a préparées. */
      budgetLines: (state, budgetIds, options) => budgetLines(state, budgetIds, { ...options, echeances: socle.lecture(state, 'echeances') }),
      lineView,
      recurrenceView,
      lifeBudgetOf,
      costCentersOf,
      categoriesOf,
      categoryView,
      capReport,
      capsMapOf,
      operationsOf,
      operationView,

      migrateObjectives(tx, id, legacy) {
        if (!legacy) return;
        const b = om.owned(tx.draft, 'budget', id, tx.userId);
        const patch = {};
        if ('savingsTargetCents' in legacy && b.savingsTargetCents == null) patch.savingsTargetCents = legacy.savingsTargetCents ?? null;
        if ('surplus' in legacy && legacy.surplus && b.surplusTargetCents == null) {
          patch.surplusTargetCents = legacy.surplus.targetCents ?? null;
          patch.surplusPeriods = legacy.surplus.periods ?? null;
          patch.surplusStartKey = legacy.surplus.startKey ?? null;
        }
        if (Object.keys(patch).length) om.update(tx, b, patch);
      },
      /** Objectif d'excédent d'un budget de vie sur un cycle : cumul, provision et progression calculés par la base. */
      surplusProgress(state, budgetId, cycleLinkId) {
        const target = this.objectivesOf(state, budgetId).surplus;
        if (!target) return null;
        const p = socle.lecture(state, 'progressionExcedent').get(`${budgetId}|${cycleLinkId ?? ''}`);
        if (!p) fail('LOTS_ABSENTS', `La progression de l'objectif d'excédent du budget ${budgetId} n'a pas été calculée par la base.`, { lecture: 'progressionExcedent', budgetId });
        return {
          ...target, perPeriodCents: p.perPeriodCents, cumulatedCents: p.cumulatedCents, closedPeriods: p.closedPeriods, progressPct: p.progressPct,
          // Plan de l'objectif, calculé par la base avec la progression (11-budget.sql).
          plan: { endKey: p.endKey, targetToDateCents: p.targetToDateCents, gapCents: p.gapCents, onTrack: p.onTrack, remainingPeriods: p.remainingPeriods, remainingCents: p.remainingCents, requiredPerPeriodCents: p.requiredPerPeriodCents, reached: p.reached },
        };
      },
      objectivesOf: (state, id) => {
        const b = om.get(state, 'budget', id);
        const surplus = b?.surplusTargetCents != null && b?.surplusPeriods != null && b?.surplusStartKey
          ? { targetCents: b.surplusTargetCents, periods: b.surplusPeriods, startKey: b.surplusStartKey }
          : null;
        return { savingsTargetCents: b?.savingsTargetCents ?? null, surplus };
      },
      patchObjectives(tx, id, input) {
        if (!('savingsTarget' in input) && !('surplus' in input)) return;
        const b = om.owned(tx.draft, 'budget', id, tx.userId);
        const patch = {};
        if ('savingsTarget' in input) patch.savingsTargetCents = money('savingsTarget', input.savingsTarget, { nullable: true });
        if ('surplus' in input) {
          const sp = input.surplus;
          if (sp === null) {
            patch.surplusTargetCents = null;
            patch.surplusPeriods = null;
            patch.surplusStartKey = null;
          } else {
            // limite de structure (nombre de périodes de l'objectif d'excédent) : pas un réglage métier.
            patch.surplusTargetCents = money('surplus.target', sp?.target, { positive: true });
            patch.surplusPeriods = integer('surplus.periods', sp?.periods, { min: PERIODES_SURPLUS.min, max: PERIODES_SURPLUS.max });
            patch.surplusStartKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp?.startKey ?? '') ? sp.startKey : fail('VALIDATION', 'Période de départ AAAA-MM attendue.', { field: 'surplus.startKey' });
          }
        }
        om.update(tx, b, patch);
      },

      // ---------- builders ----------

      /** Budget « Projet de vie » : unique par user (VIE-01), nom imposé. */
      buildLifeBudget(tx, { coreProjectId }) {
        if (lifeBudgetOf(tx.draft, tx.userId)) fail('UNIQUENESS_VIOLATION', 'Ce user possède déjà son Budget « Projet de vie ».', { userId: tx.userId });
        if (om.list(tx.draft, 'budget', b => b.coreProjectId === coreProjectId).length) fail('UNIQUENESS_VIOLATION', 'Ce projet noyau sert déjà de racine à un Budget.', { coreProjectId });
        return om.create(tx, 'budget', { role: 'life', name: LIFE_BUDGET_NAME, coreProjectId, parentBudgetId: null });
      },

      /** Budget standard d'un projet de la vie : enfant du Budget « Projet de vie », racine noyau propre. */
      /**
       * `hourlyRateCents` : taux horaire du projet pour le budget consommé des tâches (facultatif, entier positif).
       * `taskCostMode` : calcul du budget des tâches (`time-left` par défaut, ou `time-spent`).
       */
      buildStandardBudget(tx, { coreProjectId, parentBudgetId, name, hourlyRateCents = null, taskCostMode = null, essential = false }) {
        const mode = taskCostMode === null || taskCostMode === undefined ? null : oneOf('taskCostMode', taskCostMode, TASK_COST_MODES);
        const ess = essentielDe(essential);
        const parent = om.owned(tx.draft, 'budget', parentBudgetId, tx.userId);
        if (!PREDICATS_ETATS.estBudgetDeVie(parent.role)) fail('INCOMPATIBLE_REFERENCE', 'Le père doit être le Budget « Projet de vie ».', { parentBudgetId });
        if (om.list(tx.draft, 'budget', (b) => b.coreProjectId === coreProjectId).length) {
          fail('UNIQUENESS_VIOLATION', 'Ce projet noyau sert déjà de racine à un Budget.', { coreProjectId });
        }
        const created = om.create(tx, 'budget', { role: 'standard', name: text('name', name, { required: true, max: 200 }), coreProjectId, parentBudgetId });
        linkBudgetEnvelope(tx, socle, created, {
          hourlyRateCents: entierPositif(hourlyRateCents) ? hourlyRateCents : undefined,
          taskCostMode: mode ?? undefined,
          essential: ess,
        });
        return created;
      },

      // ---------- commandes (par sujet) ----------
      ...operationCommands(socle, kit),
      ...recurrenceCommands(socle, kit),
      ...structureCommands(socle, kit),
    };
  },

  checks(state, socle) {
    const out = [];
    const budgets = tous(state.budgets);
    for (const u of tous(state.users)) {
      const lives = budgets.filter((b) => b.userId === u.id && PREDICATS_ETATS.estBudgetDeVie(b.role));
      out.push(check('VIE-01', 'integrity', 'budget', `Budget « Projet de vie » unique pour ${u.label}`, '≤ 1', `${lives.length}`, lives.length <= 1 ? 'passed' : 'failed', lives.map((b) => b.id)));
    }
    for (const b of budgets.filter((x) => PREDICATS_ETATS.estBudgetDeProjet(x.role))) {
      const parent = socle.om.get(state, 'budget', b.parentBudgetId);
      const shared = budgets.some((o) => o.id !== b.id && o.coreProjectId === b.coreProjectId) || socle.registry.extensions('rootHolders').some((holders) => holders(state, b.coreProjectId, socle).length > 0); // P1 : Budget ignore qui d'autre tient une racine
      const ok = PREDICATS_ETATS.estBudgetDeVie(parent?.role) && parent.userId === b.userId && !shared;
      out.push(check('BUD-BR-01', 'integrity', 'budget', `Budget standard ${b.name} : père « Projet de vie », racine propre`, 'père = Budget « Projet de vie » du même user ; racine non partagée', `père ${parent ? parent.role : 'absent'} ; racine ${shared ? 'partagée' : 'propre'}`, ok ? 'passed' : 'failed', [b.id, b.coreProjectId, b.parentBudgetId]));
    }
    const stdKeys = new Set(socle.parameters.value(state, 'budget.centresStandards').map((c) => c.key));
    const orphans = tous(state.operations).filter((o) => o.standardCostCenter && !stdKeys.has(o.standardCostCenter));
    out.push(check('BUD-CC-01', 'pathway', 'budget', 'Les opérations désignent un centre standard encore paramétré', '0 centre retiré', `${orphans.length} opération(s)`, orphans.length ? 'warning' : 'passed', orphans.map((o) => o.id)));
    // Catégories de dépenses : rangées dans un centre de charges du user ; une dépense catégorisée est une charge
    // du même user, dans le centre de sa catégorie (le plafond n'est jamais bloquant, la cohérence l'est).
    const centerRefs = new Map(tous(state.users).map((u) => [u.id, new Set(socle.modules.budget.costCentersOf(state, u.id).filter((c) => c.direction === ETATS.sens.charge).map((c) => c.ref))]));
    const categories = tous(state.chargeCategories);
    const badCategories = categories.filter((k) => !centerRefs.get(k.userId)?.has(k.costCenterRef));
    out.push(check('BUD-CAT-01', 'integrity', 'budget', 'Chaque catégorie de dépense est rangée dans un centre de charges de son user', '0 catégorie hors centre', `${badCategories.length} catégorie(s)`, badCategories.length ? 'warning' : 'passed', badCategories.map((k) => k.id)));
    const entries = [...tous(state.operations), ...tous(state.recurrences)].filter((o) => o.categoryId);
    const badEntries = entries.filter((o) => {
      const k = socle.om.get(state, 'chargeCategory', o.categoryId);
      return !k || k.userId !== o.userId || o.direction !== ETATS.sens.charge || k.costCenterRef !== costCenterRefOf(o);
    });
    out.push(check('BUD-CAT-02', 'integrity', 'budget', 'Une dépense catégorisée est une charge du même user, dans le centre de sa catégorie', '0 dépense incohérente', `${badEntries.length} sur ${entries.length}`, badEntries.length ? 'failed' : 'passed', badEntries.map((o) => o.id)));
    out.push(...fundingChecks(state, (userId, on) => {
      for (const provide of socle.registry.extensions('fundingPeriod')) {
        const period = provide(state, userId, on, socle);
        if (period) return period;
      }
      return null;
    }));
    return out;
  },

  debug: {
    views(state, scope, socle) {
      const inScope = (o) => scope === 'all' || o.userId === scope;
      const b = socle.modules.budget;
      return {
        budgets: tous(state.budgets)
          .filter((x) => inScope(x) && !x.shared)
          .map((x) => ({ budgetId: x.id, name: x.name, role: x.role, userId: x.userId, coreProjectId: x.coreProjectId, parentBudgetId: x.parentBudgetId })),
        categories: tous(state.chargeCategories)
          .filter(inScope)
          .map((k) => ({ categoryId: k.id, userId: k.userId, label: k.label, costCenterRef: k.costCenterRef, cap: toEuros(k.capCents), archived: !!k.archived })),
        recurrences: tous(state.recurrences)
          .filter((r) => inScope(r) && !r.shared)
          .map((r) => ({ recurrenceId: r.id, userId: r.userId, budgetId: r.budgetId, direction: r.direction, label: r.label, amount: toEuros(r.amountCents), cadence: r.cadence, firstDate: r.firstDate, endDate: r.endDate, costCenterRef: costCenterRefOf(r), categoryId: r.categoryId ?? null, settlementCount: tous(state.operations).filter((o) => o.recurrenceId === r.id).length })),
        operations: tous(state.operations)
          .filter((o) => inScope(o) && !o.shared)
          .map((o) => {
            const v = b.operationView(state, o);
            return { operationId: o.id, userId: o.userId, budgetId: o.budgetId, direction: o.direction, label: o.label, amount: v.amount, date: o.date, status: o.status, realizedAmount: v.realizedAmount, realizedDate: o.realizedDate, costCenterRef: v.costCenterRef, costCenterLabel: v.costCenterLabel, categoryId: v.categoryId, categoryLabel: v.categoryLabel, recurrenceId: o.recurrenceId ?? null, occurrenceDate: o.occurrenceDate ?? null };
          }),
      };
    },
    csv: {
      'recurrences.csv': { view: 'recurrences', columns: ['recurrenceId', 'userId', 'budgetId', 'direction', 'label', 'amount', 'cadence', 'firstDate', 'endDate', 'costCenterRef', 'categoryId', 'settlementCount'] },
      'categories.csv': { view: 'categories', columns: ['categoryId', 'userId', 'label', 'costCenterRef', 'cap', 'archived'] },
      'budgets.csv': { view: 'budgets', columns: ['budgetId', 'name', 'role', 'userId', 'coreProjectId', 'parentBudgetId'] },
      'operations.csv': { view: 'operations', columns: ['operationId', 'userId', 'budgetId', 'direction', 'label', 'amount', 'date', 'status', 'realizedAmount', 'realizedDate', 'costCenterRef', 'costCenterLabel', 'categoryId', 'categoryLabel', 'recurrenceId', 'occurrenceDate'] },
    },
  },

  routes(socle) {
    const s = socle.modules.budget;
    const LOTS_SANS_RELECTURE = { lotsApres: [] };
    return [
      ['GET', '/api/budget/budgets', ({ ctx }) => s.listBudgets(ctx)],
      ['GET', '/api/budget/budgets/:id', ({ ctx, params }) => s.readBudget(ctx, params.id)],
      ['GET', '/api/budget/cost-centers', ({ ctx }) => s.costCenters(ctx)],
      ['POST', '/api/budget/cost-centers', ({ ctx, body }) => s.addCustomCostCenter(ctx, body), LOTS_SANS_RELECTURE],
      ['POST', '/api/budget/operations', ({ ctx, body }) => s.createOperation(ctx, body), LOTS_SANS_RELECTURE],
      ['PUT', '/api/budget/operations/:id', ({ ctx, params, body }) => s.updateOperation(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['POST', '/api/budget/operations/:id/realize', ({ ctx, params, body }) => s.realizeOperation(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['POST', '/api/budget/operations/:id/cancel-realization', ({ ctx, params, body }) => s.cancelRealization(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['POST', '/api/budget/operations/:id/cancel', ({ ctx, params, body }) => s.cancelOperation(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['GET', '/api/budget/recurrences', ({ ctx, query }) => s.recurrences(ctx, { budgetId: query.get('budgetId') || undefined })],
      ['POST', '/api/budget/recurrences', ({ ctx, body }) => s.createRecurrence(ctx, body), LOTS_SANS_RELECTURE],
      ['PUT', '/api/budget/recurrences/:id', ({ ctx, params, body }) => s.updateRecurrence(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['POST', '/api/budget/recurrences/:id/settle', ({ ctx, params, body }) => s.settleOccurrence(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['PUT', '/api/budget/budgets/:id/caps', ({ ctx, params, body }) => s.setCaps(ctx, params.id, body), LOTS_SANS_RELECTURE],
      ['GET', '/api/budget/categories', ({ ctx, query }) => s.categories(ctx, { archived: query.get('archived') === 'true' })],
      ['POST', '/api/budget/categories', ({ ctx, body }) => s.createCategory(ctx, body), LOTS_SANS_RELECTURE],
      ['PUT', '/api/budget/categories/:id', ({ ctx, params, body }) => s.updateCategory(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ];
  },
};
