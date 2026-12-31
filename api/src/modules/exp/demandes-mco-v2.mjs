// Extensions V2 Famille 2_MCO (OUT-MCO-01, OUT-MCO-02, OUT-MCO-03) pour « Suite Exploitation » (`exp`) :
//   - Clôture de la fenêtre double-secret (`POST /api/exp/mco/secrets/rotations/:id/clore`) ;
//   - Capitalisation d'un incident/exercice résolu ou clos dans la Base KB (`POST /api/exp/incidents/tickets/:id/capitaliser-kb`) ;
//   - Enregistrement d'une preuve terrain sur le livrable RJSF-ME-02 (`POST /api/exp/incidents/tickets/:id/preuve-programme`).
//
// Règles respectées :
//   - Zéro valeur de secret acceptée ni stockée ;
//   - Zéro calcul métier en JavaScript (`controle:calculs-js` = 0) ;
//   - Compatible avec délégation P1/P2 via `modules.programme` (quand `exp` déclare `dependsOn: ['programme']`)
//     et avec exécution OM directe sur le Moteur #2 partagé ("Program" + "Operations").
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { codeSuivant } from '../../../../shared/produit/codes-numerotes.mjs';
import { EP_EXP_STATUTS } from './etats.mjs';
import { genererPostmortemMarkdown } from './utilitaires.mjs';

const CATEGORIES_KB_VALIDES = new Set([
  'incident_resolu',
  'runbook',
  'architecture',
  'procedure',
  'postmortem',
]);

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());

export const EP_MCO_DEMANDES_V2 = [
  { demande: 'CHUB.EXP.MCO.SECRETS.CLORE_ROTATION', domaine: 'exp-mco', methode: 'POST', route: '/mco/secrets/rotations/:id/clore', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.CAPITALISER_KB', domaine: 'exp-incidents', methode: 'POST', route: '/incidents/tickets/:id/capitaliser-kb', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME', domaine: 'exp-incidents', methode: 'POST', route: '/incidents/tickets/:id/preuve-programme', idempotence: true, exigeUtilisateur: true },
];

function construireChampsKb(inc, runbook, instance, input = {}) {
  if (inc.status !== EP_EXP_STATUTS.incident.resolu && inc.status !== EP_EXP_STATUTS.incident.clos) {
    fail('FORBIDDEN_BY_RULE', 'Seul un incident résolu ou clos peut être capitalisé dans la Base de Connaissance.', {
      status: inc.status,
    });
  }
  const catDemandee = texteOptionnel(input.category);
  const category = catDemandee && CATEGORIES_KB_VALIDES.has(catDemandee)
    ? catDemandee
    : (inc.isDrill ? 'postmortem' : 'incident_resolu');
  const title = texteOptionnel(input.title, `${inc.code} — ${inc.title}`);
  const premiereLignePm = texteOptionnel(inc.postmortem).split('\n')[0]?.trim() ?? '';
  const summary = texteOptionnel(input.summary) || premiereLignePm || texteOptionnel(inc.symptom) || inc.title;
  const content = texteOptionnel(input.content) || genererPostmortemMarkdown(inc, runbook, instance);
  const tags = [inc.severity, inc.isDrill ? 'game-day' : 'incident', inc.runbookCode].filter(Boolean);
  return { title, category, summary, content, tags };
}

function construireChampsPreuve(inc, input = {}) {
  const resoluOuClos = inc.status === EP_EXP_STATUTS.incident.resolu || inc.status === EP_EXP_STATUTS.incident.clos;
  const prefixe = inc.isDrill ? 'Exercice PRA / Game Day' : 'Incident exploitation';
  const refRunbook = inc.runbookCode ? ` (${inc.runbookCode})` : '';
  const summary = texteOptionnel(input.summary)
    || `${prefixe} ${inc.code}${refRunbook} — ${inc.title} [${inc.status}]`;
  return {
    // Schéma SCHEMAS_PROGRAMME.evidences : enum:test_terrain|pr_ci|benchmark|game_day|audit
    evidenceType: inc.isDrill ? 'game_day' : 'test_terrain',
    summary,
    commandOrRef: inc.runbookCode || inc.code,
    result: resoluOuClos ? 'pass' : 'partial',
  };
}

export function ep_mco_creerServiceMcoV2({ om, exige, stateOf = null, modules = null }) {
  return {
    cloreRotationSecret(ctx, id, input = {}) {
      exige(ctx);
      if (input?.secret !== undefined || input?.secretValue !== undefined || input?.value !== undefined) {
        fail('VALIDATION', 'Sécurité : aucune valeur de secret ne peut être transmise ni stockée en base.');
      }
      return om.M_EXT_L_mutate('exp.mco.secret.clore', ctx, input, {
        kind: 'ep_mco_secret_rotation',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, cur) => ({
          previousRemovedAt: tx.now,
          notes: input.notes !== undefined ? String(input.notes).trim() : cur.notes,
        }),
        apres: (_tx, obj) => ({ rotation: obj }),
      });
    },

    async capitaliserIncidentEnKb(ctx, id, input = {}) {
      exige(ctx);
      const savoir = modules?.['ops-savoir'] ?? null;
      const gouv = modules?.['ops-gouvernance'] ?? null;
      const prog = (!savoir && !gouv) ? (modules?.programme ?? null) : null;
      if ((savoir || prog) && stateOf) {
        const state = stateOf(ctx);
        const inc = om.owned(state, 'ep_inc_ticket', id, ctx.userId);
        const runbook = inc.runbookCode
          ? om.list(state, 'ep_inc_runbook').find((r) => r.code === inc.runbookCode) ?? null
          : null;
        const instance = om.get(state, 'ep_exp_instance', inc.instanceId);
        const champs = construireChampsKb(inc, runbook, instance, input);
        const programId = gouv?.resoudreProgrammeParDefaut?.(ctx)?.id
          ?? prog?.listerProgrammes?.(ctx)?.items?.[0]?.id
          ?? null;
        const cibleKb = savoir ?? prog;
        const res = await cibleKb.creerKb(ctx, {
          ...(input.requestKey !== undefined ? { requestKey: input.requestKey } : {}),
          programId,
          deliverableId: null,
          title: champs.title,
          category: champs.category,
          status: 'publie',
          summary: champs.summary,
          content: champs.content,
          tags: champs.tags,
          sourceTicketId: null,
          sourceTicketCode: inc.code,
          sourceToolCode: 'OUT-MCO-02',
          runbookCode: inc.runbookCode || '',
        });
        return {
          kbArticleId: res.kbArticleId,
          articleCode: res.article.code,
          title: res.article.title,
          incidentId: inc.id,
        };
      }

      return om.command('exp.incident.capitaliser_kb', ctx, input, (tx) => {
        const inc = om.owned(tx.draft, 'ep_inc_ticket', id, tx.userId);
        const runbook = inc.runbookCode
          ? om.list(tx.draft, 'ep_inc_runbook').find((r) => r.code === inc.runbookCode) ?? null
          : null;
        const instance = om.get(tx.draft, 'ep_exp_instance', inc.instanceId);
        const champs = construireChampsKb(inc, runbook, instance, input);
        const programmes = om.list(tx.draft, 'program');
        const articles = om.list(tx.draft, 'kbArticle');
        const article = om.create(tx, 'kbArticle', {
          programId: programmes[0]?.id ?? null,
          deliverableId: null,
          code: codeSuivant('KB', articles),
          title: champs.title,
          category: champs.category,
          status: 'publie',
          summary: champs.summary,
          content: champs.content,
          tags: champs.tags,
          sourceTicketId: null,
          sourceTicketCode: inc.code,
          publishedAt: tx.now,
        });
        return {
          kbArticleId: article.id,
          articleCode: article.code,
          title: article.title,
          incidentId: inc.id,
        };
      }, { creation: true });
    },

    async enregistrerPreuveProgramme(ctx, id, input = {}) {
      exige(ctx);
      const codeCible = texteOptionnel(input.deliverableCode, 'RJSF-ME-02');
      const gouv = modules?.['ops-gouvernance'] ?? null;
      const prog = !gouv ? (modules?.programme ?? null) : null;
      if ((gouv || prog) && stateOf) {
        const state = stateOf(ctx);
        const inc = om.owned(state, 'ep_inc_ticket', id, ctx.userId);
        const dlv = gouv?.trouverLivrableParCode
          ? gouv.trouverLivrableParCode(ctx, codeCible)
          : (() => {
            const livrables = prog?.listerLivrables?.(ctx)?.items ?? [];
            return livrables.find((d) => d.code === codeCible) ?? livrables[0] ?? null;
          })();
        if (!dlv) {
          fail('NOT_FOUND', 'Initialisez d’abord Pilotage Programme pour enregistrer une preuve sur RJSF-ME-02.', {
            deliverableCode: codeCible,
          });
        }
        const champs = construireChampsPreuve(inc, input);
        const cibleGouv = gouv ?? prog;
        const res = await cibleGouv.ajouterPreuve(ctx, dlv.id, {
          ...(input.requestKey !== undefined ? { requestKey: input.requestKey } : {}),
          ...champs,
        });
        return {
          evidenceId: res.evidenceId,
          deliverableCode: dlv.code,
          summary: res.evidence.summary,
          incidentId: inc.id,
        };
      }

      return om.command('exp.incident.preuve_programme', ctx, input, (tx) => {
        const inc = om.owned(tx.draft, 'ep_inc_ticket', id, tx.userId);
        const livrables = om.list(tx.draft, 'deliverable');
        const dlv = livrables.find((d) => d.code === codeCible) ?? livrables[0] ?? null;
        if (!dlv) {
          fail('NOT_FOUND', 'Initialisez d’abord Pilotage Programme pour enregistrer une preuve sur RJSF-ME-02.', {
            deliverableCode: codeCible,
          });
        }
        const champs = construireChampsPreuve(inc, input);
        const ev = om.create(tx, 'evidence', {
          deliverableId: dlv.id,
          evidenceType: champs.evidenceType,
          summary: champs.summary,
          commandOrRef: champs.commandOrRef,
          result: champs.result,
          recordedAt: tx.now,
        });
        return {
          evidenceId: ev.id,
          deliverableCode: dlv.code,
          summary: ev.summary,
          incidentId: inc.id,
        };
      }, { creation: true });
    },
  };
}

export function ep_mco_routesMcoV2(s, LOTS_APRES) {
  const svc = () => (typeof s === 'function' ? s() : s);
  return [
    ['POST', '/api/exp/mco/secrets/rotations/:id/clore', ({ ctx, params, body }) => svc().cloreRotationSecret(ctx, params.id, body), LOTS_APRES],
    ['POST', '/api/exp/incidents/tickets/:id/capitaliser-kb', ({ ctx, params, body }) => svc().capitaliserIncidentEnKb(ctx, params.id, body), LOTS_APRES],
    ['POST', '/api/exp/incidents/tickets/:id/preuve-programme', ({ ctx, params, body }) => svc().enregistrerPreuveProgramme(ctx, params.id, body), LOTS_APRES],
  ];
}
