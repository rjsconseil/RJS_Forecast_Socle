// Application N3 autonome « Suite Exploitation » (`exp`, Lots B & C / EXP-P1 + EXP-P2 — Moteur 2 : schéma "Operations").
//
// Architecture modulaire extensible prête pour P3 (Distribution N3) :
//   - `core/`        (EXP_C_*)   : Inventaire instances, synthèse santé SQL, manifestes forecast-instance.yaml
//   - `install/`     (EXP_I_*)   : Journal déploiements, contrôles de réception lecture seule sûre
//   - `mco/`         (EXP_M_*)   : État MCO SQL, synchro nuit.json, sauvegardes 3-2-1, rituels, rotations de secrets
//   - `incidents/`   (EXP_INC_*) : 12 runbooks I-01..I-12, incidents/exercices Game Day, post-mortem exportable
//   - `supervision/` (EXP_S_*)   : 23+ métriques & 12 alertes SQL, config OBS-01, 5 sondes synthétiques, SLO/Error Budget SQL
//   - `perf/`        (EXP_P_*)   : Baselines officielles, comparaison SQL, santé PG 17, x-request-id, simulateur T1–T4 SQL
//
// Règles absolues respectées :
//   - Zéro calcul métier en JavaScript : 100 % des agrégats viennent des procédures/fonctions SQL `PROC_EXP_*` / `FUNC_EXP_*`.
//   - 100 % Object Management (OM) + M_transitions verrouillées en base (SQLSTATE 23514).
//   - Aucune valeur de secret jamais stockée ; aucune exécution shell arbitraire.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { KINDS_EXP, SCHEMAS_EXP } from './schemas.mjs';
import { EXP_INITIAL } from './seed-exp.mjs';
import { seederExpP2 } from './seed-exp-p2.mjs';
import { peuplerCatalogueP3 } from './seed-exp-p3.mjs';
import { prochaineEcheanceRituel, validerManifesteYaml } from './utilitaires.mjs';
import { creerServiceCore } from './core/index.mjs';
import { creerServiceInstall } from './install/index.mjs';
import { creerServiceMco } from './mco/index.mjs';
import { creerServiceIncidents } from './incidents/index.mjs';
import { creerServiceSupervision } from './supervision/index.mjs';
import { creerServicePerf } from './perf/index.mjs';
import { creerServiceDistrib } from './distrib/index.mjs';
import { creerServiceMaintenanceV2, routesMaintenanceV2 } from './demandes-maintenance-v2.mjs';
import { creerServiceMcoV2, routesMcoV2 } from './demandes-mco-v2.mjs';
import { creerServiceSupervisionV2, routesSupervisionV2 } from './demandes-supervision-v2.mjs';

const LECTURES = [
  { nom: 'expSynthese', cle: 'id' },
  { nom: 'expEtatMco', cle: 'id' },
  { nom: 'expIncStats', cle: 'id' },
  { nom: 'expSlo', cle: 'id' },
  { nom: 'expAlertesEval', cle: 'id' },
  { nom: 'expBaselinesComp', cle: 'id' },
  { nom: 'expCompatibilite', cle: 'id' },
  { nom: 'expMatriceFlotte', cle: 'id' },
];
const TOUS_LES_LOTS = LECTURES.map((l) => l.nom);
const PAGES = ['/api/exp'];
const LOTS_APRES = { lotsApres: TOUS_LES_LOTS };
const ROLES_AUTORISES = new Set([ETATS.roleCompte.admin, 'exploitant', 'operator']);

export default {
  id: 'exp',
  label: 'Suite Exploitation',
  level: 3,
  dependsOn: ['programme'],
  servicesAppeles: [],
  signature: 'sig:app:exp',
  observabiliteSql: true,
  kinds: KINDS_EXP,
  M_EXT_C_schema: SCHEMAS_EXP,
  lectures: LECTURES,
  consommationsLectures: TOUS_LES_LOTS.map((nom) => ({ nom, pages: PAGES })),
  parameters: [
    {
      key: 'exp.delaiAlerteNuitHeures',
      group: 'Suite Exploitation',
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
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis pour la Suite Exploitation.');
      if (ctx.identity?.role && !ROLES_AUTORISES.has(ctx.identity.role)) {
        fail('FORBIDDEN', 'Accès réservé aux rôles administrateur ou exploitant.');
      }
      return ctx;
    };

    const core = creerServiceCore({ om, stateOf, lecture, exige });
    const install = creerServiceInstall({ om, stateOf, exige });
    const mco = creerServiceMco({ om, stateOf, lecture, exige });
    const incidents = creerServiceIncidents({ om, stateOf, lecture, exige });
    const supervision = creerServiceSupervision({ om, stateOf, lecture, observabilite, exige });
    const perf = creerServicePerf({ om, stateOf, lecture, observabilite, exige });
    const distrib = creerServiceDistrib({ om, stateOf, lecture, exige });
    const maintenanceV2 = creerServiceMaintenanceV2({ om, stateOf, observabilite, exige });
    const mcoV2 = creerServiceMcoV2({ om, stateOf, modules: socle.modules, exige });
    const supervisionV2 = creerServiceSupervisionV2({ om, stateOf, lecture, exige });

    return {
      // ---------- Initialisation idempotente 1-clic (P1 + P2) ----------
      initialiser(ctx, input = {}) {
        exige(ctx);
        return om.command('exp.initialiser', ctx, input, (tx) => {
          const existantes = om.list(tx.draft, 'expInstance')
            .filter((i) => i.code === EXP_INITIAL.instanceLocale.code);
          if (existantes.length) {
            const p2 = seederExpP2(tx, om, existantes[0].id);
            const p3 = peuplerCatalogueP3(om, tx, existantes[0].id);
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
          const inst = om.create(tx, 'expInstance', {
            ...EXP_INITIAL.instanceLocale,
            nodeVersion: process.version,
          });

          const checkYaml = validerManifesteYaml(EXP_INITIAL.manifesteInitial.yamlContent);
          om.create(tx, 'expManifest', {
            instanceId: inst.id,
            versionLabel: EXP_INITIAL.manifesteInitial.versionLabel,
            yamlContent: EXP_INITIAL.manifesteInitial.yamlContent,
            validationOk: checkYaml.valid,
            validationErrors: checkYaml.errors,
            validatedAt: tx.now,
          });

          for (const rit of EXP_INITIAL.rituels) {
            om.create(tx, 'expRitual', {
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

          for (const rb of EXP_INITIAL.runbooks) {
            om.create(tx, 'expRunbook', {
              code: rb.code,
              severity: rb.severity,
              category: rb.category,
              symptom: rb.symptom,
              probableCause: rb.probableCause,
              diagnosticCmd: rb.diagnosticCmd,
              remediationSteps: rb.remediationSteps,
            });
          }

          const p2 = seederExpP2(tx, om, inst.id);
          const p3 = peuplerCatalogueP3(om, tx, inst.id);

          return {
            instanceId: inst.id,
            dejaInitialise: false,
            counts: {
              instances: 1,
              manifests: 1,
              rituals: EXP_INITIAL.rituels.length,
              runbooks: EXP_INITIAL.runbooks.length,
              metrics: p2.metricsAjoutees,
              baselines: p2.baselinesAjoutees,
              packages: p3.packagesCreated,
              releases: p3.releasesCreated,
              installations: p3.installationsCreated,
            },
          };
        }, { creation: true });
      },

      // ---------- EXP_C_ Core ----------
      ...core,
      // ---------- EXP_I_ Install ----------
      ...install,
      // ---------- EXP_M_ MCO ----------
      ...mco,
      // ---------- EXP_INC_ Incidents & Runbooks ----------
      ...incidents,
      // ---------- EXP_S_ Supervision, Alertes, Sondes & SLO ----------
      ...supervision,
      // ---------- EXP_P_ Performances, Baselines & Simulateur Capacitaire ----------
      ...perf,
      // ---------- EXP_D_ Distribution N3 (EXP-P3 / Lot D) ----------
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

      // EXP_C_ Core
      ['GET', '/api/exp/core/instances', ({ ctx, query }) => s().listerInstances(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/core/instances', ({ ctx, body }) => s().creerInstance(ctx, body), LOTS_APRES],
      ['PUT', '/api/exp/core/instances/:id', ({ ctx, params, body }) => s().modifierInstance(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/core/synthese', ({ ctx, query }) => s().lireSynthese(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/core/manifestes', ({ ctx, query }) => s().listerManifestes(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/core/manifestes', ({ ctx, body }) => s().enregistrerManifeste(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/core/manifestes/:id/valider', ({ ctx, params, body }) => s().validerManifeste(ctx, params.id, body), LOTS_APRES],

      // EXP_I_ Install
      ['GET', '/api/exp/install/deploiements', ({ ctx, query }) => s().listerDeploiements(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/install/deploiements', ({ ctx, body }) => s().enregistrerDeploiement(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/install/controles', ({ ctx, query }) => s().listerControles(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/install/controles/executer-local', ({ ctx, body }) => s().executerControleLocal(ctx, body), LOTS_APRES],

      // EXP_M_ MCO
      ['GET', '/api/exp/mco/etat', ({ ctx, query }) => s().lireEtatMco(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/nuits/synchroniser', ({ ctx, body }) => s().synchroniserNuits(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/mco/sauvegardes', ({ ctx, query }) => s().listerSauvegardes(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/sauvegardes', ({ ctx, body }) => s().enregistrerSauvegarde(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/mco/rituels', ({ ctx, query }) => s().listerRituels(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/rituels/:id/acquitter', ({ ctx, params, body }) => s().acquitterRituel(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/mco/secrets', ({ ctx, query }) => s().listerSecrets(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/mco/secrets/rotations', ({ ctx, body }) => s().noterRotationSecret(ctx, body), LOTS_APRES],

      // EXP_INC_ Incidents & Runbooks
      ['GET', '/api/exp/incidents/runbooks', ({ ctx, query }) => s().listerRunbooks(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/incidents/tickets', ({ ctx, query }) => s().listerTickets(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/incidents/tickets', ({ ctx, body }) => s().creerTicket(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/incidents/tickets/:id/etapes', ({ ctx, params, body }) => s().avancerEtape(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/exp/incidents/tickets/:id/cloturer', ({ ctx, params, body }) => s().cloturerTicket(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/incidents/tickets/:id/postmortem', ({ ctx, params }) => s().exporterPostmortem(ctx, params.id)],

      // EXP_S_ Supervision, Alertes, Sondes & SLO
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

      // EXP_P_ Performances, Baselines, Santé SQL & Simulateur Capacitaire
      ['GET', '/api/exp/perf/baselines', ({ ctx }) => s().listerBaselines(ctx)],
      ['PUT', '/api/exp/perf/baselines/:id', ({ ctx, params, body }) => s().modifierBaseline(ctx, params.id, body), LOTS_APRES],
      ['GET', '/api/exp/perf/bancs', ({ ctx, query }) => s().listerBancs(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/perf/bancs/importer', ({ ctx, body }) => s().importerBanc(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/perf/sql-sante', ({ ctx, query }) => s().lireSqlSante(ctx, Object.fromEntries(query))],
      ['GET', '/api/exp/perf/reqid', ({ ctx, query }) => s().rechercherReqId(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/perf/simuler-capacite', ({ ctx, body }) => s().simulerCapacite(ctx, body)],

      // EXP_D_ Distribution N3 (EXP-P3 / Lot D)
      ['GET', '/api/exp/distrib/catalogue', ({ ctx, query }) => s().lireCatalogueDistrib(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/distrib/paquets', ({ ctx, body }) => s().publierPaquetDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/releases', ({ ctx, body }) => s().enregistrerReleaseDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/compatibilite', ({ ctx, body }) => s().verifierCompatibiliteDistrib(ctx, body), LOTS_APRES],
      ['GET', '/api/exp/distrib/matrice', ({ ctx, query }) => s().lireMatriceFlotteDistrib(ctx, Object.fromEntries(query))],
      ['POST', '/api/exp/distrib/installations/planifier', ({ ctx, body }) => s().planifierInstallationDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/installations', ({ ctx, body }) => s().enregistrerInstallationDistrib(ctx, body), LOTS_APRES],
      ['POST', '/api/exp/distrib/desinstallations/planifier', ({ ctx, body }) => s().planifierDesinstallationDistrib(ctx, body), LOTS_APRES],

      // Extensions V2 (1_Maintenance, 2_MCO, 3_Supervision)
      ...routesMaintenanceV2(s),
      ...routesMcoV2(s, LOTS_APRES),
      ...routesSupervisionV2(s, LOTS_APRES),
    ];
  },
};
