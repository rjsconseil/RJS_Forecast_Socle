// Lectures BPM — registre des flux : lignes du cycle, flux des projets, perspectives financières, détail d'une ligne.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, entierDAdresse, oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { parseOccurrenceKey } from '../budget/api.mjs';
import { addDays, today, periodContaining, periodByIndex } from '../budget/api.mjs';
import { allocationDateOf, fundingFigures, inRegime, linkedProjectBudgets, isValidatedMove, operationAccountingDateOf, operationRealizedDateOf, projectFundingSource, taskFunding, taskFundingRequiredOf } from '../budget/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { CODES_LISTES } from '../../../../shared/produit/listes.mjs';
import { essentialRefsOf, NATURES, NATURE_LABEL, natureOf } from './natures.mjs';
import { FAMILLES, FAMILLE_LABEL, familleOf } from './familles.mjs';
import { RESULT, NATURE_ORDER, WITH_PROJECTS } from './reads-shared.mjs';
import { agregat, calcul } from '../../produit/calculs/index.mjs';

// ---------- fonctions pures : totaux et assemblages des lignes déjà lues (échéances et figures viennent de la base) ----------

/** Lignes qui comptent dans un total : ni charge spéciale, ni dépense d'un projet qui attend son enveloppe. */
export const lignesComptees = (lines) => lines.filter((l) => !l.special && !l.awaitingEnvelope);

/** Totaux de flux affichés : réglé, reçu, net, et ce qui reste prévu (`pendingCount` compte toutes les lignes annoncées). */
export function totauxDesFlux(lines, pending = []) {
  const planned = lignesComptees(pending);
  const paidCents = agregat('budget.paye', lines);
  const receivedCents = agregat('budget.recu', lines);
  return { paidCents, receivedCents, netCents: calcul('budget.solde', { entrees: receivedCents, charges: paidCents }), count: lines.length,
    pendingPaidCents: agregat('budget.chargesDesLignes', planned), pendingReceivedCents: agregat('budget.entreesDesLignes', planned), pendingCount: pending.length };
}

/** Résultats en attente de clôture et patrimoine de départ de la projection. */
export function departDeTresorerie(stockCents, waiting) {
  const waitingCents = waiting.some(w => w.resultCents === null) ? null : agregat('cycle.enAttenteDeCloture', waiting);
  return { waitingCents, stock: calcul('cycle.patrimoineDeDepart', { patrimoine: stockCents, enAttente: waitingCents }) };
}

/** Un cycle de la projection de trésorerie, à partir de ses échéances (vie, projets sur le cycle, projets sur le patrimoine). */
export function cycleDeTresorerie({ stock, actualCents, planned, projects, wealth }) {
  const lifeIncomeCents = agregat('budget.entreesDesLignes', planned), lifeChargeCents = agregat('budget.chargesDesLignes', planned);
  const projectIncomeCents = agregat('budget.entreesDesLignes', projects), projectChargeCents = agregat('budget.chargesDesLignes', projects);
  const wealthIncomeCents = agregat('budget.entreesDesLignes', wealth), wealthChargeCents = agregat('budget.chargesDesLignes', wealth);
  const expectedCents = calcul('cycle.soldeAttenduDuCycle', { realise: actualCents, entreesVie: lifeIncomeCents, chargesVie: lifeChargeCents, entreesProjets: projectIncomeCents, chargesProjets: projectChargeCents });
  const stockAfterCents = calcul('cycle.patrimoineApresCycle', { avant: stock, attendu: expectedCents, entreesPatrimoine: wealthIncomeCents, chargesPatrimoine: wealthChargeCents });
  return { actualCents, lifeIncomeCents, lifeChargeCents, projectIncomeCents, projectChargeCents, wealthIncomeCents, wealthChargeCents, expectedCents, stockBeforeCents: stock, stockAfterCents };
}

/** Part d'un projet dans un cycle de la projection : prévu sur le cycle et sur le patrimoine. */
export const partDuProjet = (projects, wealth, budgetId) => ({
  cycleCents: agregat('budget.soldePrevu', projects.filter(l => l.budgetId === budgetId)),
  patrimoineCents: agregat('budget.soldePrevu', wealth.filter(l => l.budgetId === budgetId)),
});

/** Groupes du registre : lignes affichées rangées par clé, avec leurs sommes (charges spéciales présentées à part). */
export function groupesDuRegistre(lines, keyOf, montantAffiche) {
  const groups = new Map();
  for (const l of lines) {
    const [k, label] = keyOf(l);
    if (!groups.has(k)) groups.set(k, { key: k, label, plannedCents: 0, paidCents: 0, toPayCents: 0, specialCents: 0, awaitingEnvelopeCents: 0, unrealizedCents: 0, lineIds: [] });
    const g = groups.get(k);
    g.lineIds.push(l.id);
    l.displayAmountCents = montantAffiche(l);
    if (l.status === 'unrealized') g.unrealizedCents += l.plannedCents;
    // Charges spéciales des projets : présentées, jamais totalisées (comptées à la validation de leurs dépenses).
    if (l.special) {
      g.specialCents += l.plannedCents;
      continue;
    }
    if (l.awaitingEnvelope) {
      g.awaitingEnvelopeCents += l.plannedCents;
      continue;
    }
    g.plannedCents += l.plannedCents;
    g.paidCents += l.settled ? l.realizedCents : 0;
    g.toPayCents += ['late', 'due', 'pending'].includes(l.status) ? l.plannedCents : 0;
  }
  return [...groups.values()];
}

/** Totaux du registre : ils suivent les filtres (lignes affichées), entrées et charges séparées. */
export function totauxDuRegistre(lines, unfilteredCount) {
  const counted = lignesComptees(lines);
  return {
    followsFilters: true,
    paidCents: agregat('budget.regle', counted),
    toPayCents: agregat('budget.ouvert', counted),
    unrealizedCents: agregat('budget.nonRealise', counted),
    plannedCents: agregat('budget.prevu', counted),
    specialCents: agregat('budget.exceptionnel', lines),
    awaitingEnvelopeCents: agregat('budget.enAttenteDEnveloppe', lines),
    // Vue « Tout » : entrées et charges séparées, et net signé (reçu − payé ; prévu entrées − prévu charges).
    byDirection: Object.fromEntries(
      [ETATS.sens.income, ETATS.sens.charge].map((d) => {
        const ls = counted.filter((l) => l.direction === d);
        return [d, { settledCents: agregat('budget.regle', ls), openCents: agregat('budget.ouvert', ls), plannedCents: agregat('budget.prevu', ls), lineCount: ls.length }];
      }),
    ),
    netSettledCents: agregat('budget.soldeRegle', counted),
    netPlannedCents: agregat('budget.soldePrevu', counted),
    lineCount: lines.length,
    unfilteredCount,
  };
}

/** `h` : outils du module BPM ; `kit` : contexte commun des lectures (reads.mjs). */
export function createRegisterReads(socle, h, kit) {
  const { om } = socle;
  const { budget, base, contextOf, closedPeriodOf, decorate, decorateProjectLine, windowOf, validatedProjectLines, paymentTrace, budgetIdsOf, capsBrief, capsRead, summary } = kit;

  // ---------- registre ----------

  /** Traçabilité des projets : mêmes validations, sources et dates que les chiffres BPM.
   * Cycle = période consultée ; patrimoine = stock cumulé au jour de lecture ; all = vie du projet.
   * Les prévisions restent séparées du réalisé, les enveloppes et parts ne sont jamais des flux.
   */
  function projectFlows(ctx, q = {}) {
    const source = oneOf('source', q.source, [ETATS.source.cycle, ETATS.source.patrimoine, 'all'], ETATS.source.cycle);
    const b = base(ctx, { periodKey: q.period || undefined });
    const now = today();
    const isCycle = source === ETATS.source.cycle;
    const from = isCycle ? b.period?.start ?? null : null;
    const to = q.period && b.period ? (b.period.end < now ? b.period.end : now) : now;
    const until = q.until ? date('until', q.until, { required: true }) : isCycle ? b.period?.end ?? now : addDays(to, 30);
    const matches = (s) => source === 'all' || s === source;
    const rows = [], pending = [], paymentTraces = [], announcementTrace = [];
    for (const pb of linkedProjectBudgets(b.state, b.comp.budgetId).filter(x => !q.projectId || x.coreProjectId === q.projectId)) {
      const postings = socle.lecture(b.state, 'postings');
      const operations = postings.par('budgetId', pb.id).filter(row => matches(row.effectiveFundingSource)).map(row => om.get(b.state, 'operation', row.id));
      const dates = operations.map(o => o.date).sort();
      const selected = new Map(operations.map(o => [o.id, o]));
      const decorateProject = (line) => ({ ...decorateProjectLine(b, line), projectCharge: true });
      if (dates.length) {
        for (const raw of budget().budgetLines(b.state, [pb.id], { from: dates[0], to: dates.at(-1), by: 'planned' })) {
          const op = selected.get(raw.operationId);
          if (!op) continue;
          const accountingDate = postings.get(op.id).effectiveAccountingDate;
          const line = { ...decorateProject(raw), accountingDate };
          if ((!isCycle || b.period) && (!from || accountingDate >= from) && accountingDate <= (isCycle ? b.period?.end ?? to : to)) rows.push(line);
          else if (isCycle && b.period) {
            const realizedDate = operationRealizedDateOf(op);
            if (realizedDate >= b.period.start && realizedDate <= b.period.end) paymentTraces.push(line);
            if (op.date >= b.period.start && op.date <= b.period.end) announcementTrace.push(line);
          }
        }
      }
      const starts = [b.cycle?.startDate, pb.allocationDate, ...Object.values(b.state.operations).filter(o => o.budgetId === pb.id).map(o => o.date), ...Object.values(b.state.recurrences ?? {}).filter(r => r.budgetId === pb.id).map(r => r.firstDate)].filter(Boolean).sort();
      const pendingFrom = from ?? starts[0] ?? to;
      if (isCycle && !b.period) continue;
      for (const raw of budget().budgetLines(b.state, [pb.id], { from: pendingFrom, to: until, by: 'planned' })) {
        if (raw.settled) continue;
        const line = decorateProject(raw);
        if (!matches(line.fundingSource)) continue;
        if (line.status !== 'unrealized') pending.push(line);
      }
    }
    rows.sort((x, y) => y.accountingDate.localeCompare(x.accountingDate) || x.label.localeCompare(y.label));
    pending.sort((x, y) => x.plannedDate.localeCompare(y.plannedDate) || x.label.localeCompare(y.label));
    const totalsOf = totauxDesFlux;
    const ids = [...new Set([...rows, ...pending].map(l => l.budgetId))];
    return { context: contextOf(b), source, from, to: isCycle ? b.period?.end ?? to : to, pendingUntil: until,
      totals: totalsOf(rows, pending),
      bySource: Object.fromEntries([ETATS.source.cycle, ETATS.source.patrimoine].map(s => [s, totalsOf(rows.filter(l => l.fundingSource === s), pending.filter(l => l.fundingSource === s))])),
      projects: ids.map(id => ({ ...b.budgets.find(x => x.id === id), ...totalsOf(rows.filter(l => l.budgetId === id), pending.filter(l => l.budgetId === id)) })),
      lines: rows, pending, paymentTrace: paymentTraces, announcementTrace };
  }

  /** Prévision de trésorerie : réalisé + échéances restant à valider, sans enveloppes.
   * Une échéance réalisée, même à une autre date, sort du prévisionnel. Les cycles clos ne
   * sont jamais capitalisés une deuxième fois ; les prélèvements déjà validés sont dans le stock.
   */
  function financialOutlook(ctx, q = {}) {
    const b = base(ctx);
    const horizon = entierDAdresse('horizon', q.horizon, { defaut: 3, min: 1, max: 12, message: 'Choisissez entre 1 et 12 cycles.' });
    const stockCents = summary(ctx).figures['bpm.patrimoineDisponible'].valueCents;
    if (!b.cs) return { context: contextOf(b), stockCents, waitingCents: 0, waiting: [], cycles: [], pending: [], reason: 'Fixez l’ancrage du cycle pour projeter les budgets. Le patrimoine reste disponible sans cycle.' };
    const current = b.cs.current;
    const periods = Array.from({ length: horizon }, (_, i) => periodByIndex(current.index + i, b.cycle.anchorDay));
    const movements = projectFlows(ctx, { source: 'all', until: periods.at(-1).end });
    const waiting = [];
    for (let index = b.cs.firstOpen.index; index < current.index; index++) {
      const p = periodByIndex(index, b.cycle.anchorDay);
      const result = summary(ctx, { periodKey: p.key }).figures[RESULT].valueCents;
      waiting.push({ period: p, resultCents: result });
    }
    // Les achats d'un projet sans enveloppe restent hors du budget de vie, avant comme après le paiement : ils sont
    // listés, jamais projetés. Une entrée de projet compte toujours à sa réception.
    const projetees = lignesComptees(movements.pending);
    const depart = departDeTresorerie(stockCents, waiting);
    const waitingCents = depart.waitingCents;
    let stock = depart.stock;
    const cycles = periods.map((p, index) => {
      const planned = budget().budgetLines(b.state, [b.comp.budgetId], { from: p.start, to: p.end, by: 'planned' }).filter(l => !l.settled);
      const projects = projetees.filter(l => l.fundingSource === ETATS.source.cycle && l.plannedDate >= p.start && l.plannedDate <= p.end);
      const wealth = projetees.filter(l => l.fundingSource === ETATS.source.patrimoine && (index === 0 || l.plannedDate >= p.start) && l.plannedDate <= p.end);
      const actualCents = index === 0 ? summary(ctx).figures[RESULT].valueCents : 0;
      const c = cycleDeTresorerie({ stock, actualCents, planned, projects, wealth });
      stock = c.stockAfterCents;
      return { period: p, ...c,
        projects: movements.projects.filter(x => [...projects, ...wealth].some(l => l.budgetId === x.id)).map(x => ({ projectId: x.coreProjectId, name: x.name, ...partDuProjet(projects, wealth, x.id) })) };
    });
    return { context: contextOf(b), stockCents, waitingCents, waiting, cycles, pending: movements.pending, reason: null };
  }

  function register(ctx, q = {}) {
    return registerOf(base(ctx, { periodKey: q.period }), q);
  }

  /** Même registre pour la page et le bilan, à partir d'une vue et d'une période déjà fixées. */
  function registerOf(b, q = {}) {
    const win = windowOf(b, q);
    const dateBasis = oneOf('dateBasis', q.dateBasis, ['planned', 'realized'], 'planned');
    const scope = q.budgetId ? 'budget' : oneOf('scope', q.scope, ['principal', 'consolidated', WITH_PROJECTS], 'principal');
    const principal = scope === 'principal';
    const ids = budgetIdsOf(b, q);
    const all = budget().budgetLines(b.state, ids, { from: win.from, to: win.to, by: dateBasis }).map(l => decorateProjectLine(b, l));
    // La lecture comptable du cycle sélectionne les tâches validées par date d'imputation.
    if (principal) {
      for (const l of validatedProjectLines(b, { from: win.from, to: win.to, by: dateBasis })) all.push({ ...decorate(b, l), projectCharge: true });
    }
    const selectedDate = (line) => dateBasis === 'realized'
      ? (principal ? line.accountingDate ?? line.realizedDate : line.realizedDate)
      : line.plannedDate;
    all.sort((x, y) => selectedDate(x).localeCompare(selectedDate(y)) || x.label.localeCompare(y.label));
    // Nature d'une charge (indispensable, courante, projet) : paramètre `bpm.chargesIndispensables` [P].
    const essentials = essentialRefsOf(socle, b.state);
    for (const l of all) l.nature = natureOf(l, essentials);
    // Case du budget (familles.mjs) : chaque élément dans une case, et une seule.
    for (const l of all) l.famille = familleOf(l, essentials, b.state);
    const nature = q.nature ? oneOf('nature', q.nature, NATURES) : null;
    const famille = q.famille ? oneOf('famille', q.famille, FAMILLES) : null;
    const needle = q.q?.trim().toLowerCase();
    const lines = all.filter(
      (l) =>
        (!q.direction || l.direction === q.direction) &&
        (!nature || l.nature === nature) &&
        (!famille || l.famille === famille) &&
        (!q.status || l.status === q.status) &&
        (!q.center || (q.center === '__none__' ? !l.centerKnown : l.costCenterRef === q.center)) &&
        (!q.taskId || l.taskId === q.taskId) &&
        (!needle || [l.label, l.note, l.costCenterLabel, l.project?.name, l.taskTitle].some((t) => (t ?? '').toLowerCase().includes(needle))),
    );
    const groupBy = oneOf('groupBy', q.groupBy, ['center', 'project', 'nature', 'famille', 'date', 'none'], 'center');
    const keyOf = {
      center: (l) => [l.costCenterRef, l.costCenterLabel ?? 'Centre à préciser'],
      project: (l) => [l.budgetId, PREDICATS_ETATS.estBudgetDeVie(l.budgetRole) ? 'Budget du projet de vie' : l.budgetName],
      nature: (l) => (l.nature ? [l.nature, NATURE_LABEL[l.nature]] : ['entrees', 'Entrées']),
      famille: (l) => [l.famille, FAMILLE_LABEL[l.famille]],
      date: (l) => [selectedDate(l), selectedDate(l)],
      none: () => ['all', 'Toutes les lignes'],
    }[groupBy];
    const operations = socle.lecture(b.state, 'operations');
    const affiche = (l) => operations.get(l.operationId)?.displayAmountCents ?? (l.settled ? l.realizedCents ?? l.plannedCents : l.plannedCents);
    const ordered = groupesDuRegistre(lines, keyOf, affiche);
    // Plafonds de la période : état de chaque poste. Même périmètre que les plafonds (budget de vie et charges validées
    // des projets), donc lu aussi dans la vue « avec les projets » de Mouvements (BPM-Astra).
    const caps = (principal || scope === WITH_PROJECTS) && win.kind === 'period' ? capsBrief(capsRead(b)) : null;
    const context = contextOf(b, scope);
    if (scope === 'budget') context.scopeLabel = b.budgets.find(x => x.id === q.budgetId).name;
    if (scope === WITH_PROJECTS) context.budgets = b.budgets.filter(x => ids.includes(x.id));
    return {
      context,
      window: win,
      paymentTrace: principal ? paymentTrace(b, win) : [],
      announcementTrace: principal ? paymentTrace(b, win, 'planned') : [],
      dateBasis,
      selection: scope === WITH_PROJECTS
        ? 'Les mouvements du quotidien et des projets partagent les mêmes postes. Chaque mouvement indique son imputation. Les totaux portent sur les lignes affichées.'
        : dateBasis === 'realized'
        ? 'Les flux des tâches sont sélectionnés par leur date d’imputation au cycle ; la date du paiement reste visible. Les autres flux suivent leur date réelle.'
        : 'Les lignes sont sélectionnées par leur date prévue ; le réalisé des synthèses suit l’imputation validée des tâches et la date réelle des autres flux.',
      filters: { q: q.q ?? null, direction: q.direction ?? null, nature, famille, status: q.status ?? null, center: q.center ?? null, taskId: q.taskId ?? null, budgetId: q.budgetId ?? null, groupBy, dateBasis },
      totals: totauxDuRegistre(lines, all.length),
      // Par nature : entrées, puis indispensables, courantes et projets.
      // Par case : dans l'ordre de la liste (revenus, puis les 4 familles de dépenses).
      groups: groupBy === 'nature' ? ordered.sort((x, y) => NATURE_ORDER.indexOf(x.key) - NATURE_ORDER.indexOf(y.key))
        : groupBy === 'famille' ? ordered.sort((x, y) => FAMILLES.indexOf(x.key) - FAMILLES.indexOf(y.key)) : ordered,
      caps,
      lines,
    };
  }

  /** Détail d'une ligne (opération ou occurrence attendue) : définition, règlements et identifiants. */
  /** Projet de la vie qui porte une échéance (null pour le budget de vie) : de quoi prévenir avant un règlement hors enveloppe. */
  function projectOfLine(state, view) {
    const pb = om.get(state, 'budget', view.budgetId);
    if (!PREDICATS_ETATS.estBudgetDeProjet(pb?.role)) return null;
    const funded = inRegime(pb, state);
    const allocDate = allocationDateOf(state, pb);
    const operation = view.operationId ? om.get(state, 'operation', view.operationId) : null;
    const inclusion = view.direction === ETATS.sens.income && (!view.settled || operation && isValidatedMove(operation, pb, state))
      ? 'income' : !funded ? 'unfunded' : !view.settled ? 'pending' : operation && isValidatedMove(operation, pb, state) ? 'included' : 'before-allocation';
    const fig = funded ? fundingFigures(state, pb) : null;
    const tf = fig && view.taskId && fig.envelopeId && socle.lecture(state, 'fnVentilations').get(`${fig.envelopeId}|${view.taskId}`)
      ? taskFunding(state, fig, view.taskId)
      : null;
    return {
      fundingSource: projectFundingSource(operation ?? view, pb, state),
      budgetId: pb.id,
      coreProjectId: pb.coreProjectId,
      name: pb.name,
      funded,
      taskFundingRequired: taskFundingRequiredOf(state, pb),
      allocationDate: funded ? allocDate : null,
      taskTitle: view.taskId ? om.get(state, 'task', view.taskId)?.title ?? null : null,
      inclusion,
      envelopeRemainingCents: fig?.remainingCents ?? null,
      envelopeAvailableCents: fig?.availableCents ?? null,
      taskShareCents: tf?.shareCents ?? null,
      taskRemainingCents: tf?.cashRemainingCents ?? tf?.remainingCents ?? null,
    };
  }

  function lineDetail(ctx, lineId, { periodKey } = {}) {
    const b = base(ctx, { periodKey });
    const state = b.state;
    const occ = parseOccurrenceKey(lineId);
    let line;
    let rec = null;
    if (occ) {
      rec = om.owned(state, 'recurrence', occ.recurrenceId, b.userId);
      const settled = om.by(state, 'operation', 'recurrenceId', rec.id).find((o) => o.occurrenceDate === occ.date);
      line = budget().budgetLines(state, [rec.budgetId], { from: occ.date, to: occ.date, by: 'planned' }).find((l) => l.occurrenceKey === lineId || l.operationId === settled?.id);
    } else {
      const o = om.owned(state, 'operation', lineId, b.userId);
      rec = o.recurrenceId ? om.get(state, 'recurrence', o.recurrenceId) : null;
      line = budget().budgetLines(state, [o.budgetId], { from: o.date, to: o.date, by: 'planned' }).find((l) => l.operationId === o.id);
    }
    if (!line) fail('NOT_FOUND', "Cette échéance n'existe pas (hors des dates de sa définition).", { lineId });
    const view = decorateProjectLine(b, line);
    // Échéances écartées de la définition : elles se rétablissent depuis n'importe quelle échéance de la série.
    const skipped = rec
      ? om
          .list(state, 'operation', (o) => o.recurrenceId === rec.id && PREDICATS_ETATS.estMouvementAnnule(o.status) && o.cancelReason !== 'Définition supprimée')
          .sort((x, y) => x.occurrenceDate.localeCompare(y.occurrenceDate))
          .map((o) => ({
            recurrenceId: rec.id,
            operationId: o.id,
            operationRevision: o.revision,
            occurrenceDate: o.occurrenceDate,
            plannedCents: o.amountCents,
            reason: o.cancelReason ?? null,
            revision: o.revision,
          }))
      : [];
    const settlements = rec
      ? om
          .list(state, 'operation', (o) => o.recurrenceId === rec.id && PREDICATS_ETATS.estMouvementRegle(o.status))
          .sort((x, y) => operationRealizedDateOf(y).localeCompare(operationRealizedDateOf(x)))
          .map((o) => {
            const realizedDate = operationRealizedDateOf(o);
            return { operationId: o.id, occurrenceDate: o.occurrenceDate, plannedCents: o.amountCents, realizedCents: o.realizedAmountCents, realizedDate, outsidePeriod: !b.period || realizedDate < b.period.start || realizedDate > b.period.end };
          })
      : view.settled
        ? [{ operationId: view.operationId, occurrenceDate: null, plannedCents: view.plannedCents, realizedCents: view.realizedCents, realizedDate: view.realizedDate, outsidePeriod: !b.period || view.realizedDate < b.period.start || view.realizedDate > b.period.end }]
        : [];
    // Même portée que la garde d'écriture BPM : le budget de vie, ou les dates depuis
    // l'attribution d'un projet financé. Un règlement antérieur reste hors de cette enveloppe.
    const pb = om.get(state, 'budget', view.budgetId);
    const pbFunded = inRegime(pb, state);
    const pbAllocDate = pbFunded ? allocationDateOf(state, pb) : null;
    const independentIncome = line.operationId && om.get(state, 'operation', line.operationId)?.independentIncome;
    const protectedClosure = (ymd) => ymd && (view.budgetId === b.comp.budgetId || independentIncome || pbAllocDate && ymd >= pbAllocDate) ? closedPeriodOf(state, b.cycle, ymd) : null;
    const editClosure = PREDICATS_ETATS.estBudgetDeProjet(pb?.role) ? protectedClosure(operationAccountingDateOf(view) ?? operationRealizedDateOf(view)) : protectedClosure(view.plannedDate) ?? protectedClosure(operationRealizedDateOf(view));
    const canEdit = view.kind === 'occurrence' || !editClosure;
    const timingPeriod = (ymd) => {
      if (!ymd || !PREDICATS_ETATS.estCycleActif(b.cycle?.state)) return null;
      const p = periodContaining(ymd, b.cycle.anchorDay, b.cycle.frequency);
      const status = closedPeriodOf(state, b.cycle, ymd) ? CODES_LISTES['bilans.statut'].closed : p.end < today() ? 'ended' : p.start > today() ? 'future' : 'current';
      return { key: p.key, label: p.label, start: p.start, end: p.end, status };
    };
    return {
      context: contextOf(b),
      line: view,
      definition: rec ? budget().recurrenceView(state, rec) : null,
      settlements,
      skipped,
      ids: { lineId, operationId: view.operationId, recurrenceId: view.recurrenceId, budgetId: view.budgetId, taskId: view.taskId },
      project: projectOfLine(state, view),
      timing: { plannedPeriod: timingPeriod(view.plannedDate), realizedPeriod: timingPeriod(operationRealizedDateOf(view)), accountingPeriod: timingPeriod(operationAccountingDateOf(view) ?? operationRealizedDateOf(view)) },
      actions: {
        canSettle: !view.settled && !(view.direction === ETATS.sens.charge && taskFundingRequiredOf(state, pb) && !pbFunded),
        canCancelSettlement: view.settled && !protectedClosure(operationAccountingDateOf(view) ?? operationRealizedDateOf(view)),
        canEdit,
        // Doublon ou erreur de saisie : une opération ponctuelle s'annule tant que ses dates ne sont pas closes.
        canCancelEntry: view.kind === 'operation' && !view.recurrenceId && !editClosure,
        // Échéance d'une définition : elle s'écarte tant qu'elle n'est pas réglée ; la définition se supprime tant qu'aucune n'est réglée.
        canSkipOccurrence: !!rec && !view.settled,
        canDeleteDefinition: !!rec && !om.by(state, 'operation', 'recurrenceId', rec.id).some((o) => PREDICATS_ETATS.estMouvementRegle(o.status)),
        editReason: canEdit ? null : `La période ${editClosure.periodLabel ?? editClosure.periodKey} est close : cette opération est conservée dans son historique.`,
        settlementPolicy: PREDICATS_ETATS.estBudgetDeProjet(pb?.role) ? 'La date du paiement garde la trace bancaire. Seule la date d’imputation validée affecte le cycle choisi ; le patrimoine est traité hors cycle.' : 'Une échéance d’une période close peut être réglée plus tard, à sa date réelle, sans modifier l’historique clos.',
      },
    };
  }

  return { projectFlows, financialOutlook, register, registerOf, lineDetail };
}
