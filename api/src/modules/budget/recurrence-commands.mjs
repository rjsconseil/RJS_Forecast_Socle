// Budget Management — définitions récurrentes du budget d'une personne : création, modification (échéances attendues seulement),
// règlement et écart d'une occurrence, report d'une ligne par la clôture d'un cycle. Les gestes sont ceux de tous les budgets
// (gestes.mjs) ; ce fichier ouvre les commandes et porte ce que BPM demande en plus (correction et retrait d'échéances réglées).
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { date, expectedRevisionOf } from '../../../../m_moteur/api/m_validation.mjs';
import { occurrenceDates, parseOccurrenceKey } from './recurrence.mjs';
import { arreterSerie, fermer, mettreDeCote, mouvementAttendu } from './gestes.mjs';
import { operationAccountingDateOf } from './lines.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

const { estMouvementRegle, estMouvementOuvert, estMouvementAnnule } = PREDICATS_ETATS;
const REMOVED = 'Ligne supprimée du budget récurrent';

/** Commandes du middleware Budget ; `kit` : sa portée, ses vues, ses gestes et leurs règles (assemblés dans index.mjs). */
export function recurrenceCommands(socle, kit) {
  const { om, operationView, recurrenceView, guard, definitionGuard, settlementDates, gestes, personnel: { portee, deLaSerie, controlerReglement, jauges } } = kit;
  const deLaDefinition = (tx, id) => om.by(tx.draft, 'operation', 'recurrenceId', id);
  const ecarterLigne = (tx, o, motif) => om.update(tx, o, { ...mettreDeCote(o, motif), ...fermer(tx) });

  /** Fenêtre de dates `{ from, to }` (bornes incluses) d'une option, validée. */
  function windowOption(input, name) {
    const from = date(`${name}.from`, input[name]?.from, { required: true });
    const to = date(`${name}.to`, input[name]?.to, { required: true });
    if (to < from) fail('VALIDATION', 'La fin de la fenêtre ne peut pas précéder son début.', { field: `${name}.to` });
    return { from, to };
  }
  /** Règlements de la définition qui comptent dans la fenêtre (date comptable, à défaut date de règlement). */
  const settledIn = (settlements, { from, to }) => settlements.filter((o) => {
    const counted = estMouvementRegle(o.status) ? operationAccountingDateOf(o) : null;
    return counted && counted >= from && counted <= to;
  });
  const guardSettled = (tx, o) => guard(tx.draft, o, settlementDates(tx.draft, o.budgetId, o));

  /**
   * Retrait de la ligne d'une fenêtre, sur demande (`removeIn: { from, to }`, en général le cycle en cours), quand
   * elle est supprimée : un règlement qui compte dans la fenêtre est annulé (il sort de toutes les sommes, comme une
   * saisie annulée, et garde sa trace) et les échéances non réglées de la fenêtre sont écartées. Sans demande, les
   * règlements restent. Les gardes des niveaux supérieurs s'appliquent (période close).
   */
  function settledToRemove(tx, settlements, input) {
    if (input.removeIn == null) return [];
    const list = settledIn(settlements, windowOption(input, 'removeIn'));
    for (const o of list) guardSettled(tx, o);
    return list;
  }
  /** Écarte les échéances non réglées de la définition dans la fenêtre (matérialisées ou non). */
  function dropOccurrencesIn(tx, rec, { from, to }) {
    for (const jour of occurrenceDates(rec, from, to)) {
      const visee = gestes.occurrence(tx.draft, rec, jour);
      if (estMouvementOuvert(visee.courant.status)) gestes.ecrire(tx, visee, { ...mettreDeCote(visee.courant, REMOVED), ...fermer(tx) });
    }
  }

  /**
   * Correction des échéances déjà réglées, sur demande (`alsoSettled: { from, to }`, bornes incluses) : un règlement
   * dont la date comptable (à défaut, la date de règlement) tombe dans la fenêtre reprend le libellé et le montant
   * modifiés de la définition. Montant prévu et montant réglé deviennent le nouveau montant. Sans demande, rien ne
   * change : les règlements gardent leurs valeurs. Les gardes des niveaux supérieurs (période close, financement
   * d'une tâche) s'appliquent comme à un règlement.
   */
  function settledToFix(tx, settlements, input, patch) {
    if (input.alsoSettled == null) return [];
    const out = [];
    for (const o of settledIn(settlements, windowOption(input, 'alsoSettled'))) {
      const p = {};
      if ('label' in patch && patch.label !== o.label) p.label = patch.label;
      if ('amountCents' in patch && (patch.amountCents !== o.realizedAmountCents || patch.amountCents !== o.amountCents)) {
        p.amountCents = patch.amountCents;
        p.realizedAmountCents = patch.amountCents;
      }
      if (!Object.keys(p).length) continue;
      guardSettled(tx, o);
      out.push([o, p]);
    }
    return out;
  }

  /** Occurrences touchées par une modification : celles de la définition avant et après elle. */
  const guardDefinition = (tx, r, s) => definitionGuard(
    tx.draft, r, s.firstDate < r.firstDate ? s.firstDate : r.firstDate, s.endDate == null || r.endDate == null ? null : s.endDate > r.endDate ? s.endDate : r.endDate, true,
  );

  /** Portée d'une modification : elle garde les occurrences touchées et corrige, retire ou écarte celles déjà écrites. */
  const modification = (commandes, deferCaps) => ({
    ...portee,
    garderSerie(tx, r, suivante, input, patch) {
      const settlements = deLaDefinition(tx, r.id);
      const removed = settledToRemove(tx, settlements, input);
      // Une fin posée garde tout ce qui a eu lieu : aucune échéance réglée après la dernière échéance prévue.
      // Les échéances encore attendues au-delà (prévisions modifiées, matérialisées) tombent avec la définition.
      const beyond = patch.endDate ? settlements.filter((o) => o.occurrenceDate && o.occurrenceDate > patch.endDate && !removed.includes(o)) : [];
      const lastSettled = beyond.filter((o) => estMouvementRegle(o.status)).map((o) => o.occurrenceDate).sort().at(-1);
      if (lastSettled) fail('VALIDATION', `Une échéance du ${lastSettled} est déjà réglée : la dernière échéance ne peut pas la précéder.`, { field: 'endDate', lastSettled });
      guardDefinition(tx, r, suivante);
      return { settlements, removed, beyond, settledFix: settledToFix(tx, settlements, input, patch) };
    },
    suivreSerie(tx, r, _suivante, { removed, beyond, settledFix }, input) {
      if (!deferCaps && r.direction === ETATS.sens.income) commandes.initRecurringCaps(tx, r.budgetId);
      for (const o of beyond) if (estMouvementOuvert(o.status)) ecarterLigne(tx, o, 'Après la dernière échéance de la définition');
      const fixed = settledFix.map(([o, p]) => [om.update(tx, o, p), p]);
      for (const [o, p] of fixed) if ('realizedAmountCents' in p) controlerReglement(tx, o, o.id, input, { recurrenceId: r.id, occurrenceDate: o.occurrenceDate });
      for (const o of removed) ecarterLigne(tx, o, REMOVED);
      jauges(tx, r.budgetId, [...settledFix.map(([o]) => o.taskId), ...removed.map((o) => o.taskId)]);
      if (input.removeIn != null) dropOccurrencesIn(tx, om.get(tx.draft, 'recurrence', r.id), windowOption(input, 'removeIn'));
    },
  });

  /** L'occurrence que désigne une saisie (`occurrenceDate`), avec sa définition. */
  function occurrenceVisee(tx, recurrenceId, input, { supprimee = true } = {}) {
    const rec = om.owned(tx.draft, 'recurrence', recurrenceId, tx.userId);
    if (!supprimee && rec.cancelledAt) fail('FORBIDDEN_BY_RULE', 'Cette définition est supprimée.', { recurrenceId });
    const jour = date('occurrenceDate', input.occurrenceDate, { required: true });
    return { rec, jour };
  }
  /** Applique un geste à une occurrence : sa ligne est mise à jour, ou écrite au premier geste. */
  async function appliquer(commande, geste, ctx, recurrenceId, input, options) {
    let visee;
    let conclure;
    const r = await om.M_EXT_L_mutate(commande, ctx, input, {
      kind: 'operation',
      mode: 'upsert',
      options: { creation: true },
      target: (tx) => {
        const { rec, jour } = occurrenceVisee(tx, recurrenceId, input, options);
        if (!gestes.attend(rec, jour)) fail('VALIDATION', "Cette date n'est pas une occurrence de la définition.", { field: 'occurrenceDate' });
        visee = { ...gestes.occurrence(tx.draft, rec, jour), rec };
        return visee.existant;
      },
      fields: (tx) => {
        const fait = gestes[geste](tx, deLaSerie(visee.rec), visee.courant, input);
        conclure = fait.conclure;
        return gestes.colonnesDe(visee, fait.patch);
      },
      apres: (tx, o) => { conclure(tx, o); return { operationId: o.id }; },
    });
    return { replayed: r.replayed, operation: operationView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'operation', r.operationId)) };
  }

  return {
    buildRecurrence(tx, input, { deferCaps = false } = {}) {
      const recurrence = gestes.saisirSerie(tx, portee, input);
      if (!deferCaps) this.initRecurringCaps(tx, recurrence.budgetId, recurrence.direction === ETATS.sens.charge ? [recurrence] : []);
      return recurrence;
    },

    async createRecurrence(ctx, input = {}) {
      const r = await om.command('createRecurrence', ctx, input, (tx) => ({ recurrenceId: this.buildRecurrence(tx, input).id }), { creation: true });
      return { replayed: r.replayed, recurrence: recurrenceView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'recurrence', r.recurrenceId)) };
    },

    patchRecurrence(tx, id, input = {}, { budgetId, deferCaps = false, touch = true } = {}) {
      const r = om.owned(tx.draft, 'recurrence', id, tx.userId);
      if (budgetId && r.budgetId !== budgetId) fail('INCOMPATIBLE_REFERENCE', 'Cette récurrence appartient à un autre budget.', { field: 'recurrenceId', budgetId });
      const { patch, suite: { settlements, removed, settledFix }, conclure } = gestes.modifierSerie(tx, modification(this, deferCaps), r, input);
      if (touch) { om.update(tx, r, patch); conclure(); }
      return {
        recurrence: r,
        patch,
        post: conclure,
        scope: {
          appliesTo: settledFix.length ? 'occurrences encore attendues et échéances réglées de la fenêtre demandée' : 'occurrences encore attendues',
          settledUntouched: settlements.length - settledFix.length - removed.length,
          ...(settledFix.length ? { settledUpdated: settledFix.map(([o]) => o.id) } : {}),
          ...(removed.length ? { settledRemoved: removed.map((o) => o.id) } : {}),
        },
      };
    },

    /**
     * Modifie une définition. Portée : les occurrences encore attendues ; les règlements déjà
     * enregistrés gardent leurs dates et montants. La première date est figée dès qu'un règlement existe.
     */
    async updateRecurrence(ctx, id, input = {}) {
      let fait;
      await om.M_EXT_L_mutate('updateRecurrence', ctx, input, {
        kind: 'recurrence',
        id,
        expectedRevision: true,
        fields: (tx) => { fait = this.patchRecurrence(tx, id, input, { touch: false }); return fait.patch; },
        apres: () => { fait.post(); return { recurrenceId: id }; },
      });
      return { recurrence: recurrenceView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'recurrence', id)), scope: fait?.scope };
    },

    /** Règlement d'une occurrence attendue : crée ou met à jour l'opération réglée. */
    settleOccurrence: (ctx, recurrenceId, input = {}) => appliquer('settleOccurrence', 'regler', ctx, recurrenceId, input),

    /** Écarte une échéance attendue qui n'aura pas lieu. */
    skipOccurrence: (ctx, recurrenceId, input = {}) => appliquer('skipOccurrence', 'ecarter', ctx, recurrenceId, input, { supprimee: false }),

    /** Rétablit une échéance écartée : elle redevient attendue, à sa date et à son montant prévus (U4 : jeton explicite). */
    async restoreOccurrence(ctx, recurrenceId, input = {}) {
      let visee;
      const r = await om.M_EXT_L_mutate('restoreOccurrence', ctx, input, {
        kind: 'operation',
        target: (tx) => {
          const { rec, jour } = occurrenceVisee(tx, recurrenceId, input, { supprimee: false });
          visee = { ...gestes.occurrence(tx.draft, rec, jour), rec };
          // Refus avant toute lecture de version : une échéance qui n'est pas écartée n'a rien à rétablir.
          if (!estMouvementAnnule(visee.existant?.status)) deLaSerie(rec).refus.retablir(visee.courant);
          if (input.operationId !== undefined && input.operationId !== null && input.operationId !== visee.existant.id) {
            fail('STALE_VERSION', 'L’échéance écartée a changé depuis votre lecture : rechargez avant de la rétablir.', {
              field: 'operationId',
              expectedOperationId: input.operationId,
              currentOperationId: visee.existant.id,
            });
          }
          return visee.existant;
        },
        expectedRevision: (inp) => expectedRevisionOf({
          expectedRevision: inp.expectedRevision !== undefined ? inp.expectedRevision : inp.operationRevision !== undefined ? inp.operationRevision : inp.expectedRevisions?.[visee.existant.id],
        }),
        fields: (tx, o) => gestes.retablir(tx, deLaSerie(visee.rec), o, input).patch,
        apres: (_tx, o) => ({ operationId: o.id }),
      });
      return { operation: operationView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'operation', r.operationId)) };
    },

    /** Supprime une définition saisie par erreur, tant qu'aucune de ses échéances n'est réglée. */
    async cancelRecurrence(ctx, id, input = {}) {
      await om.M_EXT_L_mutate('cancelRecurrence', ctx, input, {
        kind: 'recurrence',
        id,
        expectedRevision: true,
        fields: (tx, rec) => {
          if (rec.cancelledAt) fail('FORBIDDEN_BY_RULE', 'Cette définition est déjà supprimée.', { recurrenceId: id });
          const materialized = deLaDefinition(tx, id);
          const removed = settledToRemove(tx, materialized, input);
          const settled = materialized.filter((o) => estMouvementRegle(o.status) && !removed.includes(o));
          if (settled.length) fail('FORBIDDEN_BY_RULE', 'Des échéances sont déjà réglées : annulez leurs règlements, ou terminez la définition par une dernière échéance.', { recurrenceId: id, settled: settled.length });
          definitionGuard(tx.draft, rec, rec.firstDate, rec.endDate);
          for (const o of removed) ecarterLigne(tx, o, REMOVED);
          for (const o of materialized) if (estMouvementOuvert(o.status)) ecarterLigne(tx, o, 'Définition supprimée');
          return arreterSerie(rec, { motif: portee.lire.motif(input) });
        },
        apres: () => ({ recurrenceId: id }),
      });
      return { recurrence: recurrenceView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'recurrence', id)) };
    },

    /**
     * Report d'une échéance non réglée vers un cycle à venir (dans une écriture composée, ex. la clôture du cycle) :
     * - une saisie ponctuelle prévue change de date et garde son identité ;
     * - une occurrence (récurrente) est écartée de son cycle et une saisie ponctuelle prévue la remplace à `toDate`.
     * `carriedFrom` garde l'origine (ligne, date prévue, période, cycle cible) ; l'occurrence écartée garde `carriedTo`.
     * Les gardes de dates s'appliquent comme à toute saisie.
     */
    carryOverLine(tx, lineId, { toDate, periodKey, periodLabel, toPeriodKey = null, toPeriodLabel = null }) {
      const target = date('toDate', toDate, { required: true });
      const occurrence = parseOccurrenceKey(lineId);
      const visee = occurrence
        ? gestes.occurrence(tx.draft, om.owned(tx.draft, 'recurrence', occurrence.recurrenceId, tx.userId), occurrence.date)
        : { existant: om.owned(tx.draft, 'operation', lineId, tx.userId) };
      const source = visee.existant ?? visee.courant;
      if (estMouvementRegle(source.status)) fail('ALREADY_SETTLED', 'Cette échéance est réglée : elle ne se reporte plus.', { lineId });
      if (estMouvementAnnule(source.status)) fail('FORBIDDEN_BY_RULE', 'Cette échéance est écartée : elle ne se reporte plus.', { lineId });
      const carriedFromFields = {
        carriedFromLineId: lineId,
        carriedFromDate: source.date,
        carriedFromPeriodKey: periodKey ?? null,
        carriedFromToPeriodKey: toPeriodKey ?? null,
      };
      // Saisie ponctuelle : même opération, nouvelle date prévue.
      if (!source.recurrenceId) {
        guard(tx.draft, source, [target], [target], { carried: true });
        om.update(tx, source, { date: target, ...carriedFromFields });
        return { operationId: source.id, moved: true };
      }
      // Occurrence : écartée de son cycle, remplacée par une saisie ponctuelle prévue dans le cycle cible.
      const reason = `${toPeriodLabel ? `Reportée en ${toPeriodLabel}` : 'Reportée au cycle suivant'}${periodLabel ? ` (${periodLabel})` : ''}`;
      // La saisie qui la remplace garde la source de paiement choisie sur elle, à défaut sur sa définition.
      const choix = visee.existant ?? om.get(tx.draft, 'recurrence', source.recurrenceId);
      gestes.ecrire(tx, { existant: visee.existant, courant: source }, { ...mettreDeCote(source, reason), ...fermer(tx), carriedToPeriodKey: toPeriodKey ?? null, carriedToDate: target });
      const fields = {
        ...mouvementAttendu({ ...source, id: null }, target), occurrenceDate: null, entryStatus: ETATS.statutSaisie.planned, enteredOn: today(),
        ...(choix.plannedFundingSource !== undefined ? { plannedFundingSource: choix.plannedFundingSource } : {}), ...carriedFromFields,
      };
      guard(tx.draft, { ...fields, userId: tx.userId }, [target], [target], { carried: true });
      return { operationId: om.create(tx, 'operation', fields).id, moved: false };
    },
  };
}
