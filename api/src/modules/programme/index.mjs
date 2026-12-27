// Application N3 « Pilotage Programme & Poste de Commandement Exploitation » (Moteur 2 : "Program" + "Operations").
//
// Règles absolues respectées :
//   - Zéro calcul métier en JavaScript : 100 % des agrégats viennent des 4 procédures SQL `PROC_PRG_*` (invalidation O(1) multi-schémas).
//   - 100 % Object Management (OM) + M_transitions contrôlées en base (SQLSTATE 23514).
//   - Zéro dépendance aux modules métier du Moteur 1 (SSO propagé par le goulet CHUB).
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { text } from '../../moteur/m_validation.mjs';
import { PROTOCOLE_CHUB_COMPAT, PROTOCOLE_KB_SCHEMA } from '../../../../shared/produit/protocole-outils.mjs';
import { CRITERES_PROMOTION_DEFAUT, STATUTS_PRG } from './etats.mjs';
import { KINDS_PROGRAMME, SCHEMAS_PROGRAMME } from './schemas.mjs';
import { PROGRAMME_EXPLOITATION_INITIAL } from './seed-exploitation.mjs';
import {
  COMMANDES_MCO_AUTORISEES,
  executerCommandeMcoWhitelist,
  inspecterCorpusDisque,
  lireDerniereNuit,
  mesurerProcessusLive,
  prochaineEcheanceMco,
  resoudreCleCommandeMco,
} from './corpus-sync.mjs';

const LECTURES = [
  { nom: 'prgCockpit', cle: 'id' },
  { nom: 'prgLivrablesScores', cle: 'id' },
  { nom: 'prgFeuilleRoute', cle: 'id' },
  { nom: 'prgExploitationStats', cle: 'id' },
  { nom: 'prgAutoEvolution', cle: 'id' },
];
const TOUS_LES_LOTS = LECTURES.map((l) => l.nom);
const PAGES = ['/api/programme'];
const LOTS_APRES = { lotsApres: TOUS_LES_LOTS };

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const listeTextes = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));
const estIdentifiantTicket = (n) => `TCK-${String(n).padStart(3, '0')}`;
const estIdentifiantKb = (n) => `KB-${String(n).padStart(3, '0')}`;

export default {
  id: 'programme',
  label: 'Pilotage Programme & Exploitation',
  level: 3,
  dependsOn: [],
  servicesAppeles: [],
  signature: 'sig:app:programme',
  kinds: KINDS_PROGRAMME,
  M_EXT_C_schema: SCHEMAS_PROGRAMME,
  lectures: LECTURES,
  consommationsLectures: TOUS_LES_LOTS.map((nom) => ({ nom, pages: PAGES })),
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
    const { om, stateOf, lecture } = socle;
    const exige = (ctx) => {
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis.');
      return ctx;
    };

    const lireScoresMap = (state) => lecture(state, 'prgLivrablesScores').toutes();
    const lireCockpitMap = (state) => lecture(state, 'prgCockpit').toutes();
    const lireFeuilleRouteMap = (state) => lecture(state, 'prgFeuilleRoute').toutes();
    const lireAutoEvolutionMap = (state) => lecture(state, 'prgAutoEvolution').toutes();
    const lireStatsExp = (state) => lecture(state, 'prgExploitationStats').get('global') ?? {
      id: 'global',
      ticketsTotal: 0,
      ticketsOuverts: 0,
      ticketsP1Ouverts: 0,
      ticketsP2Ouverts: 0,
      ticketsResolus: 0,
      ticketsClos: 0,
      ticketsCapitalisesKb: 0,
      tauxCapitalisationKbPct: 0,
      mttrMinutes: 0,
      kbTotal: 0,
      kbPublies: 0,
      mcoTachesActives: 0,
      mcoTachesEnRetard: 0,
      mcoRunsTotal: 0,
      mcoRunsOk: 0,
      mcoTauxReussitePct: 100,
      outilsTotal: 0,
      outilsOperationnels: 0,
      sondesTotal: 0,
      sondesOk: 0,
      disponibilitePct: 100,
      dernierStatutSupervision: 'ok',
    };

    const filtreProgramme = (items, programId) => (programId ? items.filter((x) => x.programId === programId) : items);

    return {
      // ---------- 2.0 Cockpit exécutif unifié ----------
      cockpit(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const programmes = om.list(state, 'program').sort((a, b) => a.code.localeCompare(b.code));
        const cockpitMap = lireCockpitMap(state);
        const programId = query.programId || programmes[0]?.id || null;
        const syntheseProgramme = programId ? (cockpitMap.get(programId) ?? null) : null;
        const feuilleRoute = [...lireFeuilleRouteMap(state).values()].filter((v) => !programId || v.programId === programId);
        const statsExploitation = lireStatsExp(state);
        const derniersTickets = om.list(state, 'ticket')
          .sort((a, b) => String(b.openedAt ?? '').localeCompare(String(a.openedAt ?? '')))
          .slice(0, 6);
        const decisionsEnAttente = om.list(state, 'decision')
          .filter((d) => (!programId || d.programId === programId) && d.decisionStatus === 'en_attente');
        const derniereNuit = lireDerniereNuit();
        const processus = mesurerProcessusLive();
        return {
          initialise: programmes.length > 0,
          programId,
          programmes: programmes.map((p) => ({ ...p, synthese: cockpitMap.get(p.id) ?? null })),
          syntheseProgramme,
          feuilleRoute,
          statsExploitation,
          derniersTickets,
          decisionsEnAttente,
          derniereNuit,
          processus,
        };
      },

      // ---------- Initialisation 1-clic du Programme Exploitation ----------
      initialiserExploitation(ctx, input = {}) {
        return om.command('programme.initialiser_exploitation', ctx, input, (tx) => {
          const existants = om.list(tx.draft, 'program').filter((p) => p.code === PROGRAMME_EXPLOITATION_INITIAL.program.code);
          if (existants.length) {
            tx.unchanged = true;
            return { programId: existants[0].id, dejaInitialise: true };
          }
          const seed = PROGRAMME_EXPLOITATION_INITIAL;
          const jour = today();
          const prog = om.create(tx, 'program', seed.program);

          const streamsByCode = new Map();
          for (const s of seed.streams) {
            const created = om.create(tx, 'stream', { ...s, programId: prog.id });
            streamsByCode.set(s.code, created);
          }

          const projectsByCode = new Map();
          for (const p of seed.projects) {
            const stream = streamsByCode.get(p.streamCode);
            const created = om.create(tx, 'prgProject', {
              programId: prog.id,
              streamId: stream.id,
              code: p.code,
              title: p.title,
              level: p.level,
              priority: p.priority,
              ownerRole: p.ownerRole,
              status: p.status,
              dependsOn: p.dependsOn,
              promptRef: p.promptRef,
            });
            projectsByCode.set(p.code, created);
          }

          const deliverablesByCode = new Map();
          for (const d of seed.deliverables) {
            const proj = projectsByCode.get(d.projectCode);
            const created = om.create(tx, 'deliverable', {
              programId: prog.id,
              projectId: proj.id,
              code: d.code,
              title: d.title,
              deliverableType: d.deliverableType,
              maturityStage: d.maturityStage,
              validationStatus: d.validationStatus,
              sourcePath: d.sourcePath,
              pdfPath: d.pdfPath,
              sha256Source: '',
              sha256Pdf: '',
              pagesCount: 0,
              syncStatus: 'inconnu',
              lastSyncedAt: null,
            });
            deliverablesByCode.set(d.code, created);
            for (const crit of CRITERES_PROMOTION_DEFAUT) {
              om.create(tx, 'promotionCheck', {
                deliverableId: created.id,
                criterionCode: crit.code,
                label: crit.label,
                passed: false,
                checkedAt: null,
                comment: '',
              });
            }
          }

          for (const dec of seed.decisions) {
            om.create(tx, 'decision', {
              programId: prog.id,
              code: dec.code,
              title: dec.title,
              proposal: dec.proposal,
              decisionStatus: dec.decisionStatus,
              decidedAt: dec.decisionStatus === 'valide' ? tx.now : null,
              rationale: dec.rationale,
            });
          }

          for (const g of seed.gaps) {
            const deliv = g.deliverableCode ? deliverablesByCode.get(g.deliverableCode) : null;
            om.create(tx, 'gap', {
              programId: prog.id,
              deliverableId: deliv?.id ?? null,
              category: g.category,
              severity: g.severity,
              title: g.title,
              description: g.description,
              status: 'ouvert',
              resolvedAt: null,
            });
          }

          for (const task of seed.mcoTasks) {
            om.create(tx, 'mcoTask', {
              programId: prog.id,
              code: task.code,
              title: task.title,
              category: task.category,
              cadence: task.cadence,
              commandHint: task.commandHint,
              runbookCode: task.runbookCode,
              status: 'active',
              autoOpenTicketOnFail: task.autoOpenTicketOnFail,
              lastRunAt: null,
              lastOutcome: 'never',
              nextDueAt: prochaineEcheanceMco(task.cadence, jour),
            });
          }

          for (const tool of seed.tools) {
            om.create(tx, 'toolEntry', tool);
          }

          for (const art of seed.kbArticles) {
            om.create(tx, 'kbArticle', {
              programId: prog.id,
              deliverableId: null,
              code: art.code,
              title: art.title,
              category: art.category,
              status: art.status,
              summary: art.summary,
              content: art.content,
              tags: art.tags,
              sourceTicketId: null,
              sourceTicketCode: null,
              publishedAt: tx.now,
            });
          }

          return {
            programId: prog.id,
            dejaInitialise: false,
            counts: {
              streams: seed.streams.length,
              projects: seed.projects.length,
              deliverables: seed.deliverables.length,
              decisions: seed.decisions.length,
              mcoTasks: seed.mcoTasks.length,
              tools: seed.tools.length,
              kbArticles: seed.kbArticles.length,
            },
          };
        }, { creation: true });
      },

      // ---------- Synchronisation disque des manifestes ----------
      synchroniserCorpus(ctx, input = {}) {
        const state = stateOf(ctx);
        const livrables = filtreProgramme(om.list(state, 'deliverable'), input?.programId || null);
        const inspection = inspecterCorpusDisque(livrables);
        return om.command('programme.corpus.synchroniser', ctx, input, (tx) => {
          const maj = [];
          for (const res of inspection.resultats) {
            const obj = om.owned(tx.draft, 'deliverable', res.id, tx.userId);
            om.update(tx, obj, {
              syncStatus: res.syncStatus,
              sha256Source: res.sha256Source,
              sha256Pdf: res.sha256Pdf,
              pagesCount: res.pagesCount,
              lastSyncedAt: tx.now,
            });
            maj.push({ id: obj.id, code: obj.code, syncStatus: res.syncStatus, pagesCount: res.pagesCount });
          }
          return {
            manifesteExploitationPresent: inspection.manifesteExploitationPresent,
            manifesteOfficielPresent: inspection.manifesteOfficielPresent,
            verifies: maj.length,
            livrables: maj,
          };
        });
      },

      // ---------- 2.1 Programmes, Feuille de route, Projets, Livrables, Preuves, Lacunes, Décisions ----------
      listerProgrammes(ctx) {
        exige(ctx);
        const state = stateOf(ctx);
        const cockpitMap = lireCockpitMap(state);
        return {
          items: om.list(state, 'program')
            .sort((a, b) => a.code.localeCompare(b.code))
            .map((p) => ({ ...p, synthese: cockpitMap.get(p.id) ?? null })),
        };
      },

      creerProgramme(ctx, input) {
        return om.M_EXT_L_muter('programme.creer', ctx, input, {
          kind: 'program',
          mode: 'create',
          fields: {
            code: text('code', input.code, { required: true }),
            title: text('title', input.title, { required: true }),
            vision: texteOptionnel(input.vision),
            status: input.status ?? 'actif',
            targetRepoDir: texteOptionnel(input.targetRepoDir, 'docs/Documentation_Exploitation'),
            officialRepoDir: texteOptionnel(input.officialRepoDir, 'docs/Documentation_Officielle'),
          },
          apres: (_tx, obj) => ({ programId: obj.id, program: obj }),
        });
      },

      feuilleRoute(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const items = [...lireFeuilleRouteMap(state).values()]
          .filter((s) => !query.programId || s.programId === query.programId);
        return { items };
      },

      creerChantier(ctx, input) {
        return om.M_EXT_L_muter('programme.chantier.creer', ctx, input, {
          kind: 'stream',
          mode: 'create',
          fields: (tx) => {
            const programId = text('programId', input.programId, { required: true });
            om.owned(tx.draft, 'program', programId, tx.userId);
            const existants = om.by(tx.draft, 'stream', 'programId', programId);
            return {
              programId,
              code: text('code', input.code, { required: true }),
              title: text('title', input.title, { required: true }),
              nature: input.nature ?? 'gouvernance',
              waveOrder: input.waveOrder ?? existants.length,
              status: input.status ?? 'planifie',
            };
          },
          apres: (_tx, obj) => ({ streamId: obj.id, stream: obj }),
        });
      },

      listerProjets(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const items = filtreProgramme(om.list(state, 'prgProject'), query.programId || null)
          .filter((p) => (!query.streamId || p.streamId === query.streamId)
            && (!query.status || p.status === query.status)
            && (!query.priority || p.priority === query.priority))
          .sort((a, b) => a.code.localeCompare(b.code));
        return { items };
      },

      creerProjet(ctx, input) {
        return om.M_EXT_L_muter('programme.projet.creer', ctx, input, {
          kind: 'prgProject',
          mode: 'create',
          fields: {
            programId: text('programId', input.programId, { required: true }),
            streamId: text('streamId', input.streamId, { required: true }),
            code: text('code', input.code, { required: true }),
            title: text('title', input.title, { required: true }),
            level: texteOptionnel(input.level, 'N3'),
            priority: input.priority ?? 'P1',
            ownerRole: texteOptionnel(input.ownerRole, 'Responsable Programme'),
            status: input.status ?? 'planifie',
            dependsOn: listeTextes(input.dependsOn),
            promptRef: texteOptionnel(input.promptRef),
          },
          apres: (_tx, obj) => ({ projectId: obj.id, project: obj }),
        });
      },

      modifierProjet(ctx, id, input) {
        return om.M_EXT_L_muter('programme.projet.modifier', ctx, input, {
          kind: 'prgProject',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: (_tx, cur) => ({
            ...(input.title !== undefined ? { title: text('title', input.title, { required: true }) } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.priority !== undefined ? { priority: input.priority } : {}),
            ...(input.ownerRole !== undefined ? { ownerRole: texteOptionnel(input.ownerRole) } : {}),
            ...(input.promptRef !== undefined ? { promptRef: texteOptionnel(input.promptRef) } : {}),
            ...(input.dependsOn !== undefined ? { dependsOn: listeTextes(input.dependsOn) } : {}),
            level: input.level !== undefined ? texteOptionnel(input.level) : cur.level,
          }),
          apres: (_tx, obj) => ({ project: obj }),
        });
      },

      listerLivrables(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const scores = lireScoresMap(state);
        const items = filtreProgramme(om.list(state, 'deliverable'), query.programId || null)
          .filter((d) => (!query.projectId || d.projectId === query.projectId)
            && (!query.deliverableType || d.deliverableType === query.deliverableType)
            && (!query.maturityStage || d.maturityStage === query.maturityStage))
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((d) => ({ ...d, score: scores.get(d.id) ?? null }));
        return { items };
      },

      detailLivrable(ctx, id) {
        exige(ctx);
        const state = stateOf(ctx);
        const deliverable = om.owned(state, 'deliverable', id, ctx.userId);
        const score = lireScoresMap(state).get(id) ?? null;
        const sections = om.by(state, 'deliverableSection', 'deliverableId', id).sort((a, b) => a.sectionCode.localeCompare(b.sectionCode));
        const evidences = om.by(state, 'evidence', 'deliverableId', id).sort((a, b) => String(b.recordedAt ?? '').localeCompare(String(a.recordedAt ?? '')));
        const gaps = om.by(state, 'gap', 'deliverableId', id);
        const checks = om.by(state, 'promotionCheck', 'deliverableId', id).sort((a, b) => a.criterionCode.localeCompare(b.criterionCode));
        const tickets = om.by(state, 'ticket', 'deliverableId', id);
        const kbArticles = om.by(state, 'kbArticle', 'deliverableId', id);
        return { deliverable, score, sections, evidences, gaps, checks, tickets, kbArticles };
      },

      creerLivrable(ctx, input) {
        return om.command('programme.livrable.creer', ctx, input, (tx) => {
          const proj = om.owned(tx.draft, 'prgProject', text('projectId', input.projectId, { required: true }), tx.userId);
          const deliv = om.create(tx, 'deliverable', {
            programId: proj.programId,
            projectId: proj.id,
            code: text('code', input.code, { required: true }),
            title: text('title', input.title, { required: true }),
            deliverableType: input.deliverableType ?? 'document_pdf',
            maturityStage: input.maturityStage ?? 'brouillon_md',
            validationStatus: 'brouillon',
            sourcePath: texteOptionnel(input.sourcePath),
            pdfPath: texteOptionnel(input.pdfPath),
            sha256Source: '',
            sha256Pdf: '',
            pagesCount: 0,
            syncStatus: 'inconnu',
            lastSyncedAt: null,
          });
          for (const crit of CRITERES_PROMOTION_DEFAUT) {
            om.create(tx, 'promotionCheck', {
              deliverableId: deliv.id,
              criterionCode: crit.code,
              label: crit.label,
              passed: false,
              checkedAt: null,
              comment: '',
            });
          }
          return { deliverableId: deliv.id, deliverable: deliv };
        }, { creation: true });
      },

      modifierLivrable(ctx, id, input) {
        return om.M_EXT_L_muter('programme.livrable.modifier', ctx, input, {
          kind: 'deliverable',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: {
            ...(input.title !== undefined ? { title: text('title', input.title, { required: true }) } : {}),
            ...(input.maturityStage !== undefined ? { maturityStage: input.maturityStage } : {}),
            ...(input.validationStatus !== undefined ? { validationStatus: input.validationStatus } : {}),
            ...(input.sourcePath !== undefined ? { sourcePath: texteOptionnel(input.sourcePath) } : {}),
            ...(input.pdfPath !== undefined ? { pdfPath: texteOptionnel(input.pdfPath) } : {}),
          },
          apres: (_tx, obj) => ({ deliverable: obj }),
        });
      },

      ajouterPreuve(ctx, deliverableId, input) {
        return om.command('programme.preuve.ajouter', ctx, input, (tx) => {
          om.owned(tx.draft, 'deliverable', deliverableId, tx.userId);
          const ev = om.create(tx, 'evidence', {
            deliverableId,
            evidenceType: input.evidenceType ?? 'test_terrain',
            summary: text('summary', input.summary, { required: true }),
            commandOrRef: texteOptionnel(input.commandOrRef),
            result: input.result ?? 'pass',
            recordedAt: tx.now,
          });
          return { evidenceId: ev.id, evidence: ev };
        }, { creation: true });
      },

      creerSection(ctx, deliverableId, input) {
        return om.command('programme.section.creer', ctx, input, (tx) => {
          om.owned(tx.draft, 'deliverable', deliverableId, tx.userId);
          const sec = om.create(tx, 'deliverableSection', {
            deliverableId,
            sectionCode: text('sectionCode', input.sectionCode, { required: true }),
            title: text('title', input.title, { required: true }),
            depthLevel: input.depthLevel ?? 'contour',
            isExtension: booleenOptionnel(input.isExtension, false),
            notes: texteOptionnel(input.notes),
          });
          return { sectionId: sec.id, section: sec };
        }, { creation: true });
      },

      modifierSection(ctx, id, input) {
        return om.M_EXT_L_muter('programme.section.modifier', ctx, input, {
          kind: 'deliverableSection',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: {
            ...(input.title !== undefined ? { title: text('title', input.title, { required: true }) } : {}),
            ...(input.depthLevel !== undefined ? { depthLevel: input.depthLevel } : {}),
            ...(input.isExtension !== undefined ? { isExtension: booleenOptionnel(input.isExtension, false) } : {}),
            ...(input.notes !== undefined ? { notes: texteOptionnel(input.notes) } : {}),
          },
          apres: (_tx, obj) => ({ section: obj }),
        });
      },

      autoEvolutionLire(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const programmes = om.list(state, 'program').sort((a, b) => a.code.localeCompare(b.code));
        const programId = query.programId || programmes[0]?.id || null;
        const stats = (programId ? lireAutoEvolutionMap(state).get(programId) : null) ?? {
          id: programId ?? 'global',
          total: 0,
          ouverts: 0,
          enCours: 0,
          resolus: 0,
          bloquants: 0,
          majeurs: 0,
          mineurs: 0,
          tauxResolutionPct: 100,
        };
        const items = filtreProgramme(om.list(state, 'gap'), programId)
          .filter((g) => g.category === 'evolution_outil_prg');
        return { programId, stats, items };
      },

      evaluerPromotion(ctx, deliverableId, criterionCode, input) {
        return om.command('programme.promotion.evaluer', ctx, input, (tx) => {
          om.owned(tx.draft, 'deliverable', deliverableId, tx.userId);
          const checks = om.by(tx.draft, 'promotionCheck', 'deliverableId', deliverableId);
          const target = checks.find((c) => c.criterionCode === criterionCode);
          if (!target) fail('NOT_FOUND', `Critère de promotion introuvable : ${criterionCode}.`, { criterionCode });
          om.checkRevision(target, input.expectedRevision);
          const updated = om.update(tx, target, {
            passed: Boolean(input.passed),
            checkedAt: tx.now,
            comment: texteOptionnel(input.comment, target.comment),
          });
          return { check: updated };
        });
      },

      listerLacunes(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const items = filtreProgramme(om.list(state, 'gap'), query.programId || null)
          .filter((g) => (!query.category || g.category === query.category)
            && (!query.status || g.status === query.status)
            && (!query.severity || g.severity === query.severity));
        return { items };
      },

      creerLacune(ctx, input) {
        return om.M_EXT_L_muter('programme.lacune.creer', ctx, input, {
          kind: 'gap',
          mode: 'create',
          fields: {
            programId: text('programId', input.programId, { required: true }),
            deliverableId: input.deliverableId || null,
            category: input.category ?? 'profondeur',
            severity: input.severity ?? 'majeur',
            title: text('title', input.title, { required: true }),
            description: texteOptionnel(input.description),
            status: 'ouvert',
            resolvedAt: null,
          },
          apres: (_tx, obj) => ({ gapId: obj.id, gap: obj }),
        });
      },

      resoudreLacune(ctx, id, input) {
        return om.M_EXT_L_muter('programme.lacune.resoudre', ctx, input, {
          kind: 'gap',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: (tx) => ({
            status: 'resolu',
            resolvedAt: tx.now,
            ...(input.description !== undefined ? { description: texteOptionnel(input.description) } : {}),
          }),
          apres: (_tx, obj) => ({ gap: obj }),
        });
      },

      listerDecisions(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const items = filtreProgramme(om.list(state, 'decision'), query.programId || null)
          .filter((d) => !query.decisionStatus || d.decisionStatus === query.decisionStatus)
          .sort((a, b) => a.code.localeCompare(b.code));
        return { items };
      },

      creerDecision(ctx, input) {
        return om.M_EXT_L_muter('programme.decision.creer', ctx, input, {
          kind: 'decision',
          mode: 'create',
          fields: {
            programId: text('programId', input.programId, { required: true }),
            code: text('code', input.code, { required: true }),
            title: text('title', input.title, { required: true }),
            proposal: text('proposal', input.proposal, { required: true }),
            decisionStatus: 'en_attente',
            decidedAt: null,
            rationale: texteOptionnel(input.rationale),
          },
          apres: (_tx, obj) => ({ decisionId: obj.id, decision: obj }),
        });
      },

      arbitrerDecision(ctx, id, input) {
        return om.M_EXT_L_muter('programme.decision.arbitrer', ctx, input, {
          kind: 'decision',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: (tx) => ({
            decisionStatus: text('decisionStatus', input.decisionStatus, { required: true }),
            rationale: texteOptionnel(input.rationale),
            decidedAt: tx.now,
          }),
          apres: (_tx, obj) => ({ decision: obj }),
        });
      },

      // ---------- 2.2 Tickets & Incidents (schéma "Operations") + Capitalisation KB ----------
      listerTickets(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const items = om.list(state, 'ticket')
          .filter((t) => (!query.status || t.status === query.status)
            && (!query.severity || t.severity === query.severity)
            && (!query.ticketType || t.ticketType === query.ticketType))
          .sort((a, b) => String(b.openedAt ?? '').localeCompare(String(a.openedAt ?? '')));
        return { items, stats: lireStatsExp(state) };
      },

      detailTicket(ctx, id) {
        exige(ctx);
        const state = stateOf(ctx);
        const ticket = om.owned(state, 'ticket', id, ctx.userId);
        const events = om.by(state, 'ticketEvent', 'ticketId', id)
          .sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
        const kbArticle = ticket.kbArticleId ? om.get(state, 'kbArticle', ticket.kbArticleId) : null;
        return { ticket, events, kbArticle };
      },

      creerTicket(ctx, input) {
        return om.command('programme.ticket.creer', ctx, input, (tx) => {
          const existants = om.list(tx.draft, 'ticket');
          const code = input.code ? text('code', input.code, { required: true }) : estIdentifiantTicket(existants.length + 1);
          const ticket = om.create(tx, 'ticket', {
            programId: input.programId || null,
            deliverableId: input.deliverableId || null,
            kbArticleId: null,
            code,
            ticketType: input.ticketType ?? 'incident',
            severity: input.severity ?? 'P2',
            status: 'nouveau',
            component: text('component', input.component ?? 'plateforme', { required: true }),
            title: text('title', input.title, { required: true }),
            description: texteOptionnel(input.description),
            rootCause: '',
            resolution: '',
            runbookCode: texteOptionnel(input.runbookCode),
            openedAt: tx.now,
            resolvedAt: null,
            closedAt: null,
          });
          om.create(tx, 'ticketEvent', {
            ticketId: ticket.id,
            eventType: 'creation',
            author: ctx.identity?.email ?? ctx.userId,
            message: ticket.description || ticket.title,
            fromStatus: null,
            toStatus: 'nouveau',
            at: tx.now,
          });
          return { ticketId: ticket.id, ticket };
        }, { creation: true });
      },

      transitionnerTicket(ctx, id, input) {
        return om.command('programme.ticket.statut', ctx, input, (tx) => {
          const cur = om.owned(tx.draft, 'ticket', id, tx.userId);
          om.checkRevision(cur, input.expectedRevision);
          const nextStatus = text('status', input.status, { required: true });
          const prevStatus = cur.status;
          const patch = {
            status: nextStatus,
            ...(input.rootCause !== undefined ? { rootCause: texteOptionnel(input.rootCause) } : {}),
            ...(input.resolution !== undefined ? { resolution: texteOptionnel(input.resolution) } : {}),
            ...(nextStatus === 'resolu' && !cur.resolvedAt ? { resolvedAt: tx.now } : {}),
            ...(nextStatus === 'clos' ? { closedAt: tx.now, ...(cur.resolvedAt ? {} : { resolvedAt: tx.now }) } : {}),
          };
          const updated = om.update(tx, cur, patch);
          om.create(tx, 'ticketEvent', {
            ticketId: cur.id,
            eventType: 'statut',
            author: ctx.identity?.email ?? ctx.userId,
            message: texteOptionnel(input.comment, `Passage d’état : ${prevStatus} → ${nextStatus}`),
            fromStatus: prevStatus,
            toStatus: nextStatus,
            at: tx.now,
          });
          return { ticket: updated };
        });
      },

      commenterTicket(ctx, id, input) {
        return om.command('programme.ticket.commenter', ctx, input, (tx) => {
          om.owned(tx.draft, 'ticket', id, tx.userId);
          const ev = om.create(tx, 'ticketEvent', {
            ticketId: id,
            eventType: input.eventType ?? 'commentaire',
            author: ctx.identity?.email ?? ctx.userId,
            message: text('message', input.message, { required: true }),
            fromStatus: null,
            toStatus: null,
            at: tx.now,
          });
          return { eventId: ev.id, event: ev };
        }, { creation: true });
      },

      /** Capitalise un ticket résolu ou clos en article permanent de Base de Connaissance (lien bidirectionnel). */
      capitaliserTicketEnKb(ctx, id, input = {}) {
        return om.command('programme.ticket.capitaliser_kb', ctx, input, (tx) => {
          const ticket = om.owned(tx.draft, 'ticket', id, tx.userId);
          if (ticket.status !== STATUTS_PRG.ticket.resolu && ticket.status !== STATUTS_PRG.ticket.clos) {
            fail('FORBIDDEN_BY_RULE', 'Seul un ticket résolu ou clos peut être capitalisé en Base de Connaissance.', { status: ticket.status });
          }
          if (ticket.kbArticleId) {
            const existant = om.get(tx.draft, 'kbArticle', ticket.kbArticleId);
            if (existant) {
              tx.unchanged = true;
              return { kbArticleId: existant.id, article: existant, ticket };
            }
          }
          const articles = om.list(tx.draft, 'kbArticle');
          const events = om.by(tx.draft, 'ticketEvent', 'ticketId', id)
            .sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
          const chronologie = events.map((e) => `- [${e.at}] (${e.eventType}) ${e.message}`).join('\n');
          const content = texteOptionnel(input.content) || [
            `## Symptôme (${ticket.code} · ${ticket.severity} · ${ticket.component})`,
            ticket.description || ticket.title,
            '',
            '## Cause racine',
            ticket.rootCause || 'Non renseignée.',
            '',
            '## Résolution validée',
            ticket.resolution || 'Résolution confirmée.',
            ...(ticket.runbookCode ? ['', `## Runbook associé`, ticket.runbookCode] : []),
            ...(chronologie ? ['', '## Journal horodaté', chronologie] : []),
          ].join('\n');
          const article = om.create(tx, 'kbArticle', {
            programId: ticket.programId ?? null,
            deliverableId: ticket.deliverableId ?? null,
            code: input.code ? text('code', input.code, { required: true }) : estIdentifiantKb(articles.length + 1),
            title: texteOptionnel(input.title, `${ticket.code} — ${ticket.title}`),
            category: input.category ?? 'incident_resolu',
            status: 'publie',
            summary: texteOptionnel(input.summary, ticket.resolution || ticket.title),
            content,
            tags: listeTextes(input.tags?.length ? input.tags : [ticket.component, ticket.severity, ticket.ticketType, ticket.runbookCode].filter(Boolean)),
            sourceTicketId: ticket.id,
            sourceTicketCode: ticket.code,
            publishedAt: tx.now,
          });
          const updatedTicket = om.update(tx, ticket, { kbArticleId: article.id });
          om.create(tx, 'ticketEvent', {
            ticketId: ticket.id,
            eventType: 'capitalisation_kb',
            author: ctx.identity?.email ?? ctx.userId,
            message: `Capitalisé dans la Base de Connaissance (${article.code}).`,
            fromStatus: null,
            toStatus: null,
            at: tx.now,
          });
          return { kbArticleId: article.id, article, ticket: updatedTicket };
        }, { creation: true });
      },

      // ---------- 2.3 Base de Connaissance vivante (KB) ----------
      listerKb(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const q = String(query.q ?? '').trim().toLowerCase();
        const items = om.list(state, 'kbArticle')
          .filter((a) => (!query.category || a.category === query.category)
            && (!query.status || a.status === query.status)
            && (!query.tag || (a.tags ?? []).includes(query.tag))
            && (!q || `${a.code} ${a.title} ${a.summary} ${a.content} ${(a.tags ?? []).join(' ')}`.toLowerCase().includes(q)))
          .sort((a, b) => a.code.localeCompare(b.code));
        return { items };
      },

      detailKb(ctx, id) {
        exige(ctx);
        const state = stateOf(ctx);
        const article = om.owned(state, 'kbArticle', id, ctx.userId);
        const sourceTicket = article.sourceTicketId ? om.get(state, 'ticket', article.sourceTicketId) : null;
        return { article, sourceTicket };
      },

      creerKb(ctx, input) {
        return om.command('programme.kb.creer', ctx, input, (tx) => {
          const articles = om.list(tx.draft, 'kbArticle');
          const status = input.status ?? 'publie';
          const article = om.create(tx, 'kbArticle', {
            programId: input.programId || null,
            deliverableId: input.deliverableId || null,
            code: input.code ? text('code', input.code, { required: true }) : estIdentifiantKb(articles.length + 1),
            title: text('title', input.title, { required: true }),
            category: input.category ?? 'procedure',
            status,
            summary: text('summary', input.summary, { required: true }),
            content: text('content', input.content, { required: true }),
            tags: listeTextes(input.tags),
            sourceTicketId: input.sourceTicketId || null,
            sourceTicketCode: input.sourceTicketCode || null,
            publishedAt: status === 'publie' ? tx.now : null,
          });
          return { kbArticleId: article.id, article };
        }, { creation: true });
      },

      modifierKb(ctx, id, input) {
        return om.M_EXT_L_muter('programme.kb.modifier', ctx, input, {
          kind: 'kbArticle',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: (tx, cur) => ({
            ...(input.title !== undefined ? { title: text('title', input.title, { required: true }) } : {}),
            ...(input.summary !== undefined ? { summary: text('summary', input.summary, { required: true }) } : {}),
            ...(input.content !== undefined ? { content: text('content', input.content, { required: true }) } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.status !== undefined ? { status: input.status, ...(input.status === 'publie' && !cur.publishedAt ? { publishedAt: tx.now } : {}) } : {}),
            ...(input.tags !== undefined ? { tags: listeTextes(input.tags) } : {}),
          }),
          apres: (_tx, obj) => ({ article: obj }),
        });
      },

      exporterKb(ctx) {
        exige(ctx);
        const state = stateOf(ctx);
        const articles = om.list(state, 'kbArticle')
          .filter((a) => a.status !== 'archive')
          .sort((a, b) => a.code.localeCompare(b.code));
        return {
          schema: PROTOCOLE_KB_SCHEMA,
          exportedAt: new Date().toISOString(),
          total: articles.length,
          articles,
        };
      },

      // ---------- 2.4 Ordonnanceur MCO & Supervision Live ----------
      listerTachesMco(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const tasks = om.list(state, 'mcoTask')
          .filter((t) => (!query.category || t.category === query.category)
            && (!query.status || t.status === query.status))
          .sort((a, b) => a.code.localeCompare(b.code));
        const runs = om.list(state, 'mcoRun')
          .sort((a, b) => String(b.ranAt ?? '').localeCompare(String(a.ranAt ?? '')))
          .slice(0, 30);
        return { items: tasks, recentRuns: runs, stats: lireStatsExp(state), derniereNuit: lireDerniereNuit() };
      },

      creerTacheMco(ctx, input) {
        return om.M_EXT_L_muter('programme.mco.tache.creer', ctx, input, {
          kind: 'mcoTask',
          mode: 'create',
          fields: {
            programId: input.programId || null,
            code: text('code', input.code, { required: true }),
            title: text('title', input.title, { required: true }),
            category: input.category ?? 'integrite',
            cadence: input.cadence ?? 'hebdomadaire',
            commandHint: texteOptionnel(input.commandHint),
            runbookCode: texteOptionnel(input.runbookCode),
            status: 'active',
            autoOpenTicketOnFail: booleenOptionnel(input.autoOpenTicketOnFail, true),
            lastRunAt: null,
            lastOutcome: 'never',
            nextDueAt: input.nextDueAt || prochaineEcheanceMco(input.cadence ?? 'hebdomadaire', today()),
          },
          apres: (_tx, obj) => ({ taskId: obj.id, task: obj }),
        });
      },

      /** Enregistre ou exécute une tâche MCO ; ouvre automatiquement un ticket incident en cas d'échec si activé. */
      executerTacheMco(ctx, taskId, input = {}) {
        const nuitLocale = input.triggerMode === 'nuit' ? lireDerniereNuit() : null;
        return om.command('programme.mco.executer', ctx, input, (tx) => {
          const task = om.owned(tx.draft, 'mcoTask', taskId, tx.userId);
          const outcome = input.outcome ?? (nuitLocale ? (nuitLocale.etat === 'ok' ? 'ok' : (nuitLocale.etat === 'anomalies' ? 'warning' : 'fail')) : 'ok');
          const summary = texteOptionnel(input.summary) || (nuitLocale
            ? `Nuit ${nuitLocale.le} — état ${nuitLocale.etat} (${nuitLocale.anomalies} anomalie(s))`
            : `Exécution ${task.code} terminée (${outcome}).`);
          const autoGlobal = socle.parameters.value(tx.draft, 'programme.autoTicketSurEchecMco');
          let linkedTicket = null;
          if (outcome === 'fail' && (task.autoOpenTicketOnFail || autoGlobal)) {
            const existants = om.list(tx.draft, 'ticket');
            linkedTicket = om.create(tx, 'ticket', {
              programId: task.programId ?? null,
              deliverableId: null,
              kbArticleId: null,
              code: estIdentifiantTicket(existants.length + 1),
              ticketType: 'incident',
              severity: 'P1',
              status: 'nouveau',
              component: task.category,
              title: `Échec tâche MCO ${task.code} — ${task.title}`,
              description: summary,
              rootCause: '',
              resolution: '',
              runbookCode: task.runbookCode ?? '',
              openedAt: tx.now,
              resolvedAt: null,
              closedAt: null,
            });
            om.create(tx, 'ticketEvent', {
              ticketId: linkedTicket.id,
              eventType: 'creation',
              author: 'ordonnanceur-mco',
              message: `Ticket ouvert automatiquement suite à l’échec de ${task.code}.`,
              fromStatus: null,
              toStatus: 'nouveau',
              at: tx.now,
            });
          }
          const run = om.create(tx, 'mcoRun', {
            taskId: task.id,
            linkedTicketId: linkedTicket?.id ?? null,
            triggerMode: input.triggerMode ?? 'manuel',
            outcome,
            durationMs: input.durationMs ?? 0,
            summary,
            details: input.details ?? (nuitLocale ? { nuit: nuitLocale } : {}),
            ranAt: tx.now,
          });
          const updatedTask = om.update(tx, task, {
            lastRunAt: tx.now,
            lastOutcome: outcome,
            nextDueAt: prochaineEcheanceMco(task.cadence, today()),
          });
          return { runId: run.id, run, task: updatedTask, linkedTicket };
        }, { creation: true });
      },

      /** Exécute réellement une tâche MCO via la liste blanche fermée (`COMMANDES_MCO_AUTORISEES`) et consigne le run. */
      async executerTacheMcoReelle(ctx, taskId, input = {}) {
        exige(ctx);
        if (ctx.identity?.role && ctx.identity.role !== STATUTS_PRG.role.admin) {
          fail('FORBIDDEN', 'L’exécution réelle de commandes MCO est réservée aux administrateurs.');
        }
        const state = stateOf(ctx);
        const task = om.owned(state, 'mcoTask', taskId, ctx.userId);
        const cleDemandee = input.commandKey ?? task.commandHint;
        const cle = resoudreCleCommandeMco(cleDemandee);
        if (!cle) {
          fail('FORBIDDEN_BY_RULE', 'Commande MCO hors liste blanche autorisée.', {
            commandHint: cleDemandee,
            commandesAutorisees: Object.keys(COMMANDES_MCO_AUTORISEES),
          });
        }
        const execRes = await executerCommandeMcoWhitelist(cle, { dryRun: Boolean(input.dryRun) });
        const result = await socle.modules.programme.executerTacheMco(ctx, taskId, {
          requestKey: input.requestKey,
          triggerMode: input.triggerMode ?? 'manuel',
          outcome: execRes.outcome,
          durationMs: execRes.durationMs,
          summary: execRes.summary,
          details: { commandKey: execRes.commandKey, exitCode: execRes.exitCode, output: execRes.output },
        });
        return { ...result, execution: execRes };
      },

      supervisionLire(ctx) {
        exige(ctx);
        const state = stateOf(ctx);
        const checks = om.list(state, 'supervisionCheck')
          .sort((a, b) => String(b.capturedAt ?? '').localeCompare(String(a.capturedAt ?? '')))
          .slice(0, 25);
        return {
          processus: mesurerProcessusLive(),
          derniereNuit: lireDerniereNuit(),
          stats: lireStatsExp(state),
          checks,
        };
      },

      supervisionCapturer(ctx, input = {}) {
        const processus = mesurerProcessusLive();
        const nuit = lireDerniereNuit();
        const pgConnections = input.pgConnections ?? 1;
        return om.command('programme.supervision.capturer', ctx, input, (tx) => {
          const status = input.status ?? (nuit && nuit.etat === 'echec' ? 'degraded' : 'ok');
          const check = om.create(tx, 'supervisionCheck', {
            status,
            source: input.source ?? 'manuel',
            moteurPrincipalOk: booleenOptionnel(input.moteurPrincipalOk, true),
            moteurExploitationOk: booleenOptionnel(input.moteurExploitationOk, true),
            rssMb: processus.rssMb,
            pgConnections,
            summary: texteOptionnel(input.summary, `Capture live ${status.toUpperCase()} · RSS ${processus.rssMb} Mo`),
            metrics: { processus, derniereNuit: nuit, ...(input.metrics && typeof input.metrics === 'object' ? input.metrics : {}) },
            capturedAt: tx.now,
          });
          return { checkId: check.id, check };
        }, { creation: true });
      },

      // ---------- 2.5 Portail des Outils Autonomes & Catalogue N3 ----------
      listerOutils(ctx, query = {}) {
        exige(ctx);
        const state = stateOf(ctx);
        const items = om.list(state, 'toolEntry')
          .filter((t) => (!query.categorie || t.categorie === query.categorie)
            && (!query.status || t.status === query.status))
          .sort((a, b) => a.code.localeCompare(b.code));
        return { items };
      },

      enregistrerOutil(ctx, input) {
        return om.M_EXT_L_muter('programme.outil.enregistrer', ctx, input, {
          kind: 'toolEntry',
          mode: 'create',
          fields: {
            code: text('code', input.code, { required: true }),
            title: text('title', input.title, { required: true }),
            categorie: input.categorie ?? 'exploitation',
            moteur: text('moteur', input.moteur ?? 'exploitation', { required: true }),
            schemaName: text('schemaName', input.schemaName ?? 'Operations', { required: true }),
            routePath: text('routePath', input.routePath, { required: true }),
            version: text('version', input.version ?? '1.0.0', { required: true }),
            protocolVersion: text('protocolVersion', input.protocolVersion ?? PROTOCOLE_CHUB_COMPAT, { required: true }),
            status: input.status ?? 'planifie',
            description: texteOptionnel(input.description),
            capabilities: listeTextes(input.capabilities),
          },
          apres: (_tx, obj) => ({ toolId: obj.id, tool: obj }),
        });
      },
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
      ['POST', '/api/programme/projets', ({ ctx, body }) => s().creerProjet(ctx, body), LOTS_APRES],
      ['PUT', '/api/programme/projets/:id', ({ ctx, params, body }) => s().modifierProjet(ctx, params.id, body), LOTS_APRES],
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
      ['POST', '/api/programme/mco/taches/:id/executer', ({ ctx, params, body }) => s().executerTacheMco(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/programme/mco/taches/:id/executer-reel', ({ ctx, params, body }) => s().executerTacheMcoReelle(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/programme/supervision', ({ ctx }) => s().supervisionLire(ctx)],
      ['POST', '/api/programme/supervision/capturer', ({ ctx, body }) => s().supervisionCapturer(ctx, body), LOTS_APRES],

      ['GET', '/api/programme/outils', ({ ctx, query }) => s().listerOutils(ctx, Object.fromEntries(query))],
      ['POST', '/api/programme/outils', ({ ctx, body }) => s().enregistrerOutil(ctx, body), LOTS_APRES],
    ];
  },
};
