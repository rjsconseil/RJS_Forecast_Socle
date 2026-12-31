// Financement (niveau 2, middleware transverse) : le RELAIS du moteur de Financement `F_` (f_moteur/).
//
// Ce module ne porte plus aucune règle de financement : il branche le moteur sur Forecast et lui relaie les demandes des
// applications (BPM, Budget Famille, Financement) et des middlewares qui composent leurs gestes avec les siens (Budget).
//   · les objets restent dans les tables de Forecast (`M_envelopes`, `M_envelope_*`), reflétés de façon synchrone dans le schéma
//     isolé `"Financement"` (`F_envelopes`, `F_envelope_*`) dans la même transaction PostgreSQL ;
//   · les chiffres sont calculés exclusivement par les 11 pistons SQL compilés du moteur `F_` (`"Financement"."F_EXT_*"`), exposés
//     via l'adaptateur mince `PROC_FN_*` (`10-financement-fn.sql`) et les lectures nommées `fn*` ;
//   · les comportements d'une enveloppe sont ceux que l'application qui appelle a réglés (`financement.*`, page /admin/Financement) ;
//   · ce que finance une enveloppe vient des modules qui déclarent `financementTargets`, sa période de `financementPeriod`.
// Le module garde ce que Forecast attend d'un module : ses natures, ses paramètres, ses lectures, son contrôle FN-01, ses routes.
import { check } from '../../../../m_moteur/api/m_objects/m_inspector.mjs';
import { m_platformHost } from '../../../../m_moteur/api/m_objects/m_host.mjs';
import { euros as toEuros } from '../../../../m_moteur/api/m_clock.mjs';
import { centsTexte, date as jourTexte } from '../../../../m_moteur/api/m_settings/m_number_format.mjs';
import { f_assemble, f_createEngine, f_spreadPerPeriod } from '../../../../f_moteur/f_shell/f_shell.mjs';
import { isEnvelopeAbandoned } from './api.mjs';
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
 * Lectures nommées (`M_readings`) dont le graphe SQL est prouvé indépendant des 6 tables `"Financement"."F_res_*"`
 * (aucun appel direct ou transitif à `FUNC_FN_enveloppes`, `FUNC_FN_ventilations`, `FUNC_FN_sources`, `FUNC_FN_abandon`,
 * `FUNC_FN_reglements` ou `FUNC_FN_soldes_sous_elements`).
 * Liste blanche fail-safe : tout lot absent de cet ensemble (les 21 lots Financement/Budget/BPM/Famille dépendants, ou
 * tout nouveau lot) déclenche `PROC_FN_preparer_resultats`.
 */
const LOTS_SANS_FINANCEMENT = new Set([
  // Noyau (N1)
  'projects', 'tasks',
  // Patrimoine (N2)
  'wealth', 'running', 'assets', 'wealthDetail',
  'partageEpargne', 'partageObjectifs', 'partageDetail',
  // Budget (N2 — hors sommesPeriodes et impactConsolidation)
  'operations', 'monthly', 'postings', 'overruns', 'echeances', 'progressionExcedent',
  'postes', 'postesTotaux', 'impactBudgets', 'perspectives',
  'partageEcheances', 'partageCycles', 'partagePostes', 'partageMembres', 'partageEquilibre', 'partageAnnees',
  // Cycles & Mon projet de vie (N3 — hors vieSynthese et vieProjets)
  'periodes', 'cycles', 'allocations', 'payments',
  'bilans', 'bilansProjets', 'bilansPostes', 'bilansTotaux', 'bilansRegistre',
  'cloturePoints', 'cloture', 'clotureImpacts',
  'vieCycle', 'vieNatures', 'vieATraiter', 'vieResultats', 'vieFinancement', 'reglementsCycles',
  // Budget Famille (N3 — hors familleLots/Projets/Options/Sujets/Attentes/Charge/Patrimoine/Alertes/Synthese/Taches/Groupes/Actions)
  'familleObjectifs', 'familleEssais', 'familleEfforts', 'familleVisees', 'familleCycles',
  'familleRepartition', 'familleAnnees', 'familleCalendrier', 'famillePeriodes',
  'famillePlafonds', 'familleRegroupements', 'familleRegulier',
  // Calendrier
  'events',
]);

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
  const hote = m_platformHost(socle, {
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

/** Un moteur branché par socle, monté au premier geste et partagé entre le relais et son contrôle FN-01. */
const moteurs = new WeakMap();
const moteurDe = (socle) => {
  let moteur = moteurs.get(socle);
  if (!moteur) {
    moteur = brancherMoteur(socle);
    moteurs.set(socle, moteur);
  }
  return moteur;
};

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
    const m = () => moteurDe(socle);
    /** Relaie un geste à un organe du moteur, sous le même nom. */
    const relais = (organe, geste) => (...args) => m()[organe][geste](...args);

    // Avant lecture des lots et après écriture, déclenche le moteur autonome (F_PROC_open_batch 'store')
    // pour matérialiser les 6 tables de résultats `"Financement"."F_res_*"` (no-op O(1) via F_fingerprints).
    // Sur un commit HTTP déclarant explicitement ses lots (`meta.phase === 'commit' && Array.isArray(meta.noms)`),
    // saute cet appel synchrone dès qu'aucun lot effectivement relu (`meta.aLire`) ne dépend de `"Financement"."F_res_*"`
    // (les écritures SQL directes sans `lotsApres` et les lectures/rattrapages conservent la matérialisation systématique).
    if (Array.isArray(socle.avantLectures)) {
      socle.avantLectures.push(async (client, userId, day, meta = null) => {
        if (!userId || !day) return;
        if (meta?.phase === 'commit' && Array.isArray(meta.noms)) {
          const aLire = Array.isArray(meta.aLire) ? meta.aLire : meta.noms;
          if (!aLire.length) return;
          if (aLire.every((lot) => LOTS_SANS_FINANCEMENT.has(lot))) return;
        }
        await client.query('CALL "PROC_FN_preparer_resultats"($1::text, $2::date)', [userId, day]);
      });
    }

    return {
      /** Les enveloppes qu'une application tient pour un groupe, dans ses propres gestes (voir `partage.mjs`). */
      ouvrirPartage: ouvrirFinancementPartage(() => m().envelopes, { dotationParPeriode: f_spreadPerPeriod }),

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

      // ---------- Accesseurs de lecture N2 (évite tout accès OM direct aux natures Financement depuis d'autres modules) ----------
      getEnvelope: (vue, id) => m().objects.get(vue, 'envelope', id),
      getOverrun: (vue, id) => m().objects.get(vue, 'envelopeOverrun', id),
      ownedOverrun: (vue, id, userId) => m().objects.owned(vue, 'envelopeOverrun', id, userId),
      overrunsOf: (vue, envelopeId) => m().decisions.overrunsOf(vue, envelopeId),
      listOverruns: (vue, predicate) => m().objects.list(vue, 'envelopeOverrun', predicate),
      getRequest: (vue, id) => m().objects.get(vue, 'envelopeRequest', id),
      ownedRequest: (vue, id, userId) => m().objects.owned(vue, 'envelopeRequest', id, userId),
      requestsOf: (vue, envelopeId) => m().decisions.requestsOf(vue, envelopeId),
      returnsOf: (vue, envelopeId) => m().lifecycle.returnsOf(vue, envelopeId),

      /** Le moteur branché, pour l'application Financement qui le présente (organes, leviers, branchements). */
      decrireMoteur: () => ({ version: m().version, ...m().services.describe() }),
      /** Vrai si la réservation prévisionnelle du reliquat d'enveloppe sur le solde prévu est activée (Évolution B). */
      reservationSurPrevuActive: (etat) => socle.configService(etat)['financement.reserverEnveloppeSurPrevu'] === true,
      /** Vrai si l'étalement et le provisionnement multi-cycles d'enveloppe sont activés (Évolution C). */
      etalementActif: (etat) => socle.configService(etat)['financement.etalementActif'] === true,
      /** Vrai si la qualification en projet d'investissement est activée (Évolution A). */
      modeInvestissementActif: (etat) => socle.configService(etat)['financement.modeInvestissementActif'] === true,
    };
  },

  checks(state, scope) {
    const { seen, anomalies } = moteurDe(scope).envelopes.probe(state);
    return [
      {
        ...check(
          'FN-01', 'integrity', 'financement',
          'Cohérence des enveloppes, demandes ouvertes et dépassements en attente (FN_)',
          '0 anomalie',
          `${anomalies.length} ${anomalies.length > 1 ? 'anomalies' : 'anomalie'} sur ${seen} ${seen > 1 ? 'enveloppes' : 'enveloppe'}`,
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
