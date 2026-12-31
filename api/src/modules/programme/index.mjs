// Application N3 « Pilotage Programme & Poste de Commandement Exploitation » (Moteur #2 : "Program" + "Operations").
//
// Orchestrateur N3 mince branché sur les middlewares N2 transverses & métier de la Jambe 2
// (`ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco`).
// Le Moteur de Financement est détaché de la Jambe 2 (dédié Jambe 1 en attendant son autonomisation hors-jambe).
//   - Zéro table propre (100 % des 18 tables portées par les 4 N2 propriétaires en P2/P6) ;
//   - Zéro calcul métier en JavaScript (100 % PostgreSQL 17 via les 9 lectures nommées et 3 fonctions SQL lecture seule) ;
//   - 100 % des appels N3 → N2 signés (`sig:app:programme` + profils `M_app_module_params`).
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { PROGRAMME_EXPLOITATION_INITIAL } from './seed-exploitation.mjs';

const LECTURES_CONSOMMEES = [
  'prgCockpit',
  'prgLivrablesScores',
  'prgFeuilleRoute',
  'prgExploitationStats',
  'prgAutoEvolution',
  'prgCheminCritique',
  'prgRisquesMatrice',
  'prgProjetsGantt',
  'epTckSla',
];
const PAGES = ['/api/programme'];
const LOTS_PROGRAMME = [
  'prgCockpit',
  'prgLivrablesScores',
  'prgFeuilleRoute',
  'prgExploitationStats',
  'prgAutoEvolution',
  'prgCheminCritique',
  'prgRisquesMatrice',
  'prgProjetsGantt',
  'epTckSla',
];
const LOTS_APRES = { lotsApres: LOTS_PROGRAMME };

export default {
  id: 'programme',
  label: 'Pilotage Programme & Exploitation',
  level: 3,
  dependsOn: ['ops-savoir', 'ops-etats-outils', 'ops-gouvernance', 'ops-tickets', 'ops-mco'],
  servicesAppeles: ['ops-savoir', 'ops-etats-outils', 'ops-gouvernance', 'ops-tickets', 'ops-mco'],
  signature: 'sig:app:programme',
  profilServices: {},
  consommationsLectures: LECTURES_CONSOMMEES.map((nom) => ({ nom, pages: PAGES })),
  parameters: [
    {
      key: 'programme.autoTicketSurEchecMco',
      group: 'Pilotage Programme',
      type: 'boolean',
      scope: 'global',
      default: true,
      label: 'Ouvrir automatiquement un ticket sur échec MCO',
      description: 'Oui : toute exécution MCO en échec crée immédiatement un ticket incident lié dans le schéma Operations.',
    },
    {
      key: 'programme.ordonnanceurActif',
      group: 'Pilotage Programme',
      type: 'boolean',
      scope: 'global',
      default: false,
      label: 'Activer le suivi périodique des échéances MCO',
      description: 'Oui : surveille les échéances MCO arrivées à terme et signale les tâches en retard.',
    },
  ],

  setup(socle) {
    const { stateOf } = socle;
    const gouv = () => socle.modules['ops-gouvernance'];
    const savoir = () => socle.modules['ops-savoir'];
    const etatsOutils = () => socle.modules['ops-etats-outils'];
    const tickets = () => socle.modules['ops-tickets'];
    const mco = () => socle.modules['ops-mco'];
    const financement = () => socle.modules.financement ?? null;

    const exige = (ctx) => {
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis.');
      return ctx;
    };

    return {
      // ---------- 2.0 Cockpit exécutif unifié (agrégation N3 sans calcul) ----------
      cockpit(ctx, query = {}) {
        exige(ctx);
        const synthese = gouv().syntheseCockpit(ctx, query);
        const statsExploitation = mco().statsExploitation(ctx);
        const derniersTickets = tickets().listerTicketsRecents(ctx, 6);
        const derniereNuit = mco().lireDerniereNuit();
        const processus = mco().mesurerProcessusLive();
        return {
          ...synthese,
          statsExploitation,
          derniersTickets,
          derniereNuit,
          processus,
        };
      },

      // ---------- Initialisation 1-clic idempotente orchestrée sur les 3 N2 ----------
      async initialiserExploitation(ctx, input = {}) {
        exige(ctx);
        const seed = PROGRAMME_EXPLOITATION_INITIAL;
        const gRes = await gouv().initialiserGouvernance(ctx, seed, input);
        if (gRes.dejaInitialise) {
          return { programId: gRes.programId, dejaInitialise: true, replayed: true };
        }
        const rkBase = input?.requestKey ? String(input.requestKey) : null;
        await mco().initialiserMco(ctx, {
          programId: gRes.programId,
          mcoTasks: seed.mcoTasks,
          ...(rkBase ? { requestKey: `${rkBase}::mco` } : {}),
        });
        await savoir().initialiserSavoir(ctx, {
          programId: gRes.programId,
          tools: seed.tools,
          kbArticles: seed.kbArticles,
          ...(rkBase ? { requestKey: `${rkBase}::savoir` } : {}),
        });
        await etatsOutils().initialiserEtatsOutils(ctx, {
          programId: gRes.programId,
          tools: seed.tools,
          ...(rkBase ? { requestKey: `${rkBase}::etats-outils` } : {}),
        });
        return {
          programId: gRes.programId,
          dejaInitialise: false,
          replayed: Boolean(gRes.replayed),
          counts: {
            ...gRes.counts,
            mcoTasks: seed.mcoTasks.length,
            tools: seed.tools.length,
            kbArticles: seed.kbArticles.length,
          },
        };
      },

      synchroniserCorpus: (ctx, input) => gouv().synchroniserCorpus(ctx, input),

      // ---------- 2.1 Gouvernance Programme, Projets, Tâches, Risques, Livrables & Décisions ----------
      listerProgrammes: (ctx) => gouv().listerProgrammes(ctx),
      creerProgramme: (ctx, input) => gouv().creerProgramme(ctx, input),
      feuilleRoute: (ctx, query) => gouv().feuilleRoute(ctx, query),
      creerChantier: (ctx, input) => gouv().creerChantier(ctx, input),
      listerProjets: (ctx, query) => gouv().listerProjets(ctx, query),
      cheminCritique: (ctx, query) => gouv().cheminCritique(ctx, query),
      detailProjet: (ctx, id) => gouv().detailProjet(ctx, id),
      creerProjet: (ctx, input) => gouv().creerProjet(ctx, input),
      modifierProjet: (ctx, id, input) => gouv().modifierProjet(ctx, id, input),

      /** Lit le suivi financier d'un projet Programme (indisponible tant que Financement est détaché de Jambe 2). */
      async budgetProjet(ctx, id) {
        exige(ctx);
        const { project } = gouv().detailProjet(ctx, id);
        if (!financement()) {
          return {
            projectId: project.id,
            projectCode: project.code,
            hasEnvelope: false,
            envelope: null,
            figures: null,
            financementDetache: true,
            message: 'Le moteur de Financement est détaché de la Jambe 2 (dédié Jambe 1 en attente de son autonomisation sur le Pivot).',
          };
        }
        if (!project.envelopeId) {
          return { projectId: project.id, projectCode: project.code, hasEnvelope: false, envelope: null, figures: null };
        }
        const detail = await financement().readEnvelope(ctx, project.envelopeId);
        return {
          projectId: project.id,
          projectCode: project.code,
          hasEnvelope: true,
          envelopeId: project.envelopeId,
          envelope: detail.envelope,
          figures: detail.figures,
          target: detail.target,
        };
      },

      /** Crée une enveloppe de financement pour un projet Programme (détaché de Jambe 2 jusqu'à autonomisation de F_). */
      async creerEnveloppeProjet(ctx, id, input = {}) {
        exige(ctx);
        if (!financement()) {
          fail(
            'DATA_ENGINE_UNAVAILABLE',
            'Le moteur de Financement est détaché de la Jambe 2 et dédié à la Jambe 1 (en attente de son autonomisation hors-jambe).',
            { codeDetail: 'FINANCEMENT_DETACHE_JAMBE2' },
          );
        }
        const { project } = gouv().detailProjet(ctx, id);
        if (project.envelopeId) {
          const detail = await financement().readEnvelope(ctx, project.envelopeId);
          return {
            projectId: project.id,
            envelopeId: project.envelopeId,
            envelope: detail.envelope,
            figures: detail.figures,
            project,
            replayed: true,
          };
        }
        const created = await financement().createEnvelope(ctx, {
          ...(input.requestKey ? { requestKey: input.requestKey } : {}),
          targetType: 'prgProject',
          funderType: 'programme',
          funderId: project.programId,
          fundingSource: input.fundingSource ?? 'cycle',
          amount: input.amount,
          allocationDate: input.allocationDate || today(),
        });
        const envelopeId = created.envelope?.id ?? created.envelopeId ?? created.id;
        const { project: updatedProject } = await gouv().associerEnveloppeProjet(ctx, project.id, envelopeId);
        const detail = await financement().readEnvelope(ctx, envelopeId);
        return {
          projectId: project.id,
          envelopeId,
          envelope: detail.envelope,
          figures: detail.figures,
          project: updatedProject,
          replayed: Boolean(created.replayed),
        };
      },

      listerTachesProjet: (ctx, query) => gouv().listerTachesProjet(ctx, query),
      creerTacheProjet: (ctx, input) => gouv().creerTacheProjet(ctx, input),
      modifierTacheProjet: (ctx, id, input) => gouv().modifierTacheProjet(ctx, id, input),
      transitionnerTacheProjet: (ctx, id, input) => gouv().transitionnerTacheProjet(ctx, id, input),
      supprimerTacheProjet: (ctx, id, input) => gouv().supprimerTacheProjet(ctx, id, input),

      listerRisques: (ctx, query) => gouv().listerRisques(ctx, query),
      matriceRisques: (ctx, query) => gouv().matriceRisques(ctx, query),
      creerRisque: (ctx, input) => gouv().creerRisque(ctx, input),
      modifierRisque: (ctx, id, input) => gouv().modifierRisque(ctx, id, input),
      cloreRisque: (ctx, id, input) => gouv().cloreRisque(ctx, id, input),

      /** Escalade 1-clic d'un risque en ticket incident dédupliqué via le bus RJSF-OPS-EVENT (`ops-tickets`). */
      async escaladerRisqueEnTicket(ctx, id, input = {}) {
        exige(ctx);
        const risk = gouv().lireRisque(ctx, id);
        const severite = input.severity ?? (risk.impact >= 4 ? 'P1' : 'P2');
        const opsRes = await tickets().emettreEvenementOps(ctx, {
          ...(input.requestKey ? { requestKey: input.requestKey } : {}),
          sourceOutil: 'pilotage-programme',
          famille: 'pilotage',
          categorie: 'incident',
          severite,
          titre: `Escalade risque ${risk.code} — ${risk.title}`,
          description: input.note || risk.mitigationPlan || `Escalade du risque ${risk.code} (catégorie ${risk.category}).`,
          composant: risk.category,
          cleDeduplication: `risk:${risk.id}`,
          programId: risk.programId,
          acteur: { type: 'humain', nom: ctx.identity?.email ?? ctx.userId },
          contexte: { riskId: risk.id, riskCode: risk.code, projectId: risk.projectId },
        });
        const { risk: updatedRisk } = await gouv().noterEscaladeRisque(ctx, risk.id, opsRes.ticket.code);
        return {
          risk: updatedRisk,
          ticketId: opsRes.ticketId,
          ticket: opsRes.ticket,
          deduplique: opsRes.deduplique,
          suggestionsKb: opsRes.suggestionsKb,
          replayed: opsRes.replayed,
        };
      },

      listerLivrables: (ctx, query) => gouv().listerLivrables(ctx, query),

      detailLivrable(ctx, id) {
        exige(ctx);
        const detail = gouv().detailLivrable(ctx, id);
        const linkedTickets = tickets().listerTicketsParLivrable(ctx, id);
        return { ...detail, tickets: linkedTickets };
      },

      creerLivrable: (ctx, input) => gouv().creerLivrable(ctx, input),
      modifierLivrable: (ctx, id, input) => gouv().modifierLivrable(ctx, id, input),
      ajouterPreuve: (ctx, deliverableId, input) => gouv().ajouterPreuve(ctx, deliverableId, input),
      creerSection: (ctx, deliverableId, input) => gouv().creerSection(ctx, deliverableId, input),
      modifierSection: (ctx, id, input) => gouv().modifierSection(ctx, id, input),
      autoEvolutionLire: (ctx, query) => gouv().autoEvolutionLire(ctx, query),
      evaluerPromotion: (ctx, deliverableId, criterionCode, input) => gouv().evaluerPromotion(ctx, deliverableId, criterionCode, input),
      listerLacunes: (ctx, query) => gouv().listerLacunes(ctx, query),
      creerLacune: (ctx, input) => gouv().creerLacune(ctx, input),
      resoudreLacune: (ctx, id, input) => gouv().resoudreLacune(ctx, id, input),
      listerDecisions: (ctx, query) => gouv().listerDecisions(ctx, query),
      creerDecision: (ctx, input) => gouv().creerDecision(ctx, input),
      arbitrerDecision: (ctx, id, input) => gouv().arbitrerDecision(ctx, id, input),
      exporterDecisionMarkdown: (ctx, id) => gouv().exporterDecisionMarkdown(ctx, id),

      // ---------- 2.2 Tickets & Incidents ----------
      listerTickets(ctx, query = {}) {
        exige(ctx);
        const { items } = tickets().listerTickets(ctx, query);
        return { items, stats: mco().statsExploitation(ctx) };
      },

      detailTicket: (ctx, id) => tickets().detailTicket(ctx, id),
      creerTicket: (ctx, input) => tickets().creerTicket(ctx, input),
      transitionnerTicket: (ctx, id, input) => tickets().transitionnerTicket(ctx, id, input),
      commenterTicket: (ctx, id, input) => tickets().commenterTicket(ctx, id, input),
      capitaliserTicketEnKb: (ctx, id, input) => tickets().capitaliserTicketEnKb(ctx, id, input),

      // ---------- 2.3 Base de Connaissance vivante (KB) ----------
      listerKb: (ctx, query) => savoir().listerKb(ctx, query),

      detailKb(ctx, id) {
        exige(ctx);
        const { article } = savoir().detailKb(ctx, id);
        const sourceTicket = article.sourceTicketId ? tickets().lireTicketSiPresent(ctx, article.sourceTicketId) : null;
        return { article, sourceTicket };
      },

      creerKb: (ctx, input) => savoir().creerKb(ctx, input),
      modifierKb: (ctx, id, input) => savoir().modifierKb(ctx, id, input),
      exporterKb: (ctx) => savoir().exporterKb(ctx),

      // ---------- 2.4 Ordonnanceur MCO & Supervision live ----------
      listerTachesMco: (ctx, query) => mco().listerTachesMco(ctx, query),
      creerTacheMco: (ctx, input) => mco().creerTacheMco(ctx, input),
      modifierTacheMco: (ctx, id, input) => mco().modifierTacheMco(ctx, id, input),

      /** Orchestre P6 : `ops-mco.executerTacheMco` puis, en cas d'échec, `ops-tickets.creerTicket` + lien sur le run. */
      async executerTacheMco(ctx, taskId, input = {}) {
        exige(ctx);
        const res = await mco().executerTacheMco(ctx, taskId, input);
        const autoGlobal = socle.parameters.value(stateOf(ctx), 'programme.autoTicketSurEchecMco');
        let linkedTicket = null;
        let runFinal = res.run;
        if (!res.replayed && res.run.outcome === 'fail' && (res.task.autoOpenTicketOnFail || autoGlobal)) {
          const rkTicket = input?.requestKey ? `${input.requestKey}::ticket` : undefined;
          const tk = await tickets().creerTicket(ctx, {
            ...(rkTicket ? { requestKey: rkTicket } : {}),
            programId: res.task.programId ?? null,
            deliverableId: null,
            ticketType: 'incident',
            severity: 'P1',
            component: res.task.category,
            title: `Échec tâche MCO ${res.task.code} — ${res.task.title}`,
            description: res.summary,
            runbookCode: res.task.runbookCode ?? '',
            author: 'ordonnanceur-mco',
            eventMessage: `Ticket ouvert automatiquement suite à l’échec de ${res.task.code}.`,
          });
          linkedTicket = tk.ticket;
          const attached = await mco().attacherTicketRun(ctx, res.runId, tk.ticketId);
          runFinal = attached.run;
        }
        return {
          runId: res.runId,
          run: runFinal,
          task: res.task,
          linkedTicket,
          replayed: Boolean(res.replayed),
        };
      },

      async executerTacheMcoReelle(ctx, taskId, input = {}) {
        exige(ctx);
        const noter = (execRes, requestKey) => socle.modules.programme.executerTacheMco(ctx, taskId, {
          requestKey,
          triggerMode: input.triggerMode ?? 'manuel',
          outcome: execRes.outcome,
          durationMs: execRes.durationMs,
          summary: execRes.summary,
          details: { commandKey: execRes.commandKey, exitCode: execRes.exitCode, output: execRes.output },
        });
        const execRes = await mco().executerCommandeReelle(ctx, taskId, input, {
          surFin: (resultat) => noter(resultat, input.requestKey ? `${input.requestKey}:fin` : undefined),
        });
        return { ...await noter(execRes, input.requestKey), execution: execRes };
      },

      supervisionLire: (ctx) => mco().supervisionLire(ctx),
      supervisionCapturer: (ctx, input) => mco().supervisionCapturer(ctx, input),

      // ---------- 2.5 Portail des Outils Autonomes & Catalogue 3 Familles ----------
      listerOutils: (ctx, query) => savoir().listerOutils(ctx, query),
      catalogueFamilles: (ctx) => savoir().catalogueFamilles(ctx),
      synchroniserManifesteOutils: (ctx, input) => savoir().synchroniserManifesteOutils(ctx, input),
      enregistrerOutil: (ctx, input) => savoir().enregistrerOutil(ctx, input),
    };
  },

  routes(socle) {
    const s = () => socle.modules.programme;
    return [
      ['GET', '/api/programme/cockpit', ({ ctx, query }) => s().cockpit(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/initialiser', ({ ctx, body }) => s().initialiserExploitation(ctx, body), LOTS_APRES],
      ['POST', '/api/programme/corpus/synchroniser', ({ ctx, body }) => s().synchroniserCorpus(ctx, body), LOTS_APRES],

      ['GET', '/api/programme/programmes', ({ ctx }) => s().listerProgrammes(ctx)],
      ['POST', '/api/programme/programmes', ({ ctx, body }) => s().creerProgramme(ctx, body), LOTS_APRES],
      ['GET', '/api/programme/feuille-route', ({ ctx, query }) => s().feuilleRoute(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/chantiers', ({ ctx, body }) => s().creerChantier(ctx, body), LOTS_APRES],
      ['GET', '/api/programme/projets', ({ ctx, query }) => s().listerProjets(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/projets/chemin-critique', ({ ctx, query }) => s().cheminCritique(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/projets/:id', ({ ctx, params }) => s().detailProjet(ctx, params.id)],
      ['GET', '/api/programme/projets/:id/budget', ({ ctx, params }) => s().budgetProjet(ctx, params.id)],
      ['POST', '/api/programme/projets/:id/enveloppe', ({ ctx, params, body }) => s().creerEnveloppeProjet(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/projets', ({ ctx, body }) => s().creerProjet(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/projets/:id', ({ ctx, params, body }) => s().modifierProjet(ctx, params.id, body), LOTS_APRES],

      ['GET', '/api/programme/taches', ({ ctx, query }) => s().listerTachesProjet(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/taches', ({ ctx, body }) => s().creerTacheProjet(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/taches/:id', ({ ctx, params, body }) => s().modifierTacheProjet(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/taches/:id/statut', ({ ctx, params, body }) => s().transitionnerTacheProjet(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/taches/:id/supprimer', ({ ctx, params, body }) => s().supprimerTacheProjet(ctx, params.id, body), LOTS_APRES],

      ['GET', '/api/programme/risques', ({ ctx, query }) => s().listerRisques(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/risques/matrice', ({ ctx, query }) => s().matriceRisques(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/risques', ({ ctx, body }) => s().creerRisque(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/risques/:id', ({ ctx, params, body }) => s().modifierRisque(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/risques/:id/clore', ({ ctx, params, body }) => s().cloreRisque(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/risques/:id/escalader', ({ ctx, params, body }) => s().escaladerRisqueEnTicket(ctx, params.id, body), LOTS_APRES],

      ['GET', '/api/programme/livrables', ({ ctx, query }) => s().listerLivrables(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/livrables/:id', ({ ctx, params }) => s().detailLivrable(ctx, params.id)],
      ['POST', '/api/programme/livrables', ({ ctx, body }) => s().creerLivrable(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/livrables/:id', ({ ctx, params, body }) => s().modifierLivrable(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/livrables/:id/sections', ({ ctx, params, body }) => s().creerSection(ctx, params.id, body), LOTS_APRES],
      ['PUT', '/api/programme/sections/:id', ({ ctx, params, body }) => s().modifierSection(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/livrables/:id/preuves', ({ ctx, params, body }) => s().ajouterPreuve(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/livrables/:id/promotion/:criterionCode', ({ ctx, params, body }) => s().evaluerPromotion(ctx, params.id, params.criterionCode, body), LOTS_APRES],
      ['GET', '/api/programme/auto-evolution', ({ ctx, query }) => s().autoEvolutionLire(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/lacunes', ({ ctx, query }) => s().listerLacunes(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/lacunes', ({ ctx, body }) => s().creerLacune(ctx, body), LOTS_APRES],
      ['POST', '/api/programme/lacunes/:id/resoudre', ({ ctx, params, body }) => s().resoudreLacune(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/programme/decisions', ({ ctx, query }) => s().listerDecisions(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/decisions', ({ ctx, body }) => s().creerDecision(ctx, body), LOTS_APRES],
      ['POST', '/api/programme/decisions/:id/arbitrer', ({ ctx, params, body }) => s().arbitrerDecision(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/programme/decisions/:id/markdown', ({ ctx, params }) => s().exporterDecisionMarkdown(ctx, params.id)],

      ['GET', '/api/programme/tickets', ({ ctx, query }) => s().listerTickets(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/tickets/:id', ({ ctx, params }) => s().detailTicket(ctx, params.id)],
      ['POST', '/api/programme/tickets', ({ ctx, body }) => s().creerTicket(ctx, body), LOTS_APRES],
      ['POST', '/api/programme/tickets/:id/statut', ({ ctx, params, body }) => s().transitionnerTicket(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/tickets/:id/commentaires', ({ ctx, params, body }) => s().commenterTicket(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/tickets/:id/capitaliser-kb', ({ ctx, params, body }) => s().capitaliserTicketEnKb(ctx, params.id, body), LOTS_APRES],

      ['GET', '/api/programme/kb', ({ ctx, query }) => s().listerKb(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/kb/:id', ({ ctx, params }) => s().detailKb(ctx, params.id)],
      ['POST', '/api/programme/kb', ({ ctx, body }) => s().creerKb(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/kb/:id', ({ ctx, params, body }) => s().modifierKb(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/programme/kb-export', ({ ctx }) => s().exporterKb(ctx)],

      ['GET', '/api/programme/mco/taches', ({ ctx, query }) => s().listerTachesMco(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/mco/taches', ({ ctx, body }) => s().creerTacheMco(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/mco/taches/:id', ({ ctx, params, body }) => s().modifierTacheMco(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/mco/taches/:id/executer', ({ ctx, params, body }) => s().executerTacheMco(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/mco/taches/:id/executer-reel', ({ ctx, params, body }) => s().executerTacheMcoReelle(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/programme/supervision', ({ ctx }) => s().supervisionLire(ctx)],
      ['POST', '/api/programme/supervision/capturer', ({ ctx, body }) => s().supervisionCapturer(ctx, body), LOTS_APRES],

      ['GET', '/api/programme/outils', ({ ctx, query }) => s().listerOutils(ctx, Object.fromEntries(query))],
      ['GET', '/api/programme/outils/catalogue-familles', ({ ctx }) => s().catalogueFamilles(ctx)],
      ['POST', '/api/programme/outils/synchroniser-manifeste', ({ ctx, body }) => s().synchroniserManifesteOutils(ctx, body), LOTS_APRES],
      ['POST', '/api/programme/outils', ({ ctx, body }) => s().enregistrerOutil(ctx, body), LOTS_APRES],
    ];
  },
};
