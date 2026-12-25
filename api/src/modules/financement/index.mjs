// Financement (niveau 2, middleware transverse) : le RELAIS du moteur de Financement `F_` (f_moteur/).
//
// Ce module ne porte plus aucune règle de financement : il branche le moteur sur Forecast et lui relaie les demandes des
// applications (BPM, Budget Famille, Financement) et des middlewares qui composent leurs gestes avec les siens (Budget).
//   · les objets restent dans les tables de Forecast (`M_envelopes`, `M_envelope_*`) : le moteur les lit et les écrit par la prise
//     d'Object Management (moteur/m_objets/m_hote.mjs), donc avec ses gardes, ses transitions, son journal et ses reçus ;
//   · les chiffres sont ceux que la base de Forecast calcule déjà (`PROC_FN_*`, lectures `fn*`), servis au moteur comme ses lectures ;
//   · les comportements d'une enveloppe sont ceux que l'application qui appelle a réglés (`financement.*`, page /admin/Financement) ;
//   · ce que finance une enveloppe vient des modules qui déclarent `financementTargets`, sa période de `financementPeriod`.
// Le module garde ce que Forecast attend d'un module : ses natures, ses paramètres, ses lectures, son contrôle FN-01, ses routes.
import { check } from '../../moteur/m_objets/m_inspecteur.mjs';
import { m_hoteDuSocle } from '../../moteur/m_objets/m_hote.mjs';
import { euros as toEuros } from '../../moteur/m_horloge.mjs';
import { centsTexte, date as jourTexte } from '../../moteur/m_reglages/m_format_chiffres.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { f_createEngine } from '../../../../f_moteur/api/f_engine.mjs';
import { f_assemble } from '../../../../f_moteur/shared/f_assembly.mjs';
import { envelopeRulesOf, isEnvelopeAbandoned, isMultiSource, isOpenRequest, isOverrunPending, totalDesSources } from './api.mjs';
import { financementLectures } from './lectures.mjs';
import { financementParametres } from './parametres.mjs';
import { ouvrirFinancementPartage } from './partage.mjs';
import { financementRoutes } from './routes.mjs';
import { periodOf, registeredTargets } from './targets.mjs';

/** Les lectures du moteur, et la lecture nommée de Forecast qui sert chacune (mêmes colonnes, mêmes clés). */
const LECTURES_DU_MOTEUR = Object.freeze({
  envelopes: 'fnEnveloppes', items: 'fnVentilations', sources: 'fnSources', abandonment: 'fnAbandon', settlements: 'fnReglements',
});

/**
 * Les champs que Forecast ajoute aux objets du moteur : l'aperçu d'abandon d'un projet de la vie (Budget) dit aussi ce qui était
 * payé et restait à payer, et ce que l'abandon a écarté (`M_envelope_abandonments`, base-de-donnees/schema/details.mjs).
 */
const CHAMPS_DE_FORECAST = Object.freeze({
  envelope: {
    details: {
      abandonment: {
        paidCents: 'bigint', toPayCents: 'bigint', cancelledEntries: 'integer>=0', stoppedRecurrences: 'integer>=0',
        cancelledRequests: 'integer>=0', cancelledOverruns: 'integer>=0',
      },
    },
  },
});

/** Ce qu'une cible déclarée par un module Forecast branche sur le moteur : son nom et ses suites présentes. */
function ciblesDuSocle(socle) {
  return Object.fromEntries([...registeredTargets(socle).values()].map(({ targetType, ...cible }) => [
    targetType, Object.fromEntries(Object.entries(cible).filter(([, valeur]) => valeur !== null)),
  ]));
}

/**
 * Le moteur branché sur ce socle. Il se monte au premier geste : les cibles des autres modules sont alors toutes déclarées.
 * Le contexte des suites est le socle du module, comme avant (`syncEnvelope(tx, envelope, socle)`).
 */
function brancherMoteur(socle) {
  let assemblage = null;
  const hote = m_hoteDuSocle(socle, {
    lectures: LECTURES_DU_MOTEUR,
    // Un réglage du moteur qui nomme une règle d'enveloppe suit le comportement `financement.<règle>` de l'application qui appelle.
    reglage: (etat, cle) => {
      const regle = assemblage.catalog.settings[cle]?.rule;
      return regle ? socle.configService(etat)[`financement.${regle}`] : undefined;
    },
  });
  assemblage = f_assemble({
    locale: 'fr',
    providers: [{
      id: 'forecast',
      F_EXT_C_host: hote.objets,
      F_EXT_C_readings: hote.lectures,
      F_EXT_C_settings: hote.reglages,
      F_EXT_C_schema: CHAMPS_DE_FORECAST,
      F_EXT_C_targets: ciblesDuSocle(socle),
      F_EXT_T_period: (etat, userId, jour) => periodOf(socle, etat, userId, jour),
      F_EXT_T_error: hote.erreur,
      F_EXT_T_format: { money: (cents) => centsTexte(cents), date: jourTexte },
    }],
  });
  return f_createEngine({ assembly: assemblage, context: socle });
}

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
    envelope: { collection: 'envelopes', reserve: 'shared', prefix: 'env', label: 'Enveloppe de financement' },
    envelopeOverrun: {
      collection: 'envelopeOverruns', reserve: 'shared', prefix: 'fno', label: 'Dépassement d’enveloppe',
      references: { envelopeId: { kind: 'envelope', required: true }, requestId: { kind: 'envelopeRequest' } },
    },
    envelopeRequest: {
      collection: 'envelopeRequests', reserve: 'shared', prefix: 'fnr', label: 'Demande sur enveloppe',
      references: { envelopeId: { kind: 'envelope', required: true }, overrunId: { kind: 'envelopeOverrun' } },
    },
    envelopeReturn: {
      collection: 'envelopeReturns', reserve: 'shared', prefix: 'fnx', label: 'Retour financé d’enveloppe',
      references: { envelopeId: { kind: 'envelope', required: true } },
    },
  },

  setup(socle) {
    let moteur = null;
    const m = () => (moteur ??= brancherMoteur(socle));
    /** Relaie un geste à un organe du moteur, sous le même nom. */
    const relais = (organe, geste) => (...args) => m()[organe][geste](...args);

    return {
      /** Les enveloppes qu'une application tient pour un groupe, dans ses propres gestes (voir `partage.mjs`). */
      ouvrirPartage: ouvrirFinancementPartage(() => m().envelopes),

      // ---------- Gestes : ils s'emploient dans l'écriture en cours d'un autre module (`tx`) ----------
      buildEnvelope: relais('envelopes', 'buildEnvelope'),
      applyEnvelopeUpdate: relais('envelopes', 'applyEnvelopeUpdate'),
      patchEnvelope: relais('envelopes', 'patchEnvelope'),
      lireSources: relais('envelopes', 'readSources'),
      applyCloseEnvelope: relais('lifecycle', 'applyCloseEnvelope'),
      buildOverrun: relais('decisions', 'buildOverrun'),
      updateOverrun: relais('decisions', 'updateOverrun'),
      buildRequest: relais('decisions', 'buildRequest'),
      updateRequest: relais('decisions', 'updateRequest'),
      upsertReturn: relais('lifecycle', 'upsertReturn'),
      cancelReturn: relais('lifecycle', 'cancelReturn'),
      markReturnTriggered: relais('lifecycle', 'markReturnTriggered'),

      // ---------- Actions : une écriture complète chacune ----------
      createEnvelope: relais('envelopes', 'createEnvelope'),
      updateEnvelope: relais('envelopes', 'updateEnvelope'),
      abandonEnvelope: relais('lifecycle', 'abandonEnvelope'),
      releaseEnvelope: relais('lifecycle', 'releaseEnvelope'),
      resumeEnvelope: relais('lifecycle', 'resumeEnvelope'),
      closeEnvelope: relais('lifecycle', 'closeEnvelope'),
      createRequest: relais('decisions', 'createRequest'),
      decideRequest: relais('decisions', 'decideRequest'),
      createOverrun: relais('decisions', 'createOverrun'),
      decideOverrun: relais('decisions', 'decideOverrun'),
      billOverruns: relais('decisions', 'billOverruns'),
      setReturn: relais('lifecycle', 'setReturn'),
      triggerReturn: relais('lifecycle', 'triggerReturn'),

      // ---------- Lectures ----------
      listTargets: relais('envelopes', 'listTargets'),
      listEnvelopes: relais('envelopes', 'listEnvelopes'),
      readEnvelope: relais('envelopes', 'readEnvelope'),
      envelopeFigures: relais('envelopes', 'envelopeFigures'),
      abandonPlan: relais('lifecycle', 'abandonPlan'),
      abandonPreview: relais('lifecycle', 'abandonPreview'),

      /** Le moteur branché, pour l'application Financement qui le présente (organes, leviers, branchements). */
      decrireMoteur: () => ({ version: m().version, ...m().services.describe() }),
    };
  },

  checks(state, scope) {
    const { om } = scope;
    const anomalies = [];
    const envelopes = om.list(state, 'envelope');
    for (const env of envelopes) {
      if ((env.status === ETATS.statutEnveloppe.abandoned) !== Boolean(env.abandonedAt)) {
        anomalies.push({ id: env.id, message: `Statut « ${env.status} » incohérent avec abandonedAt (${env.abandonedAt ?? 'null'}).` });
      }
      const pendingOverruns = om.by(state, 'envelopeOverrun', 'envelopeId', env.id).filter(isOverrunPending);
      if (pendingOverruns.length > 1 && !envelopeRulesOf(env).allowMultiplePendingOverruns) {
        anomalies.push({ id: env.id, message: `${pendingOverruns.length} dépassements en attente simultanés sur la même enveloppe.` });
      }
      const sources = Object.keys(env.sources ?? {});
      if (isMultiSource(env) !== sources.length > 0 || (sources.length > 0 && totalDesSources(env.sources) !== env.amountCents)) {
        anomalies.push({ id: env.id, message: `Sources de l'enveloppe incohérentes avec son montant (${env.fundingSource}, nombre de sources écrites : ${sources.length}).` });
      }
      const seenRequesters = new Set();
      for (const req of om.by(state, 'envelopeRequest', 'envelopeId', env.id).filter(isOpenRequest)) {
        const key = `${req.requesterType}:${req.requesterId}`;
        if (seenRequesters.has(key)) anomalies.push({ id: req.id, message: `Double demande ouverte pour ${key} sur ${env.id}.` });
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
          'FN-01', 'integrity', 'financement',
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
        enveloppes: om.list(state, 'envelope', inScope).map((e) => ({
          envelopeId: e.id, userId: e.userId, targetType: e.targetType, funderId: e.funderId ?? null, fundingSource: e.fundingSource ?? 'cycle',
          amount: toEuros(e.amountCents), allocationDate: e.allocationDate ?? null, status: e.status, abandoned: isEnvelopeAbandoned(e),
        })),
        depassementsEnveloppes: om.list(state, 'envelopeOverrun', inScope).map((o) => ({
          overrunId: o.id, userId: o.userId, envelopeId: o.envelopeId, requesterId: o.requesterId ?? null, amount: toEuros(o.amountCents),
          status: o.status, reason: o.reason, billingDate: o.billingDate ?? null,
        })),
        demandesEnveloppes: om.list(state, 'envelopeRequest', inScope).map((r) => ({
          requestId: r.id, userId: r.userId, envelopeId: r.envelopeId, requesterType: r.requesterType, requesterId: r.requesterId,
          amount: toEuros(r.amountCents), status: r.status, overrunId: r.overrunId ?? null,
        })),
      };
    },
    inspect(state, obj, socle) {
      const { om } = socle;
      if (obj.kind !== 'envelope') return {};
      return {
        overrunsCount: om.by(state, 'envelopeOverrun', 'envelopeId', obj.id).length,
        requestsCount: om.by(state, 'envelopeRequest', 'envelopeId', obj.id).length,
        returnsCount: om.by(state, 'envelopeReturn', 'envelopeId', obj.id).length,
      };
    },
  },

  routes: financementRoutes,
};
