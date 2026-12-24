// Financement (niveau 2, middleware transverse, zone FN_).
// Porte les mécanismes génériques de financement, avec l'enveloppe (`FN_envelopes`) au centre.
// 100 % indépendant des domaines consommateurs (MP_, MB_, PT_…) : aucune référence SQL ou OM
// vers les projets ou les tâches ; chaque objet financé se branche vers `FN_envelopes` et le code
// plus haut orchestre le lien via `targetType` et l'extension `financementTargets`.
import { check } from '../../moteur/m_objets/m_inspecteur.mjs';
import { euros as toEuros } from '../../moteur/m_horloge.mjs';
import { oneOf } from '../../moteur/m_validation.mjs';
import { ENVELOPE_STATUSES, envelopeRulesOf, isEnvelopeAbandoned, isMultiSource, isOpenRequest, isOverrunPending, totalDesSources } from './api.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { createFinancementCommands } from './commands.mjs';
import { financementLectures } from './lectures.mjs';
import { financementParametres } from './parametres.mjs';
import { ouvrirFinancementPartage } from './partage.mjs';
import { financementRoutes } from './routes.mjs';
import { registeredTargets, validateTargetType } from './targets.mjs';
import {
  abandonPlanOf,
  abandonPreviewOf,
  envelopeDetail,
  envelopeFigures,
  overrunsOfEnvelope,
  requestsOfEnvelope,
  returnsOfEnvelope,
} from './views.mjs';

export default {
  id: 'financement',
  lectures: financementLectures,
  label: 'Financement',
  level: 2,
  role: 'transverse',
  facades: ['ouvrirPartage'],
  dependsOn: ['users'],
  parameters: financementParametres,
  kinds: {
    envelope: {
      collection: 'envelopes',
      reserve: 'shared',
      prefix: 'env',
      label: 'Enveloppe de financement',
    },
    envelopeOverrun: {
      collection: 'envelopeOverruns',
      reserve: 'shared',
      prefix: 'fno',
      label: 'Dépassement d’enveloppe',
      references: {
        envelopeId: { kind: 'envelope', required: true },
        requestId: { kind: 'envelopeRequest' },
      },
    },
    envelopeRequest: {
      collection: 'envelopeRequests',
      reserve: 'shared',
      prefix: 'fnr',
      label: 'Demande sur enveloppe',
      references: {
        envelopeId: { kind: 'envelope', required: true },
        overrunId: { kind: 'envelopeOverrun' },
      },
    },
    envelopeReturn: {
      collection: 'envelopeReturns',
      reserve: 'shared',
      prefix: 'fnx',
      label: 'Retour financé d’enveloppe',
      references: {
        envelopeId: { kind: 'envelope', required: true },
      },
    },
  },

  setup(socle) {
    const { om } = socle;
    const commands = createFinancementCommands(socle);

    return {
      ...commands,

      /** Les enveloppes qu'une application tient pour un groupe, dans ses propres gestes (voir `partage.mjs`). */
      ouvrirPartage: ouvrirFinancementPartage(socle),

      /** Catalogue des types de cibles enregistrés par les modules via `financementTargets`. */
      listTargets() {
        return [...registeredTargets(socle).values()].map((t) => ({
          targetType: t.targetType,
          label: t.label,
          capabilities: {
            resolveTarget: Boolean(t.resolveTarget),
            syncEnvelope: Boolean(t.syncEnvelope),
            onRequestApproved: Boolean(t.onRequestApproved),
            onReturnTriggered: Boolean(t.onReturnTriggered),
            onEnvelopeAbandoned: Boolean(t.onEnvelopeAbandoned),
            onEnvelopeClosed: Boolean(t.onEnvelopeClosed),
          },
        }));
      },

      /** Liste les enveloppes du user, avec leurs chiffres SQL (`PROC_FN_enveloppes`), filtrables par targetType/status. */
      listEnvelopes(ctx, q = {}) {
        const state = socle.stateOf(ctx);
        const userId = om.requireUser(state, ctx);
        const filterType = q.targetType ? validateTargetType(q.targetType, 'targetType') : null;
        const filterStatus = q.status ? oneOf('status', q.status, ENVELOPE_STATUSES) : null;
        return om
          .list(
            state,
            'envelope',
            (e) => e.userId === userId && !e.shared && (!filterType || e.targetType === filterType) && (!filterStatus || e.status === filterStatus),
          )
          .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id))
          .map((e) => envelopeDetail(socle, state, om, e));
      },

      /** Détail complet d'une enveloppe (chiffres SQL, dépassements, demandes, retours, aperçu d'abandon). */
      readEnvelope(ctx, id) {
        const state = socle.stateOf(ctx);
        const userId = om.requireUser(state, ctx);
        const env = om.owned(state, 'envelope', id, userId);
        return envelopeDetail(socle, state, om, env);
      },

      /** Chiffres SQL seuls d'une enveloppe (usage direct par les spécialisations N2/N3). */
      envelopeFigures(state, envelope) {
        return envelopeFigures(state, om, envelope);
      },

      /** Plan d'abandon SQL d'une enveloppe (usage direct par les spécialisations N2/N3). */
      abandonPlan(state, envelope) {
        return abandonPlanOf(state, om, envelope);
      },

      abandonPreview(plan) {
        return abandonPreviewOf(plan);
      },
    };
  },

  checks(state, scope) {
    const { om } = scope;
    const anomalies = [];
    const envelopes = om.list(state, 'envelope');
    for (const env of envelopes) {
      if ((env.status === ETATS.statutEnveloppe.abandoned) !== Boolean(env.abandonedAt)) {
        anomalies.push({
          id: env.id,
          message: `Statut « ${env.status} » incohérent avec abandonedAt (${env.abandonedAt ?? 'null'}).`,
        });
      }
      const pendingOverruns = overrunsOfEnvelope(state, om, env.id).filter(isOverrunPending);
      if (pendingOverruns.length > 1 && !envelopeRulesOf(env).allowMultiplePendingOverruns) {
        anomalies.push({
          id: env.id,
          message: `${pendingOverruns.length} dépassements en attente simultanés sur la même enveloppe.`,
        });
      }
      const sources = Object.keys(env.sources ?? {});
      if (isMultiSource(env) !== sources.length > 0 || (sources.length > 0 && totalDesSources(env.sources) !== env.amountCents)) {
        anomalies.push({ id: env.id, message: `Sources de l'enveloppe incohérentes avec son montant (${env.fundingSource}, nombre de sources écrites : ${sources.length}).` });
      }
      const openReqs = requestsOfEnvelope(state, om, env.id).filter(isOpenRequest);
      const seenRequesters = new Set();
      for (const req of openReqs) {
        const key = `${req.requesterType}:${req.requesterId}`;
        if (seenRequesters.has(key)) {
          anomalies.push({ id: req.id, message: `Double demande ouverte pour ${key} sur ${env.id}.` });
        }
        seenRequesters.add(key);
        if (req.overrunId) {
          const ovr = om.get(state, 'envelopeOverrun', req.overrunId);
          if (!ovr || ovr.envelopeId !== env.id || (ovr.requestId && ovr.requestId !== req.id)) {
            anomalies.push({ id: req.id, message: `Lien demande ↔ dépassement (${req.overrunId}) incohérent.` });
          }
        }
      }
    }
    return [
      {
        ...check(
          'FN-01',
          'integrity',
          'financement',
          'Cohérence des enveloppes, demandes ouvertes et dépassements en attente (FN_)',
          '0 anomalie',
          `${anomalies.length} ${anomalies.length > 1 ? 'anomalies' : 'anomalie'} sur ${envelopes.length} ${envelopes.length > 1 ? 'enveloppes' : 'enveloppe'}`,
          anomalies.length ? 'failed' : 'passed',
          [...new Set(anomalies.map((a) => a.id))],
        ),
        anomalies,
      },
    ];
  },

  debug: {
    views(state, scope, socle) {
      const { om } = socle;
      const inScope = (o) => !o.shared && (scope === 'all' || o.userId === scope);
      return {
        enveloppes: om
          .list(state, 'envelope', inScope)
          .map((e) => ({
            envelopeId: e.id,
            userId: e.userId,
            targetType: e.targetType,
            funderId: e.funderId ?? null,
            fundingSource: e.fundingSource ?? 'cycle',
            amount: toEuros(e.amountCents),
            allocationDate: e.allocationDate ?? null,
            status: e.status,
            abandoned: isEnvelopeAbandoned(e),
          })),
        depassementsEnveloppes: om
          .list(state, 'envelopeOverrun', inScope)
          .map((o) => ({
            overrunId: o.id,
            userId: o.userId,
            envelopeId: o.envelopeId,
            requesterId: o.requesterId ?? null,
            amount: toEuros(o.amountCents),
            status: o.status,
            reason: o.reason,
            billingDate: o.billingDate ?? null,
          })),
        demandesEnveloppes: om
          .list(state, 'envelopeRequest', inScope)
          .map((r) => ({
            requestId: r.id,
            userId: r.userId,
            envelopeId: r.envelopeId,
            requesterType: r.requesterType,
            requesterId: r.requesterId,
            amount: toEuros(r.amountCents),
            status: r.status,
            overrunId: r.overrunId ?? null,
          })),
      };
    },
    inspect(state, obj, socle) {
      const { om } = socle;
      if (obj.kind === 'envelope') {
        return {
          overrunsCount: overrunsOfEnvelope(state, om, obj.id).length,
          requestsCount: requestsOfEnvelope(state, om, obj.id).length,
          returnsCount: returnsOfEnvelope(state, om, obj.id).length,
        };
      }
      return {};
    },
  },

  routes: financementRoutes,
};
