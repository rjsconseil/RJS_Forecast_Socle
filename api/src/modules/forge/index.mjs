// Application N3 « Forge Forecast » (Moteur #2 : Jambe 2 · "Program" + "Operations").
//
// Applique à elle-même 100 % des règles GIAM Forecast / Forge V1 :
//   - Loi R1 : 1 Ligne de Service = 1 Module N2 métier unique :
//       1. `applications` → `dev-fab-applications` (FAP)
//       2. `lignes-n2`    → `dev-fab-lignes-n2`    (FLG)
//       3. `ids-2iam`     → `dev-fab-2iam-ids`     (FID · génération base 0 → extraction JSON 1)
//       4. `maj-code-ids`    → `dev-fab-maj-code-ids` (FMI · réinit séquences N3/N2, MAJ code depuis base & cohérence VCI)
//       5. `chub-parametres` → `dev-fab-chub`         (FCH · console paramètres CHUB Amont/Aval/Nom/Valeur & multi-instances)
//   - Loi R2 : dépend EXCLUSIVEMENT de ses 5 modules N2 de Lignes de Service (0 appel direct transverse) ;
//   - Zéro calcul métier en JavaScript (orchestrateur pur) ;
//   - Porte explicitement ses identifiants 2IAM `N3FRG...` et leurs attributs `attribut`.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';

export const IDENTIFIANTS_2IAM_FORGE = Object.freeze({
  MODULE: Object.freeze({ id2iam: 'N3FRG252END', attribut: null }),
  ROUTE_VUE: Object.freeze({ id2iam: 'N3FRG262ANDROUTE_VUE', attribut: 'ROUTE_VUE' }),
  ROUTE_APPS_SIMULER: Object.freeze({ id2iam: 'N3FRG272ANDROUTE_APPS_SIMULER', attribut: 'ROUTE_APPS_SIMULER' }),
  ROUTE_APPS_CREER: Object.freeze({ id2iam: 'N3FRG282ANDROUTE_APPS_CREER', attribut: 'ROUTE_APPS_CREER' }),
  ROUTE_APPS_MODIFIER: Object.freeze({ id2iam: 'N3FRG292ANDROUTE_APPS_MODIFIER', attribut: 'ROUTE_APPS_MODIFIER' }),
  ROUTE_CONFORMITE: Object.freeze({ id2iam: 'N3FRG302ANDROUTE_CONFORMITE', attribut: 'ROUTE_CONFORMITE' }),
  ROUTE_IDS_GENERER: Object.freeze({ id2iam: 'N3FRG312ANDROUTE_IDS_GENERER', attribut: 'ROUTE_IDS_GENERER' }),
  ROUTE_IDS_SYNCHRO: Object.freeze({ id2iam: 'N3FRG322ANDROUTE_IDS_SYNCHRO', attribut: 'ROUTE_IDS_SYNCHRO' }),
  ROUTE_IDS_LISTER: Object.freeze({ id2iam: 'N3FRG332ANDROUTE_IDS_LISTER', attribut: 'ROUTE_IDS_LISTER' }),
  ROUTE_IDS_STATUT: Object.freeze({ id2iam: 'N3FRG342ANDROUTE_IDS_STATUT', attribut: 'ROUTE_IDS_STATUT' }),
  ROUTE_MAJ_IDS_REINIT: Object.freeze({ id2iam: 'N3FRG352ANDROUTE_MAJ_IDS_REINIT', attribut: 'ROUTE_MAJ_IDS_REINIT' }),
  ROUTE_MAJ_IDS_SIMULER: Object.freeze({ id2iam: 'N3FRG362ANDROUTE_MAJ_IDS_SIMULER', attribut: 'ROUTE_MAJ_IDS_SIMULER' }),
  ROUTE_MAJ_IDS_APPLIQUER: Object.freeze({ id2iam: 'N3FRG372ANDROUTE_MAJ_IDS_APPLIQUER', attribut: 'ROUTE_MAJ_IDS_APPLIQUER' }),
  ROUTE_MAJ_IDS_COHERENCE: Object.freeze({ id2iam: 'N3FRG382ANDROUTE_MAJ_IDS_COHERENCE', attribut: 'ROUTE_MAJ_IDS_COHERENCE' }),
  ROUTE_CHUB_LIRE: Object.freeze({ id2iam: 'N3FRG492ANDROUTE_CHUB_LIRE', attribut: 'ROUTE_CHUB_LIRE' }),
  ROUTE_CHUB_SIMULER: Object.freeze({ id2iam: 'N3FRG502ANDROUTE_CHUB_SIMULER', attribut: 'ROUTE_CHUB_SIMULER' }),
  ROUTE_CHUB_APPLIQUER: Object.freeze({ id2iam: 'N3FRG512ANDROUTE_CHUB_APPLIQUER', attribut: 'ROUTE_CHUB_APPLIQUER' }),
});

export default {
  id: 'forge',
  id2iam: IDENTIFIANTS_2IAM_FORGE.MODULE.id2iam,
  label: 'Forge Forecast',
  level: 3,
  dependsOn: ['dev-fab-applications', 'dev-fab-lignes-n2', 'dev-fab-2iam-ids', 'dev-fab-maj-code-ids', 'dev-fab-chub'],
  servicesAppeles: ['dev-fab-applications', 'dev-fab-lignes-n2', 'dev-fab-2iam-ids', 'dev-fab-maj-code-ids', 'dev-fab-chub'],
  signature: 'sig:app:forge',
  profilServices: {},

  setup(socle) {
    const fabApps = () => socle.modules['dev-fab-applications'];
    const fabLignes = () => socle.modules['dev-fab-lignes-n2'];
    const fabIds = () => socle.modules['dev-fab-2iam-ids'];
    const fabMajIds = () => socle.modules['dev-fab-maj-code-ids'];
    const fabChub = () => socle.modules['dev-fab-chub'];

    const exige = (ctx) => {
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis.');
      return ctx;
    };

    return {
      // --- Ligne de Service #1 : `applications` (`dev-fab-applications` / FAP) ---
      vue(ctx, query = {}) {
        exige(ctx);
        return fabApps().vueGlobale(ctx, query);
      },

      listerApplications(ctx) {
        exige(ctx);
        return fabApps().listerApplications(ctx);
      },

      detailApplication(ctx, code) {
        exige(ctx);
        return fabApps().detailApplication(ctx, code);
      },

      simulerApplication(ctx, body = {}) {
        exige(ctx);
        return fabApps().simulerApplication(ctx, body);
      },

      creerApplication(ctx, body = {}) {
        exige(ctx);
        return fabApps().creerApplication(ctx, body);
      },

      modifierApplication(ctx, code, body = {}) {
        exige(ctx);
        return fabApps().modifierApplication(ctx, code, body);
      },

      lireManuel2iam(ctx, query = {}) {
        exige(ctx);
        return fabApps().lireManuel2iam(ctx, query);
      },

      lireLogs2iam(ctx, query = {}) {
        exige(ctx);
        return fabApps().lireLogs2iam(ctx, query);
      },

      // --- Ligne de Service #2 : `lignes-n2` (`dev-fab-lignes-n2` / FLG) ---
      listerTransverses(ctx) {
        exige(ctx);
        return fabLignes().listerTransverses(ctx);
      },

      simulerLigne(ctx, code, body = {}) {
        exige(ctx);
        return fabLignes().simulerLigne(ctx, code, body);
      },

      appliquerLigne(ctx, code, body = {}) {
        exige(ctx);
        return fabLignes().appliquerLigne(ctx, code, body);
      },

      verifierConformite(ctx, body = {}) {
        exige(ctx);
        return fabLignes().verifierConformite(ctx, body);
      },

      // --- Ligne de Service #3 : `2iam-ids` (`dev-fab-2iam-ids` / FID) ---
      listerIds2iam(ctx, query = {}) {
        exige(ctx);
        return fabIds().listerIds(ctx, query);
      },

      genererId2iam(ctx, body = {}) {
        exige(ctx);
        return fabIds().genererId(ctx, body);
      },

      cataloguerIdsForge(ctx, body = {}) {
        exige(ctx);
        return fabIds().cataloguerForge(ctx, body);
      },

      synchroniserIdsJson(ctx, body = {}) {
        exige(ctx);
        return fabIds().synchroniserVersPoolJson(ctx, body);
      },

      changerStatutId2iam(ctx, idOuCode, body = {}) {
        exige(ctx);
        return fabIds().changerStatutId(ctx, idOuCode, body);
      },

      // --- Ligne de Service #4 : `maj-code-ids` (`dev-fab-maj-code-ids` / FMI) ---
      reinitialiserSequencesIds(ctx, body = {}) {
        exige(ctx);
        return fabMajIds().reinitialiserSequencesBase(ctx, body);
      },

      simulerMajCodeIds(ctx, body = {}) {
        exige(ctx);
        return fabMajIds().simulerMajCode(ctx, body);
      },

      appliquerMajCodeIds(ctx, body = {}) {
        exige(ctx);
        return fabMajIds().appliquerMajCode(ctx, body);
      },

      verifierCoherenceIds(ctx, body = {}) {
        exige(ctx);
        return fabMajIds().verifierCoherenceCode(ctx, body);
      },

      // --- Ligne de Service #5 : `chub-parametres` (`dev-fab-chub` / FCH) ---
      lireParametresChub(ctx, query = {}) {
        exige(ctx);
        return fabChub().lireParametresChub(ctx, query);
      },

      simulerParametresChub(ctx, body = {}) {
        exige(ctx);
        return fabChub().simulerParametresChub(ctx, body);
      },

      appliquerParametresChub(ctx, body = {}) {
        exige(ctx);
        return fabChub().appliquerParametresChub(ctx, body);
      },
    };
  },

  routes(socle) {
    const f = () => socle.modules.forge;
    return [
      ['GET', '/api/forge/vue', ({ ctx, query }) => f().vue(ctx, Object.fromEntries(query))],
      ['GET', '/api/forge/apps', ({ ctx }) => f().listerApplications(ctx)],
      ['POST', '/api/forge/apps/simuler', ({ ctx, body }) => f().simulerApplication(ctx, body)],
      ['POST', '/api/forge/apps', ({ ctx, body }) => f().creerApplication(ctx, body)],
      ['GET', '/api/forge/apps/:code', ({ ctx, params }) => f().detailApplication(ctx, params.code)],
      ['PUT', '/api/forge/apps/:code', ({ ctx, params, body }) => f().modifierApplication(ctx, params.code, body)],
      ['POST', '/api/forge/apps/:code/lignes/simuler', ({ ctx, params, body }) => f().simulerLigne(ctx, params.code, body)],
      ['POST', '/api/forge/apps/:code/lignes', ({ ctx, params, body }) => f().appliquerLigne(ctx, params.code, body)],
      ['GET', '/api/forge/transverses', ({ ctx }) => f().listerTransverses(ctx)],
      ['POST', '/api/forge/conformite/verifier', ({ ctx, body }) => f().verifierConformite(ctx, body)],
      ['GET', '/api/forge/manuel-2iam', ({ ctx, query }) => f().lireManuel2iam(ctx, Object.fromEntries(query))],
      ['GET', '/api/forge/logs-2iam', ({ ctx, query }) => f().lireLogs2iam(ctx, Object.fromEntries(query))],
      // Ligne de Service #3 (`dev-fab-2iam-ids` · Base 0 → Pool JSON 1)
      ['GET', '/api/forge/ids-2iam', ({ ctx, query }) => f().listerIds2iam(ctx, Object.fromEntries(query))],
      ['POST', '/api/forge/ids-2iam/generer', ({ ctx, body }) => f().genererId2iam(ctx, body)],
      ['POST', '/api/forge/ids-2iam/cataloguer-forge', ({ ctx, body }) => f().cataloguerIdsForge(ctx, body)],
      ['POST', '/api/forge/ids-2iam/synchroniser', ({ ctx, body }) => f().synchroniserIdsJson(ctx, body)],
      ['POST', '/api/forge/ids-2iam/:id/statut', ({ ctx, params, body }) => f().changerStatutId2iam(ctx, params.id, body)],
      // Ligne de Service #4 (`dev-fab-maj-code-ids` · Réinit séquences N3/N2, MAJ code depuis base & cohérence VCI)
      ['POST', '/api/forge/maj-code-ids/reinitialiser-sequences', ({ ctx, body }) => f().reinitialiserSequencesIds(ctx, body)],
      ['POST', '/api/forge/maj-code-ids/simuler', ({ ctx, body }) => f().simulerMajCodeIds(ctx, body)],
      ['POST', '/api/forge/maj-code-ids/appliquer', ({ ctx, body }) => f().appliquerMajCodeIds(ctx, body)],
      ['POST', '/api/forge/maj-code-ids/coherence', ({ ctx, body }) => f().verifierCoherenceIds(ctx, body)],
      // Ligne de Service #5 (`dev-fab-chub` · Console Paramètres CHUB & Multi-Instances)
      ['GET', '/api/forge/chub/parametres', ({ ctx, query }) => f().lireParametresChub(ctx, Object.fromEntries(query))],
      ['POST', '/api/forge/chub/parametres/simuler', ({ ctx, body }) => f().simulerParametresChub(ctx, body)],
      ['POST', '/api/forge/chub/parametres/appliquer', ({ ctx, body }) => f().appliquerParametresChub(ctx, body)],
    ];
  },
};
