// Budget Management — opérations ponctuelles : saisie (prévue ou réglée), règlement, modification, annulation, report.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { date, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { CADENCES } from './recurrence.mjs';
import { costCenterRefOf, operationAccountingDateOf, operationRealizedDateOf } from './lines.mjs';
import { DIRECTIONS, toEuros } from './views.mjs';
import { realizedDateOf } from './guards.mjs';
import { syncTasksGauges } from './funding-fn-bridge.mjs';
import { codesDe, ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

const STATUTS_SAISIE = codesDe('statutSaisie');

/** Commandes du middleware Budget ; `kit` : sa portée, ses vues et ses gardes (assemblés dans index.mjs). */
export function operationCommands(socle, kit) {
  const { om, lifeBudgetOf, costCenterFields, categoryFor, categoryPatch, operationView, taskFor, note, guard, postsProjectIncome, plannedFunding, projectAccounting, settlementDates, settlementGuard } = kit;
  const readOp = (ctx, id) => ({ operation: operationView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'operation', id)) });
  return {

    /** Opération ponctuelle (prévue ou réalisée) ; utilisable dans une commande composée. */
    buildOperation(tx, input = {}) {
      const budgetId = input.budgetId ?? lifeBudgetOf(tx.draft, tx.userId)?.id;
      if (!budgetId) fail('REFERENCE_NOT_FOUND', 'Aucun Budget « Projet de vie » pour ce user.', { field: 'budgetId' });
      om.owned(tx.draft, 'budget', budgetId, tx.userId);
      const direction = oneOf('direction', input.direction, DIRECTIONS);
      const status = oneOf('status', input.status, STATUTS_SAISIE, ETATS.statutMouvement.planned);
      const amountCents = money('amount', input.amount, { positive: true });
      const opDate = date('date', input.date, { required: true });
      const estRegle = PREDICATS_ETATS.estMouvementRegle(status);
      const realizedAmountCents = estRegle ? money('realizedAmount', input.realizedAmount ?? input.amount, { positive: true }) : null;
      const realizedDate = estRegle ? realizedDateOf(input.realizedDate ?? input.date) : null;
      const budget = om.get(tx.draft, 'budget', budgetId);
      const cat = categoryFor(tx.draft, tx.userId, input.categoryId, { direction, costCenterRef: input.costCenterRef });
      const fields = {
        recurrenceId: null,
        occurrenceDate: null,
        note: note(input.note),
        taskId: taskFor(tx.draft, tx.userId, budget, input.taskId),
        budgetId,
        direction,
        label: text('label', input.label, { required: true, max: 200 }),
        amountCents,
        date: opDate,
        status,
        realizedAmountCents,
        realizedDate,
        ...plannedFunding(tx.draft, budgetId, input),
        ...(estRegle ? projectAccounting(tx.draft, budgetId, input, realizedDate) : {}),
        ...(estRegle && postsProjectIncome(tx.draft, budgetId, direction) ? { independentIncome: true } : {}),
        ...costCenterFields(tx.draft, tx.userId, input.costCenterRef || cat?.costCenterRef, direction),
        categoryId: cat?.id ?? null,
        // Statut et jour de la saisie : une prévision ouvre un point à suivre du cycle, une saisie réglée n'en ouvre pas.
        entryStatus: status,
        enteredOn: today(),
      };
      guard(tx.draft, { ...fields, userId: tx.userId }, estRegle && PREDICATS_ETATS.estBudgetDeProjet(budget.role) ? settlementDates(tx.draft, budgetId, fields) : [opDate, realizedDate].filter(Boolean), PREDICATS_ETATS.estMouvementOuvert(status) ? [opDate] : []);
      const created = om.create(tx, 'operation', fields);
      // Gardes du règlement après son écriture : la base relit les chiffres du projet avec ce règlement.
      if (estRegle) {
        settlementGuard(tx, { userId: tx.userId, budgetId, direction, amountCents: realizedAmountCents, realizedDate, accountingDate: fields.accountingDate, fundingSource: fields.fundingSource, taskId: fields.taskId, operationId: null, reglementId: created.id }, input.fund);
        if (fields.taskId) syncTasksGauges(tx, socle, budgetId, [fields.taskId]);
      }
      return om.get(tx.draft, 'operation', created.id);
    },

    async createOperation(ctx, input = {}) {
      const r = await om.command('createOperation', ctx, input, (tx) => ({ operationId: this.buildOperation(tx, input).id }), { creation: true });
      return { replayed: r.replayed, ...readOp(ctx, r.operationId) };
    },

    async updateOperation(ctx, id, input = {}) {
      await om.M_EXT_L_muter('updateOperation', ctx, input, {
        kind: 'operation',
        id,
        expectedRevision: true,
        fields: (tx, o) => {
          if (PREDICATS_ETATS.estMouvementAnnule(o.status)) fail('FORBIDDEN_BY_RULE', 'Cette saisie est annulée : elle ne se modifie plus.', { operationId: id });
          const direction = 'direction' in input ? oneOf('direction', input.direction, DIRECTIONS) : o.direction;
          const patch = {
            direction,
            label: 'label' in input ? text('label', input.label, { required: true, max: 200 }) : o.label,
            amountCents: 'amount' in input ? money('amount', input.amount, { positive: true }) : o.amountCents,
            date: 'date' in input ? date('date', input.date, { required: true }) : o.date,
          };
          if ('costCenterRef' in input || direction !== o.direction) {
            Object.assign(patch, costCenterFields(tx.draft, tx.userId, input.costCenterRef ?? costCenterRefOf(o), direction));
          }
          Object.assign(patch, categoryPatch(tx.draft, tx.userId, o, input, { direction, ...patch }));
          if ('note' in input) patch.note = note(input.note);
          const estRegle = PREDICATS_ETATS.estMouvementRegle(o.status);
          if (!estRegle) Object.assign(patch, plannedFunding(tx.draft, o.budgetId, input));
          if ('taskId' in input) patch.taskId = taskFor(tx.draft, tx.userId, om.get(tx.draft, 'budget', o.budgetId), input.taskId);
          if (o.recurrenceId && patch.date !== o.date) fail('FORBIDDEN_BY_RULE', "La date prévue d'une occurrence est fixée par sa définition récurrente.", { field: 'date' });
          if (estRegle && patch.direction !== o.direction) patch.independentIncome = postsProjectIncome(tx.draft, o.budgetId, patch.direction);
          const dates = o.independentIncome || patch.independentIncome
            ? settlementDates(tx.draft, o.budgetId, o) : [o.date, operationAccountingDateOf(o), patch.date].filter(Boolean);
          guard(tx.draft, { ...o, independentIncome: o.independentIncome || patch.independentIncome }, dates, PREDICATS_ETATS.estMouvementOuvert(o.status) && patch.date !== o.date ? [patch.date] : []);
          return patch;
        },
        apres: (tx, updated, avant) => {
          if (PREDICATS_ETATS.estMouvementRegle(avant.status)) {
            if (updated.direction !== avant.direction || (updated.taskId ?? null) !== (avant.taskId ?? null)) {
              settlementGuard(tx, { userId: avant.userId, budgetId: avant.budgetId, direction: updated.direction, amountCents: avant.realizedAmountCents, realizedDate: avant.realizedDate, accountingDate: avant.accountingDate, fundingSource: avant.fundingSource, taskId: updated.taskId ?? null, operationId: avant.id, reglementId: avant.id }, input.fund);
            }
            syncTasksGauges(tx, socle, avant.budgetId, [avant.taskId ?? null, updated.taskId ?? null]);
          }
          return { operationId: id };
        },
      });
      return readOp(ctx, id);
    },

    /** Réalisation manuelle [P] (C06 : la réalisation automatique reste ouverte). */
    async realizeOperation(ctx, id, input = {}) {
      await om.M_EXT_L_muter('realizeOperation', ctx, input, {
        kind: 'operation',
        id,
        expectedRevision: true,
        fields: (tx, o) => {
          if (PREDICATS_ETATS.estMouvementRegle(o.status)) fail('ALREADY_SETTLED', 'Cette opération est déjà réglée.', { operationId: id, realizedDate: o.realizedDate });
          if (PREDICATS_ETATS.estMouvementAnnule(o.status)) fail('FORBIDDEN_BY_RULE', 'Cette saisie est annulée : saisissez une nouvelle opération.', { operationId: id });
          const patch = {
            status: 'realized',
            realizedAmountCents: money('realizedAmount', input.realizedAmount ?? toEuros(o.amountCents), { positive: true }),
            realizedDate: realizedDateOf(input.realizedDate ?? o.date),
            closedAt: tx.now,
            closedOn: today(),
          };
          Object.assign(patch, projectAccounting(tx.draft, o.budgetId, input, patch.realizedDate, o));
          if (postsProjectIncome(tx.draft, o.budgetId, o.direction)) patch.independentIncome = true;
          taskFor(tx.draft, tx.userId, om.get(tx.draft, 'budget', o.budgetId), o.taskId);
          guard(tx.draft, { ...o, ...patch }, settlementDates(tx.draft, o.budgetId, patch));
          return patch;
        },
        apres: (tx, updated) => {
          settlementGuard(tx, { userId: updated.userId, budgetId: updated.budgetId, direction: updated.direction, amountCents: updated.realizedAmountCents, realizedDate: updated.realizedDate, accountingDate: updated.accountingDate, fundingSource: updated.fundingSource, taskId: updated.taskId ?? null, operationId: updated.id, reglementId: updated.id }, input.fund);
          if (updated.taskId) syncTasksGauges(tx, socle, updated.budgetId, [updated.taskId]);
          return { operationId: id };
        },
      });
      return readOp(ctx, id);
    },

    /**
     * Annule un règlement (retour à « prévu ») tant que sa période de règlement n'est pas close.
     * L'opération garde son identité ; une occurrence redevient attendue avec la même clé.
     */
    async cancelRealization(ctx, id, input = {}) {
      await om.M_EXT_L_muter('cancelRealization', ctx, input, {
        kind: 'operation',
        id,
        expectedRevision: true,
        fields: (tx, o) => {
          if (!PREDICATS_ETATS.estMouvementRegle(o.status)) fail('FORBIDDEN_BY_RULE', "Cette opération n'est pas réglée.", { operationId: id });
          guard(tx.draft, o, settlementDates(tx.draft, o.budgetId, o));
          return { status: 'planned', realizedAmountCents: null, realizedDate: null, closedAt: null, closedOn: null, accountingDate: null, fundingSource: null, ...(o.independentIncome ? { independentIncome: false } : {}) };
        },
        apres: (tx, updated) => {
          if (updated.taskId) syncTasksGauges(tx, socle, updated.budgetId, [updated.taskId]);
          return { operationId: id };
        },
      });
      return readOp(ctx, id);
    },

    /**
     * Annule une saisie ponctuelle (doublon, erreur) : elle sort de toutes les sommes et de toutes les listes,
     * mais reste dans la base, avec son état d'avant. Refusé dans une période close (même garde que toute écriture),
     * et pour une occurrence récurrente, qui s'annule par son règlement (`cancelRealization`).
     */
    async cancelOperation(ctx, id, input = {}) {
      await om.M_EXT_L_muter('cancelOperation', ctx, input, {
        kind: 'operation',
        id,
        expectedRevision: true,
        fields: (tx, o) => {
          if (PREDICATS_ETATS.estMouvementAnnule(o.status)) fail('FORBIDDEN_BY_RULE', 'Cette saisie est déjà annulée.', { operationId: id });
          if (o.recurrenceId) fail('FORBIDDEN_BY_RULE', "Une occurrence récurrente ne s'annule pas : annulez son règlement, ou modifiez sa définition.", { operationId: id, recurrenceId: o.recurrenceId });
          const wasRealized = PREDICATS_ETATS.estMouvementRegle(o.status);
          guard(tx.draft, o, (wasRealized && PREDICATS_ETATS.estBudgetDeProjet(om.get(tx.draft, 'budget', o.budgetId)?.role) ? settlementDates(tx.draft, o.budgetId, o) : [o.date, operationRealizedDateOf(o)].filter(Boolean)));
          return { status: 'cancelled', cancelledFrom: o.status, cancelReason: 'reason' in input ? note(input.reason) : null, closedAt: tx.now, closedOn: today() };
        },
        apres: (tx, _updated, avant) => {
          if (PREDICATS_ETATS.estMouvementRegle(avant.status) && avant.taskId) syncTasksGauges(tx, socle, avant.budgetId, [avant.taskId]);
          return { operationId: id };
        },
      });
      return readOp(ctx, id);
    },

    /** Saisie unique (éditeur partagé) : ponctuelle → opération ; cadence → définition récurrente, jamais ignorée. */
    async createEntry(ctx, input = {}) {
      const cadence = oneOf('cadence', input.cadence, [ETATS.cadenceRetour.once, ...CADENCES], ETATS.cadenceRetour.once);
      return cadence === ETATS.cadenceRetour.once ? this.createOperation(ctx, input) : this.createRecurrence(ctx, input);
    },
  };
}
