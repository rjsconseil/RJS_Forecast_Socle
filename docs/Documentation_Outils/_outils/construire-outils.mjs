#!/usr/bin/env node
// Générateur PDF autonome du Référentiel des Outils RJS Forecast (`docs/Documentation_Outils/`).
// Strictement séparé de `docs/Documentation_Officielle/` et `docs/Documentation_Exploitation/`.
//
// Chaque outil spécialisé vit dans son propre dossier sous l'une des 3 familles :
//   - 1_Maintenance/<OUT-MNT-xx>/source/*.md  →  1_Maintenance/<OUT-MNT-xx>/*.pdf
//   - 2_MCO/<OUT-MCO-xx>/source/*.md          →  2_MCO/<OUT-MCO-xx>/*.pdf
//   - 3_Supervision/<OUT-SUP-xx>/source/*.md  →  3_Supervision/<OUT-SUP-xx>/*.pdf
//
// Usage :
//   node docs/Documentation_Outils/_outils/construire-outils.mjs              compile tous les PDF + manifeste-outils.json
//   node docs/Documentation_Outils/_outils/construire-outils.mjs MNT-01       filtre un document
//   node docs/Documentation_Outils/_outils/construire-outils.mjs --verifier   vérifie SHA-256 sources ↔ PDF (< 50 ms)
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { couvertureSvg, SCHEMAS_OUTILS } from './schemas-outils-svg.mjs';

const OUTILS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DOC_OUTILS_ROOT = path.resolve(OUTILS_DIR, '..');
const REPO_ROOT = path.resolve(DOC_OUTILS_ROOT, '..', '..');
const MANIFESTE_PATH = path.join(DOC_OUTILS_ROOT, 'manifeste-outils.json');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const POLICES_BASE = pathToFileURL(path.join(REPO_ROOT, 'web/node_modules')).href;

const police = (famille, fichier, graisse, style = 'normal') => {
  // Sans ses polices, Chrome en prend d'autres sans le dire : la fabrique s'arrête plutôt que de changer l'allure du document.
  if (!existsSync(path.join(REPO_ROOT, 'web/node_modules', fichier))) throw new Error(`Police introuvable : web/node_modules/${fichier}. Lancer « npm ci » dans web/, puis reconstruire.`);
  return `@font-face{font-family:'${famille}';font-style:${style};font-weight:${graisse};src:url('${POLICES_BASE}/${fichier}') format('woff2');}`;
};

const POLICES_CSS = [
  police('Newsreader', '@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2', '200 800'),
  police('Newsreader', '@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2', '200 800', 'italic'),
  ...[400, 500, 600, 700].map((g) => police('Inter', `@fontsource/inter/files/inter-latin-${g}-normal.woff2`, g)),
  ...[400, 500, 600].map((g) => police('IBM Plex Mono', `@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-${g}-normal.woff2`, g)),
].join('\n');

export const FAMILLES_OUTILS = [
  {
    id: 'maintenance',
    ordre: 1,
    dossier: '1_Maintenance',
    libelle: 'Maintenance & Déploiement',
    description: 'Installation multi-environnements, configuration déclarative YAML, distribution d’applications N3 (.rjs-app.tgz) et administration PostgreSQL / moteurs.',
    accent: '#0f766e',
  },
  {
    id: 'mco',
    ordre: 2,
    dossier: '2_MCO',
    libelle: 'Maintien en Condition Opérationnelle (MCO)',
    description: 'Travaux de nuit vérifiés, sauvegardes 3-2-1, rituels, rotations de secrets, 12 runbooks incidents I-01..I-12, ordonnanceur MCO, tickets et base de connaissance.',
    accent: '#b45309',
  },
  {
    id: 'supervision',
    ordre: 3,
    dossier: '3_Supervision',
    libelle: 'Supervision, Disponibilité & Performances',
    description: 'Métriques Prometheus & MCO (29 séries), 12 règles d’alerte, 5 sondes synthétiques & SLO/Error Budget SQL, baselines PG 17, santé SQL et capacité T1–T4.',
    accent: '#0369a1',
  },
];

export const DOCUMENTS_OUTILS = [
  {
    cle: '00_CATALOGUE-GENERAL-OUTILS-FORECAST',
    famille: 'catalogue',
    source: 'source/00_CATALOGUE-GENERAL-OUTILS-FORECAST.md',
    pdf: '00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf',
    reference: 'RJSF-OT-00',
    genre: 'Catalogue Maître & Bilan V2 · Outils Forecast',
    titre: 'Catalogue Général des Outils',
    sousTitre: 'Inventaire complet v2.0 des 9 outils spécialisés en 3 familles (Maintenance, MCO, Supervision), bilan de refonte MPV (PR #355 + Vague 2, 437 demandes CHUB) et alignement du corpus Documentation_Exploitation.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/programme/portail',
    moteur: 'exploitation',
    schemaPg: 'Program + Operations',
    chubPrefix: 'CHUB.PRG.OUTILS.*',
    statut: 'operationnel',
    couleurs: { a: '#0f172a', fonce: '#020617', fond: '#f1f5f9', trait: '#cbd5e1', accent: '#38bdf8' },
    piliers: [
      { tag: 'CLASSEMENT 1', titre: 'Maintenance v2.0', details: ['OUT-MNT-01 Diff/CLI', 'OUT-MNT-02 Matrice', 'OUT-MNT-03 Topol.'] },
      { tag: 'CLASSEMENT 2', titre: 'MCO v2.0', details: ['OUT-MCO-01 Cal/Sec.', 'OUT-MCO-02 MD/KB', 'OUT-MCO-03 Ord/KB'] },
      { tag: 'CLASSEMENT 3', titre: 'Supervision v2.0', details: ['OUT-SUP-01 Escal.', 'OUT-SUP-02 Uptime30', 'OUT-SUP-03 10 Bancs'] },
      { tag: 'LIVRÉ V2', titre: 'Cadre 1 MPV', details: ['59 CHUB.PRG.*', '58 CHUB.EXP.*', '437 CHUB total'] },
    ],
  },
  {
    cle: '00_PROMPT-EVOLUTION-V2-PROGRAMME-ET-OUTILS',
    famille: 'programme_v2',
    source: 'source/00_PROMPT-EVOLUTION-V2-PROGRAMME-ET-OUTILS.md',
    pdf: '00_PROMPT-EVOLUTION-V2-PROGRAMME-ET-OUTILS.pdf',
    reference: 'RJSF-V2-PROMPT',
    genre: 'Spécification & Prompt Multi-Threads V2',
    titre: 'Évolution V2 · Programme & Outils',
    sousTitre: 'Cahier des charges complet et plan d’exécution en threads parallèles : refonte de Pilotage Programme en vrai outil de gestion de projet au design Mon projet de vie + mise à niveau V2 des 9 outils spécialisés.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/programme',
    moteur: 'exploitation',
    schemaPg: 'Program + Operations',
    chubPrefix: 'CHUB.PRG.* / CHUB.EXP.*',
    statut: 'operationnel',
    couleurs: { a: '#4338ca', fonce: '#1e1b4b', fond: '#eef2ff', trait: '#c7d2fe', accent: '#a5b4fc' },
    piliers: [
      { tag: 'VAGUE 0 · T0', titre: 'Cadre 1 MPV', details: ['data-interface-frame', '5 modules rail droit', 'Manifeste Outils'] },
      { tag: 'VAGUE 1 · T1', titre: 'Programme V2', details: ['Kanban + Gantt SQL', 'Fiche Projet + Risq.', 'Portail 3 Familles'] },
      { tag: 'VAGUE 2 · //', titre: '3 Threads T2', details: ['T2A Maintenance V2', 'T2B MCO V2', 'T2C Supervision V2'] },
      { tag: 'VAGUE 3 · //', titre: 'Recette & Docs', details: ['T3A E2E + Mac Live', 'T3B Docs v2.0 PDF', '0 régression CI'] },
    ],
  },

  // ── CLASSEMENT 1 : 1_Maintenance/ ──
  {
    cle: 'OUT-MNT-01',
    famille: 'maintenance',
    dossierOutil: '1_Maintenance/OUT-MNT-01_Installation-Deploiement-et-Configuration',
    source: '1_Maintenance/OUT-MNT-01_Installation-Deploiement-et-Configuration/source/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration.md',
    pdf: '1_Maintenance/OUT-MNT-01_Installation-Deploiement-et-Configuration/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf',
    reference: 'OUT-MNT-01',
    genre: 'Outil de Maintenance · Spécification v2.0',
    titre: 'Installation, Déploiement & Config',
    sousTitre: 'Spécification v2.0 MPV : Parc & Fiche Instance unifié (/exploitation), Diff YAML LCS ligne à ligne, Assistant CLI M1–M6, réception 1-clic brouillon OUT-SUP-03 et chaîne INST-01..05.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/installation',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.CORE.*, CHUB.EXP.INSTALL.*',
    statut: 'operationnel',
    couleurs: { a: '#0f766e', fonce: '#06332f', fond: '#e9f7f4', trait: '#9fd3ca', accent: '#5eead4' },
    piliers: [
      { tag: 'MPV V2', titre: 'Fiche & Diff LCS', details: ['Phases MPV 01/02', 'Tiroir Fiche Instance', 'Diff YAML .exp-diff'] },
      { tag: 'MANIFESTE', titre: 'YAML Zero-Touch', details: ['JSON Schema validé', '0 secret en clair', 'Import OUT-SUP-03'] },
      { tag: 'INFRA', titre: 'Assistant M1–M6', details: ['setup-instance CLI', 'Ansible 6 rôles', 'OpenTofu + Helm'] },
      { tag: 'QUALITÉ', titre: '12 CHUB & Matrix', details: ['PROC_EXP_C_synthese', '5/5 étapes CI', 'E2E Chromium OK'] },
    ],
  },
  {
    cle: 'OUT-MNT-02',
    famille: 'maintenance',
    dossierOutil: '1_Maintenance/OUT-MNT-02_Catalogue-et-Distribution-Applications-N3',
    source: '1_Maintenance/OUT-MNT-02_Catalogue-et-Distribution-Applications-N3/source/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3.md',
    pdf: '1_Maintenance/OUT-MNT-02_Catalogue-et-Distribution-Applications-N3/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf',
    reference: 'OUT-MNT-02',
    genre: 'Outil de Maintenance · Spécification v2.0',
    titre: 'Catalogue & Distribution N3',
    sousTitre: 'Spécification v2.0 MPV : Matrice croisée Instances × Apps N3 en Phase 01, import guidé manifeste-app.json, simulateur désinstallation 2 temps (RESTRICT 2BP01) et CLI .rjs-app.tgz.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/catalogue-n3',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.DISTRIB.*',
    statut: 'operationnel',
    couleurs: { a: '#0d9488', fonce: '#11423e', fond: '#ecfdf5', trait: '#99f6e4', accent: '#5eead4' },
    piliers: [
      { tag: 'MPV V2', titre: 'Matrice Flotte 01', details: ['Instances × Apps N3', 'Import manifeste', 'Simu 2 temps 1-clic'] },
      { tag: 'MOTEUR SQL', titre: '2 PROC_EXP_D_*', details: ['Collisions SQL/CHUB', 'Prérequis SemVer', '8 demandes DISTRIB'] },
      { tag: 'CLI N3', titre: 'Cycle 2 temps', details: ['app:empaqueter .tgz', 'app:installer --dry', 'Purge RESTRICT 2BP01'] },
      { tag: 'PREUVE', titre: 'Boîte noire B/C', details: ['5 apps recensées', 'Refus app vitale', '7/7 tests PG 17'] },
    ],
  },
  {
    cle: 'OUT-MNT-03',
    famille: 'maintenance',
    dossierOutil: '1_Maintenance/OUT-MNT-03_Administration-Base-Moteurs-et-Socle',
    source: '1_Maintenance/OUT-MNT-03_Administration-Base-Moteurs-et-Socle/source/OUT-MNT-03_Specification-Administration-Base-et-Moteurs.md',
    pdf: '1_Maintenance/OUT-MNT-03_Administration-Base-Moteurs-et-Socle/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf',
    reference: 'OUT-MNT-03',
    genre: 'Outil de Maintenance · Spécification v2.0',
    titre: 'Administration Base & Moteurs',
    sousTitre: 'Spécification v2.0 MPV : Topologie live 4 schémas PG 17 (CHUB.EXP.CORE.TOPOLOGIE.LIRE), détection SBOM CycloneDX 1.5, chaîne base:*, moteurs autonomes M_/F_ et passerelles /admin & /reglages.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/admin',
    moteur: 'principal + exploitation',
    schemaPg: 'public + Financement + Program + Operations',
    chubPrefix: 'CHUB.ADMIN.*, CHUB.REGLAGES.*, CHUB.EXP.CORE.TOPOLOGIE.LIRE',
    statut: 'operationnel',
    couleurs: { a: '#115e59', fonce: '#042f2e', fond: '#f0fdfa', trait: '#99f6e4', accent: '#2dd4bf' },
    piliers: [
      { tag: 'TOPOLOGIE V2', titre: '4 Schémas Live', details: ['TOPOLOGIE.LIRE', 'Santé 2 moteurs', 'Détection SBOM 1.5'] },
      { tag: 'PG 17 CLI', titre: '8 commandes base:*', details: ['installer / maj', 'sauvegarder / eprouv.', 'verifier / preparer'] },
      { tag: 'MOTEURS', titre: 'Autonomie M_ / F_', details: ['moteurs:empaqueter', '0 mutualisation M/F', '437 CHUB vérifiés'] },
      { tag: 'UI SOCLE', titre: 'Passerelles MPV', details: ['/admin & /reglages', 'Bloc /exploitation', '/programme/portail'] },
    ],
  },

  // ── CLASSEMENT 2 : 2_MCO/ ──
  {
    cle: 'OUT-MCO-01',
    famille: 'mco',
    dossierOutil: '2_MCO/OUT-MCO-01_Nuits-Sauvegardes-321-Rituels-et-Secrets',
    source: '2_MCO/OUT-MCO-01_Nuits-Sauvegardes-321-Rituels-et-Secrets/source/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels.md',
    pdf: '2_MCO/OUT-MCO-01_Nuits-Sauvegardes-321-Rituels-et-Secrets/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf',
    reference: 'OUT-MCO-01',
    genre: 'Outil de MCO · Spécification v2.0',
    titre: 'Nuits, Sauvegardes 3-2-1 & Rituels',
    sousTitre: 'Spécification v2.0 MPV : Pilotage MCO (/exploitation/mco), bascule Liste/Calendrier MCO, clôture fenêtre double-secret 14 j (SECRETS.CLORE_ROTATION), escalade ?runbook=I-11 et preuve SQL 3-2-1.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/mco',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.MCO.*',
    statut: 'operationnel',
    couleurs: { a: '#b45309', fonce: '#451a03', fond: '#fef6e7', trait: '#f3cfa0', accent: '#fcd34d' },
    piliers: [
      { tag: 'MPV V2', titre: 'Calendrier MCO', details: ['Phases 01/02 cycles', 'Liste / Calendrier', 'Bandeau nuit/3-2-1'] },
      { tag: 'SECRETS V2', titre: 'Clôture 14 jours', details: ['CLORE_ROTATION', '0 secret en clair', 'Échéances intégrées'] },
      { tag: 'PROCÉDURE', titre: 'PROC_EXP_M_etat', details: ['RPO effectif SQL', 'Conformité 3-2-1', '9 demandes MCO.*'] },
      { tag: 'ESCALADE', titre: 'Ponts EXP ↔ PRG', details: ['1-clic ?runbook=I-11', '/programme/exploit.', '/programme/tickets'] },
    ],
  },
  {
    cle: 'OUT-MCO-02',
    famille: 'mco',
    dossierOutil: '2_MCO/OUT-MCO-02_Incidents-Runbooks-I01-I12-et-PostMortems',
    source: '2_MCO/OUT-MCO-02_Incidents-Runbooks-I01-I12-et-PostMortems/source/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay.md',
    pdf: '2_MCO/OUT-MCO-02_Incidents-Runbooks-I01-I12-et-PostMortems/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf',
    reference: 'OUT-MCO-02',
    genre: 'Outil de MCO · Spécification v2.0',
    titre: 'Incidents, 12 Runbooks & Game Day',
    sousTitre: 'Spécification v2.0 MPV : Centre incidents (/exploitation/incidents), query ?runbook=I-xx, post-mortem rjs-suite-markdown-view + téléch. .md et passerelles 1-clic CAPITALISER_KB & PREUVE_PROGRAMME.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/incidents',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.INCIDENTS.*',
    statut: 'operationnel',
    couleurs: { a: '#c2410c', fonce: '#431407', fond: '#fff7ed', trait: '#fdba74', accent: '#fb923c' },
    piliers: [
      { tag: 'RUNBOOKS V2', titre: '?runbook=I-xx', details: ['12 fiches I-01..12', 'Ouverture directe', 'Arbre triage < 2 min'] },
      { tag: 'WORKFLOW', titre: 'SQLSTATE 23514', details: ['M_transitions PG17', '8 demandes INCID.', 'MTTR & Couverture %'] },
      { tag: 'POST-MORTEM', titre: 'Markdown & .md', details: ['suite-markdown-view', 'Téléch. direct .md', 'Blocs copiables'] },
      { tag: 'PONTS V2', titre: 'EXP ↔ PRG 1-clic', details: ['CAPITALISER_KB', 'PREUVE_PROGRAMME', 'Livrable RJSF-ME-02'] },
    ],
  },
  {
    cle: 'OUT-MCO-03',
    famille: 'mco',
    dossierOutil: '2_MCO/OUT-MCO-03_Ordonnanceur-Tickets-et-Base-de-Connaissance',
    source: '2_MCO/OUT-MCO-03_Ordonnanceur-Tickets-et-Base-de-Connaissance/source/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB.md',
    pdf: '2_MCO/OUT-MCO-03_Ordonnanceur-Tickets-et-Base-de-Connaissance/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf',
    reference: 'OUT-MCO-03',
    genre: 'Outil de MCO · Spécification v2.0',
    titre: 'Ordonnanceur, Tickets & KB',
    sousTitre: 'Spécification v2.0 MPV : Ordonnanceur MCO Liste/Calendrier + Pause/Reprise (MCO.TACHES.MODIFIER), Tickets/MTTR, Base KB riche rjs-suite-markdown-view + édition inline et ponts EXP ↔ PRG.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/programme/exploitation',
    moteur: 'exploitation',
    schemaPg: 'Program + Operations',
    chubPrefix: 'CHUB.PRG.{MCO,TICKETS,KB,SUPERVISION}.*',
    statut: 'operationnel',
    couleurs: { a: '#92400e', fonce: '#3b1606', fond: '#fef3c7', trait: '#fcd34d', accent: '#fbbf24' },
    piliers: [
      { tag: 'ORDONN. V2', titre: 'Calendrier & Pause', details: ['9 tâches MCO-01..09', 'TACHES.MODIFIER', 'execFile whitelist'] },
      { tag: 'TICKETS', titre: 'Cycle complet', details: ['Ticket P1 auto fail', 'Chronologie tev_*', '18 demandes CHUB'] },
      { tag: 'BASE KB V2', titre: 'Markdown & Inline', details: ['suite-markdown-view', 'Édition inline KB', 'Export JSON KB 1.0'] },
      { tag: 'MPV CYCLES', titre: 'Ponts EXP ↔ PRG', details: ['Habillage cycles', 'Lien /exploitation', 'PROC_PRG_expl_stats'] },
    ],
  },

  // ── CLASSEMENT 3 : 3_Supervision/ ──
  {
    cle: 'OUT-SUP-01',
    famille: 'supervision',
    dossierOutil: '3_Supervision/OUT-SUP-01_Supervision-Metriques-Alertes-et-Pile-OBS',
    source: '3_Supervision/OUT-SUP-01_Supervision-Metriques-Alertes-et-Pile-OBS/source/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS.md',
    pdf: '3_Supervision/OUT-SUP-01_Supervision-Metriques-Alertes-et-Pile-OBS/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf',
    reference: 'OUT-SUP-01',
    genre: 'Outil de Supervision · Spécification v2.0',
    titre: 'Supervision, Alertes & Pile OBS',
    sousTitre: 'Spécification v2.0 MPV : Console (/exploitation/supervision), escalade 1-clic alerte→incident (ALERTES.ESCALADER) & ?runbook=I-xx, sparklines seuils Warn/Crit (20/50/100) et 4 liens Grafana OBS-01.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/supervision',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.SUPERVISION.*',
    statut: 'operationnel',
    couleurs: { a: '#0369a1', fonce: '#0c2d48', fond: '#eff8ff', trait: '#bae6fd', accent: '#7dd3fc' },
    piliers: [
      { tag: 'ESCALADE V2', titre: 'Alerte → Incident', details: ['ALERTES.ESCALADER', '1-clic ?runbook=I-xx', 'Acquittement auto'] },
      { tag: 'SPARKLINES', titre: 'Seuils Warn/Crit', details: ['20 / 50 / 100 snaps', 'Aperçu seuils live', '8 demandes CHUB'] },
      { tag: '29 MÉTRIQUES', titre: 'OBS-02 & OBS-03', details: ['24 séries /metrics', 'rjs-mco-exporter', '12 alertes SQL'] },
      { tag: 'PILE OBS', titre: '4 Liens Grafana', details: ['deploy/monitoring', 'Alertmanager YAML', 'Loki + Alloy OBS-05'] },
    ],
  },
  {
    cle: 'OUT-SUP-02',
    famille: 'supervision',
    dossierOutil: '3_Supervision/OUT-SUP-02_Disponibilite-Sondes-Synthetiques-et-SLO',
    source: '3_Supervision/OUT-SUP-02_Disponibilite-Sondes-Synthetiques-et-SLO/source/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO.md',
    pdf: '3_Supervision/OUT-SUP-02_Disponibilite-Sondes-Synthetiques-et-SLO/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf',
    reference: 'OUT-SUP-02',
    genre: 'Outil de Supervision · Spécification v2.0',
    titre: 'Disponibilité, 5 Sondes & SLO',
    sousTitre: 'Spécification v2.0 MPV : Suivi SLA/SLO (/exploitation/disponibilite), barre 30 j SVG rjs-suite-uptime-bar, comparatif parc multi-instances (SLO.PARC) et pastille Politique Error Budget.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/disponibilite',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.SUPERVISION.{SONDES,SLO}.*',
    statut: 'operationnel',
    couleurs: { a: '#0284c7', fonce: '#082f49', fond: '#f0f9ff', trait: '#7dd3fc', accent: '#38bdf8' },
    piliers: [
      { tag: 'UPTIME V2', titre: 'Barre 30 j SVG', details: ['suite-uptime-bar', 'SLO.PARC multi-inst.', '5 demandes CHUB'] },
      { tag: 'ERROR BUDGET', titre: 'Politique Gel MEP', details: ['Normal > 25 %', 'Vigilance 0–25 %', 'Gel < 0 % → Projets'] },
      { tag: '5 SONDES', titre: 'OBS-04 Synthétique', details: ['/healthz · /api/health', 'CHUB.SESSION.ETAT', '404 hors-CHUB · CSP'] },
      { tag: 'CALCUL SQL', titre: 'PROC_EXP_S_slo', details: ['Fenêtres 1j/7j/30j/90j', 'Dispo 99,90 % (9990)', '2 Jauges SVG live'] },
    ],
  },
  {
    cle: 'OUT-SUP-03',
    famille: 'supervision',
    dossierOutil: '3_Supervision/OUT-SUP-03_Performances-Baselines-PG17-et-Capacite',
    source: '3_Supervision/OUT-SUP-03_Performances-Baselines-PG17-et-Capacite/source/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite.md',
    pdf: '3_Supervision/OUT-SUP-03_Performances-Baselines-PG17-et-Capacite/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf',
    reference: 'OUT-SUP-03',
    genre: 'Outil de Supervision · Spécification v2.0',
    titre: 'Performances PG 17 & Capacité',
    sousTitre: 'Spécification v2.0 MPV : Cockpit performances (/exploitation/performances), comparateur 10 bancs SVG, copie JSON, remédiation MVCC 1-clic et transfert T1–T4 → brouillon YAML vers OUT-MNT-01.',
    version: '2.0',
    date: '27 décembre 2026',
    routeApp: '/exploitation/performances',
    moteur: 'exploitation',
    schemaPg: 'Operations',
    chubPrefix: 'CHUB.EXP.PERF.*',
    statut: 'operationnel',
    couleurs: { a: '#1d4ed8', fonce: '#172554', fond: '#eff6ff', trait: '#bfdbfe', accent: '#93c5fd' },
    piliers: [
      { tag: 'BANCS V2', titre: 'Comparateur 10×', details: ['Courbe SVG vs réf.', 'Copie JSON bancs', '5 baselines PG 17'] },
      { tag: 'SANTÉ PG17', titre: 'MVCC 1-clic', details: ['Cache Hit % (jauge)', 'base:nettoyer MCO', 'Lien ?runbook=I-09'] },
      { tag: 'CAPACITÉ V2', titre: 'T1–T4 → YAML', details: ['FUNC_EXP_P_dim.', 'Brouillon YAML', 'Envoi OUT-MNT-01'] },
      { tag: 'TRACE', titre: 'x-request-id', details: ['app=rjs:<reqId>', 'pg_stat_activity', '7 demandes PERF.*'] },
    ],
  },
];

const INSECABLE = '\u00a0';
const FINE = '\u202f';
const echapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ancre = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cssStr = (t) => `"${String(t).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

function typographie(t) {
  return t
    .replace(/'/g, '’')
    .replace(/« /g, `«${INSECABLE}`).replace(/ »/g, `${INSECABLE}»`)
    .replace(/ ([;!?])/g, `${FINE}$1`)
    .replace(/ :/g, `${INSECABLE}:`)
    .replace(/(\d) (\d{3})(?!\d)/g, `$1${FINE}$2`)
    .replace(/(\d) (%|€|ms|s|min|h|j|jours|Mo|Ko|Go)\b/g, `$1${INSECABLE}$2`);
}

function familleCode(nom) {
  if (/^"?[Mm]_/.test(nom)) return 'm';
  if (/^"?[Ff]_/.test(nom)) return 'f';
  if (/^"?(REG|SY)_/.test(nom)) return 'p';
  if (/^"?EXP_|CHUB\.EXP/.test(nom)) return 'exp';
  if (/^"?PRG_|CHUB\.PRG/.test(nom)) return 'prg';
  return 'x';
}

function coupuresCode(nom) {
  return [...String(nom)].map((c, i, all) =>
    echapper(c) + (/[_./:=-]/.test(c) && i >= 3 && all.length - i > 3 ? '<wbr>' : ''),
  ).join('');
}

function enLigneSansLiens(t) {
  const gardes = [];
  const garder = (html) => `\u0001${gardes.push(html) - 1}\u0002`;
  let s = String(t).replace(/`([^`]+)`/g, (_, c) => garder(`<code class="c-${familleCode(c)}">${coupuresCode(c)}</code>`));
  s = typographie(echapper(s))
    .replace(/\*\*((?:(?!\*\*).)+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => gardes[Number(i)]);
}

function enLigne(t) {
  const gardes = [];
  const garder = (html) => `\u0001${gardes.push(html) - 1}\u0002`;
  let s = String(t)
    .replace(/<br\s*\/?>/gi, () => garder('<br>'))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      const cleanLabel = enLigneSansLiens(label);
      return garder(/^https?:/.test(url) ? `<a href="${echapper(url)}">${cleanLabel}</a>` : `<span>${cleanLabel}</span>`);
    })
    .replace(/`([^`]+)`/g, (_, c) => garder(`<code class="c-${familleCode(c)}">${coupuresCode(c)}</code>`));
  s = typographie(echapper(s))
    .replace(/\*\*((?:(?!\*\*).)+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => gardes[Number(i)]);
}

function parseMarkdown(doc, brut) {
  const lignes = brut.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  while (i < lignes.length && !lignes[i].trim()) i += 1;
  if (lignes[i]?.startsWith('# ')) i += 1;
  while (i < lignes.length && !lignes[i].trim()) i += 1;

  const ficheLignes = [];
  if (lignes[i]?.startsWith('|') && lignes[i + 1]?.startsWith('|')) {
    const rawTable = [];
    while (i < lignes.length && lignes[i].startsWith('|')) rawTable.push(lignes[i++]);
    const splitRow = (r) => r.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
    for (const r of rawTable.slice(2)) {
      const cells = splitRow(r);
      if (cells.length >= 2) ficheLignes.push([cells[0].replace(/^\*\*|\*\*$/g, ''), cells[1]]);
    }
  }
  while (i < lignes.length && (!lignes[i].trim() || /^---+$/.test(lignes[i].trim()))) i += 1;

  const sections = [];
  const idsVus = new Map();
  let schemaIndex = 0;
  let figureNum = 0;
  const out = [];

  const uniqueId = (base) => {
    const n = (idsVus.get(base) ?? 0) + 1;
    idsVus.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };

  const estBlocSpecial = (l) =>
    l === undefined || !l.trim() || /^(#{2,4} |---+$|\||```|> |[-*] |\d+\. )/.test(l);

  while (i < lignes.length) {
    const l = lignes[i];
    if (!l.trim()) { i += 1; continue; }
    if (/^---+$/.test(l.trim())) { out.push('<hr>'); i += 1; continue; }

    let m;
    if ((m = /^(#{2,4}) (.+)$/.exec(l))) {
      const niveau = m[1].length;
      const texte = m[2].trim();
      const id = uniqueId(`sec-${ancre(texte)}`);
      if (niveau <= 3) sections.push({ niveau, texte, id });
      out.push(`<h${niveau} id="${id}">${enLigne(texte)}</h${niveau}>`);
      i += 1;
    } else if (l.startsWith('```')) {
      const langue = l.slice(3).trim().toLowerCase();
      const corps = [];
      i += 1;
      while (i < lignes.length && !lignes[i].startsWith('```')) corps.push(lignes[i++]);
      i += 1;
      if (langue === 'mermaid') {
        const schema = (SCHEMAS_OUTILS[doc.cle] ?? [])[schemaIndex++];
        if (schema) {
          figureNum += 1;
          out.push(`<figure class="schema">${schema.svg()}<figcaption><b>Figure ${figureNum}.</b> <strong>${enLigne(schema.titre)}</strong> ${enLigne(schema.detail)}</figcaption></figure>`);
        } else {
          out.push(`<pre class="bloc">${echapper(corps.join('\n'))}</pre>`);
        }
      } else {
        const isLong = corps.length > 26;
        const badge = langue ? `<span class="code-tag">${echapper(langue)}</span>` : '';
        out.push(`<pre class="bloc${isLong ? ' long' : ''}">${badge}${echapper(corps.join('\n'))}</pre>`);
      }
    } else if (l.startsWith('|')) {
      const rangs = [];
      while (i < lignes.length && lignes[i].startsWith('|')) rangs.push(lignes[i++]);
      const cellules = (r) => r.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      const tete = cellules(rangs[0]);
      const sens = cellules(rangs[1] ?? '').map((c) => (/^-+:$/.test(c) ? 'fin' : /^:-+:$/.test(c) ? 'mil' : ''));
      const cls = tete.length >= 6 ? 'tres-dense' : tete.length >= 4 ? 'dense' : '';
      const shortFirst = /^(#|ID|N°)$/i.test(tete[0]);
      const shortSecond = /^(Gravité|Code|Méthode)$/i.test(tete[1] ?? '');
      const colClasses = tete.map((_, k) => [
        sens[k],
        k === 0 && shortFirst ? 'col-id' : '',
        k === 1 && shortSecond ? 'col-tag' : '',
      ].filter(Boolean).join(' '));
      const bodyRows = rangs.slice(2).map((r) => {
        const cs = cellules(r);
        return `<tr>${tete.map((_, k) => `<td${colClasses[k] ? ` class="${colClasses[k]}"` : ''}>${enLigne(cs[k] ?? '')}</td>`).join('')}</tr>`;
      }).join('');
      out.push(`<table class="${cls}"><thead><tr>${tete.map((c, k) => `<th${colClasses[k] ? ` class="${colClasses[k]}"` : ''}>${enLigne(c)}</th>`).join('')}</tr></thead><tbody>${bodyRows}</tbody></table>`);
    } else if (l.startsWith('> ')) {
      const cite = [];
      while (i < lignes.length && (lignes[i].startsWith('> ') || lignes[i].trim() === '>')) {
        cite.push(lignes[i].replace(/^>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote><p>${enLigne(cite.join(' '))}</p></blockquote>`);
    } else if (/^([-*]|\d+\.) /.test(l)) {
      const ord = /^\d+\. /.test(l);
      const items = [];
      while (i < lignes.length && (/^([-*]|\d+\.) /.test(lignes[i]) || /^ {2,}\S/.test(lignes[i]))) {
        const cur = lignes[i];
        if (/^([-*]|\d+\.) /.test(cur)) {
          items.push({ texte: cur.replace(/^([-*]|\d+\.) /, ''), sous: [] });
        } else if (/^ {2,}(?:[-*]|\d+\.) /.test(cur)) {
          items[items.length - 1].sous.push(cur.replace(/^ {2,}(?:[-*]|\d+\.) /, ''));
        } else {
          items[items.length - 1].texte += ' ' + cur.trim();
        }
        i += 1;
      }
      const tag = ord ? 'ol' : 'ul';
      const lis = items.map((it) => {
        const sub = it.sous.length ? `<ul>${it.sous.map((s) => `<li>${enLigne(s)}</li>`).join('')}</ul>` : '';
        return `<li>${enLigne(it.texte)}${sub}</li>`;
      }).join('');
      out.push(`<${tag}>${lis}</${tag}>`);
    } else {
      const p = [];
      while (!estBlocSpecial(lignes[i])) p.push(lignes[i++].trim());
      if (p.length) out.push(`<p>${enLigne(p.join(' '))}</p>`);
      else i += 1;
    }
  }
  return { ficheLignes, sections, corpsHtml: out.join('\n'), figures: figureNum };
}

function composerHtml(doc, parsed, pages = null) {
  const { a, fonce, fond, trait, accent } = doc.couleurs;
  const page = (id) => pages?.get(id) ?? '';
  const ficheRows = [
    ['Référence', `\`${doc.reference}\``],
    ['Version', `${doc.version} — Référentiel des Outils`],
    ['Date', doc.date],
    ['Source Markdown', `\`docs/Documentation_Outils/${doc.source}\``],
    ['PDF généré', `\`docs/Documentation_Outils/${doc.pdf}\``],
    ...parsed.ficheLignes.filter(([k]) => !/^(Référence|Code outil|Version|Date|Source|PDF)$/i.test(k)),
  ];
  const sommaireHtml = parsed.sections.map((s) =>
    `<a class="s-item s-h${s.niveau}" href="#${s.id}"><span>${enLigne(s.texte)}</span><b>${page(s.id)}</b></a>`,
  ).join('\n');

  const pageRules = `
    @page corps {
      @top-left { content: ${cssStr(`RJS Forecast · ${doc.genre}`)}; font: 500 7.8pt 'Inter', sans-serif; color: #5b6779; }
      @top-right { content: ${cssStr(`${doc.reference} · ${doc.titre}`)}; font: 400 7.8pt 'Inter', sans-serif; color: #5b6779; }
      @bottom-left { content: ${cssStr(`${doc.reference} · v${doc.version} · ${doc.date}`)}; font: 400 7.5pt 'Inter', sans-serif; color: #8a95a6; }
      @bottom-right { content: counter(page); font: 600 8.5pt 'Inter', sans-serif; color: ${a}; }
    }
  `;

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>${echapper(`${doc.reference} · ${doc.titre}`)}</title>
<style>
${POLICES_CSS}
${readFileSync(path.join(OUTILS_DIR, 'style-outils.css'), 'utf8')}
:root { --a: ${a}; --a-fonce: ${fonce}; --a-fond: ${fond}; --a-trait: ${trait}; }
${pageRules}
</style></head><body>
<section class="couverture">
  <div class="c-bande"></div>
  <div class="c-serie">RJS Forecast · Référentiel des Outils</div>
  <div class="c-numero">${echapper(doc.reference)}</div>
  <div class="c-genre">${echapper(typographie(doc.genre))}</div>
  <h1>${echapper(typographie(doc.titre))}</h1>
  <div class="c-sous">${enLigne(doc.sousTitre)}</div>
  <div class="c-dessin">${couvertureSvg({ code: doc.reference, piliers: doc.piliers, accent })}</div>
  <div class="c-pied"><span>Version ${echapper(doc.version)} · Source : ${echapper(doc.source)}</span><span>${echapper(doc.date)}</span></div>
</section>
<section class="liminaire">
  <div class="fiche-bloc">
    <h2>Fiche d’identité</h2>
    <table class="fiche-table"><tbody>${ficheRows.map(([k, v]) => `<tr><td>${enLigne(k)}</td><td>${enLigne(v)}</td></tr>`).join('')}</tbody></table>
  </div>
  <div class="sommaire-titre">Sommaire</div>
  <nav class="sommaire-liste">${sommaireHtml}</nav>
</section>
<main class="corps">${parsed.corpsHtml}</main>
</body></html>`;
}

function pagesDesAncres(pdfBuf) {
  const brut = pdfBuf.toString('latin1');
  const objets = new Map();
  for (const m of brut.matchAll(/(?:^|\n)(\d+) 0 obj\s([\s\S]*?)endobj/g)) objets.set(m[1], m[2]);
  const objet = (n) => objets.get(String(n)) ?? '';
  const catalogue = objet(/\/Root (\d+) 0 R/.exec(brut)?.[1]);
  const ordre = [];
  const parcourir = (n) => {
    const o = objet(n);
    if (/\/Type\s*\/Pages/.test(o)) {
      for (const k of /\/Kids\s*\[([\s\S]*?)\]/.exec(o)[1].matchAll(/(\d+) 0 R/g)) parcourir(k[1]);
    } else ordre.push(n);
  };
  parcourir(/\/Pages (\d+) 0 R/.exec(catalogue)[1]);
  const rang = new Map(ordre.map((n, idx) => [n, idx + 1]));
  const out = new Map();
  const dests = /\/Dests (\d+) 0 R/.exec(catalogue)?.[1];
  for (const m of objet(dests).matchAll(/\/([^\s/[\]()<>]+)\s*\[(\d+) 0 R/g)) {
    const id = m[1].replace(/#([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    out.set(id, rang.get(m[2]));
  }
  return { pages: out, total: ordre.length };
}

const CONTROLE_DEBORDE = () => {
  const defauts = [];
  for (const el of document.querySelectorAll('table, pre.bloc, figure.schema')) {
    if (el.scrollWidth > el.clientWidth + 3) {
      defauts.push(`${el.tagName.toLowerCase()} déborde (${el.scrollWidth}/${el.clientWidth}px) : ${el.textContent.trim().slice(0, 56)}`);
    }
  }
  if (/\bundefined\b/.test(document.body.innerText)) {
    defauts.push('Mot « undefined » détecté dans le rendu du document.');
  }
  return defauts;
};

function sha256Fichier(chemin) {
  return createHash('sha256').update(readFileSync(chemin)).digest('hex');
}

function empreinteOutils() {
  const h = createHash('sha256');
  for (const f of ['construire-outils.mjs', 'schemas-outils-svg.mjs', 'style-outils.css']) {
    h.update(f);
    h.update('\0');
    h.update(readFileSync(path.join(OUTILS_DIR, f)));
    h.update('\0');
  }
  return h.digest('hex');
}

function verifierSynchronisation() {
  if (!existsSync(MANIFESTE_PATH)) {
    console.error('✗ manifeste-outils.json absent : exécuter construire-outils.mjs.');
    process.exit(1);
  }
  const m = JSON.parse(readFileSync(MANIFESTE_PATH, 'utf8'));
  const anomalies = [];
  if (m.empreinteOutils !== empreinteOutils()) anomalies.push('Outils PDF modifiés sans reconstruction.');
  for (const doc of DOCUMENTS_OUTILS) {
    const entree = (m.documents ?? []).find((d) => d.cle === doc.cle);
    const srcPath = path.join(DOC_OUTILS_ROOT, doc.source);
    const pdfPath = path.join(DOC_OUTILS_ROOT, doc.pdf);
    if (!entree) { anomalies.push(`${doc.reference} absent du manifeste.`); continue; }
    if (!existsSync(pdfPath)) { anomalies.push(`${doc.pdf} manquant.`); continue; }
    if (sha256Fichier(srcPath) !== entree.empreinteSource) anomalies.push(`${doc.source} modifié sans reconstruction de ${doc.pdf}.`);
    if (sha256Fichier(pdfPath) !== entree.empreintePdf) anomalies.push(`${doc.pdf} désynchronisé du manifeste.`);
  }
  if (anomalies.length) {
    console.error('✗ Référentiel des outils désynchronisé :');
    for (const a of anomalies) console.error(`  - ${a}`);
    process.exit(1);
  }
  const resume = m.documents.map((d) => `${d.reference} (${d.pages} p.)`).join(', ');
  console.log(`✓ Référentiel des outils synchronisé (source/*.md ↔ *.pdf) : ${resume}.`);
}

if (process.argv.includes('--verifier')) {
  verifierSynchronisation();
  process.exit(0);
}

const filtre = process.argv.slice(2).find((a) => !a.startsWith('--'));
const cibles = filtre
  ? DOCUMENTS_OUTILS.filter((d) => d.cle.includes(filtre) || d.reference.includes(filtre) || d.famille.includes(filtre))
  : DOCUMENTS_OUTILS;
if (!cibles.length) {
  console.error(`Aucun document trouvé pour « ${filtre} ».`);
  process.exit(2);
}

const { chromium } = createRequire(path.join(REPO_ROOT, 'package.json'))('playwright-core');
const travail = mkdtempSync(path.join(tmpdir(), 'rjs-outils-pdf-'));
const navigateur = await chromium.launch({ executablePath: CHROME });
let totalDefauts = 0;

try {
  const onglet = await navigateur.newPage({ viewport: { width: 794, height: 1123 } });
  const ouvrir = async (html, nom) => {
    const f = path.join(travail, nom);
    writeFileSync(f, html, 'utf8');
    await onglet.goto(pathToFileURL(f).href);
    await onglet.evaluate(() => document.fonts.ready);
  };
  const imprimer = () => onglet.pdf({ preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });

  const manifestePrecedent = existsSync(MANIFESTE_PATH) ? JSON.parse(readFileSync(MANIFESTE_PATH, 'utf8')) : { documents: [] };
  const parCle = new Map((manifestePrecedent.documents ?? []).map((d) => [d.cle, d]));

  for (const doc of cibles) {
    const srcPath = path.join(DOC_OUTILS_ROOT, doc.source);
    const brut = readFileSync(srcPath, 'utf8');
    const parsed = parseMarkdown(doc, brut);

    const html1 = composerHtml(doc, parsed);
    await ouvrir(html1.replace('<body>', '<body style="width:170mm">'), `${doc.cle}-check.html`);
    const defauts = await onglet.evaluate(CONTROLE_DEBORDE);
    for (const d of defauts) console.error(`✖ [${doc.reference}] ${d}`);
    totalDefauts += defauts.length;

    await ouvrir(html1, `${doc.cle}-p1.html`);
    const p1 = pagesDesAncres(await imprimer());

    const html2 = composerHtml(doc, parsed, p1.pages);
    await ouvrir(html2, `${doc.cle}-p2.html`);
    const pdfBuf = await imprimer();
    const p2 = pagesDesAncres(pdfBuf);

    const outPath = path.join(DOC_OUTILS_ROOT, doc.pdf);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, pdfBuf);

    parCle.set(doc.cle, {
      cle: doc.cle,
      reference: doc.reference,
      famille: doc.famille,
      dossierOutil: doc.dossierOutil ?? null,
      titre: doc.titre,
      routeApp: doc.routeApp,
      moteur: doc.moteur,
      schemaPg: doc.schemaPg,
      chubPrefix: doc.chubPrefix,
      statut: doc.statut,
      source: doc.source,
      pdf: doc.pdf,
      version: doc.version,
      pages: p2.total,
      figures: parsed.figures,
      taillePdf: statSync(outPath).size,
      empreinteSource: sha256Fichier(srcPath),
      empreintePdf: sha256Fichier(outPath),
    });

    console.log(`✓ ${doc.pdf} : ${p2.total} pages, ${parsed.figures} figure(s), ${(pdfBuf.length / 1024).toFixed(0)} Ko, ${defauts.length} défaut(s).`);
  }

  const docsTries = DOCUMENTS_OUTILS.map((d) => parCle.get(d.cle)).filter(Boolean);
  const manifeste = {
    schema: 'rjs-documentation-outils-v2',
    versionPlateforme: '1.3.0',
    commitReference: '0a33e29e',
    empreinteOutils: empreinteOutils(),
    familles: FAMILLES_OUTILS,
    documents: docsTries,
  };
  writeFileSync(MANIFESTE_PATH, JSON.stringify(manifeste, null, 2) + '\n', 'utf8');
  if (totalDefauts > 0) process.exitCode = 1;
} finally {
  await navigateur.close();
  rmSync(travail, { recursive: true, force: true });
}
