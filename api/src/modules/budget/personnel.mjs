// Budget Management — portée des gestes communs (gestes.mjs) pour le budget d'une personne : ce que ses saisies apportent, ses
// refus, les périodes qu'il garde et ce qu'un règlement entraîne dans le financement d'un projet de la vie.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { CADENCES } from './recurrence.mjs';
import { abandonedRefusal, isAbandoned } from './funding.mjs';
import { costCenterRefOf, operationAccountingDateOf, operationRealizedDateOf } from './lines.mjs';
import { DIRECTIONS, toEuros } from './views.mjs';
import { realizedDateOf } from './guards.mjs';
import { syncTasksGauges } from './funding-fn-bridge.mjs';
import { codesDe, ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

const STATUTS_SAISIE = codesDe('statutSaisie');
const { estMouvementRegle, estMouvementOuvert, estMouvementAnnule, estBudgetDeProjet } = PREDICATS_ETATS;
const libelle = (input) => text('label', input.label, { required: true, max: 200 });
const montant = (input) => money('amount', input.amount, { positive: true });

export function porteePersonnelle(socle, kit) {
  const { om, lifeBudgetOf, costCenterFields, categoryFor, categoryPatch, taskFor, note, guard, definitionGuard, postsProjectIncome, plannedFunding, projectAccounting, settlementDates, settlementGuard } = kit;
  const budgetDe = (etat, id) => om.get(etat, 'budget', id);
  const tacheDe = (tx, budgetId, taskId) => taskFor(tx.draft, tx.userId, budgetDe(tx.draft, budgetId), taskId);

  /** Le budget d'une saisie : celui qu'elle désigne, sinon le budget de vie. */
  function budgetVise(tx, input) {
    const budgetId = input.budgetId ?? lifeBudgetOf(tx.draft, tx.userId)?.id;
    if (!budgetId) fail('REFERENCE_NOT_FOUND', 'Aucun Budget « Projet de vie » pour ce user.', { field: 'budgetId' });
    return om.owned(tx.draft, 'budget', budgetId, tx.userId);
  }
  /** Poste et catégorie d'une saisie neuve : une catégorie choisie sans poste donne le sien. */
  function classement(tx, input, direction) {
    const cat = categoryFor(tx.draft, tx.userId, input.categoryId, { direction, costCenterRef: input.costCenterRef });
    return () => ({ ...costCenterFields(tx.draft, tx.userId, input.costCenterRef || cat?.costCenterRef, direction), categoryId: cat?.id ?? null });
  }
  const motif = (input) => ('reason' in input ? note(input.reason) : null);

  /** Montant, date, imputation et source d'un règlement. */
  function reglement(tx, o, input) {
    const realizedAmountCents = money('realizedAmount', input.realizedAmount ?? toEuros(o.amountCents), { positive: true });
    const realizedDate = realizedDateOf(input.realizedDate ?? o.date);
    return {
      realizedAmountCents, realizedDate, ...projectAccounting(tx.draft, o.budgetId, input, realizedDate, o),
      ...(postsProjectIncome(tx.draft, o.budgetId, o.direction) ? { independentIncome: true } : {}),
    };
  }

  function saisie(tx, input) {
    const budget = budgetVise(tx, input);
    const direction = oneOf('direction', input.direction, DIRECTIONS);
    const status = oneOf('status', input.status, STATUTS_SAISIE, ETATS.statutMouvement.planned);
    const amountCents = montant(input);
    const jour = date('date', input.date, { required: true });
    const o = { budgetId: budget.id, direction, amountCents, date: jour };
    const regle = estMouvementRegle(status) ? reglement(tx, o, { ...input, realizedAmount: input.realizedAmount ?? input.amount }) : {};
    const classer = classement(tx, input, direction);
    const assetId = input.assetId ? text('assetId', input.assetId, { required: true, max: 120 }) : null;
    return {
      ...o, note: note(input.note), taskId: taskFor(tx.draft, tx.userId, budget, input.taskId), label: libelle(input), status,
      ...(assetId ? { assetId } : {}),
      ...plannedFunding(tx.draft, budget.id, input), ...regle, ...classer(),
    };
  }

  function modification(tx, o, input) {
    const direction = 'direction' in input ? oneOf('direction', input.direction, DIRECTIONS) : o.direction;
    const patch = {
      direction, label: 'label' in input ? libelle(input) : o.label, amountCents: 'amount' in input ? montant(input) : o.amountCents,
      date: 'date' in input ? date('date', input.date, { required: true }) : o.date,
    };
    if ('costCenterRef' in input || direction !== o.direction) Object.assign(patch, costCenterFields(tx.draft, tx.userId, input.costCenterRef ?? costCenterRefOf(o), direction));
    Object.assign(patch, categoryPatch(tx.draft, tx.userId, o, input, { direction, ...patch }));
    if ('note' in input) patch.note = note(input.note);
    if (!estMouvementRegle(o.status)) Object.assign(patch, plannedFunding(tx.draft, o.budgetId, input));
    if ('taskId' in input) patch.taskId = tacheDe(tx, o.budgetId, input.taskId);
    if ('assetId' in input) patch.assetId = input.assetId ? text('assetId', input.assetId, { required: true, max: 120 }) : null;
    if (o.recurrenceId && patch.date !== o.date) fail('FORBIDDEN_BY_RULE', "La date prévue d'une occurrence est fixée par sa définition récurrente.", { field: 'date' });
    if (estMouvementRegle(o.status) && direction !== o.direction) patch.independentIncome = postsProjectIncome(tx.draft, o.budgetId, direction);
    return patch;
  }

  /** Champs d'une définition récurrente. Sa cadence et sa première date sont figées dès qu'une de ses occurrences est écrite. */
  function serie(tx, r, input) {
    if (!r) {
      const budget = budgetVise(tx, input);
      if (isAbandoned(budget, tx.draft)) abandonedRefusal(budget);
      const direction = oneOf('direction', input.direction, DIRECTIONS);
      const firstDate = date('firstDate', input.firstDate ?? input.date, { required: true });
      const endDate = date('endDate', input.endDate);
      const classer = classement(tx, input, direction);
      return {
        budgetId: budget.id, direction, label: libelle(input), amountCents: montant(input), cadence: oneOf('cadence', input.cadence, CADENCES), firstDate, endDate,
        note: note(input.note), taskId: taskFor(tx.draft, tx.userId, budget, input.taskId), ...plannedFunding(tx.draft, budget.id, input), ...classer(),
      };
    }
    const patch = {};
    if ('label' in input) patch.label = libelle(input);
    if ('amount' in input) patch.amountCents = montant(input);
    if ('note' in input) patch.note = note(input.note);
    Object.assign(patch, plannedFunding(tx.draft, r.budgetId, input));
    if ('cadence' in input || 'firstDate' in input) {
      if (om.by(tx.draft, 'operation', 'recurrenceId', r.id).length) fail('FORBIDDEN_BY_RULE', 'Des occurrences sont déjà réglées : la cadence et la première date sont figées. Terminez cette définition et créez-en une nouvelle.', { field: 'firstDate' });
      if ('cadence' in input) patch.cadence = oneOf('cadence', input.cadence, CADENCES);
      if ('firstDate' in input) patch.firstDate = date('firstDate', input.firstDate, { required: true });
    }
    if ('endDate' in input) patch.endDate = date('endDate', input.endDate);
    if ('costCenterRef' in input) Object.assign(patch, costCenterFields(tx.draft, tx.userId, input.costCenterRef, r.direction));
    Object.assign(patch, categoryPatch(tx.draft, tx.userId, r, input, { direction: r.direction, ...patch }));
    if ('taskId' in input) patch.taskId = tacheDe(tx, r.budgetId, input.taskId);
    return patch;
  }

  /** Un poste personnel : un libellé et un sens. */
  const poste = (_tx, _p, input) => ({ label: text('label', input.label, { required: true, max: 120 }), direction: oneOf('direction', input.direction, DIRECTIONS) });

  // ---------- gardes ----------

  /** Dates qu'un geste touche dans une période ; écarter ou rétablir une occurrence n'en touche aucune : son cycle garde son compte. */
  const JOURS = {
    saisir: (tx, _avant, o) => (estMouvementRegle(o.status) && estBudgetDeProjet(budgetDe(tx.draft, o.budgetId)?.role) ? settlementDates(tx.draft, o.budgetId, o) : [o.date, o.realizedDate]),
    modifier: (tx, avant, o) => (avant.independentIncome || o.independentIncome ? settlementDates(tx.draft, avant.budgetId, avant) : [avant.date, operationAccountingDateOf(avant), o.date]),
    regler: (tx, _avant, o) => settlementDates(tx.draft, o.budgetId, o),
    annulerReglement: (tx, avant) => settlementDates(tx.draft, avant.budgetId, avant),
    annuler: (tx, avant) => (estMouvementRegle(avant.status) && estBudgetDeProjet(budgetDe(tx.draft, avant.budgetId)?.role) ? settlementDates(tx.draft, avant.budgetId, avant) : [avant.date, operationRealizedDateOf(avant)]),
  };
  /** Dates prévues que le geste ouvre : une prévision neuve, ou déplacée. */
  const OUVRE = {
    saisir: (_avant, o) => (estMouvementOuvert(o.status) ? [o.date] : []),
    modifier: (avant, o) => (estMouvementOuvert(avant.status) && o.date !== avant.date ? [o.date] : []),
  };
  function garder(tx, geste, avant, o) {
    if (!JOURS[geste]) return;
    // La tâche d'un projet accepte encore ce règlement.
    if (geste === 'regler') tacheDe(tx, o.budgetId, o.taskId);
    const entree = { regler: o.independentIncome, saisir: o.independentIncome, modifier: avant.independentIncome || o.independentIncome }[geste] ?? avant.independentIncome;
    guard(tx.draft, { userId: tx.userId, budgetId: o.budgetId, independentIncome: entree }, JOURS[geste](tx, avant, o).filter(Boolean), OUVRE[geste]?.(avant, o) ?? []);
  }

  // ---------- suites ----------

  const jauges = (tx, budgetId, taches) => { const vues = taches.filter(Boolean); if (vues.length) syncTasksGauges(tx, socle, budgetId, vues); };
  /** Le règlement est contrôlé une fois écrit : la base relit les chiffres du projet avec lui. `existait` : le mouvement d'avant la commande. */
  const controlerReglement = (tx, o, existait, input, occurrence = {}) => settlementGuard(tx, {
    userId: tx.userId, budgetId: o.budgetId, direction: o.direction, amountCents: o.realizedAmountCents, realizedDate: o.realizedDate, accountingDate: o.accountingDate,
    fundingSource: o.fundingSource, taskId: o.taskId ?? null, operationId: existait, reglementId: o.id, ...occurrence,
  }, input.fund);

  /** `occurrence` : le mouvement d'une définition récurrente, dont un refus de financement cite la date. */
  const suivre = (occurrence = () => ({})) => (tx, geste, avant, _suivant, input) => {
    const etaitRegle = estMouvementRegle(avant.status);
    return (_tx, o) => {
      if (geste === 'saisir' || geste === 'regler') {
        if (!estMouvementRegle(o.status)) return;
        controlerReglement(tx, o, avant.id ?? null, input, occurrence(o));
        jauges(tx, o.budgetId, [o.taskId]);
      } else if (geste === 'modifier' && etaitRegle) {
        if (o.direction !== avant.direction || (o.taskId ?? null) !== (avant.taskId ?? null)) controlerReglement(tx, o, avant.id, input);
        syncTasksGauges(tx, socle, avant.budgetId, [avant.taskId ?? null, o.taskId ?? null]);
      } else if (geste === 'annulerReglement' || (geste === 'annuler' && etaitRegle)) {
        jauges(tx, o.budgetId, [o.taskId]);
      }
    };
  };

  // ---------- refus ----------

  const interdit = (message, details) => fail('FORBIDDEN_BY_RULE', message, details);
  const refus = {
    regler: (o) => (estMouvementAnnule(o.status)
      ? interdit('Cette saisie est annulée : saisissez une nouvelle opération.', { operationId: o.id })
      : fail('ALREADY_SETTLED', 'Cette opération est déjà réglée.', { operationId: o.id, realizedDate: o.realizedDate })),
    modifier: (o) => interdit('Cette saisie est annulée : elle ne se modifie plus.', { operationId: o.id }),
    annulerReglement: (o) => interdit("Cette opération n'est pas réglée.", { operationId: o.id }),
    annuler: (o) => interdit('Cette saisie est déjà annulée.', { operationId: o.id }),
    annulerOccurrence: (o) => interdit("Une occurrence récurrente ne s'annule pas : annulez son règlement, ou modifiez sa définition.", { operationId: o.id, recurrenceId: o.recurrenceId }),
    finAvantDebut: () => fail('VALIDATION', 'La fin ne peut pas précéder la première date.', { field: 'endDate' }),
  };

  const portee = { lire: { saisie, modification, reglement, motif, serie, poste }, refus, garder, suivre: suivre(), garderSerie: (tx, r, s) => definitionGuard(tx.draft, { userId: tx.userId, budgetId: s.budgetId }, s.firstDate, s.endDate, true) };

  /**
   * Portée d'une échéance d'une définition récurrente. Elle se règle au montant et avec la source de la définition, même
   * après avoir été écartée ; une échéance encore sans ligne reprend la note de la saisie.
   */
  const deLaSerie = (rec) => ({
    ...portee,
    admis: { regler: ['prevu', 'ecarte'] },
    suivre: suivre((o) => ({ recurrenceId: o.recurrenceId, occurrenceDate: o.occurrenceDate })),
    lire: {
      ...portee.lire,
      reglement: (tx, o, input) => ({
        ...reglement(tx, { ...o, amountCents: rec.amountCents, plannedFundingSource: rec.plannedFundingSource }, input), ...(o.id ? {} : { note: note(input.note) ?? o.note }),
      }),
    },
    refus: {
      ...refus,
      regler: (o) => fail('ALREADY_SETTLED', 'Cette occurrence est déjà réglée.', { operationId: o.id, realizedDate: o.realizedDate }),
      ecarter: (o) => (estMouvementRegle(o.status)
        ? fail('ALREADY_SETTLED', 'Cette échéance est réglée : annulez d’abord son règlement.', { operationId: o.id })
        : interdit('Cette échéance est déjà écartée.', { operationId: o.id })),
      retablir: (o) => interdit("Cette échéance n'est pas écartée.", { occurrenceDate: o.occurrenceDate }),
    },
  });

  return { portee, deLaSerie, controlerReglement, jauges };
}
