// Application N3 autonome « Maintenance, MCO et Supervision » (`exp`, Lots B & C / EXP-P1 + EXP-P2 — Moteur 2 : schéma "Operations").
//
// Architecture modulaire extensible prête pour P3 (Distribution N3) :
//   - `core/`        (EP_EP_*)   : Inventaire instances, synthèse santé SQL, manifestes forecast-instance.yaml
//   - `install/`     (EP_INS_*)   : Journal déploiements, contrôles de réception lecture seule sûre
//   - `mco/`         (EP_MCO_*)   : État MCO SQL, synchro nuit.json, sauvegardes 3-2-1, rituels, rotations de secrets
//   - `incidents/`   (EP_INC_*) : 12 runbooks I-01..I-12, incidents/exercices Game Day, post-mortem exportable
//   - `supervision/` (EP_SUP_*)   : 23+ métriques & 12 alertes SQL, config OBS-01, 5 sondes synthétiques, SLO/Error Budget SQL
//   - `perf/`        (EP_PRF_*)   : Baselines officielles, comparaison SQL, santé PG 17, x-request-id, simulateur T1–T4 SQL
//
// Règles absolues respectées :
//   - Zéro calcul métier en JavaScript : 100 % des agrégats viennent des procédures/fonctions SQL `PROC_EP_*` / `FUNC_EP_*`.
//   - 100 % Object Management (OM) + M_transitions verrouillées en base (SQLSTATE 23514).
//   - Aucune valeur de secret jamais stockée ; aucune exécution shell arbitraire.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { declarerDependancesPoolN2 } from '../../../../shared/produit/pool-n2-exploitation.mjs';
import { EP_EXP_KINDS, EP_EXP_SCHEMAS } from './schemas.mjs';
import { EP_EXP_INITIAL } from './seed-exp.mjs';
import { ep_sup_seederInitial } from './seed-exp-p2.mjs';
import { ep_dst_peuplerCatalogue } from './seed-exp-p3.mjs';
import { prochaineEcheanceRituel, validerManifesteYaml } from './utilitaires.mjs';
import { ep_exp_creerServiceCore } from './core/index.mjs';
import { ep_ins_creerServiceInstall } from './install/index.mjs';
import { ep_mco_creerServiceMco } from './mco/index.mjs';
import { ep_inc_creerServiceIncidents } from './incidents/index.mjs';
import { ep_sup_creerServiceSupervision } from './supervision/index.mjs';
import { ep_prf_creerServicePerf } from './perf/index.mjs';
import { ep_dst_creerServiceDistrib } from './distrib/index.mjs';
import { ep_ins_creerServiceMaintenanceV2, ep_ins_routesMaintenanceV2 } from './demandes-maintenance-v2.mjs';
import { ep_mco_creerServiceMcoV2, ep_mco_routesMcoV2 } from './demandes-mco-v2.mjs';
import { ep_sup_creerServiceSupervisionV2, ep_sup_routesSupervisionV2 } from './demandes-supervision-v2.mjs';

const LECTURES = [
  { nom: 'epExpSynthese', cle: 'id' },
  { nom: 'epMcoEtat', cle: 'id' },
  { nom: 'epIncStatistiques', cle: 'id' },
  { nom: 'epSupSlo', cle: 'id' },
  { nom: 'epSupAlertesEval', cle: 'id' },
  { nom: 'epPrfBaselinesComp', cle: 'id' },
  { nom: 'epDstCompatibilite', cle: 'id' },
  { nom: 'epDstMatriceFlotte', cle: 'id' },
];
const TOUS_LES_LOTS = LECTURES.map((l) => l.nom);
const PAGES = ['/api/exp'];
const LOTS_APRES = { lotsApres: TOUS_LES_LOTS };
const ROLES_AUTORISES = new Set([ETATS.roleCompte.admin, 'exploitant', 'operator']);

export default {
  id: 'exp',
  label: 'Maintenance, MCO et Supervision',
  level: 3,
  // Consommation directe du Pool N2 #1 (zéro dépendance N3 → N3 sur `programme`).
  ...declarerDependancesPoolN2(),
  signature: 'sig:app:exp',
  observabiliteSql: true,
  kinds: EP_EXP_KINDS,
  M_EXT_C_schema: EP_EXP_SCHEMAS,
  lectures: LECTURES,
  consommationsLectures: TOUS_LES_LOTS.map((nom) => ({ nom, pages: PAGES })),
  /** Extensions P6 : branche les instances du parc et les incidents `exp` dans la recherche globale Cmd+K du Pool N2 #1. */
  extensions: {
    opsRechercheFournisseurs(expSocle, { ctx, query, limite = 20 }) {
      if (!ctx?.userId || !query) return [];
      const q = String(query).trim().toLowerCase();
      if (!q) return [];
      const state = expSocle.stateOf(ctx);
      const resultats = [];
      for (const inst of expSocle.om.list(state, 'ep_exp_instance')) {
        if (`${inst.code} ${inst.label} ${inst.environment} ${inst.notes ?? ''}`.toLowerCase().includes(q)) {
          resultats.push({
            entityType: 'instance',
            id: inst.id,
            code: inst.code,
            title: inst.label,
            subtitle: `${inst.environment} · ${inst.installMode}`,
            route: `/maintenance?instance=${inst.id}`,
            status: inst.status,
            rank: inst.code.toLowerCase().includes(q) ? 1.95 : 1.05,
          });
        }
      }
      for (const inc of expSocle.om.list(state, 'ep_inc_ticket')) {
        if (`${inc.code} ${inc.title} ${inc.symptom ?? ''} ${inc.runbookCode ?? ''}`.toLowerCase().includes(q)) {
          resultats.push({
            entityType: 'incident',
            id: inc.id,
            code: inc.code,
            title: inc.title,
            subtitle: `${inc.severity} · ${inc.runbookCode || 'incident'}`,
            route: `/mco/incidents?runbook=${inc.runbookCode || ''}`,
            status: inc.status,
            rank: inc.code.toLowerCase().includes(q) ? 2.05 : 1.1,
          });
        }
      }
      return resultats.slice(0, limite);
    },
  },
  parameters: [
    {
      key: 'exp.delaiAlerteNuitHeures',
      group: 'Maintenance, MCO et Supervision',
      type: 'integer',
      min: 12,
      max: 168,
      default: 36,
      unit: 'heures',
      label: 'Seuil de retard du travail de nuit',
      description: 'Âge maximal en heures de la dernière nuit réussie avant passage de l’instance en vigilance (défaut 36 h).',
    },
  ],
  setup(socle) {
    const { om, stateOf, lecture, observabilite } = socle;

    const exige = (ctx) => {
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis pour les outils d’exploitation.');
      if (ctx.identity?.role && !ROLES_AUTORISES.has(ctx.identity.role)) {
        fail('FORBIDDEN', 'Accès réservé aux rôles administrateur ou exploitant.');
      }
      return ctx;
    };

    const core = ep_exp_creerServiceCore({ om, stateOf, lecture, exige });
    const install = ep_ins_creerServiceInstall({ om, stateOf, exige });
    const mco = ep_mco_creerServiceMco({ om, stateOf, lecture, exige });
    const incidents = ep_inc_creerServiceIncidents({ om, stateOf, lecture, exige });
    const supervision = ep_sup_creerServiceSupervision({ om, stateOf, lecture, observabilite, exige });
    const perf = ep_prf_creerServicePerf({ om, stateOf, lecture, observabilite, exige });
    const distrib = ep_dst_creerServiceDistrib({ om, stateOf, lecture, exige });
    const maintenanceV2 = ep_ins_creerServiceMaintenanceV2({ om, stateOf, observabilite, exige });
    const mcoV2 = ep_mco_creerServiceMcoV2({ om, stateOf, modules: socle.modules, exige });
    const supervisionV2 = ep_sup_creerServiceSupervisionV2({ om, stateOf, lecture, exige });

    return {
      // ---------- Initialisation idempotente 1-clic (P1 + P2) ----------
      initialiser(ctx, input = {}) {
        exige(ctx);
        return om.command('exp.initialiser', ctx, input, (tx) => {
          const existantes = om.list(tx.draft, 'ep_exp_instance')
            .filter((i) => i.code === EP_EXP_INITIAL.instanceLocale.code);
          if (existantes.length) {
            const p2 = ep_sup_seederInitial(tx, om, existantes[0].id);
            const p3 = ep_dst_peuplerCatalogue(om, tx, existantes[0].id);
            if (!p2.modifie && !p3.packagesCreated && !p3.releasesCreated && !p3.installationsCreated) {
              tx.unchanged = true;
              return { instanceId: existantes[0].id, dejaInitialise: true };
            }
            return {
              instanceId: existantes[0].id,
              dejaInitialise: false,
              counts: {
                metrics: p2.metricsAjoutees,
                baselines: p2.baselinesAjoutees,
                packages: p3.packagesCreated,
                releases: p3.releasesCreated,
                installations: p3.installationsCreated,
              },
            };
          }
          const jour = today();
          const inst = om.create(tx, 'ep_exp_instance', {
            ...EP_EXP_INITIAL.instanceLocale,
            nodeVersion: process.version,
          });

          const checkYaml = validerManifesteYaml(EP_EXP_INITIAL.manifesteInitial.yamlContent);
          om.create(tx, 'ep_exp_manifest', {
            instanceId: inst.id,
            versionLabel: EP_EXP_INITIAL.manifesteInitial.versionLabel,
            yamlContent: EP_EXP_INITIAL.manifesteInitial.yamlContent,
            validationOk: checkYaml.valid,
            validationErrors: checkYaml.errors,
            validatedAt: tx.now,
          });

          for (const rit of EP_EXP_INITIAL.rituels) {
            om.create(tx, 'ep_mco_ritual', {
              instanceId: inst.id,
              code: rit.code,
              cadence: rit.cadence,
              title: rit.title,
              commandHint: rit.commandHint,
              owner: rit.owner,
              status: 'actif',
              lastDoneAt: null,
              nextDueAt: prochaineEcheanceRituel(rit.cadence, jour),
              lastNote: '',
            });
          }

          for (const rb of EP_EXP_INITIAL.runbooks) {
            om.create(tx, 'ep_inc_runbook', {
              code: rb.code,
              severity: rb.severity,
              category: rb.category,
              symptom: rb.symptom,
              probableCause: rb.probableCause,
              diagnosticCmd: rb.diagnosticCmd,
              remediationSteps: rb.remediationSteps,
            });
          }

          const p2 = ep_sup_seederInitial(tx, om, inst.id);
          const p3 = ep_dst_peuplerCatalogue(om, tx, inst.id);

          return {
            instanceId: inst.id,
            dejaInitialise: false,
            counts: {
              instances: 1,
              manifests: 1,
              rituals: EP_EXP_INITIAL.rituels.length,
              runbooks: EP_EXP_INITIAL.runbooks.length,
              metrics: p2.metricsAjoutees,
              baselines: p2.baselinesAjoutees,
              packages: p3.packagesCreated,
              releases: p3.releasesCreated,
              installations: p3.installationsCreated,
            },
          };
        }, { creation: true });
      },

      // ---------- EP_EXP_ Core ----------
      ...core,
      // ---------- EP_INS_ Install ----------
      ...install,
      // ---------- EP_MCO_ MCO ----------
      ...mco,
      // ---------- EP_INC_ Incidents & Runbooks ----------
      ...incidents,
      // ---------- EP_SUP_ Supervision, Alertes, Sondes & SLO ----------
      ...supervision,
      // ---------- EP_PRF_ Performances, Baselines & Simulateur Capacitaire ----------
      ...perf,
      // ---------- EP_DST_ Distribution N3 (EXP-P3 / Lot D) ----------
      ...distrib,
      // ---------- Extensions V2 (1_Maintenance, 2_MCO, 3_Supervision) ----------
      ...maintenanceV2,
      ...mcoV2,
      ...supervisionV2,
    };
  },

  routes(socle) {
    const s = () => socle.modules.exp;
    return [
      ['POST', '/api/exp/initialiser', ({ ctx, body }) => s().initialiser(ctx, body), LOTS_APRES],

      // EP_EXP_ Core
      ['GET', '/api/exp/core/instances', ({ ctx, query }) => s().listerInstances(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/core/instances', ({ ctx, body }) => s().creerInstance(ctx, body), LOTS_APRES],
      ['PUT', '/api/exp/core/instances/:id', ({ ctx, params, body }) => s().modifierInstance(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/core/synthese', ({ ctx, query }) => s().lireSynthese(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/core/manifestes', ({ ctx, query }) => s().listerManifestes(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/core/manifestes', ({ ctx, body }) => s().enregistrerManifeste(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/core/manifestes/:id/valider', ({ ctx, params, body }) => s().validerManifeste(ctx, params.id, body), LOTS_APRES],

      // EP_INS_ Install
      ['GET', '/api/exp/install/deploiements', ({ ctx, query }) => s().listerDeploiements(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/install/deploiements', ({ ctx, body }) => s().enregistrerDeploiement(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/install/controles', ({ ctx, query }) => s().listerControles(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/install/controles/executer-local', ({ ctx, body }) => s().executerControleLocal(ctx, body), LOTS_APRES],

      // EP_MCO_ MCO
      ['GET', '/api/exp/mco/etat', ({ ctx, query }) => s().lireEtatMco(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/nuits/synchroniser', ({ ctx, body }) => s().synchroniserNuits(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/mco/sauvegardes', ({ ctx, query }) => s().listerSauvegardes(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/sauvegardes', ({ ctx, body }) => s().enregistrerSauvegarde(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/mco/rituels', ({ ctx, query }) => s().listerRituels(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/rituels/:id/acquitter', ({ ctx, params, body }) => s().acquitterRituel(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/mco/secrets', ({ ctx, query }) => s().listerSecrets(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/secrets/rotations', ({ ctx, body }) => s().noterRotationSecret(ctx, body), LOTS_APRES],

      // EP_INC_ Incidents & Runbooks
      ['GET', '/api/exp/incidents/runbooks', ({ ctx, query }) => s().listerRunbooks(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/incidents/tickets', ({ ctx, query }) => s().listerTickets(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/incidents/tickets', ({ ctx, body }) => s().creerTicket(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/incidents/tickets/:id/etapes', ({ ctx, params, body }) => s().avancerEtape(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/exp/incidents/tickets/:id/cloturer', ({ ctx, params, body }) => s().cloturerTicket(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/incidents/tickets/:id/postmortem', ({ ctx, params }) => s().exporterPostmortem(ctx, params.id)],

      // EP_SUP_ Supervision, Alertes, Sondes & SLO
      ['GET', '/api/exp/supervision/catalogue', ({ ctx, query }) => s().lireCatalogueMetriques(ctx, Object.fromEntries(query))],
      ['PUT', '/api/exp/supervision/catalogue/:id', ({ ctx, params, body }) => s().modifierSeuilsMetrique(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/exp/supervision/capturer', ({ ctx, body }) => s().capturerMetriques(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/supervision/snapshots', ({ ctx, query }) => s().listerSnapshots(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/supervision/alertes', ({ ctx, query }) => s().listerAlertes(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/supervision/alertes/:id/acquitter', ({ ctx, params, body }) => s().acquitterAlerte(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/supervision/config-export', ({ ctx, query }) => s().exporterConfigMonitoring(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/supervision/sondes/executer', ({ ctx, body }) => s().executerSondes(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/supervision/sondes', ({ ctx, query }) => s().listerSondes(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/supervision/slo', ({ ctx, query }) => s().lireSlo(ctx, Object.fromEntries(query))],
      ['PUT', '/api/exp/supervision/slo', ({ ctx, body }) => s().modifierSlo(ctx, body), LOTS_APRES],

      // EP_PRF_ Performances, Baselines, Santé SQL & Simulateur Capacitaire
      ['GET', '/api/exp/perf/baselines', ({ ctx }) => s().listerBaselines(ctx)],
      ['PUT', '/api/exp/perf/baselines/:id', ({ ctx, params, body }) => s().modifierBaseline(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/perf/bancs', ({ ctx, query }) => s().listerBancs(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/perf/bancs/importer', ({ ctx, body }) => s().importerBanc(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/perf/sql-sante', ({ ctx, query }) => s().lireSqlSante(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/perf/reqid', ({ ctx, query }) => s().rechercherReqId(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/perf/simuler-capacite', ({ ctx, body }) => s().simulerCapacite(ctx, body)],

      // EP_DST_ Distribution N3 (EXP-P3 / Lot D)
      ['GET', '/api/exp/distrib/catalogue', ({ ctx, query }) => s().lireCatalogueDistrib(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/distrib/paquets', ({ ctx, body }) => s().publierPaquetDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/releases', ({ ctx, body }) => s().enregistrerReleaseDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/compatibilite', ({ ctx, body }) => s().verifierCompatibiliteDistrib(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/distrib/matrice', ({ ctx, query }) => s().lireMatriceFlotteDistrib(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/distrib/installations/planifier', ({ ctx, body }) => s().planifierInstallationDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/installations', ({ ctx, body }) => s().enregistrerInstallationDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/desinstallations/planifier', ({ ctx, body }) => s().planifierDesinstallationDistrib(ctx, body), LOTS_APRES],

      // Extensions V2 (1_Maintenance, 2_MCO, 3_Supervision)
      ...ep_ins_routesMaintenanceV2(s),
      ...ep_mco_routesMcoV2(s, LOTS_APRES),
      ...ep_sup_routesSupervisionV2(s, LOTS_APRES),
    ];
  },
};
