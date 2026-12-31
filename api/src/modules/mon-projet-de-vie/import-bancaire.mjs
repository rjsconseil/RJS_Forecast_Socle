// Orchestration N3 de l'import bancaire CSV / OFX pour « Mon projet de vie ».
// Zéro calcul métier ni parsing ici : tout le décodage réside dans `produit/import-bancaire.mjs` et chaque écriture
// passe atomiquement par `budget.buildOperation` dans une commande Object Management idempotente.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { analyserImportBancaire, enrichirLignesImport } from '../../produit/import-bancaire.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { compositionOf } from './composition.mjs';

export function createImportBancaire(socle, kit) {
  const { om, reads } = kit;
  const { budget } = socle.modules;

  function budgetCible(state, ctx, requestedBudgetId) {
    const userId = om.requireUser(state, ctx);
    const comp = compositionOf(state, userId);
    const budgetId = requestedBudgetId || comp?.budgetId;
    if (!budgetId) fail('NOT_FOUND', 'Aucun budget principal disponible pour l’import bancaire.');
    om.owned(state, 'budget', budgetId, userId);
    return { userId, budgetId };
  }

  function operationsDuBudget(state, budgetId) {
    return om.by(state, 'operation', 'budgetId', budgetId);
  }

  function postesDisponibles(ctx) {
    return budget.costCenters(ctx).map((c) => ({ ref: c.ref, label: c.label, direction: c.direction }));
  }

  /** Aperçu sans écriture (`CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`) : parse CSV/OFX, auto-catégorise et signale les doublons. */
  function preview(ctx, input = {}) {
    const state = socle.stateOf(ctx);
    const { budgetId } = budgetCible(state, ctx, input.budgetId);
    const postes = postesDisponibles(ctx);
    const analyse = analyserImportBancaire(input.contenu, operationsDuBudget(state, budgetId), {
      format: input.format ?? 'auto',
      postes,
      defaultCostCenterRef: input.defaultCostCenterRef || 'std:divers',
      reglesCategorisation: Array.isArray(input.reglesCategorisation) ? input.reglesCategorisation : [],
    });
    return {
      format: analyse.format,
      budgetId,
      lignes: analyse.lignes,
      totaux: analyse.totaux,
      erreurs: analyse.erreurs,
      postes,
    };
  }

  /** Exécution atomique idempotente (`CHUB.MOUVEMENTS.IMPORT.EXECUTER`) : crée toutes les lignes retenues en une transaction. */
  async function execute(ctx, input = {}) {
    const ignorerDoublons = input.ignorerDoublons !== false;
    const ignorerDoublonsProbables = input.ignorerDoublonsProbables === true;
    const defaultCostCenterRef = input.defaultCostCenterRef || 'std:divers';
    const reglesCategorisation = Array.isArray(input.reglesCategorisation) ? input.reglesCategorisation : [];
    const statutCible = input.status === ETATS.statutMouvement.planned
      ? ETATS.statutMouvement.planned
      : ETATS.statutMouvement.realized;

    const r = await om.command('importBankOperations', ctx, input, (tx) => {
      const { budgetId } = budgetCible(tx.draft, ctx, input.budgetId);
      const postes = postesDisponibles(ctx);
      const existantes = operationsDuBudget(tx.draft, budgetId);

      const preparees = Array.isArray(input.lignes) && input.lignes.length
        ? enrichirLignesImport(input.lignes, existantes, { postes, defaultCostCenterRef, reglesCategorisation }).lignes
        : analyserImportBancaire(input.contenu, existantes, {
          format: input.format ?? 'auto',
          postes,
          defaultCostCenterRef,
          reglesCategorisation,
        }).lignes;

      // Une ligne reconnue comme déjà vue s'importe quand la personne l'a cochée quand même (deux achats identiques le même jour).
      const estEcartee = (l) => (ignorerDoublons && l.estDoublon && !l.malgreDoublon) || (ignorerDoublonsProbables && l.doublonProbable);
      const aCreer = preparees.filter((l) => !estEcartee(l));
      const ignores = preparees.filter(estEcartee);
      const operationIds = [];
      const touches = [];

      for (const ligne of aCreer) {
        const note = ligne.fitId ? `Import bancaire (${ligne.fitId})` : 'Import bancaire';
        const op = budget.buildOperation(tx, {
          budgetId,
          direction: ligne.direction,
          label: ligne.label,
          amount: ligne.amount,
          date: ligne.date,
          status: statutCible,
          ...(statutCible === ETATS.statutMouvement.realized
            ? { realizedDate: ligne.date, realizedAmount: ligne.amount }
            : {}),
          costCenterRef: ligne.costCenterRef || (ligne.direction === ETATS.sens.income ? 'std:autresRevenus' : defaultCostCenterRef),
          note,
        });
        operationIds.push(op.id);
        touches.push({ date: ligne.date, costCenterRef: op.costCenterRef, direction: op.direction });
      }

      return {
        budgetId,
        operationIds,
        createdCount: operationIds.length,
        skippedDuplicatesCount: ignores.length,
        touches,
      };
    }, { creation: true });

    const capAlerts = [];
    const vus = new Set();
    for (const t of r.touches ?? []) {
      if (!t.costCenterRef || t.direction !== ETATS.sens.charge) continue;
      const cle = `${t.date.slice(0, 7)}|${t.costCenterRef}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      try {
        for (const a of reads.capAlertsFor(ctx, t)) capAlerts.push(a);
      } catch { /* pas de cycle actif sur cette date */ }
    }

    return {
      replayed: r.replayed,
      budgetId: r.budgetId,
      createdCount: r.createdCount,
      skippedDuplicatesCount: r.skippedDuplicatesCount,
      operationIds: r.operationIds,
      capAlerts,
    };
  }

  return { preview, execute };
}
