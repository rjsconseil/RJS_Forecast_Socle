// Demandes, service et routes additifs V2 pour la famille « 3_Supervision » (OUT-SUP-01, OUT-SUP-02, OUT-SUP-03).
// Zéro calcul métier en JavaScript : les agrégats SLO proviennent de PROC_EP_SUP_slo (lecture 'epSupSlo')
// et la chronologie 30 jours repose uniquement sur des dates calendaires pures et .some()/.every().
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { codeSuivant } from '../../../../shared/produit/codes-numerotes.mjs';
import { EP_EXP_STATUTS } from './etats.mjs';
import { dateDansJours } from './utilitaires.mjs';

const SEVERITES_INCIDENT = ['P1', 'P2', 'P3'];


/** Retourne les 30 dates civiles ISO (AAAA-MM-JJ) se terminant à `jourRef` inclus (fonction pure sans données métier). */
function trenteDerniersJoursIso(jourRef) {
  const debut = dateDansJours(jourRef, -29);
  const jours = [];
  for (let i = 0; i < 30; i += 1) {
    jours.push(dateDansJours(debut, i));
  }
  return jours;
}

/** Détermine la politique Error Budget à partir du pourcentage déjà calculé en SQL. */
function politiqueBudgetPour(budgetConsommePct) {
  if (budgetConsommePct >= 100) return 'gel_recommande';
  if (budgetConsommePct >= 75) return 'vigilance';
  return 'normal';
}

/** Normalise une requête URLSearchParams ou un objet simple en objet clé/valeur. */
function queryEnObjet(query) {
  if (!query) return {};
  if (typeof query.entries === 'function') return Object.fromEntries(query);
  return query;
}

export const EP_SUP_DEMANDES_V2 = [
  {
    demande: 'CHUB.EXP.SUPERVISION.ALERTES.ESCALADER',
    domaine: 'exp-supervision',
    methode: 'POST',
    route: '/supervision/alertes/:id/escalader',
    idempotence: true,
    exigeUtilisateur: true,
  },
  {
    demande: 'CHUB.EXP.SUPERVISION.SLO.PARC',
    domaine: 'exp-supervision',
    methode: 'GET',
    route: '/supervision/slo/parc',
    exigeUtilisateur: true,
  },
];

export function ep_sup_creerServiceSupervisionV2({ om, stateOf, lecture, exige }) {
  return {
    /**
     * Escalade une alerte de supervision en ticket d'incident (`EP_INC_tickets`) de façon idempotente.
     * Si `linkedTicketId` référence déjà un incident existant, renvoie l'incident existant sans nouvelle écriture.
     */
    escaladerAlerteEnIncident(ctx, id, input = {}) {
      exige(ctx);
      const severityDemandee = input.severity !== undefined && input.severity !== null && input.severity !== ''
        ? oneOf('severity', input.severity, SEVERITES_INCIDENT)
        : null;
      const titreDemande = input.title !== undefined && input.title !== null && String(input.title).trim() !== ''
        ? text('title', input.title, { required: true })
        : null;

      return om.command('exp.supervision.alerte.escalader', ctx, input, (tx) => {
        const alert = om.owned(tx.draft, 'ep_sup_alert', id, tx.userId);

        if (alert.linkedTicketId) {
          const existant = om.get(tx.draft, 'ep_inc_ticket', alert.linkedTicketId);
          if (existant) {
            tx.unchanged = true;
            return { alert, incidentId: existant.id, incident: existant };
          }
        }

        const existants = om.list(tx.draft, 'ep_inc_ticket');
        const severity = severityDemandee
          ?? (alert.severity === EP_EXP_STATUTS.severiteAlerte.critical ? 'P1' : 'P2');
        const title = titreDemande ?? `[${alert.ruleCode}] ${alert.summary}`;

        const incident = om.create(tx, 'ep_inc_ticket', {
          instanceId: alert.instanceId,
          runbookCode: alert.runbookCode ?? '',
          isDrill: false,
          code: codeSuivant('INC', existants),
          severity,
          title,
          symptom: alert.summary,
          status: EP_EXP_STATUTS.incident.ouvert,
          openedAt: tx.now,
          resolvedAt: null,
          closedAt: null,
          completedSteps: [],
          postmortem: '',
        });

        const patchAlerte = {
          linkedTicketId: incident.id,
          ...(alert.status === EP_EXP_STATUTS.alerte.active
            ? { status: EP_EXP_STATUTS.alerte.acknowledged }
            : {}),
        };
        const updatedAlert = om.update(tx, alert, patchAlerte);

        return { alert: updatedAlert, incidentId: incident.id, incident };
      }, { creation: true });
    },

    /**
     * Agrège la synthèse SLO multi-instances issue de SQL (`epSupSlo` / `PROC_EP_SUP_slo`)
     * et construit la barre de disponibilité 30 jours civils de l'instance ciblée sans calcul métier JS.
     */
    lireSloParc(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const sloMap = lecture(state, 'epSupSlo').toutes();

      const items = instances.map((inst) => {
        const slo = sloMap.get(inst.id) ?? null;
        const budgetConsommePct = slo?.budgetConsommePct ?? 0;
        return {
          instanceId: inst.id,
          code: inst.code,
          label: inst.label,
          environment: inst.environment,
          disponibilite30jPct: slo?.disponibilite30jPct ?? 100,
          objectifDispoPct: slo?.objectifDispoPct ?? 99.9,
          budgetConsommePct,
          budgetRestantMin: slo?.budgetRestantMin ?? 43.2,
          etatSlo: slo?.etatSlo ?? EP_EXP_STATUTS.controle.ok,
          politiqueBudget: politiqueBudgetPour(budgetConsommePct),
          sondes30jTotal: slo?.sondes30jTotal ?? 0,
        };
      });

      const cibleId = query.instanceId || instances[0]?.id || null;
      const sondesParJour = new Map();
      if (cibleId) {
        for (const probe of om.list(state, 'ep_sup_probe')) {
          if (probe.instanceId !== cibleId) continue;
          const jour = String(probe.probedAt ?? '').slice(0, 10);
          if (!jour) continue;
          const groupe = sondesParJour.get(jour);
          if (groupe) groupe.push(probe);
          else sondesParJour.set(jour, [probe]);
        }
      }

      const jours30 = trenteDerniersJoursIso(today()).map((date) => {
        const sondesJour = sondesParJour.get(date) ?? [];
        if (sondesJour.length === 0) {
          return { date, status: 'empty', label: `${date} · aucune sonde` };
        }
        const toutesOk = sondesJour.every((p) => Boolean(p.ok));
        if (toutesOk) {
          return { date, status: 'ok', label: `${date} · nominal` };
        }
        const auMoinsUneOk = sondesJour.some((p) => Boolean(p.ok));
        if (auMoinsUneOk) {
          return { date, status: 'degraded', label: `${date} · dégradé` };
        }
        return { date, status: 'down', label: `${date} · indisponible` };
      });

      return { instanceId: cibleId, items, jours30 };
    },
  };
}

export function ep_sup_routesSupervisionV2(s, LOTS_APRES) {
  return [
    [
      'POST',
      '/api/exp/supervision/alertes/:id/escalader',
      ({ ctx, params, body }) => s().escaladerAlerteEnIncident(ctx, params.id, body),
      LOTS_APRES,
    ],
    [
      'GET',
      '/api/exp/supervision/slo/parc',
      ({ ctx, query }) => s().lireSloParc(ctx, queryEnObjet(query)),
    ],
  ];
}
