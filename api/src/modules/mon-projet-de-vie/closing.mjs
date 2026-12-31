// Parcours de clôture d'un cycle (page « Clôture du cycle » de BPM-Astra) : suivi des points, puis clôture.
//
// Un point à suivre est un évènement du cycle qui demande une revue :
// - une échéance prévue du budget du projet de vie (entrée ou charge, récurrente ou saisie comme prévision) ;
// - un flux prévu d'un projet de la vie financé par le cycle (enveloppe attribuée) ;
// - une décision de financement en attente (part de budget demandée, dépassement à autoriser).
// Il s'ouvre quand l'évènement existe dans le cycle et se clôt dès qu'il est traité là où il vit sur le site
// (règlement, écart, décision) : la page le montre clos à l'instant, avec son heure. Une saisie déjà réglée
// n'ouvre aucun point.
//
// Tant que le cycle court, la page est un suivi (complétude, points ouverts et clos, bilan provisoire, impacts sur
// le cycle suivant) : aucune action n'y est proposée. À la fin de son dernier jour, le cycle entre en clôture : la
// liste de ses points est figée (aucune nouvelle prévision n'y entre : garde `CYCLE_IN_CLOSING`), le cycle suivant
// attend (`CYCLE_AWAITING_CLOSURE`), et la page ne donne accès qu'aux points encore ouverts : les valider, ou décider
// qu'un point non bloquant ne le sera pas dans ce cycle. Il garde alors une marque (« reporté ») et se revoit dans
// le cycle choisi : le suivant, ou un cycle plus lointain (un flux de projet, selon l'avancement du projet).
//
// La finalisation, à 100 %, en une écriture : clôture (bilan figé, résultat capitalisé une fois, marques des points
// reportés), échéances reportées inscrites au premier jour de leur cycle, décisions effacées ; le verrou tombe.
// La commande `closePeriod` reste la clôture comptable seule (reprises de données, scénarios) : la page passe par ici.
//
// La page suit aussi toutes les actions enregistrées sur Astra qui touchent le cycle (`cycle-actions.mjs`, classées
// par catégorie) et les contrôles de cohérence (`closing-checks.mjs`) : la clôture n'est possible qu'à 100 % et sans
// contrôle bloquant en échec ; elle fige les actions et les contrôles du cycle dans sa clôture (historisation).
import { evaluerDiagnostic, texteDiagnostic } from './diagnostic.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { M_EXT_L_close, M_EXT_L_carryOver } from '../../../../m_moteur/api/m_cycles/m_closure.mjs';
import { objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { expectedRevisionOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { addDays, costCenterIdOf, linkedProjectBudgets, OVERRUN_REASONS, periodByKey, standardCostCenterOf, today } from '../budget/api.mjs';
import { isOverrunPending, isRequestPending } from '../financement/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { actionsSnapshot, cycleActions } from './cycle-actions.mjs';
import { closingChecks, ETAT_POINT } from './closing-checks.mjs';
import { frDate, cents, plural } from './format.mjs';

export const LOCK_PARAMETER = 'bpm.verrouCycleSuivant';
/** BPM tient-il des clôtures ? Réglé pour lui sur la page du module Cycle. */
export const cloturesActives = (socle, state) => socle.profilApplication(state).cycle['cycle.gestionCycleActive'] !== false;
/** Le cycle suivant attend-il la clôture du précédent ? Jamais si BPM ne tient pas de clôtures. */
export const verrouActif = (socle, state) => cloturesActives(socle, state) && socle.parameters.value(state, LOCK_PARAMETER) !== false;
const RESULT = 'bpm.resultatPeriode';
/** Jour local d'un horodatage. */
const dayOf = (iso) => (iso ? new Date(iso).toLocaleDateString('sv-SE') : null);

/**
 * Cycle qui attend sa clôture [P] : la première période non close est terminée. Elle est en clôture (ses points
 * sont figés) ; la période d'aujourd'hui (et la suite) attend d'être lancée, `from` est son premier jour.
 * Null si aucune période terminée n'attend.
 */
export function awaitingClosure(cs) {
  if (!cs || cs.firstOpen.status !== 'ended') return null;
  return { periodKey: cs.firstOpen.key, periodLabel: cs.firstOpen.label, start: cs.firstOpen.start, end: cs.firstOpen.end, from: cs.current.start, nextKey: cs.current.key, nextLabel: cs.current.label, backlog: cs.current.index - cs.firstOpen.index };
}

export function lockMessage(lock) {
  const parametres = { suivant: lock.nextLabel };
  const waiting = evaluerDiagnostic('cloture.verrou', [
    { cle: 'cloture.verrou.attentePlusieurs', si: lock.backlog > 1, parametres },
    { cle: 'cloture.verrou.attenteUn', si: true, parametres },
  ]).texte;
  return texteDiagnostic('cloture.verrou.message', { cycle: lock.periodLabel, attente: waiting, date: frDate(lock.from) });
}

/** Mode clôture : la liste des points du cycle terminé est figée ; ce qui a eu lieu se saisit toujours. */
export function closingModeMessage(lock) {
  const who = lock.backlog > 1 ? `Les cycles terminés depuis le ${frDate(lock.start)} sont en clôture : leurs points sont figés` : `${lock.periodLabel} est en clôture : ses points sont figés`;
  return `${who}. On y valide, écarte ou reporte ce qui était prévu ; une nouvelle prévision attend la clôture (page « Clôture du cycle »). Une dépense ou une entrée déjà faite se saisit toujours.`;
}

const GROUPS = [
  { key: 'income', label: 'Entrées reçues', todo: (n) => `${plural(n, 'entrée')} à recevoir ou décider` },
  { key: 'charges', label: 'Charges réglées', todo: (n) => `${plural(n, 'charge')} à régler ou décider` },
  { key: 'projects', label: 'Flux des projets imputés au cycle', todo: (n) => `${plural(n, 'flux de projet', 'flux de projets')} à valider ou décider` },
  { key: 'decisions', label: 'Décisions de financement', todo: (n) => `${plural(n, 'décision')} à prendre ou reporter` },
];
const DECIDED = {
  overrun: { approved: 'Autorisé', refused: 'Refusé', cancelled: 'Annulé', billed: 'Autorisé et consolidé' },
  request: { approved: 'Accordée', refused: 'Refusée', cancelled: 'Annulée' },
};

/**
 * Moment où un point s'est clos (règlement, écart) : `closedAt` (heure) et `closedOn` (jour du socle) posés à
 * l'écriture ; repli sur l'historique pour les données anciennes.
 */
const settledAt = (o) => o.closedAt ?? (o.recurrenceId && o.provenance?.command === 'settleOccurrence' ? o.provenance.at : o.lastChange?.at ?? o.updatedAt ?? null);
const skippedAt = (o) => o.closedAt ?? o.lastChange?.at ?? o.provenance?.at ?? o.updatedAt ?? null;
/** Jour d'entrée d'une saisie ou d'une définition dans le cycle (jour du socle), repli sur sa création. */
const enteredOf = (x) => x?.enteredOn ?? dayOf(x?.createdAt);
const occurrenceIdOf = (o) => (o.recurrenceId ? `${o.recurrenceId}@${o.occurrenceDate}` : o.id);

/**
 * @param h outils du module BPM : requireComposition, compositionOf, cycleOf, cycleState, closuresOf, closingOf,
 *          recordClosure, closureView, figuresFor
 * @param reads lectures communes (base, contextOf, decorate, decorateProjectLine)
 */
export function createClosing(socle, h, reads) {
  const { om } = socle;
  const budget = () => socle.modules.budget;

  /** Décisions de clôture du cycle : points reportés (table `CL_closing_decisions`, état `active`). */
  const planOf = (state, cycle, periodKey) => {
    const defer = {};
    if (!cycle?.id || !state?.closingDecisions) return { defer };
    for (const d of objectsWith(state.closingDecisions, 'cycleLinkId', cycle.id)) {
      if (d.periodKey === periodKey && PREDICATS_ETATS.estDecisionClotureActive(d.state) && d.targetPeriodKey) defer[d.pointId] = d.targetPeriodKey;
    }
    return { defer };
  };

  const projectOf = (state, budgetId) => {
    const pb = om.get(state, 'budget', budgetId);
    return PREDICATS_ETATS.estBudgetDeProjet(pb?.role) ? { budgetId: pb.id, coreProjectId: pb.coreProjectId, name: om.get(state, 'coreProject', pb.coreProjectId)?.title ?? pb.name } : null;
  };

  /**
   * Points du cycle, lus dans la base (lecture `cloturePoints`, procédure PROC_CL_cloture_points) : la base choisit
   * les points (échéances prévues du budget de vie et des projets financés par le cycle, échéances écartées,
   * décisions), leur état et leur report ; le site les présente (libellés, dates d'ouverture et de clôture).
   */
  function pointsOf(b, { period, targets, rows }) {
    const { state, comp, cycle } = b;
    const window = { from: period.start, to: period.end, by: 'planned' };
    const freq = cycle.frequency ?? 'monthly';
    const labelOf = (key) => (key ? periodByKey(key, cycle.anchorDay, freq)?.label ?? key : null);
    const targetOf = (key) => targets.find((t) => t.key === key) ?? (key ? { key, label: labelOf(key), start: periodByKey(key, cycle.anchorDay, freq)?.start ?? null } : null);
    const openedOf = (d) => (d && d > period.start ? d : period.start);
    const inheritedOf = (o) => (o?.carriedFromLineId || o?.carriedFromDate || o?.carriedFromPeriodKey
      ? { periodKey: o.carriedFromPeriodKey ?? null, label: labelOf(o.carriedFromPeriodKey), date: o.carriedFromDate ?? null }
      : null);

    const linePoint = (l, group, r) => {
      const o = l.operationId ? om.get(state, 'operation', l.operationId) : null;
      const rec = l.recurrenceId ? om.get(state, 'recurrence', l.recurrenceId) : null;
      const id = l.occurrenceKey ?? l.id;
      const closedAt = l.settled && o ? settledAt(o) : null;
      const project = group === 'projects' ? l.project ?? null : null;
      const validated = group === 'projects' ? 'Validé' : l.direction === ETATS.sens.income ? 'Reçue' : 'Payée';
      return {
        id,
        lineId: l.id,
        kind: 'line',
        group,
        blocking: false,
        lineKind: l.kind,
        operationId: l.operationId ?? null,
        recurrenceId: l.recurrenceId ?? null,
        occurrenceDate: l.occurrenceDate ?? null,
        revision: l.revision ?? null,
        label: l.label,
        detail: project?.name ?? l.costCenterLabel ?? null,
        direction: l.direction,
        plannedDate: l.plannedDate,
        plannedCents: l.plannedCents,
        realizedDate: l.realizedDate ?? null,
        realizedCents: l.realizedCents ?? null,
        costCenterLabel: l.costCenterLabel ?? null,
        cadenceLabel: l.cadenceLabel ?? null,
        project,
        status: l.status,
        statusLabel: l.statusLabel,
        state: r.state,
        openedOn: openedOf(enteredOf(o && !o.recurrenceId ? o : rec ?? o)),
        closedAt,
        closedOn: l.settled ? o?.closedOn ?? dayOf(closedAt) ?? l.realizedDate : null,
        outcome: l.settled ? 'settled' : null,
        outcomeLabel: l.settled ? `${validated} le ${frDate(l.realizedDate)}` : null,
        inheritedFrom: inheritedOf(o),
        deferTo: r.deferTo ? targetOf(r.deferTo) : null,
      };
    };
    // Échéances écartées (ou prévisions annulées) dans le cycle : des points clos, avec leur heure.
    function skippedPoint(r) {
      const o = om.get(state, 'operation', r.operationId);
      const project = o.budgetId === comp.budgetId ? null : projectOf(state, o.budgetId);
      const view = budget().lineView(state, { id: o.id, budgetId: o.budgetId, recurrenceId: o.recurrenceId ?? null, costCenterId: costCenterIdOf(o), standardCostCenter: standardCostCenterOf(o), categoryId: o.categoryId ?? null, taskId: o.taskId ?? null, settled: false });
      const at = skippedAt(o);
      return {
        id: occurrenceIdOf(o),
        lineId: o.id,
        kind: 'line',
        group: project ? 'projects' : o.direction === ETATS.sens.income ? 'income' : 'charges',
        blocking: false,
        lineKind: 'operation',
        operationId: o.id,
        operationRevision: o.revision,
        recurrenceId: o.recurrenceId ?? null,
        occurrenceDate: o.occurrenceDate ?? null,
        revision: o.revision,
        label: o.label,
        detail: project?.name ?? view.costCenterLabel ?? null,
        direction: o.direction,
        plannedDate: o.date,
        plannedCents: o.amountCents,
        realizedDate: null,
        realizedCents: null,
        costCenterLabel: view.costCenterLabel ?? null,
        cadenceLabel: view.cadenceLabel ?? null,
        project,
        status: 'skipped',
        statusLabel: o.recurrenceId ? 'Écartée' : 'Annulée',
        state: ETAT_POINT.closed,
        openedOn: openedOf(enteredOf(o.recurrenceId ? om.get(state, 'recurrence', o.recurrenceId) : o)),
        closedAt: at,
        closedOn: o.closedOn ?? dayOf(at),
        outcome: 'skipped',
        outcomeLabel: `${o.recurrenceId ? 'Écartée' : 'Annulée'} le ${frDate(o.closedOn ?? dayOf(at) ?? o.date)}${o.cancelReason ? ` · ${o.cancelReason}` : ''}`,
        inheritedFrom: inheritedOf(o),
        deferTo: null,
      };
    }

    // Décisions de financement des projets : en attente (ouvertes, même héritées), ou prises pendant le cycle.
    function decisionPoint(r) {
      const kind = r.decisionKind;
      const x = kind === 'overrun'
        ? socle.modules.financement.getOverrun(state, r.decisionId)
        : socle.modules.financement.getRequest(state, r.decisionId);
      const pending = kind === 'overrun' ? isOverrunPending(x) : isRequestPending(x);
      const decidedHere = !pending;
      const id = r.id;
      const taskId = x.requesterType === 'task' ? x.requesterId : null;
      const task = taskId ? om.get(state, 'task', taskId)?.title ?? null : null;
      const project = projectOf(state, r.budgetId);
      return {
        id,
        lineId: null,
        kind: 'decision',
        group: 'decisions',
        blocking: false,
        decisionKind: kind,
        decisionId: x.id,
        label: `${kind === 'overrun' ? 'Dépassement à autoriser' : 'Part de budget demandée'}${task ? ` · ${task}` : ''}`,
        detail: [project?.name, kind === 'overrun' ? OVERRUN_REASONS[x.reason] : null].filter(Boolean).join(' · ') || null,
        direction: ETATS.sens.charge,
        plannedDate: x.requestedAt,
        plannedCents: x.amountCents,
        realizedDate: null,
        realizedCents: null,
        project,
        status: pending ? 'awaiting' : x.status,
        statusLabel: pending ? (kind === 'overrun' ? 'Décision du budget de vie attendue' : 'À valider par le projet') : DECIDED[kind][x.status] ?? x.status,
        state: r.state,
        openedOn: x.requestedAt > period.start ? x.requestedAt : period.start,
        closedAt: null,
        closedOn: decidedHere ? x.decidedAt : null,
        outcome: decidedHere ? x.status : null,
        outcomeLabel: decidedHere ? `${DECIDED[kind][x.status] ?? x.status} le ${frDate(x.decidedAt)}` : null,
        inheritedFrom: x.requestedAt < period.start ? { periodKey: null, label: null, date: x.requestedAt } : null,
        deferTo: r.deferTo ? targetOf(r.deferTo) : null,
      };
    }

    // Présentation des échéances prévues : leur vue de ligne (poste, cadence, statut), par identifiant de point.
    const lineRows = rows.filter((r) => r.kind === 'line' && r.status !== 'skipped');
    const budgetIds = [...new Set(lineRows.map((r) => r.budgetId))];
    const views = new Map();
    if (budgetIds.includes(comp.budgetId)) for (const l of budget().budgetLines(state, [comp.budgetId], window)) views.set(l.occurrenceKey ?? l.id, reads.decorate(b, l));
    const projectIds = budgetIds.filter((id) => id !== comp.budgetId);
    if (projectIds.length) for (const l of budget().budgetLines(state, projectIds, window)) views.set(l.occurrenceKey ?? l.id, reads.decorateProjectLine(b, l));
    const points = rows.map((r) => (r.kind === 'decision' ? decisionPoint(r) : r.status === 'skipped' ? skippedPoint(r) : linePoint(views.get(r.id), r.groupe, r)));

    return points;
  }

  /**
   * Phase, période, points et comptes du cycle concerné, lus dans la base (lectures `cloture` et `cloturePoints`)
   * pour un état (vue publiée ou brouillon d'écriture).
   */
  function pointsState(state, userId) {
    const comp = h.compositionOf(state, userId);
    const cycle = comp ? h.cycleOf(state, comp.id) : null;
    const cs = cycle ? h.cycleState(state, cycle) : null;
    const lockEnabled = verrouActif(socle, state);
    const row = cs ? socle.lecture(state, 'cloture').get(cycle.id) : null;
    if (!row) return { comp, cycle, cs, lockEnabled, phase: 'to_configure', period: null };
    const { phase } = row;
    const freq = cycle.frequency ?? 'monthly';
    const period = cs.find(row.periodKey);
    const next = periodByKey(row.nextKey, cycle.anchorDay, freq);
    // Cycles où un point peut se revoir : ceux qui ne sont pas encore terminés (la base en donne les clés).
    const targets = row.reportCles.map((key) => periodByKey(key, cycle.anchorDay, freq)).map((p) => ({ key: p.key, label: p.label, start: p.start }));
    const b = { state, userId, comp, cycle, cs };
    // Les décisions de clôture (reports) ne valent qu'une fois le cycle terminé.
    const plan = phase === 'to_close' ? planOf(state, cycle, period.key) : { defer: {} };
    const netCents = cents(h.figuresFor(state, userId, [RESULT], { periodKey: period.key }).figures[RESULT]?.value);
    const rows = socle.lecture(state, 'cloturePoints').par('cycleLinkId', cycle.id);
    const points = pointsOf(b, { period, targets, rows });
    const rank = { open: 0, deferred: 1, later: 2, closed: 3 };
    points.sort((a, z) => rank[a.state] - rank[z.state] || (a.plannedDate ?? '9').localeCompare(z.plannedDate ?? '9') || a.label.localeCompare(z.label, 'fr'));
    const counts = { total: row.total, open: row.ouverts, closed: row.clos, deferred: row.reportes, later: 0, inherited: row.herites };
    return { comp, cycle, cs, b, row, rows: new Map(rows.map((r) => [r.id, r])), lockEnabled, phase, period, next, targets, plan, netCents, points, counts, done: row.traites, percent: row.pourcent };
  }

  /**
   * Ce que le cycle qui se clôture laisse au cycle suivant (et au-delà, pour les points reportés plus loin) : nombres,
   * entrées, charges et solde lus dans la base (lecture `clotureImpacts`) ; les listes de points viennent des points.
   */
  function impactsOf(s, closing) {
    const { next, points, phase, cycle } = s;
    const impacts = socle.lecture(s.b.state, 'clotureImpacts').par('cycleLinkId', cycle.id);
    const part = (sorte, cle = '') => impacts.find((x) => x.sorte === sorte && x.cle === cle);
    const flows = (x) => ({ count: x?.nombre ?? 0, incomeCents: x?.incomeCents ?? 0, chargeCents: x?.chargeCents ?? 0 });
    const total = part('total');
    const deferred = points.filter((p) => p.state === 'deferred' && p.kind === 'line');
    const byCycle = impacts.filter((x) => x.sorte === 'cycle').map((x) => x.cle).sort().map((key) => {
      const ps = deferred.filter((p) => p.deferTo.key === key);
      return { key, label: ps[0].deferTo.label, start: ps[0].deferTo.start, ...flows(part('cycle', key)), points: ps.map((p) => ({ id: p.id, label: p.label, group: p.group, direction: p.direction, plannedCents: p.plannedCents, project: p.project?.name ?? null })) };
    });
    const decisions = points.filter((p) => p.kind === 'decision' && p.state !== ETAT_POINT.closed);
    const preview = closing?.preview ?? null;
    return {
      next: { key: next.key, label: next.label, start: next.start, end: next.end },
      capitalization: preview
        ? { resultCents: preview.resultCents, stockBefore: preview.stockBefore, stockAfter: preview.stockAfter, date: preview.capitalizationDate, provisional: false }
        : { resultCents: s.netCents, stockBefore: null, stockAfter: null, date: s.period.end, provisional: true },
      recurring: flows(part('recurring')),
      planned: flows(part('planned')),
      projects: flows(part('projects')),
      deferred: { ...flows(part('deferred')), intoNext: flows(part('intoNext')), byCycle },
      decisions: { count: decisions.length, points: decisions.map((p) => ({ id: p.id, label: p.label, project: p.project?.name ?? null, plannedCents: p.plannedCents, state: p.state })) },
      incomeCents: total?.incomeCents ?? 0,
      chargeCents: total?.chargeCents ?? 0,
      balanceCents: total?.balanceCents ?? 0,
      opensEntries: phase === 'to_close' && s.lockEnabled,
    };
  }

  /**
   * Complétude, points, aperçu de la clôture, impacts, actions du cycle et contrôles de cohérence.
   * `full: false` : sans les actions ni les contrôles (décisions de clôture, qui n'en ont pas besoin).
   */
  function journeyOf(state, userId, { full = true } = {}) {
    const s = pointsState(state, userId);
    if (s.phase === 'to_configure') {
      return { phase: 'to_configure', cycleLinkId: null, cycleRevision: null, period: null, next: null, percent: 0, done: 0, total: 0, counts: null, criteria: [], points: [], targets: [], lock: { enabled: s.lockEnabled, active: false, from: null, message: null }, closingMode: { active: false, message: null }, canClose: false, closing: null, impacts: null, actions: null, checks: null };
    }
    const { phase, period, next, points, cs, cycle } = s;
    const criteria = GROUPS.map((g) => {
      const its = points.filter((p) => p.group === g.key);
      const open = its.filter((p) => p.state === 'open' || p.state === 'later');
      const done = s.row[`${g.key}Faits`];
      // Pendant le cycle, un point est « à faire maintenant » s'il est en retard ou du jour ; les autres attendent leur date.
      const now_ = phase === 'to_close' || open.some((p) => p.state === 'open' && (p.kind === 'decision' || p.status === 'late' || p.status === 'due'));
      return {
        key: g.key,
        label: g.label,
        done,
        total: its.length,
        state: !its.length ? 'none' : !open.length ? 'done' : now_ ? 'todo' : 'later',
        remaining: open.length ? g.todo(open.length, open[0]) : null,
      };
    });
    const closing = phase === 'to_close' ? h.closingOf(state, userId, period, cs) : null;
    const lock = s.lockEnabled ? awaitingClosure(cs) : null;
    const last = h.closuresOf(state, cycle.id).at(-1);
    // Ce qui a été fait (actions du cycle) et ce qui se tient (contrôles), lus sur le même état.
    const actions = full
      ? cycleActions(state, userId, period, { lifeBudgetId: s.comp.budgetId, projectBudgetIds: linkedProjectBudgets(state, s.comp.budgetId).map((x) => x.id), lineView: budget().lineView, anchorDay: cycle.anchorDay })
      : null;
    const checks = full ? closingChecks({ ...s, closing }, { budget: budget(), reads, inspector: socle.inspector }) : null;
    const blocking = (checks?.items ?? []).filter((c) => c.level === 'blocking' && c.state === 'fail' && c.key !== 'points');
    return {
      phase,
      cycleLinkId: cycle.id,
      cycleRevision: cycle.revision,
      period: { key: period.key, label: period.label, start: period.start, end: period.end, status: period.status },
      next: { key: next.key, label: next.label, start: next.start, end: next.end },
      opensOn: addDays(period.end, 1),
      days: { total: s.row.joursTotal, elapsed: s.row.joursEcoules, left: s.row.joursRestants },
      backlog: s.row.retard,
      lock: { enabled: s.lockEnabled, active: !!lock, from: lock?.from ?? null, message: lock ? lockMessage(lock) : null },
      closingMode: { active: phase === 'to_close' && !!lock, message: lock ? closingModeMessage(lock) : null },
      percent: s.percent,
      done: s.done,
      total: s.counts.total,
      counts: s.counts,
      criteria,
      points,
      targets: s.targets,
      netCents: s.netCents,
      closing,
      canClose: cloturesActives(socle, state) && phase === 'to_close' && s.percent === 100 && !!closing?.possible && !blocking.length,
      remaining: [...criteria.map((c) => c.remaining), ...blocking.map((c) => `${c.label.toLowerCase()} à rétablir`)].filter(Boolean),
      impacts: impactsOf(s, closing),
      actions,
      checks,
      lastClosure: last
        ? { periodKey: last.periodKey, periodLabel: last.periodLabel, resultCents: last.resultCents, closedAt: last.createdAt, deferredCount: last.deferredCount ?? last.journey?.deferred?.length ?? last.journey?.carried?.length ?? 0 }
        : null,
    };
  }

  function openOnly(j) {
    if (j.phase === 'to_configure') fail('FORBIDDEN_BY_RULE', 'Le cycle est à configurer : aucune période à clôturer.');
    if (j.phase === 'running') fail('FORBIDDEN_BY_RULE', `La clôture de ${j.period.label} s’ouvre le ${frDate(j.opensOn)}, à la fin de son dernier jour : d’ici là, les points se traitent là où ils vivent.`, { opensOn: j.opensOn });
  }
  function samePeriod(j, periodKey) {
    if (periodKey !== j.period.key) fail('FORBIDDEN_BY_RULE', `Les cycles se clôturent dans l’ordre : ${j.period.label} d’abord.`, { periodKey: j.period.key });
  }

  return {
    journeyOf,

    /**
     * Contrôles bloquants de cohérence (intégrité & recalcul exact du résultat) partagés avec la clôture directe
     * (`closePeriod` / `CHUB.CLOTURE.DIRECTE.EXECUTER`, Tome 10 §11.2) : aucune période corrompue ou incohérente
     * ne peut être figée, même hors parcours guidé.
     */
    assertDirectClosureCoherence(state, userId, periodKey) {
      const s = pointsState(state, userId);
      if (s.phase === 'to_configure' || !s.period || s.period.key !== periodKey) return;
      const closing = h.closingOf(state, userId, s.period, s.cs);
      const checks = closingChecks({ ...s, closing }, { budget: budget(), reads, inspector: socle.inspector });
      const blocking = checks.items.filter((c) => c.level === 'blocking' && c.state === 'fail' && c.key !== 'points');
      if (blocking.length) {
        const labels = blocking.map((c) => `${c.label.toLowerCase()} à rétablir`);
        fail('CLOSING_INCOHERENT', `Cohérence à rétablir avant de clôturer : ${labels.join(', ')}.`, { blocking: labels });
      }
    },

    /** Lecture de la page : phase, complétude, points ouverts et clos, aperçu de la clôture, impacts, verrou. */
    journey(ctx) {
      const state = socle.stateOf(ctx);
      const { userId } = h.requireComposition(state, ctx);
      return { context: reads.contextOf(reads.base(ctx)), ...journeyOf(state, userId) };
    },

    /**
     * Résumé pour le cadre des pages : phase, complétude et états des points (une page signale à l'instant un
     * point qui vient de se clore, et le mode clôture sur tout le site).
     */
    brief(ctx) {
      const state = socle.stateOf(ctx);
      const { userId } = h.requireComposition(state, ctx);
      const s = pointsState(state, userId);
      if (s.phase === 'to_configure') return { phase: 'to_configure', period: null, next: null, percent: 0, counts: null, points: [], closingMode: { active: false, message: null } };
      const lock = s.lockEnabled ? awaitingClosure(s.cs) : null;
      return {
        phase: s.phase,
        period: { key: s.period.key, label: s.period.label, start: s.period.start, end: s.period.end },
        next: { key: s.next.key, label: s.next.label, start: s.next.start },
        opensOn: addDays(s.period.end, 1),
        percent: s.percent,
        counts: s.counts,
        closingMode: { active: s.phase === 'to_close' && !!lock, message: lock ? closingModeMessage(lock) : null },
        points: s.points.map((p) => ({ id: p.id, label: p.label, group: p.group, state: p.state })),
      };
    },

    /**
     * Décisions de clôture, une fois le cycle terminé : ne pas valider un point non bloquant dans ce cycle (il se
     * revoit dans le cycle choisi : `defer: { pointId, toPeriodKey }`, `toPeriodKey: null` retire le report). Elles
     * restent sur la liaison de cycle jusqu'à la clôture. L'étape « Vérifier le compte » est retirée (28 nov. 2026).
     * Ancienne forme acceptée : `carry: { lineId, value }` (report au cycle suivant).
     */
    async decide(ctx, input = {}) {
      let periodKey;
      await om.command('closingDecision', ctx, input, (tx) => {
        const cycle = h.cycleOf(tx.draft, h.compositionOf(tx.draft, tx.userId).id);
        if (!cycle) fail('NOT_FOUND', 'Liaison de cycle introuvable.', { kind: 'cycleLink', id: null });
        // U3 : contrôle de concurrence explicite sur la liaison de cycle dès que expectedRevision / expectedRevisions est fourni.
        if (input.expectedRevision !== undefined || input.expectedRevisions !== undefined) {
          const rawRev = input.expectedRevision !== undefined ? input.expectedRevision : input.expectedRevisions?.[cycle.id];
          om.checkRevision(cycle, expectedRevisionOf({ expectedRevision: rawRev }));
        }
        const j = journeyOf(tx.draft, tx.userId, { full: false });
        openOnly(j);
        samePeriod(j, input.periodKey);
        periodKey = j.period.key;
        const existingByPoint = new Map();
        for (const d of objectsWith(tx.draft.closingDecisions, 'cycleLinkId', cycle.id)) {
          if (d.periodKey === periodKey) existingByPoint.set(d.pointId, d);
        }
        const request = input.defer ?? (input.carry !== undefined ? { pointId: input.carry?.lineId, toPeriodKey: input.carry?.value === false ? null : j.targets[0].key } : undefined);
        if (request !== undefined) {
          const pointId = text('defer.pointId', request?.pointId, { required: true, max: 200 });
          const p = j.points.find((x) => x.id === pointId || x.lineId === pointId);
          if (!p) fail('NOT_FOUND', 'Point inconnu pour ce cycle.', { field: 'defer.pointId', pointId });
          if (p.blocking) fail('FORBIDDEN_BY_RULE', `« ${p.label} » bloque la clôture : il se traite avant de clôturer.`, { pointId: p.id });
          if (p.state === ETAT_POINT.closed) fail('ALREADY_SETTLED', `« ${p.label} » est clos : rien à reporter.`, { pointId: p.id });
          let targetKey = null;
          if (request?.toPeriodKey != null) {
            const target = j.targets.find((t) => t.key === request.toPeriodKey);
            if (!target) fail('VALIDATION', 'Cycle de report inconnu : choisissez un cycle à venir, jusqu’à deux ans.', { field: 'defer.toPeriodKey' });
            if (p.kind === 'decision' && target.key !== j.targets[0].key) fail('VALIDATION', `Une décision en attente se revoit au premier cycle à venir (${j.targets[0].label}).`, { field: 'defer.toPeriodKey' });
            targetKey = target.key;
          }
          M_EXT_L_carryOver(tx, om, {
            cycleLinkId: cycle.id, periodKey, pointId: p.id, targetPeriodKey: targetKey,
            existingDecision: existingByPoint.get(p.id),
            stateActive: ETATS.statutDecisionCloture.active,
            stateCancelled: ETATS.statutDecisionCloture.cancelled,
          });
        }
        budget().cycles.marquer(tx, cycle);
        return { periodKey };
      });
      return this.journey(ctx);
    },

    /**
     * Clôture du parcours : refusée sous 100 %. En une écriture : clôture (bilan figé, résultat capitalisé, marques
     * des points reportés), échéances reportées inscrites au premier jour de leur cycle, décisions effacées.
     * Le verrou tombe avec elle.
     */
    async finalize(ctx, input = {}) {
      const r = await om.command(
        'finalizeClosing',
        ctx,
        input,
        (tx) => {
          const finalizedAt = today();
          const j = journeyOf(tx.before, tx.userId, { now: finalizedAt });
          openOnly(j);
          samePeriod(j, input.periodKey);
          if (j.percent < 100) fail('CLOSING_INCOMPLETE', `Clôture à ${j.percent} % : ${j.remaining.join(', ')}.`, { percent: j.percent, remaining: j.remaining });
          // Rien ne se fige tant que la cohérence n'est pas validée.
          if (j.checks.blocking.length) fail('CLOSING_INCOHERENT', `Cohérence à rétablir avant de clôturer : ${j.checks.blocking.join(', ')}.`, { blocking: j.checks.blocking });
          const deferred = j.points.filter((p) => p.state === 'deferred');
          const journey = {
            percent: j.percent,
            points: j.total,
            closed: j.counts.closed,
            // Marques du cycle : chaque point non validé ici, et le cycle où il se revoit.
            deferred: deferred.map((p) => ({
              pointId: p.id, kind: p.kind, group: p.group, label: p.label, direction: p.direction ?? null, plannedCents: p.plannedCents ?? null,
              fromDate: p.plannedDate ?? null, toPeriodKey: p.deferTo.key, toPeriodLabel: p.deferTo.label, toDate: p.deferTo.start, project: p.project?.name ?? null,
            })),
            // Historisation : les actions du cycle et les contrôles, tels qu'au moment de figer le cycle.
            actions: actionsSnapshot(j.actions),
            checks: j.checks.items.map((c) => ({ key: c.key, label: c.label, level: c.level, state: c.state, value: c.value })),
            finalizedAt,
          };
          const out = h.recordClosure(tx, { periodKey: j.period.key, expectedResultCents: input.expectedResultCents }, { journey });
          // La clôture est écrite : le levier M7 exécute les reports et applique les décisions actives.
          const lines = deferred.filter((p) => p.kind === 'line');
          const cycle = h.cycleOf(tx.draft, h.compositionOf(tx.draft, tx.userId).id);
          M_EXT_L_close(tx, om, {
            cycleLinkId: cycle.id,
            periodKey: j.period.key,
            carryItems: lines,
            onCarry: (t, p) => budget().carryOverLine(t, p.id, { toDate: p.deferTo.start, periodKey: j.period.key, periodLabel: j.period.label, toPeriodKey: p.deferTo.key, toPeriodLabel: p.deferTo.label }),
            isDecisionActive: (d) => PREDICATS_ETATS.estDecisionClotureActive(d.state),
            stateApplied: ETATS.statutDecisionCloture.applied,
          });
          budget().cycles.marquer(tx, cycle);
          return { closureId: out.closureId, capitalizationId: out.capitalizationId, carriedCount: lines.length, deferredCount: deferred.length };
        },
        { creation: true },
      );
      return { replayed: r.replayed, closure: h.closureView(om.get(socle.stateOf(ctx), 'closure', r.closureId), socle.stateOf(ctx)), carriedCount: r.carriedCount ?? 0, deferredCount: r.deferredCount ?? 0, journey: this.journey(ctx) };
    },
  };
}
