// Sous-module EXP_INC_ : Catalogue des 12 runbooks I-01..I-12, Incidents, Exercices Game Day & Post-mortems.
import { fail } from '../../../moteur/m_erreurs.mjs';
import { text } from '../../../moteur/m_validation.mjs';
import { STATUTS_EXP } from '../etats.mjs';
import { genererPostmortemMarkdown } from '../utilitaires.mjs';

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));
const codeIncident = (n) => `INC-${String(n).padStart(3, '0')}`;

export function creerServiceIncidents({ om, stateOf, lecture, exige }) {
  const statsDefaut = () => ({
    id: 'global',
    ticketsTotal: 0,
    incidentsOuverts: 0,
    incidentsP1Ouverts: 0,
    incidentsP2Ouverts: 0,
    incidentsP3Ouverts: 0,
    incidentsResolus: 0,
    incidentsClos: 0,
    exercicesTotal: 0,
    mttrMinutes: 0,
    runbooksTotal: 0,
    runbooksEprouves: 0,
    couvertureRunbooksPct: 0,
  });

  return {
    listerRunbooks(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const q = String(query.q ?? '').trim().toLowerCase();
      const items = om.list(state, 'expRunbook')
        .filter((r) => (!query.severity || r.severity === query.severity)
          && (!q || `${r.code} ${r.category} ${r.symptom} ${r.probableCause} ${r.diagnosticCmd}`.toLowerCase().includes(q)))
        .sort((a, b) => a.code.localeCompare(b.code));
      return { items };
    },

    listerTickets(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const statsMap = lecture(state, 'expIncStats').toutes();
      const items = om.list(state, 'expIncident')
        .filter((t) => (!query.instanceId || t.instanceId === query.instanceId)
          && (!query.status || t.status === query.status)
          && (!query.severity || t.severity === query.severity))
        .sort((a, b) => String(b.openedAt ?? '').localeCompare(String(a.openedAt ?? '')));
      const stats = (query.instanceId ? statsMap.get(query.instanceId) : statsMap.get('global')) ?? statsDefaut();
      return { items, stats };
    },

    creerTicket(ctx, input) {
      exige(ctx);
      return om.command('exp.incidents.ticket.creer', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'expInstance', input.instanceId, tx.userId);
        const existants = om.list(tx.draft, 'expIncident');
        const runbookCode = texteOptionnel(input.runbookCode);
        const runbook = runbookCode
          ? om.list(tx.draft, 'expRunbook').find((r) => r.code === runbookCode) ?? null
          : null;
        const incident = om.create(tx, 'expIncident', {
          instanceId: instance.id,
          runbookCode: runbook?.code ?? (runbookCode || null),
          isDrill: booleenOptionnel(input.isDrill, false),
          code: input.code ? text('code', input.code, { required: true }) : codeIncident(existants.length + 1),
          severity: input.severity ?? runbook?.severity ?? 'P2',
          title: text('title', input.title, { required: true }),
          symptom: texteOptionnel(input.symptom, runbook?.symptom ?? ''),
          status: STATUTS_EXP.incident.ouvert,
          openedAt: tx.now,
          resolvedAt: null,
          closedAt: null,
          completedSteps: [],
          postmortem: '',
        });
        return { incidentId: incident.id, incident };
      }, { creation: true });
    },

    avancerEtape(ctx, id, input) {
      exige(ctx);
      return om.M_EXT_L_muter('exp.incidents.ticket.avancer_etape', ctx, input, {
        kind: 'expIncident',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, cur) => {
          if (cur.status === STATUTS_EXP.incident.clos) {
            fail('FORBIDDEN_BY_RULE', 'Impossible d’avancer une étape sur un incident clos.');
          }
          const etapesExistantes = Array.isArray(cur.completedSteps) ? cur.completedSteps : [];
          const stepIndex = input.stepIndex ?? (etapesExistantes.length + 1);
          const label = text('label', input.label, { required: true });
          const precedentes = etapesExistantes.filter((s) => s.stepIndex !== stepIndex);
          const completedSteps = [
            ...precedentes,
            {
              stepIndex,
              label,
              note: texteOptionnel(input.note),
              at: tx.now,
              by: ctx.identity?.email ?? ctx.userId,
            },
          ].sort((a, b) => a.stepIndex - b.stepIndex);

          const nextStatus = cur.status === STATUTS_EXP.incident.ouvert
            ? STATUTS_EXP.incident.diagnostic
            : (cur.status === STATUTS_EXP.incident.diagnostic
              ? STATUTS_EXP.incident.remediation
              : cur.status);

          return {
            completedSteps,
            status: input.status ?? nextStatus,
          };
        },
        apres: (_tx, obj) => ({ incident: obj }),
      });
    },

    cloturerTicket(ctx, id, input = {}) {
      exige(ctx);
      return om.M_EXT_L_muter('exp.incidents.ticket.cloturer', ctx, input, {
        kind: 'expIncident',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, cur) => {
          const cible = input.status ?? (cur.status === STATUTS_EXP.incident.resolu
            ? STATUTS_EXP.incident.clos
            : STATUTS_EXP.incident.resolu);
          return {
            status: cible,
            ...(cible === STATUTS_EXP.incident.resolu ? { resolvedAt: cur.resolvedAt ?? tx.now } : {}),
            ...(cible === STATUTS_EXP.incident.clos ? { resolvedAt: cur.resolvedAt ?? tx.now, closedAt: tx.now } : {}),
            ...(input.postmortem !== undefined ? { postmortem: texteOptionnel(input.postmortem) } : {}),
          };
        },
        apres: (_tx, obj) => ({ incident: obj }),
      });
    },

    exporterPostmortem(ctx, id) {
      exige(ctx);
      const state = stateOf(ctx);
      const ticket = om.owned(state, 'expIncident', id, ctx.userId);
      const instance = om.get(state, 'expInstance', ticket.instanceId);
      const runbook = ticket.runbookCode
        ? om.list(state, 'expRunbook').find((r) => r.code === ticket.runbookCode) ?? null
        : null;
      const markdown = genererPostmortemMarkdown(ticket, runbook, instance);
      return {
        schema: 'rjs-forecast-postmortem/1.0',
        exportedAt: new Date().toISOString(),
        ticket,
        runbook,
        instance,
        markdown,
      };
    },
  };
}
