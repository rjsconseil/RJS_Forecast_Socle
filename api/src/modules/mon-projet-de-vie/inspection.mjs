// BPM — contrôles d'intégrité de l'application (préparation, liens de composition, clôtures) et vues de diagnostic
// d'Object Management. Lus par l'inspecteur sur l'état qu'on lui donne (une partition ou la vue complète).
import { check } from '../../../../m_moteur/api/m_objects/m_inspector.mjs';
import { objectById, objectsWith, tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { closureCapitalizationOf, closureSnapshotOf, compositionOf, cycleOf } from './composition.mjs';
import { preparationOf } from './cycle-state.mjs';
import { euros } from './format.mjs';
import { PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

/** Les clôtures des cycles d'une personne : celles d'un budget tenu à plusieurs suivent leurs propres règles. */
const cloturesDuProfil = (state) => tous(state.closures).filter((c) => !c.shared);

export const bpmInspection = {
  checks(state, scope) {
    const out = [];
    for (const u of tous(state.users)) {
      const prep = preparationOf(state, u.id);
      const missing = prep.missing.map((m) => ({ id: u.id, kind: 'user', field: m.code, targetId: null, problem: 'missing-required', message: `${m.label} manquant` }));
      const dups = prep.duplicates.map((d) => ({ id: u.id, kind: 'user', field: d.code, targetId: d.ids.join('|'), problem: 'duplicate', message: `${d.ids.length} × ${d.label} (attendu : exactement un)` }));
      const observed =
        prep.status === 'ready'
          ? 'exactement un de chaque, reliés'
          : [prep.missing.length ? `à préparer — manque : ${prep.missing.map((m) => m.label).join(', ')}` : null, ...dups.map((d) => d.message), prep.linked ? null : 'éléments non reliés entre eux'].filter(Boolean).join(' ; ');
      out.push({
        ...check('BPM-01', 'integrity', 'mon-projet-de-vie', `Espace BPM de ${u.label} : exactement un de chaque élément`, 'exactement 1 Budget « Projet de vie », 1 Patrimoine, 1 composition, 1 liaison de cycle, reliés à la même racine', observed, prep.status === 'ready' ? 'passed' : 'failed', [u.id, ...prep.ids]),
        anomalies: [...missing, ...dups],
        preparation: prep.status,
      });
    }
    for (const b of tous(state.budgets).filter((x) => PREDICATS_ETATS.estBudgetDeProjet(x.role))) {
      const comp = compositionOf(state, b.userId);
      const parent = objectById(state.budgets, b.parentBudgetId);
      const linked = comp && parent?.id === comp.budgetId && parent.userId === b.userId && b.coreProjectId !== comp.coreProjectId;
      out.push(check('BPM-02', 'integrity', 'mon-projet-de-vie', `Projet ${b.name} dans la composition du projet de vie`, 'racine propre, budget père de la composition, même user', linked ? 'relié' : 'liaison incohérente', linked ? 'passed' : 'failed', [b.id, b.coreProjectId, comp?.id].filter(Boolean)));

      const n = objectsWith(state.tasks, 'projectId', b.coreProjectId).length;
      if (!n) out.push(check('A-PARC-01', 'pathway', 'mon-projet-de-vie', `Projet de la vie ${b.name} sans tâche`, 'au moins une tâche dans le parcours métier', '0 tâche', 'warning', [b.id]));
    }
    const lifeRoots = new Set(tous(state.budgets).filter((b) => PREDICATS_ETATS.estBudgetDeVie(b.role)).map((b) => b.coreProjectId));
    for (const t of tous(state.tasks)) {
      if (lifeRoots.has(t.projectId)) out.push(check('P-IHM-01', 'pathway', 'mon-projet-de-vie', 'Tâche reliée directement à la racine principale', 'création métier via un projet de la vie', `tâche ${t.title}`, 'warning', [t.id, t.projectId]));
    }
    const keys = new Set();
    for (const c of cloturesDuProfil(state)) {
      const caps = objectsWith(state.capitalizations, 'sourceId', c.id).filter((k) => k.sourceKind === 'closure');
      const cap = caps.length === 1 ? caps[0] : null;
      const unique = !keys.has(`${c.cycleLinkId}/${c.periodKey}`);
      keys.add(`${c.cycleLinkId}/${c.periodKey}`);
      const ok = unique && cap && cap.amountCents === c.resultCents;
      out.push(check('CLO-01', 'integrity', 'mon-projet-de-vie', `Clôture ${c.periodLabel} : unique, résultat transféré une seule fois`, 'une capitalisation du même montant, une clôture par période', ok ? 'cohérent' : 'incohérent', ok ? 'passed' : 'failed', [c.id, cap?.id].filter(Boolean)));
    }
    // C05 : consolidation multi-budgets (Évolution D, gouvernée par budget.consolidationActive).
    const consolidationActive = scope?.profilApplication?.(state)?.budget?.['budget.consolidationActive'] === true;
    if (!consolidationActive) {
      out.push({ rule: 'C05', category: 'not-implemented', description: 'Consolidation des projets de la vie sans budget attribué par le budget de vie', expected: 'décision ouverte', observed: 'flux non consolidés (chaque Budget présenté séparément)', result: 'not-run', execution: 'not-run', ids: [] });
    } else {
      let lecture = null;
      try { lecture = scope.lecture(state, 'impactConsolidation'); } catch { lecture = null; }
      const lignes = lecture ? [...lecture.toutes().values()] : [];
      if (!lignes.length) {
        out.push({ rule: 'C05', category: 'integrity', description: 'Consolidation multi-budgets (trésorerie bancaire et comptable cycle)', expected: 'consolidation cohérente et projets hors enveloppe isolés', observed: 'aucune période consolidée dans cette vue', result: 'not-run', execution: 'not-run', ids: [] });
      } else {
        const hors = [...new Set(lignes.flatMap((l) => l.excludedBudgetIds ?? []))];
        const ok = lignes.every((l) => l.coherent === true);
        out.push(check(
          'C05', 'integrity', 'mon-projet-de-vie',
          'Consolidation multi-budgets : trésorerie bancaire, comptable cycle et périmètre exclu',
          'deux consolidations cohérentes, prélèvements patrimoine et projets sans enveloppe isolés',
          `${lignes.length} période(s) consolidée(s), ${hors.length} projet(s) hors enveloppe isolé(s)`,
          ok ? 'passed' : 'failed',
          hors,
        ));
      }
    }
    return out;
  },

  debug: {
    views(state, scope) {
      const inScope = (o) => scope === 'all' || o.userId === scope;
      return {
        assemblages: tous(state.bpmCompositions)
          .filter(inScope)
          .map((a) => {
            const b = objectById(state.budgets, a.budgetId);
            const p = objectById(state.patrimoines, a.patrimoineId);
            const cycle = cycleOf(state, a.id);
            return {
              userId: a.userId,
              userLabel: objectById(state.users, a.userId)?.label ?? null,
              bpmCompositionId: a.id,
              principalBudgetId: b?.id ?? null,
              principalCoreProjectId: b?.coreProjectId ?? null,
              patrimoineId: p?.id ?? null,
              patrimoineCoreProjectId: p?.coreProjectId ?? null,
              coreProjectShared: !!b && !!p && b.coreProjectId === p.coreProjectId,
              cycleLinkId: cycle?.id ?? null,
              cycleState: cycle?.state ?? null,
              lifeProjectBudgetIds: objectsWith(state.budgets, 'parentBudgetId', b?.id).map((x) => x.id),
            };
          }),
        clotures: cloturesDuProfil(state)
          .filter(inScope)
          .map((c) => {
            const snap = closureSnapshotOf(state, c);
            const calc = snap?.calculation ?? c.calculation ?? null;
            const cap = closureCapitalizationOf(state, c);
            return { closureId: c.id, userId: c.userId, periodKey: c.periodKey, periodStart: c.periodStart, periodEnd: c.periodEnd, result: euros(c.resultCents), formula: calc?.formula ?? null, parameterRevision: calc?.parameter?.revision ?? null, capitalizationId: cap?.id ?? snap?.capitalizationId ?? null, sourceOperationIds: c.sourceOperationIds };
          }),
      };
    },
    csv: {
      'assemblages.csv': { view: 'assemblages', columns: ['userId', 'userLabel', 'bpmCompositionId', 'principalBudgetId', 'principalCoreProjectId', 'patrimoineId', 'patrimoineCoreProjectId', 'coreProjectShared', 'cycleLinkId', 'cycleState', 'lifeProjectBudgetIds'] },
      'clotures.csv': { view: 'clotures', columns: ['closureId', 'userId', 'periodKey', 'periodStart', 'periodEnd', 'result', 'formula', 'parameterRevision', 'capitalizationId', 'sourceOperationIds'] },
    },
    derivedRelations(state, socle) {
      const rels = [];
      for (const t of tous(state.tasks)) {
        const q = socle.modules.core.qualificationOf(state, t);
        if (q.budgetIdDerived) rels.push({ sourceId: t.id, sourceKind: 'task', relation: 'budgetIdDerived (via racine)', targetId: q.budgetIdDerived, userId: t.userId });
      }
      for (const c of tous(state.capitalizations).filter((x) => !x.shared)) {
        if (c.sourceId) rels.push({ sourceId: c.id, sourceKind: 'capitalization', relation: `source (${c.sourceKind})`, targetId: c.sourceId, userId: c.userId });
      }
      for (const c of cloturesDuProfil(state)) {
        for (const id of c.sourceOperationIds) rels.push({ sourceId: c.id, sourceKind: 'closure', relation: 'opération source du résultat', targetId: id, userId: c.userId });
      }
      return rels;
    },
  },
};
