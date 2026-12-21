// Budget Management — structure du budget : plafonds par poste, postes personnels, catégories de dépenses, et lectures
// d'interface de test (Budgets, postes, définitions).
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { objectsWith } from '../../moteur/m_stockage/m_index_memoire.mjs';
import { expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { costCenterRefOf } from './lines.mjs';
import { DIRECTIONS } from './views.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/moteur/m_etats.mjs';

/** Carte `{ [costCenterRef]: capCents }` des plafonds actifs d'un budget (depuis `MB_budget_caps`, zéro JSONB). */
export function capsMapOf(state, budgetId) {
  if (!budgetId || !state?.budgetCaps) return {};
  const out = {};
  for (const row of objectsWith(state.budgetCaps, 'budgetId', budgetId)) {
    if (PREDICATS_ETATS.estPlafondActif(row.state) && row.capCents != null) out[row.costCenterRef] = row.capCents;
  }
  return out;
}

/** Index des lignes `MB_budget_caps` d'un budget par référence de poste. */
function capRowsByRef(state, budgetId) {
  const byRef = new Map();
  if (!budgetId || !state?.budgetCaps) return byRef;
  for (const row of objectsWith(state.budgetCaps, 'budgetId', budgetId)) byRef.set(row.costCenterRef, row);
  return byRef;
}

/** Crée ou met à jour une ligne `MB_budget_caps` (sans suppression OM, état `active | pending | removed`). */
function upsertBudgetCap(tx, om, byRef, budgetId, costCenterRef, { state, capCents }) {
  const existing = byRef.get(costCenterRef);
  if (existing) {
    if (existing.state === state && (existing.capCents ?? null) === (capCents ?? null)) return false;
    om.update(tx, existing, { state, capCents });
    return true;
  }
  const created = om.create(tx, 'budgetCap', { budgetId, costCenterRef, state, capCents });
  byRef.set(costCenterRef, created);
  return true;
}

/** Commandes du middleware Budget ; `kit` : sa portée, ses vues et ses gardes (assemblés dans index.mjs). */
export function structureCommands(socle, kit) {
  const { om, costCentersOf, categoriesOf, uniqueCategoryLabel, categoryView, operationsOf, budgetView, recurrenceView } = kit;

  /** Même assiette pour l'écran et pour une écriture en cours, sans recompter les règlements des échéances. */
  function recurringAveragesOf(state, userId, budgetId) {
    const now = today();
    const recs = om.by(state, 'recurrence', 'budgetId', budgetId)
      .filter((r) => r.userId === userId && !r.cancelledAt && (!r.endDate || r.endDate >= now));
    const [totals] = socle.lecture(state, 'monthly').par('budgetId', budgetId);
    return { recs, incomeCents: totals?.incomeCents ?? 0, chargeCents: totals?.chargeCents ?? 0 };
  }

  return {
    recurringAveragesOf,

    /**
     * Un plafond partagé par poste, fixé une seule fois à la création de la charge. S'il n'y a pas encore
     * d'entrées, seuls les nouveaux postes concernés attendent le premier montant positif. Un poste laissé
     * sans plafond par l'utilisateur garde son choix, y compris à l'ajout d'une autre charge.
     */
    initRecurringCaps(tx, budgetId, newCharges = []) {
      const b = om.owned(tx.draft, 'budget', budgetId, tx.userId);
      if (!PREDICATS_ETATS.estBudgetDeVie(b.role)) return;
      const byRef = capRowsByRef(tx.draft, budgetId);
      const pending = new Set();
      for (const [ref, row] of byRef) if (PREDICATS_ETATS.estPlafondEnAttente(row.state)) pending.add(ref);
      for (const charge of newCharges) {
        const ref = costCenterRefOf(charge);
        if (!byRef.has(ref)) pending.add(ref);
      }
      if (!pending.size) return;
      const { recs, incomeCents } = recurringAveragesOf(tx.draft, tx.userId, budgetId);
      const active = new Set(recs.filter((r) => r.direction === ETATS.sens.charge).map(costCenterRefOf));
      const refs = [...pending].filter((ref) => active.has(ref));
      // L'application peut régler la formule des entrées types du mois.
      const total = socle.registry.extensions('recurringIncomeCents')[0]?.(tx.draft, b, socle) ?? incomeCents;
      let changed = false;
      if (total > 0 && refs.length) {
        for (const ref of refs) {
          const existing = byRef.get(ref);
          if (PREDICATS_ETATS.estPlafondActif(existing?.state)) continue;
          if (upsertBudgetCap(tx, om, byRef, budgetId, ref, { state: 'active', capCents: total })) changed = true;
        }
      } else {
        for (const ref of refs) {
          if (upsertBudgetCap(tx, om, byRef, budgetId, ref, { state: 'pending', capCents: null })) changed = true;
        }
      }
      if (changed) om.update(tx, b, {});
    },

    patchCaps(tx, budgetId, input = {}) {
      const b = om.owned(tx.draft, 'budget', budgetId, tx.userId);
      const byRef = capRowsByRef(tx.draft, budgetId);
      const currentActive = capsMapOf(tx.draft, budgetId);
      // `merge` : seuls les centres fournis changent (null retire leur plafond) ; sinon la liste remplace tout.
      const caps = input.merge === true ? { ...currentActive } : {};
      for (const [ref, amount] of Object.entries(input.caps ?? {})) {
        if (amount === null || amount === '') {
          delete caps[ref];
          continue;
        }
        if (!costCentersOf(tx.draft, tx.userId).some((c) => c.ref === ref && c.direction === ETATS.sens.charge)) fail('REFERENCE_NOT_FOUND', 'Plafond sur un centre de charges inconnu.', { field: `caps.${ref}` });
        caps[ref] = money(`caps.${ref}`, amount, { positive: true });
      }
      for (const [ref, row] of byRef) {
        if (!PREDICATS_ETATS.estPlafondActif(row.state) && !PREDICATS_ETATS.estPlafondEnAttente(row.state)) continue;
        if (ref in caps || (input.merge && !Object.hasOwn(input.caps ?? {}, ref))) continue;
        upsertBudgetCap(tx, om, byRef, budgetId, ref, { state: 'removed', capCents: null });
      }
      for (const [ref, capCents] of Object.entries(caps)) {
        upsertBudgetCap(tx, om, byRef, budgetId, ref, { state: 'active', capCents });
      }
      om.update(tx, b, {});
      return b;
    },

    /** Plafonds facultatifs par centre et par période (centimes), sur un Budget du user. */
    async setCaps(ctx, budgetId, input = {}) {
      await om.command('setCaps', ctx, input, (tx) => {
        om.checkRevision(om.owned(tx.draft, 'budget', budgetId, tx.userId), expectedRevisionOf(input));
        this.patchCaps(tx, budgetId, input);
        return { budgetId };
      });
      return budgetView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'budget', budgetId));
    },

    recurrences(ctx, { budgetId } = {}) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      return om
        .list(state, 'recurrence', (r) => r.userId === userId && !r.cancelledAt && (!budgetId || r.budgetId === budgetId))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((r) => recurrenceView(state, r));
    },

    buildCostCenter(tx, input) {
      return om.create(tx, 'costCenter', { label: text('label', input.label, { required: true, max: 120 }), direction: oneOf('direction', input.direction, DIRECTIONS) });
    },

    async addCustomCostCenter(ctx, input = {}) {
      const r = await om.command(
        'addCustomCostCenter',
        ctx,
        input,
        (tx) => ({ costCenterId: this.buildCostCenter(tx, input).id }),
        { creation: true },
      );
      return { replayed: r.replayed, costCenters: costCentersOf(socle.stateOf(ctx), ctx.userId), costCenterId: r.costCenterId };
    },

    // ---------- catégories de dépenses (plafond facultatif, jamais bloquant) ----------

    categories(ctx, { archived = false } = {}) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      return categoriesOf(state, userId, { archived }).map((k) => categoryView(state, k));
    },

    async createCategory(ctx, input = {}) {
      const r = await om.command(
        'createChargeCategory',
        ctx,
        input,
        (tx) => {
          const ref = text('costCenterRef', input.costCenterRef, { required: true, max: 120 });
          const center = costCentersOf(tx.draft, tx.userId).find((c) => c.ref === ref);
          if (!center) fail('REFERENCE_NOT_FOUND', 'Poste inconnu pour ce user.', { field: 'costCenterRef', ref });
          if (center.direction !== ETATS.sens.charge) fail('INCOMPATIBLE_REFERENCE', 'Une catégorie de dépense se range dans un centre de charges.', { field: 'costCenterRef' });
          const label = uniqueCategoryLabel(tx.draft, tx.userId, ref, text('label', input.label, { required: true, max: 120 }));
          const capCents = input.cap === undefined || input.cap === null || input.cap === '' ? null : money('cap', input.cap, { positive: true });
          return { categoryId: om.create(tx, 'chargeCategory', { label, costCenterRef: ref, capCents, archived: false }).id };
        },
        { creation: true },
      );
      return { replayed: r.replayed, category: categoryView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'chargeCategory', r.categoryId)) };
    },

    /** Libellé, plafond (vide = sans plafond) ; `archived: true` retire la catégorie des choix sans toucher aux dépenses. */
    async updateCategory(ctx, id, input = {}) {
      await om.command('updateChargeCategory', ctx, input, (tx) => {
        const k = om.owned(tx.draft, 'chargeCategory', id, tx.userId);
        om.checkRevision(k, expectedRevisionOf(input));
        const patch = {};
        if ('label' in input) patch.label = text('label', input.label, { required: true, max: 120 });
        if ('cap' in input) patch.capCents = input.cap === null || input.cap === '' ? null : money('cap', input.cap, { positive: true });
        if ('archived' in input) patch.archived = !!input.archived;
        // Libellé unique parmi les catégories actives du centre : au renommage comme au rétablissement.
        if (!(patch.archived ?? k.archived)) uniqueCategoryLabel(tx.draft, tx.userId, k.costCenterRef, patch.label ?? k.label, k.id);
        om.update(tx, k, patch);
        return { categoryId: id };
      });
      return { category: categoryView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'chargeCategory', id)) };
    },

    // ---------- lectures (interfaces de test) ----------

    listBudgets(ctx) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      return om
        .list(state, 'budget', (b) => b.userId === userId)
        .sort((a, b) => (a.role === b.role ? a.createdAt.localeCompare(b.createdAt) : PREDICATS_ETATS.estBudgetDeVie(a.role) ? -1 : 1))
        .map((b) => budgetView(state, b));
    },

    readBudget(ctx, id) {
      const state = socle.stateOf(ctx);
      const b = om.owned(state, 'budget', id, om.requireUser(state, ctx));
      return { budget: budgetView(state, b), operations: operationsOf(state, id) };
    },

    costCenters(ctx) {
      const state = socle.stateOf(ctx);
      return costCentersOf(state, om.requireUser(state, ctx));
    },
  };
}
