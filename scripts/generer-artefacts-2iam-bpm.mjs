#!/usr/bin/env node
// Générateur maître des artefacts 2IAM & Clés Pivot de l'application BPM (« Mon projet de vie » · Jambe 1) :
//   1. api/data/2iam/bpm.catalogue-2iam.json (115 séquences 1..115, Σ = 6 670, 18 écrans, contrats CHUB exacts & PF-J1A-*) ;
//   2. api/data/2iam/mon-projet-de-vie.manuel-2iam.json (Manuel JSON vivant validé par validerManuel2iam, servi en RAM < 1 ms) ;
//   3. api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json (Pool JSON IDs 2IAM BPM avec lignes réelles du code source) ;
//   4. docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md ;
//   5. docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/MANUEL-BPM-IA-FIRST-3D.md (indexé 3D par 2M8) ;
//   6. docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/00_INDEX_BPM_ET_LIENS_3D.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireId2iam, analyserId2iam } from '../shared/produit/2iam-codec.mjs';
import { validerManuel2iam } from '../shared/produit/forge-contrats.mjs';
import { CONTRATS_CHUB_BPM } from './donnees-contrats-chub-bpm.mjs';
import DEMANDES_BPM from '../api/src/modules/mon-projet-de-vie/demandes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MD_J1_DEMO = path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02_Applications_N3_Jambe_1_Demo.md');
const OUT_CATALOGUE = path.join(ROOT, 'api/data/2iam/bpm.catalogue-2iam.json');
const OUT_MANUEL = path.join(ROOT, 'api/data/2iam/mon-projet-de-vie.manuel-2iam.json');
const OUT_POOL = path.join(ROOT, 'api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json');
const OUT_MD_BPM = path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md');
const OUT_DIR_BPM = path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie');
const OUT_MD_3D = path.join(OUT_DIR_BPM, 'MANUEL-BPM-IA-FIRST-3D.md');
const OUT_INDEX_3D = path.join(OUT_DIR_BPM, '00_INDEX_BPM_ET_LIENS_3D.md');
const OUT_CH06_PDF = path.join(ROOT, 'docs/Documentation_Officielle/99_Sources/rjsf-bpm-01/06-contrats-chub-et-reconciliation-3d.md');

// ────────────────────────── 1. Lecture des Clés Pivots exactes PF-J1A-* depuis 02_Applications_N3_Jambe_1_Demo.md ──────────────────────────

function chargerPivotsBpmDepuisMd() {
  const txt = readFileSync(MD_J1_DEMO, 'utf8');
  const parFichier = new Map();
  const parObjet = new Map();
  const lignesBpm = [];

  for (const line of txt.split('\n')) {
    const m = line.match(/^\|\s*`(PF-J1A-\d{4})`\s*\|\s*`([^`]+)`\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*`([^`]+)`\s*\|\s*(.*)\s*\|$/);
    if (!m) continue;
    const [, pivot, nom, nature, portee, fichier, role] = m;
    if (!fichier.includes('mon-projet-de-vie') && !fichier.includes('14-projet-de-vie') && !fichier.includes('15-projets-finances')) continue;
    const row = { pivot, nom, nature: nature.trim(), portee: portee.trim(), fichier, role: role.trim() };
    lignesBpm.push(row);
    const arr = parFichier.get(fichier) ?? [];
    arr.push(row);
    parFichier.set(fichier, arr);
    parObjet.set(nom, row);
  }
  return { parFichier, parObjet, lignesBpm };
}

const { parFichier: PIVOTS_PAR_FICHIER, parObjet: PIVOTS_PAR_OBJET, lignesBpm: LIGNES_PIVOT_BPM } = chargerPivotsBpmDepuisMd();
const PIVOT_META = new Map(LIGNES_PIVOT_BPM.map((r) => [r.pivot, r]));
const DEMANDES_BPM_MAP = new Map(DEMANDES_BPM.map((d) => [d.demande, d]));

// Toutes les commandes CHUB réellement invoquées par chaque écran Angular (vérifiées par inspection des controllers/relais BPM + calendar N2).
const COMMANDES_CHUB_PAR_ECRAN = Object.freeze({
  'mpv-quotidien': [
    'CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE',
    'CHUB.PILOTAGE.METEO.LIRE', 'CHUB.PILOTAGE.CHIFFRE.LIRE', 'CHUB.ENTREE.CREER',
    'CHUB.MOUVEMENTS.LIGNE.DETAIL', 'CHUB.OPERATION.REGLER', 'CHUB.RECURRENCE.REGLER_ECHEANCE',
    'CHUB.PLAFONDS.APERCU.SIMULER',
  ],
  'mpv-previsions': [
    'CHUB.PILOTAGE.METEO.LIRE', 'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', 'CHUB.PILOTAGE.DIRECTIVES.LIRE',
  ],
  'mpv-budget': [
    'CHUB.BUDGET.TYPE.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE', 'CHUB.ENTREE.CREER',
    'CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.POSTES.CATALOGUE.LIRE',
    'CHUB.RECURRENCE.MODIFIER', 'CHUB.RECURRENCE.REGLER_ECHEANCE', 'CHUB.RECURRENCE.ANNULER',
  ],
  'mpv-patrimoine': [
    'CHUB.PATRIMOINE.DETAIL.LIRE', 'CHUB.PATRIMOINE.ACTIFS.LISTER', 'CHUB.PATRIMOINE.ACTIFS.LIRE',
    'CHUB.PATRIMOINE.ACTIFS.CREER', 'CHUB.PATRIMOINE.ACTIFS.MODIFIER', 'CHUB.PATRIMOINE.ACTIFS.REEVALUER',
    'CHUB.PATRIMOINE.ACTIFS.CEDER', 'CHUB.CLOTURES.LISTER', 'CHUB.PILOTAGE.GESTION_VIE.LIRE',
  ],
  'mpv-objectifs-dates': [
    'CHUB.OBJECTIFS.LISTER', 'CHUB.OBJECTIFS.CREER', 'CHUB.OBJECTIFS.MODIFIER', 'CHUB.OBJECTIFS.SUPPRIMER',
    'CHUB.PROJECTION.CALCULER', 'CHUB.DEMARRAGE.PROFIL.LIRE', 'CHUB.PILOTAGE.SYNTHESE.LIRE',
  ],
  'mpv-objectif': [
    'CHUB.VISION.MODIFIER', 'CHUB.PATRIMOINE.MODIFIER', 'CHUB.PROJECTION.CALCULER',
    'CHUB.OBJECTIFS.CREER', 'CHUB.DEMARRAGE.PROFIL.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE',
  ],
  'mpv-cloture': [
    'CHUB.CLOTURE.PARCOURS.LIRE', 'CHUB.CLOTURE.DECIDER', 'CHUB.CLOTURE.FINALISER',
    'CHUB.BILANS.DETAIL.LIRE', 'CHUB.OPERATION.REGLER', 'CHUB.RECURRENCE.REGLER_ECHEANCE',
    'CHUB.PLAFONDS.LIRE', 'CHUB.PROJETS.DETAIL.LIRE', 'CHUB.PROJET.DEPASSEMENT.DECIDER',
  ],
  'mpv-projets': [
    'CHUB.PROJETS.VUE_ENSEMBLE.LIRE', 'CHUB.PROJETS.CREER', 'CHUB.PROJETS.ADOPTER_NOYAU',
    'CHUB.PROJET.ENVELOPPE.ALLOUER', 'CHUB.PROJET.REGLES_COUT.MODIFIER', 'CHUB.TACHES.CREER',
    'CHUB.TACHE.PART.DEFINIR', 'CHUB.TACHE.PART.LIBERER', 'CHUB.TACHE.BUDGET.DECIDER',
    'CHUB.PROJET.DEPASSEMENT.DEMANDER', 'CHUB.PROJET.DEPASSEMENT.DECIDER', 'CHUB.PROJET.DEPASSEMENTS.FACTURER',
  ],
  'mpv-bilans': [
    'CHUB.BILANS.LISTER', 'CHUB.BILANS.DETAIL.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE',
  ],
  'mpv-mouvements': [
    'CHUB.MOUVEMENTS.REGISTRE.LIRE', 'CHUB.MOUVEMENTS.LIGNE.DETAIL', 'CHUB.MOUVEMENTS.APERCU.SIMULER',
    'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR', 'CHUB.MOUVEMENTS.IMPORT.EXECUTER', 'CHUB.ENTREE.CREER',
    'CHUB.OPERATION.MODIFIER', 'CHUB.OPERATION.REGLER', 'CHUB.OPERATION.ANNULER', 'CHUB.OPERATION.ANNULER_REGLEMENT',
    'CHUB.RECURRENCE.MODIFIER', 'CHUB.RECURRENCE.ANNULER', 'CHUB.RECURRENCE.ECARTER_ECHEANCE', 'CHUB.RECURRENCE.RETABLIR_ECHEANCE',
    'CHUB.PLAFONDS.LIRE', 'CHUB.POSTES.CATALOGUE.LIRE',
  ],
  'mpv-plafonds': [
    'CHUB.PLAFONDS.LIRE', 'CHUB.PLAFONDS.APERCU.SIMULER', 'CHUB.PLAFONDS.DEFINIR',
    'CHUB.POSTES.SYNTHESE.LIRE', 'CHUB.POSTES.DETAIL.LIRE',
  ],
  'mpv-postes': [
    'CHUB.POSTES.CATALOGUE.LIRE', 'CHUB.POSTES.CREER', 'CHUB.POSTES.SYNTHESE.LIRE', 'CHUB.PILOTAGE.SYNTHESE.LIRE',
  ],
  'mpv-poste': [
    'CHUB.POSTES.DETAIL.LIRE', 'CHUB.PLAFONDS.APERCU.SIMULER', 'CHUB.PLAFONDS.DEFINIR',
  ],
  'mpv-calendrier': [
    'CHUB.CALENDRIER.LIRE', 'CHUB.CALENDRIER.LISTER', 'CHUB.CALENDRIER.APERCU.SIMULER',
    'CHUB.CALENDRIER.FORMATS.MODIFIER', 'CHUB.CALENDRIER.PREFERENCES.MODIFIER',
  ],
  'mpv-taches': [
    'CHUB.TACHES.VUE_ENSEMBLE.LIRE', 'CHUB.TACHES.CREER', 'CHUB.PROJETS.CREER', 'CHUB.PROJET.REGLES_COUT.MODIFIER',
  ],
  'mpv-cycle-reglages': [
    'CHUB.CYCLE.CONFIGURER', 'CHUB.CLOTURE.PARCOURS.LIRE', 'CHUB.CLOTURES.LISTER',
    'CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE',
  ],
  'mpv-reglements': [
    'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE',
  ],
  'mpv-projet': [
    'CHUB.PROJETS.DETAIL.LIRE', 'CHUB.PROJET.ENVELOPPE.ALLOUER', 'CHUB.PROJET.REGLES_COUT.MODIFIER',
    'CHUB.PROJET.ABANDONNER', 'CHUB.PROJET.REPRENDRE',
    'CHUB.PROJET.DEPASSEMENT.DEMANDER', 'CHUB.PROJET.DEPASSEMENT.DECIDER', 'CHUB.PROJET.DEPASSEMENTS.FACTURER',
    'CHUB.TACHES.CREER', 'CHUB.TACHE.PART.DEFINIR', 'CHUB.TACHE.PART.LIBERER', 'CHUB.TACHE.RETOUR.CONFIGURER',
    'CHUB.TACHE.BUDGET.DEMANDER', 'CHUB.TACHE.BUDGET.DECIDER',
    'CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE', 'CHUB.MOUVEMENTS.HISTORIQUE.LIRE',
  ],
});

// Commandes portées par les composants transverses (cadre partagé & formulaires d'édition)
const COMMANDES_CONTEXTE_CONTROLE = Object.freeze({
  NAV_MPV_ACCUEIL: ['CHUB.CLOTURE.RESUME_CADRE.LIRE', 'CHUB.CYCLE.OUVRIR', 'CHUB.DEMARRAGE.PROFIL.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE'],
  ACT_MPV_PERIODE_PRECEDENTE: ['CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.MOUVEMENTS.REGISTRE.LIRE'],
  ACT_MPV_PERIODE_SUIVANTE: ['CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.MOUVEMENTS.REGISTRE.LIRE'],
  ACT_MPV_PERIODE_AUJOURDHUI: ['CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.MOUVEMENTS.REGISTRE.LIRE'],
  NAV_MPV_MENU_NOUVEAU: ['CHUB.ENTREE.CREER'],
  NAV_MPV_FINALISER_CLOTURE: ['CHUB.CLOTURE.PARCOURS.LIRE', 'CHUB.CLOTURE.FINALISER'],
  CHAMP_MPV_HORIZON_CYCLES: ['CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE'],
  CHAMP_MPV_RECHERCHE_OBJECTIF: ['CHUB.OBJECTIFS.LISTER'],
  CHAMP_MPV_FILTRE_TYPE_OBJECTIF: ['CHUB.OBJECTIFS.LISTER'],
  CHAMP_MPV_FILTRE_STATUT_OBJECTIF: ['CHUB.OBJECTIFS.LISTER'],
  CHAMP_MPV_TRI_OBJECTIF: ['CHUB.OBJECTIFS.LISTER'],
  CHAMP_MPV_NOM_POSTE: ['CHUB.POSTES.CREER'],
  CHAMP_MPV_SENS_POSTE: ['CHUB.POSTES.CREER'],
  CHAMP_MPV_RENDEMENT_ANNUEL: ['CHUB.VISION.MODIFIER', 'CHUB.PROJECTION.CALCULER'],
  ACT_MPV_REINITIALISER_CAP: ['CHUB.PROJECTION.CALCULER'],
  ACT_MPV_OUVRIR_AJOUT_ACTIF: ['CHUB.PATRIMOINE.ACTIFS.CREER'],
  CHAMP_MPV_LIBELLE_ACTIF: ['CHUB.PATRIMOINE.ACTIFS.CREER'],
  CHAMP_MPV_VALEUR_ACTIF: ['CHUB.PATRIMOINE.ACTIFS.CREER'],
  CHAMP_MPV_FINANCEMENT_ACTIF: ['CHUB.PATRIMOINE.ACTIFS.CREER'],
  NAV_MPV_IMPORT_BANCAIRE: ['CHUB.MOUVEMENTS.IMPORT.APERCEVOIR', 'CHUB.MOUVEMENTS.IMPORT.EXECUTER'],
  CHAMP_MPV_CADENCE_OPERATION: ['CHUB.ENTREE.CREER', 'CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.OPERATION.MODIFIER', 'CHUB.RECURRENCE.MODIFIER'],
  CHAMP_MPV_MONTANT_OPERATION: ['CHUB.ENTREE.CREER', 'CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.OPERATION.MODIFIER', 'CHUB.RECURRENCE.MODIFIER'],
  CHAMP_MPV_POSTE_OPERATION: ['CHUB.ENTREE.CREER', 'CHUB.POSTES.CATALOGUE.LIRE', 'CHUB.MOUVEMENTS.APERCU.SIMULER'],
});

function resoudrePivotFichier(fichier, chubDemande = null) {
  if (chubDemande && PIVOTS_PAR_OBJET.has(chubDemande)) return PIVOTS_PAR_OBJET.get(chubDemande).pivot;
  const tsEquiv = fichier.endsWith('.html') ? fichier.replace(/\.html$/, '.ts') : fichier;
  const direct = PIVOTS_PAR_FICHIER.get(fichier) ?? PIVOTS_PAR_FICHIER.get(tsEquiv);
  if (direct?.length) return direct[0].pivot;
  return 'PF-J1A-0531';
}

function trouverLigneDansFichier(fichierRel, seqCode, attribut) {
  const abs = path.join(ROOT, fichierRel);
  const lines = readFileSync(abs, 'utf8').split('\n');
  const needleSeq = `rjs2iam="${seqCode}"`;
  const needleAttr = attribut ? `attribut="${attribut}"` : null;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].includes(needleSeq)) return i + 1;
  }
  if (needleAttr) {
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].includes(needleAttr)) return i + 1;
    }
  }
  return 1;
}

// ────────────────────────── 2. Définition canonique des 18 écrans + 97 éléments (115 séquences 1..115) ──────────────────────────

const ECRANS = [
  // 9 écrans initiaux Lot 7B (seq 1..9, rang N3 0..8 — 100 % stables)
  { seqCode: 1, rang: 0, codeEcran: 'mpv-quotidien', etape: 0, route: '/mon-projet-de-vie', titre: 'Mon quotidien', estPointEntree: true, parent: null, fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html', resume: 'Point d’entrée central du parcours : synthèse du cycle actif, prochaine action recommandée et ponts vers les 5 étapes.' },
  { seqCode: 2, rang: 1, codeEcran: 'mpv-previsions', etape: 0, route: '/mon-projet-de-vie/previsions', titre: 'Prévisions & Météo', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html', resume: 'Météo consolidée 3 sections, perspective de trésorerie 3/6/12 cycles et directives d’épargne.' },
  { seqCode: 3, rang: 2, codeEcran: 'mpv-budget', etape: 1, route: '/mon-projet-de-vie/budget', titre: 'Budget récurrent', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html', resume: 'Étape 1 : construction des revenus et charges récurrents qui structurent chaque cycle et initialisent les plafonds.' },
  { seqCode: 4, rang: 3, codeEcran: 'mpv-patrimoine', etape: 5, route: '/mon-projet-de-vie/patrimoine', titre: 'Patrimoine', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html', resume: 'Étape 5 : stock patrimonial constitué, liquidités, actifs patrimoniaux, capitalisations et mouvements de projets.' },
  { seqCode: 5, rang: 4, codeEcran: 'mpv-objectifs-dates', etape: 5, route: '/mon-projet-de-vie/objectif/echeances', titre: 'Objectifs datés', estPointEntree: false, parent: 'mpv-objectif', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', resume: 'Fiche patrimoniale : création, filtrage et couverture des objectifs datés (achat, études, retraite, sécurité, transmission).' },
  { seqCode: 6, rang: 5, codeEcran: 'mpv-objectif', etape: 5, route: '/mon-projet-de-vie/objectif', titre: 'Objectif & Projection', estPointEntree: false, parent: 'mpv-patrimoine', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts', resume: 'Étape 5 : réglage du cap patrimonial cible, rendement annuel, inflation, horizon et simulation de trajectoire.' },
  { seqCode: 7, rang: 6, codeEcran: 'mpv-cloture', etape: 4, route: '/mon-projet-de-vie/cloture', titre: 'Clôture du cycle', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts', resume: 'Étape 4 : parcours en 4 sections (points à valider, contrôles de cohérence, synthèse provisoire, finalisation irréversible).' },
  { seqCode: 8, rang: 7, codeEcran: 'mpv-projets', etape: 3, route: '/mon-projet-de-vie/projets', titre: 'Projets de la vie', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts', resume: 'Étape 3 : création et suivi des projets de la vie, enveloppes réservées et financement Cycle vs Patrimoine.' },
  { seqCode: 9, rang: 8, codeEcran: 'mpv-bilans', etape: 4, route: '/mon-projet-de-vie/bilans', titre: 'Bilans des cycles', estPointEntree: false, parent: 'mpv-cloture', fichier: 'web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts', resume: 'Étape 4 : historique figé de tous les cycles clos, résultats capitalisés et répartition des charges par nature.' },
  // 9 écrans ajoutés (seq 52..60, rang N3 43..51 — couverture 100 % des routes BPM)
  { seqCode: 52, rang: 43, codeEcran: 'mpv-mouvements', etape: 2, route: '/mon-projet-de-vie/mouvements', titre: 'Mouvements (Registre)', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts', resume: 'Étape 2 : registre complet des entrées/dépenses du cycle, import bancaire CSV/OFX et onglets vers Plafonds/Postes.' },
  { seqCode: 53, rang: 44, codeEcran: 'mpv-plafonds', etape: 2, route: '/mon-projet-de-vie/mouvements?volet=plafonds', titre: 'Plafonds de dépenses', estPointEntree: false, parent: 'mpv-mouvements', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts', resume: 'Volet de Mouvements : jauges de consommation par poste, fixation, modification et retrait explicite des plafonds.' },
  { seqCode: 54, rang: 45, codeEcran: 'mpv-postes', etape: 2, route: '/mon-projet-de-vie/mouvements?volet=postes', titre: 'Postes et sources', estPointEntree: false, parent: 'mpv-mouvements', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html', resume: 'Volet de Mouvements : catalogue des postes standards (`std:*`) et création de postes personnels (`pers:*`).' },
  { seqCode: 55, rang: 46, codeEcran: 'mpv-poste', etape: 2, route: '/mon-projet-de-vie/mouvements?volet=poste', titre: 'Détail d’un poste', estPointEntree: false, parent: 'mpv-plafonds', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts', resume: 'Volet de Mouvements : détail des flux et évolution d’un poste de dépenses ou de revenus spécifique.' },
  { seqCode: 56, rang: 47, codeEcran: 'mpv-calendrier', etape: 2, route: '/mon-projet-de-vie/calendrier', titre: 'Calendrier budgétaire', estPointEntree: false, parent: 'mpv-quotidien', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts', resume: 'Étape 2 : vue calendaire des échéances, événements patrimoniaux et jalons de projets (moteur Calendrier partagé).' },
  { seqCode: 57, rang: 48, codeEcran: 'mpv-taches', etape: 2, route: '/mon-projet-de-vie/taches', titre: 'Tâches par statut', estPointEntree: false, parent: 'mpv-calendrier', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts', resume: 'Étape 2 : tableau des tâches libres et de projets, suivi du temps saisi et rattachement à un projet.' },
  { seqCode: 58, rang: 49, codeEcran: 'mpv-cycle-reglages', etape: 4, route: '/mon-projet-de-vie/cloture/reglages', titre: 'Réglages du cycle', estPointEntree: false, parent: 'mpv-cloture', fichier: 'web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html', resume: 'Écran secondaire Clôture : configuration du jour d’ancrage (1..28), date de démarrage et historique des clôtures.' },
  { seqCode: 59, rang: 50, codeEcran: 'mpv-reglements', etape: 3, route: '/mon-projet-de-vie/reglements', titre: 'Règlements par cycle', estPointEntree: false, parent: 'mpv-projets', fichier: 'web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts', resume: 'Fiche Projets : matrice par cycle des montants attribués et réellement payés sur chaque projet de la vie.' },
  { seqCode: 60, rang: 51, codeEcran: 'mpv-projet', etape: 3, route: '/mon-projet-de-vie/projets/:id', titre: 'Fiche du projet', estPointEntree: false, parent: 'mpv-projets', fichier: 'web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts', resume: 'Fiche détaillée d’un projet de la vie (3 vues : aperçu, budget/enveloppe/décisions, tâches et parts).' },
].map((e) => {
  const { id2iam } = construireId2iam({ espace: 'N3', trigramme: 'BPM', sequenceNum: e.rang });
  return { ...e, id2iam, clePivot: resoudrePivotFichier(e.fichier) };
});

const ECRAN_PAR_CODE = new Map(ECRANS.map((e) => [e.codeEcran, e]));

const ELEMENTS_BRUTS = [
  // ── 10..43 : Front Lot 7B (100 % stables, rang N3 9..42) ──
  { seqCode: 10, espace: 'N3', rang: 9, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_ACCUEIL', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Retour Mon quotidien', incidenceBack: false },
  { seqCode: 11, espace: 'N3', rang: 10, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'ACT_MPV_PERIODE_PRECEDENTE', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Période précédente', incidenceBack: false },
  { seqCode: 12, espace: 'N3', rang: 11, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'ACT_MPV_PERIODE_SUIVANTE', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Période suivante', incidenceBack: false },
  { seqCode: 13, espace: 'N3', rang: 12, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'ACT_MPV_PERIODE_AUJOURDHUI', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Revenir à aujourd’hui', incidenceBack: false },
  { seqCode: 14, espace: 'N3', rang: 13, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'NAV_MPV_MENU_NOUVEAU', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Menu Nouveau', incidenceBack: false },
  { seqCode: 15, espace: 'N3', rang: 14, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'NAV_MPV_OUTILS_RAIL', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Afficher les outils', incidenceBack: false },
  { seqCode: 16, espace: 'N3', rang: 15, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_PAGE_PRECEDENTE', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-bilans', routeUi: '/mon-projet-de-vie/bilans', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Page précédente du parcours', incidenceBack: false },
  { seqCode: 17, espace: 'N3', rang: 16, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_PAGE_SUIVANTE', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-previsions', routeUi: '/mon-projet-de-vie/previsions', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Page suivante du parcours', incidenceBack: false },
  { seqCode: 18, espace: 'N3', rang: 17, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_FINALISER_CLOTURE', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-cloture', routeUi: '/mon-projet-de-vie/cloture', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Finaliser la clôture', incidenceBack: false },
  { seqCode: 19, espace: 'N3', rang: 18, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_CREER_DEPENSE_RAPIDE', ecran: 'mpv-quotidien', chubDemande: 'CHUB.ENTREE.CREER', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Créer une dépense rapide', incidenceBack: true },
  { seqCode: 20, espace: 'N3', rang: 19, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_CREER_ENTREE_RAPIDE', ecran: 'mpv-quotidien', chubDemande: 'CHUB.ENTREE.CREER', fichier: 'web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts', libelle: 'Créer une entrée rapide', incidenceBack: true },
  { seqCode: 21, espace: 'N3', rang: 20, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_PROCHAINE_ETAPE', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-budget', routeUi: '/mon-projet-de-vie/budget', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html', libelle: 'Aller à la prochaine étape', incidenceBack: false },
  { seqCode: 22, espace: 'N3', rang: 21, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_REGLER_ECHEANCES', ecran: 'mpv-quotidien', ecranArrivee: 'mpv-budget', routeUi: '/mon-projet-de-vie/budget', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html', libelle: 'Régler les échéances', incidenceBack: false },
  { seqCode: 23, espace: 'N3', rang: 22, couche: 'front', typeElement: 'zone_affichage', typeControle: 'bouton', attribut: 'ZONE_MPV_METEO', ecran: 'mpv-previsions', chubDemande: 'CHUB.PILOTAGE.METEO.LIRE', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html', libelle: 'Lire la météo BPM', incidenceBack: true },
  { seqCode: 24, espace: 'N3', rang: 23, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_HORIZON_CYCLES', ecran: 'mpv-previsions', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html', libelle: 'Horizon de cycles (3/6/12)', incidenceBack: false },
  { seqCode: 25, espace: 'N3', rang: 24, couche: 'front', typeElement: 'zone_affichage', typeControle: 'bouton', attribut: 'ZONE_MPV_TRESORERIE', ecran: 'mpv-previsions', chubDemande: 'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html', libelle: 'Lire la perspective trésorerie', incidenceBack: true },
  { seqCode: 26, espace: 'N3', rang: 25, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_REGLER_OBJECTIF', ecran: 'mpv-previsions', ecranArrivee: 'mpv-objectif', routeUi: '/mon-projet-de-vie/objectif', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html', libelle: 'Régler mon objectif', incidenceBack: false },
  { seqCode: 27, espace: 'N3', rang: 26, couche: 'front', typeElement: 'zone_affichage', typeControle: 'bouton', attribut: 'ZONE_MPV_DIRECTIVES', ecran: 'mpv-previsions', chubDemande: 'CHUB.PILOTAGE.DIRECTIVES.LIRE', fichier: 'web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html', libelle: 'Lire les directives d’épargne', incidenceBack: true },
  { seqCode: 28, espace: 'N3', rang: 27, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_BUDGET_ACTION_PRIMAIRE', ecran: 'mpv-budget', chubDemande: 'CHUB.BUDGET.TYPE.LIRE', fichier: 'web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html', libelle: 'Action primaire budget type', incidenceBack: true },
  { seqCode: 29, espace: 'N3', rang: 28, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_AJOUTER_ENTREE_REC', ecran: 'mpv-budget', chubDemande: 'CHUB.ENTREE.CREER', fichier: 'web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html', libelle: 'Ajouter une entrée récurrente', incidenceBack: true },
  { seqCode: 30, espace: 'N3', rang: 29, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_AJOUTER_DEPENSE_REC', ecran: 'mpv-budget', chubDemande: 'CHUB.ENTREE.CREER', fichier: 'web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html', libelle: 'Ajouter une dépense récurrente', incidenceBack: true },
  { seqCode: 31, espace: 'N3', rang: 30, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_VERIFIER_ECHEANCES', ecran: 'mpv-budget', ecranArrivee: 'mpv-quotidien', routeUi: '/mon-projet-de-vie', fichier: 'web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html', libelle: 'Vérifier les échéances à régler', incidenceBack: false },
  { seqCode: 32, espace: 'N3', rang: 31, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_FIXER_PLAFONDS', ecran: 'mpv-budget', ecranArrivee: 'mpv-plafonds', routeUi: '/mon-projet-de-vie/mouvements?volet=plafonds', fichier: 'web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html', libelle: 'Fixer mes plafonds', incidenceBack: false },
  { seqCode: 33, espace: 'N3', rang: 32, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_PREPARER_CLOTURE', ecran: 'mpv-patrimoine', ecranArrivee: 'mpv-cloture', routeUi: '/mon-projet-de-vie/cloture', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html', libelle: 'Préparer la clôture du cycle', incidenceBack: false },
  { seqCode: 34, espace: 'N3', rang: 33, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_OBJECTIF_PROJECTION', ecran: 'mpv-patrimoine', ecranArrivee: 'mpv-objectif', routeUi: '/mon-projet-de-vie/objectif', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html', libelle: 'Régler objectif & projection', incidenceBack: false },
  { seqCode: 35, espace: 'N3', rang: 34, couche: 'front', typeElement: 'zone_affichage', typeControle: 'bouton', attribut: 'ZONE_MPV_STOCK_PATRIMOINE', ecran: 'mpv-patrimoine', chubDemande: 'CHUB.PATRIMOINE.DETAIL.LIRE', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html', libelle: 'Lire le stock patrimonial', incidenceBack: true },
  { seqCode: 36, espace: 'N3', rang: 35, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_TOUS_LES_BILANS', ecran: 'mpv-patrimoine', ecranArrivee: 'mpv-bilans', routeUi: '/mon-projet-de-vie/bilans', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html', libelle: 'Tous les bilans', incidenceBack: false },
  { seqCode: 37, espace: 'N3', rang: 36, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_OBJECTIF_PRIMAIRE', ecran: 'mpv-objectifs-dates', chubDemande: 'CHUB.OBJECTIFS.CREER', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Créer un objectif daté', incidenceBack: true },
  { seqCode: 38, espace: 'N3', rang: 37, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_OBJECTIFS_ACTUALISER', ecran: 'mpv-objectifs-dates', chubDemande: 'CHUB.OBJECTIFS.LISTER', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Actualiser les objectifs datés', incidenceBack: true },
  { seqCode: 39, espace: 'N3', rang: 38, couche: 'front', typeElement: 'champ_saisie', typeControle: 'input', attribut: 'CHAMP_MPV_RECHERCHE_OBJECTIF', ecran: 'mpv-objectifs-dates', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Rechercher un objectif', incidenceBack: false },
  { seqCode: 40, espace: 'N3', rang: 39, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_FILTRE_TYPE_OBJECTIF', ecran: 'mpv-objectifs-dates', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Filtrer par type d’objectif', incidenceBack: false },
  { seqCode: 41, espace: 'N3', rang: 40, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_FILTRE_STATUT_OBJECTIF', ecran: 'mpv-objectifs-dates', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Filtrer par situation', incidenceBack: false },
  { seqCode: 42, espace: 'N3', rang: 41, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_TRI_OBJECTIF', ecran: 'mpv-objectifs-dates', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Trier les objectifs', incidenceBack: false },
  { seqCode: 43, espace: 'N3', rang: 42, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_OUVRIR_PROJETS', ecran: 'mpv-objectifs-dates', ecranArrivee: 'mpv-projets', routeUi: '/mon-projet-de-vie/projets', fichier: 'web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html', libelle: 'Ouvrir mes projets de la vie', incidenceBack: false },
  // ── 44..51 : Back Lot 7B (100 % stables, rang N2 0..7) ──
  { seqCode: 44, espace: 'N2', rang: 0, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_SYNTHESE', ecran: 'mpv-quotidien', chubDemande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire synthèse BPM', incidenceBack: true },
  { seqCode: 45, espace: 'N2', rang: 1, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_PROJETS', ecran: 'mpv-projets', chubDemande: 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire vue d’ensemble des projets', incidenceBack: true },
  { seqCode: 46, espace: 'N2', rang: 2, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_PLAFONDS', ecran: 'mpv-plafonds', chubDemande: 'CHUB.PLAFONDS.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire plafonds de dépenses', incidenceBack: true },
  { seqCode: 47, espace: 'N2', rang: 3, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_BILANS', ecran: 'mpv-bilans', chubDemande: 'CHUB.BILANS.LISTER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lister les bilans des cycles', incidenceBack: true },
  { seqCode: 48, espace: 'N2', rang: 4, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_BUDGET_TYPE', ecran: 'mpv-budget', chubDemande: 'CHUB.BUDGET.TYPE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire le budget type', incidenceBack: true },
  { seqCode: 49, espace: 'N2', rang: 5, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_SIMULER_OPERATION', ecran: 'mpv-budget', chubDemande: 'CHUB.MOUVEMENTS.APERCU.SIMULER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Simuler aperçu d’une opération', incidenceBack: true },
  { seqCode: 50, espace: 'N2', rang: 6, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_SIMULER_PLAFONDS', ecran: 'mpv-plafonds', chubDemande: 'CHUB.PLAFONDS.APERCU.SIMULER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Simuler aperçu des plafonds', incidenceBack: true },
  { seqCode: 51, espace: 'N2', rang: 7, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_SUPPRIMER_OBJECTIF', ecran: 'mpv-objectifs-dates', chubDemande: 'CHUB.OBJECTIFS.SUPPRIMER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Retirer un objectif daté', incidenceBack: true },
  // ── 61..94 : Extension Front complète (rang N3 52..85) ──
  { seqCode: 61, espace: 'N3', rang: 52, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'onglet', attribut: 'NAV_MPV_VOLET_MOUVEMENTS', ecran: 'mpv-mouvements', ecranArrivee: 'mpv-plafonds', routeUi: '/mon-projet-de-vie/mouvements?volet=plafonds', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts', libelle: 'Basculer de volet (Registre / Plafonds / Postes)', incidenceBack: false },
  { seqCode: 62, espace: 'N3', rang: 53, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_SAISIR_OPERATION', ecran: 'mpv-mouvements', chubDemande: 'CHUB.ENTREE.CREER', fichier: 'web/src/app/mon-projet-de-vie/vues/expenses.html', libelle: 'Saisir ou régler une opération', incidenceBack: true },
  { seqCode: 63, espace: 'N3', rang: 54, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'NAV_MPV_IMPORT_BANCAIRE', ecran: 'mpv-mouvements', ecranArrivee: 'mpv-mouvements', routeUi: '/mon-projet-de-vie/mouvements', fichier: 'web/src/app/mon-projet-de-vie/vues/expenses.html', libelle: 'Ouvrir l’import bancaire CSV/OFX', incidenceBack: false },
  { seqCode: 64, espace: 'N3', rang: 55, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'ACT_MPV_REINIT_FILTRES_MOUV', ecran: 'mpv-mouvements', ecranArrivee: 'mpv-mouvements', routeUi: '/mon-projet-de-vie/mouvements', fichier: 'web/src/app/mon-projet-de-vie/vues/expenses.html', libelle: 'Effacer filtres et recherche du registre', incidenceBack: false },
  { seqCode: 65, espace: 'N3', rang: 56, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_REVOIR_PLAFONDS', ecran: 'mpv-mouvements', ecranArrivee: 'mpv-plafonds', routeUi: '/mon-projet-de-vie/mouvements?volet=plafonds', fichier: 'web/src/app/mon-projet-de-vie/vues/expenses.html', libelle: 'Revoir les plafonds dépassés', incidenceBack: false },
  { seqCode: 66, espace: 'N3', rang: 57, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_FIXER_PLAFOND', ecran: 'mpv-plafonds', chubDemande: 'CHUB.PLAFONDS.DEFINIR', fichier: 'web/src/app/mon-projet-de-vie/vues/caps.html', libelle: 'Fixer ou modifier un plafond de dépense', incidenceBack: true },
  { seqCode: 67, espace: 'N3', rang: 58, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_AJOUTER_POSTE_PLAFOND', ecran: 'mpv-plafonds', ecranArrivee: 'mpv-postes', routeUi: '/mon-projet-de-vie/mouvements?volet=postes', fichier: 'web/src/app/mon-projet-de-vie/vues/caps.html', libelle: 'Ajouter un poste de dépenses', incidenceBack: false },
  { seqCode: 68, espace: 'N3', rang: 59, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_CREER_POSTE', ecran: 'mpv-postes', chubDemande: 'CHUB.POSTES.CREER', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html', libelle: 'Ajouter un poste personnel', incidenceBack: true },
  { seqCode: 69, espace: 'N3', rang: 60, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_ACTUALISER_POSTES', ecran: 'mpv-postes', chubDemande: 'CHUB.POSTES.CATALOGUE.LIRE', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html', libelle: 'Actualiser le catalogue des postes', incidenceBack: true },
  { seqCode: 70, espace: 'N3', rang: 61, couche: 'front', typeElement: 'champ_saisie', typeControle: 'input', attribut: 'CHAMP_MPV_NOM_POSTE', ecran: 'mpv-postes', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html', libelle: 'Libellé du nouveau poste ou source', incidenceBack: false },
  { seqCode: 71, espace: 'N3', rang: 62, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_SENS_POSTE', ecran: 'mpv-postes', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html', libelle: 'Sens du poste (charge / revenu)', incidenceBack: false },
  { seqCode: 72, espace: 'N3', rang: 63, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_VERS_PLAFONDS', ecran: 'mpv-postes', ecranArrivee: 'mpv-plafonds', routeUi: '/mon-projet-de-vie/mouvements?volet=plafonds', fichier: 'web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html', libelle: 'Fixer un plafond sur ces postes', incidenceBack: false },
  { seqCode: 73, espace: 'N3', rang: 64, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_ENREGISTRER_CAP', ecran: 'mpv-objectif', chubDemande: 'CHUB.VISION.MODIFIER', fichier: 'web/src/app/mon-projet-de-vie/vues/objectif.page.html', libelle: 'Enregistrer le cap patrimonial et les hypothèses', incidenceBack: true },
  { seqCode: 74, espace: 'N3', rang: 65, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_CREER_OBJECTIF_PROJ', ecran: 'mpv-objectif', chubDemande: 'CHUB.OBJECTIFS.CREER', fichier: 'web/src/app/mon-projet-de-vie/vues/objectif.page.html', libelle: 'Créer un objectif daté depuis Projection', incidenceBack: true },
  { seqCode: 75, espace: 'N3', rang: 66, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'ACT_MPV_REINITIALISER_CAP', ecran: 'mpv-objectif', ecranArrivee: 'mpv-objectif', routeUi: '/mon-projet-de-vie/objectif', fichier: 'web/src/app/mon-projet-de-vie/vues/objectif.page.html', libelle: 'Revenir au cap enregistré', incidenceBack: false },
  { seqCode: 76, espace: 'N3', rang: 67, couche: 'front', typeElement: 'champ_saisie', typeControle: 'input', attribut: 'CHAMP_MPV_RENDEMENT_ANNUEL', ecran: 'mpv-objectif', fichier: 'web/src/app/mon-projet-de-vie/vues/objectif.page.html', libelle: 'Hypothèse de rendement annuel (%)', incidenceBack: false },
  { seqCode: 77, espace: 'N3', rang: 68, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'ACT_MPV_OUVRIR_AJOUT_ACTIF', ecran: 'mpv-patrimoine', ecranArrivee: 'mpv-patrimoine', routeUi: '/mon-projet-de-vie/patrimoine', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html', libelle: 'Ouvrir ou fermer le formulaire d’actif patrimonial', incidenceBack: false },
  { seqCode: 78, espace: 'N3', rang: 69, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_CREER_ACTIF', ecran: 'mpv-patrimoine', chubDemande: 'CHUB.PATRIMOINE.ACTIFS.CREER', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html', libelle: 'Enregistrer un actif patrimonial', incidenceBack: true },
  { seqCode: 79, espace: 'N3', rang: 70, couche: 'front', typeElement: 'champ_saisie', typeControle: 'input', attribut: 'CHAMP_MPV_LIBELLE_ACTIF', ecran: 'mpv-patrimoine', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html', libelle: 'Libellé de l’actif patrimonial', incidenceBack: false },
  { seqCode: 80, espace: 'N3', rang: 71, couche: 'front', typeElement: 'champ_saisie', typeControle: 'input', attribut: 'CHAMP_MPV_VALEUR_ACTIF', ecran: 'mpv-patrimoine', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html', libelle: 'Valeur d’acquisition de l’actif (€)', incidenceBack: false },
  { seqCode: 81, espace: 'N3', rang: 72, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_FINANCEMENT_ACTIF', ecran: 'mpv-patrimoine', fichier: 'web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html', libelle: 'Mode de financement de l’actif (patrimoine / budget / mixte)', incidenceBack: false },
  { seqCode: 82, espace: 'N3', rang: 73, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'bouton', attribut: 'NAV_MPV_TOGGLE_POINTS_CLOTURE', ecran: 'mpv-cloture', ecranArrivee: 'mpv-cloture', routeUi: '/mon-projet-de-vie/cloture', fichier: 'web/src/app/mon-projet-de-vie/vie/closing.page.html', libelle: 'Déplier ou replier les points à valider', incidenceBack: false },
  { seqCode: 83, espace: 'N3', rang: 74, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_BILAN_DETAIL_CLOTURE', ecran: 'mpv-cloture', ecranArrivee: 'mpv-bilans', routeUi: '/mon-projet-de-vie/bilans', fichier: 'web/src/app/mon-projet-de-vie/vie/closing.page.html', libelle: 'Lire le bilan détaillé du cycle', incidenceBack: false },
  { seqCode: 84, espace: 'N3', rang: 75, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_OUVRIR_FINALISER_CLOTURE', ecran: 'mpv-cloture', chubDemande: 'CHUB.CLOTURE.FINALISER', fichier: 'web/src/app/mon-projet-de-vie/vie/closing.page.html', libelle: 'Clôturer définitivement le cycle et lancer le suivant', incidenceBack: true },
  { seqCode: 85, espace: 'N3', rang: 76, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_ENREGISTRER_CYCLE', ecran: 'mpv-cycle-reglages', chubDemande: 'CHUB.CYCLE.CONFIGURER', fichier: 'web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html', libelle: 'Enregistrer les réglages d’ancrage du cycle', incidenceBack: true },
  { seqCode: 86, espace: 'N3', rang: 77, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_ACTUALISER_CYCLE', ecran: 'mpv-cycle-reglages', chubDemande: 'CHUB.CLOTURE.PARCOURS.LIRE', fichier: 'web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html', libelle: 'Actualiser les réglages et l’état du cycle', incidenceBack: true },
  { seqCode: 87, espace: 'N3', rang: 78, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_VERS_CLOTURE', ecran: 'mpv-cycle-reglages', ecranArrivee: 'mpv-cloture', routeUi: '/mon-projet-de-vie/cloture', fichier: 'web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html', libelle: 'Ouvrir les cycles à clôturer', incidenceBack: false },
  { seqCode: 88, espace: 'N3', rang: 79, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_LIRE_BILAN_EN_COURS', ecran: 'mpv-bilans', ecranArrivee: 'mpv-bilans', routeUi: '/mon-projet-de-vie/bilans', fichier: 'web/src/app/mon-projet-de-vie/vie/bilans.page.html', libelle: 'Lire le bilan du cycle en cours', incidenceBack: false },
  { seqCode: 89, espace: 'N3', rang: 80, couche: 'front', typeElement: 'bouton_navigation', typeControle: 'lien', attribut: 'NAV_MPV_CLOTURER_DEPUIS_BILANS', ecran: 'mpv-bilans', ecranArrivee: 'mpv-cloture', routeUi: '/mon-projet-de-vie/cloture', fichier: 'web/src/app/mon-projet-de-vie/vie/bilans.page.html', libelle: 'Clôturer un cycle depuis Bilans', incidenceBack: false },
  { seqCode: 90, espace: 'N3', rang: 81, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_ANALYSER_IMPORT', ecran: 'mpv-mouvements', chubDemande: 'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR', fichier: 'web/src/app/mon-projet-de-vie/ui/bank-import-dialog.html', libelle: 'Analyser un relevé bancaire CSV / OFX', incidenceBack: true },
  { seqCode: 91, espace: 'N3', rang: 82, couche: 'front', typeElement: 'bouton_action_back', typeControle: 'bouton', attribut: 'ACT_MPV_EXECUTER_IMPORT', ecran: 'mpv-mouvements', chubDemande: 'CHUB.MOUVEMENTS.IMPORT.EXECUTER', fichier: 'web/src/app/mon-projet-de-vie/ui/bank-import-dialog.html', libelle: 'Exécuter l’import bancaire sélectionné', incidenceBack: true },
  { seqCode: 92, espace: 'N3', rang: 83, couche: 'front', typeElement: 'case_a_cocher', typeControle: 'checkbox', attribut: 'CHAMP_MPV_CADENCE_OPERATION', ecran: 'mpv-mouvements', fichier: 'web/src/app/mon-projet-de-vie/ui/operation-editor.html', libelle: 'Basculer opération ponctuelle / récurrente', incidenceBack: false },
  { seqCode: 93, espace: 'N3', rang: 84, couche: 'front', typeElement: 'champ_saisie', typeControle: 'input', attribut: 'CHAMP_MPV_MONTANT_OPERATION', ecran: 'mpv-mouvements', fichier: 'web/src/app/mon-projet-de-vie/ui/operation-editor.html', libelle: 'Montant de l’opération (€)', incidenceBack: false },
  { seqCode: 94, espace: 'N3', rang: 85, couche: 'front', typeElement: 'liste_selection', typeControle: 'liste', attribut: 'CHAMP_MPV_POSTE_OPERATION', ecran: 'mpv-mouvements', fichier: 'web/src/app/mon-projet-de-vie/ui/operation-editor.html', libelle: 'Poste de dépense ou revenu (`costCenterRef`)', incidenceBack: false },
  // ── 95..115 : Capacités Back CHUB complémentaires (rang N2 8..28) ──
  { seqCode: 95, espace: 'N2', rang: 8, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_TABLEAU_BORD', ecran: 'mpv-quotidien', chubDemande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire le tableau de bord BPM complet', incidenceBack: true },
  { seqCode: 96, espace: 'N2', rang: 9, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_REGISTRE', ecran: 'mpv-mouvements', chubDemande: 'CHUB.MOUVEMENTS.REGISTRE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire le registre des flux du cycle', incidenceBack: true },
  { seqCode: 97, espace: 'N2', rang: 10, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_MODIFIER_OPERATION', ecran: 'mpv-mouvements', chubDemande: 'CHUB.OPERATION.MODIFIER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Modifier une opération existante', incidenceBack: true },
  { seqCode: 98, espace: 'N2', rang: 11, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_REGLER_OPERATION', ecran: 'mpv-mouvements', chubDemande: 'CHUB.OPERATION.REGLER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Valider / régler une opération prévue', incidenceBack: true },
  { seqCode: 99, espace: 'N2', rang: 12, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_ANNULER_OPERATION', ecran: 'mpv-mouvements', chubDemande: 'CHUB.OPERATION.ANNULER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Annuler logiquement une opération', incidenceBack: true },
  { seqCode: 100, espace: 'N2', rang: 13, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_REGLER_RECURRENCE', ecran: 'mpv-budget', chubDemande: 'CHUB.RECURRENCE.REGLER_ECHEANCE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Régler une échéance récurrente', incidenceBack: true },
  { seqCode: 101, espace: 'N2', rang: 14, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_POSTES_LIRE', ecran: 'mpv-postes', chubDemande: 'CHUB.POSTES.CATALOGUE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire le catalogue des postes standards et personnels', incidenceBack: true },
  { seqCode: 102, espace: 'N2', rang: 15, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_CREER_PROJET', ecran: 'mpv-projets', chubDemande: 'CHUB.PROJETS.CREER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Créer un projet de la vie', incidenceBack: true },
  { seqCode: 103, espace: 'N2', rang: 16, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_ALLOUER_ENVELOPPE', ecran: 'mpv-projet', chubDemande: 'CHUB.PROJET.ENVELOPPE.ALLOUER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Allouer une enveloppe à un projet', incidenceBack: true },
  { seqCode: 104, espace: 'N2', rang: 17, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_TACHES_LIRE', ecran: 'mpv-taches', chubDemande: 'CHUB.TACHES.VUE_ENSEMBLE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lister les tâches par statut', incidenceBack: true },
  { seqCode: 105, espace: 'N2', rang: 18, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_CREER_TACHE', ecran: 'mpv-taches', chubDemande: 'CHUB.TACHES.CREER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Créer une tâche libre ou de projet', incidenceBack: true },
  { seqCode: 106, espace: 'N2', rang: 19, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_DEFINIR_PART_TACHE', ecran: 'mpv-projet', chubDemande: 'CHUB.TACHE.PART.DEFINIR', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Attribuer une part d’enveloppe à une tâche', incidenceBack: true },
  { seqCode: 107, espace: 'N2', rang: 20, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_CLOTURE_LIRE', ecran: 'mpv-cloture', chubDemande: 'CHUB.CLOTURE.PARCOURS.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire le parcours de clôture du cycle', incidenceBack: true },
  { seqCode: 108, espace: 'N2', rang: 21, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_CLOTURE_DECIDER', ecran: 'mpv-cloture', chubDemande: 'CHUB.CLOTURE.DECIDER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Enregistrer une décision sur un point de clôture', incidenceBack: true },
  { seqCode: 109, espace: 'N2', rang: 22, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_CLOTURE_FINALISER', ecran: 'mpv-cloture', chubDemande: 'CHUB.CLOTURE.FINALISER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Finaliser la clôture du cycle', incidenceBack: true },
  { seqCode: 110, espace: 'N2', rang: 23, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_PROJECTION', ecran: 'mpv-objectif', chubDemande: 'CHUB.PROJECTION.CALCULER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Calculer la projection patrimoniale', incidenceBack: true },
  { seqCode: 111, espace: 'N2', rang: 24, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_ACTIFS_LISTER', ecran: 'mpv-patrimoine', chubDemande: 'CHUB.PATRIMOINE.ACTIFS.LISTER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lister les actifs patrimoniaux', incidenceBack: true },
  { seqCode: 112, espace: 'N2', rang: 25, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_ACTIFS_REEVALUER', ecran: 'mpv-patrimoine', chubDemande: 'CHUB.PATRIMOINE.ACTIFS.REEVALUER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Réévaluer un actif patrimonial', incidenceBack: true },
  { seqCode: 113, espace: 'N2', rang: 26, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_ACTIFS_CEDER', ecran: 'mpv-patrimoine', chubDemande: 'CHUB.PATRIMOINE.ACTIFS.CEDER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Céder un actif patrimonial', incidenceBack: true },
  { seqCode: 114, espace: 'N2', rang: 27, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_REGLEMENTS_CYCLE', ecran: 'mpv-reglements', chubDemande: 'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Lire les règlements de projets par cycle', incidenceBack: true },
  { seqCode: 115, espace: 'N2', rang: 28, couche: 'back', typeElement: 'entree_passerelle', typeControle: 'bouton', attribut: 'BACK_MPV_MODIFIER_OBJECTIF', ecran: 'mpv-objectifs-dates', chubDemande: 'CHUB.OBJECTIFS.MODIFIER', fichier: 'api/src/modules/mon-projet-de-vie/demandes.mjs', libelle: 'Modifier un objectif daté', incidenceBack: true },
];

const ELEMENTS = ELEMENTS_BRUTS.map((it) => {
  const { id2iam } = construireId2iam({ espace: it.espace, trigramme: 'BPM', sequenceNum: it.rang, attribut: it.attribut });
  const check = analyserId2iam(id2iam);
  if (!check.ok) throw new Error(`ID 2IAM invalide : ${id2iam} (${check.erreurs.join(', ')})`);
  const contrat = it.chubDemande ? CONTRATS_CHUB_BPM[it.chubDemande] ?? null : null;
  const clePivot = resoudrePivotFichier(it.fichier, it.chubDemande);
  return {
    ...it,
    id2iam,
    clePivot,
    ...(contrat ? {
      methodeHttp: contrat.methodeHttp,
      routeChub: contrat.route,
      requeteModele: contrat.requeteModele,
      schemaEntree: contrat.schemaEntree,
      reglesMetier: contrat.reglesMetier,
      erreursPossibles: contrat.erreursPossibles,
    } : {}),
  };
});

// Vérification unicité seqCode 1..115 & id2iam
const TOUS = [
  ...ECRANS.map((e) => ({
    seqCode: e.seqCode, id2iam: e.id2iam, espace: 'N3', couche: 'front', typeElement: 'ecran',
    attribut: '', ecran: e.codeEcran, fichier: e.fichier, libelle: e.titre, routeUi: e.route,
    incidenceBack: false, clePivot: e.clePivot,
  })),
  ...ELEMENTS,
].sort((a, b) => a.seqCode - b.seqCode);

const SOMME_SEQ = TOUS.reduce((acc, x) => acc + x.seqCode, 0);
if (TOUS.length !== 115 || SOMME_SEQ !== 6670) {
  throw new Error(`Invariant séquences BPM violé : count=${TOUS.length}, sum=${SOMME_SEQ}`);
}

const PAR_SEQ = new Map(TOUS.map((x) => [x.seqCode, x]));
const BACK_PAR_CHUB = new Map(ELEMENTS.filter((e) => e.couche === 'back' && e.chubDemande).map((e) => [e.chubDemande, e.id2iam]));

// ────────────────────────── 3. Écriture de api/data/2iam/bpm.catalogue-2iam.json ──────────────────────────

const catalogueJson = {
  schema: '2iam-catalogue-projet-v2',
  idProjet: 'forecast-bpm',
  nomProjet: 'Mon projet de vie (BPM · Jambe 1)',
  trigramme: 'BPM',
  totalSequences: TOUS.length,
  sommeSeq: SOMME_SEQ,
  totalEcrans: ECRANS.length,
  ecrans: ECRANS.map(({ rang: _r, ...rest }) => rest),
  elements: ELEMENTS.map(({ rang: _r, ...rest }) => rest),
};
writeFileSync(OUT_CATALOGUE, `${JSON.stringify(catalogueJson, null, 2)}\n`, 'utf8');

// ────────────────────────── 4. Écriture de api/data/2iam/mon-projet-de-vie.manuel-2iam.json ──────────────────────────

const PARCOURS_BPM = [
  {
    id: 'bpm.parcours.meteo-et-pilotage',
    titre: 'Consulter la météo, la trésorerie prévisionnelle et les directives',
    objectif: 'Évaluer en 3 lectures la santé du cycle en cours, la trajectoire à 6 cycles et les provisions d’épargne conseillées.',
    etapes: [
      { ordre: 1, seqCode: 17, explication: 'Passer de Mon quotidien à Prévisions & Météo.' },
      { ordre: 2, seqCode: 23, explication: 'Lire la météo consolidée des 3 sections (CHUB.PILOTAGE.METEO.LIRE).' },
      { ordre: 3, seqCode: 25, explication: 'Lire la perspective de trésorerie sur 3, 6 ou 12 cycles (CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE).' },
      { ordre: 4, seqCode: 27, explication: 'Consulter les directives d’épargne liées aux objectifs datés (CHUB.PILOTAGE.DIRECTIVES.LIRE).' },
    ],
  },
  {
    id: 'bpm.parcours.budget-recurrent',
    titre: 'Construire le budget récurrent du cycle (Étape 1)',
    objectif: 'Déclarer les revenus mensuels (base des plafonds automatiques) et les charges fixes récurrentes.',
    etapes: [
      { ordre: 1, seqCode: 21, explication: 'Ouvrir l’écran Budget récurrent depuis Mon quotidien.' },
      { ordre: 2, seqCode: 28, explication: 'Lire le budget type en vigueur (CHUB.BUDGET.TYPE.LIRE).' },
      { ordre: 3, seqCode: 29, explication: 'Ajouter une entrée récurrente (CHUB.ENTREE.CREER, direction: income, cadence: monthly).' },
      { ordre: 4, seqCode: 30, explication: 'Ajouter une charge récurrente (CHUB.ENTREE.CREER, direction: charge, cadence: monthly).' },
    ],
  },
  {
    id: 'bpm.parcours.saisie-et-apercu',
    titre: 'Simuler puis enregistrer une opération ponctuelle (Étape 2)',
    objectif: 'Vérifier l’impact sur le solde attendu et les plafonds avant toute écriture ACID.',
    etapes: [
      { ordre: 1, seqCode: 62, explication: 'Ouvrir l’éditeur d’opération dans Mouvements.' },
      { ordre: 2, seqCode: 93, explication: 'Saisir le montant et choisir le poste (`costCenterRef`, ex. std:divers).' },
      { ordre: 3, seqCode: 49, explication: 'Simuler sans mutation via CHUB.MOUVEMENTS.APERCU.SIMULER et contrôler `capAlerts`.' },
      { ordre: 4, seqCode: 19, explication: 'Enregistrer l’opération via CHUB.ENTREE.CREER avec `requestKey` idempotent.' },
    ],
  },
  {
    id: 'bpm.parcours.plafonds-et-postes',
    titre: 'Créer un poste personnel et régler son plafond (Étape 2)',
    objectif: 'Ajouter un poste dédié et ajuster ou retirer son plafond de dépense sur le cycle.',
    etapes: [
      { ordre: 1, seqCode: 61, explication: 'Basculer sur l’onglet Plafonds / Postes dans Mouvements.' },
      { ordre: 2, seqCode: 67, explication: 'Ouvrir le volet Postes et sources.' },
      { ordre: 3, seqCode: 70, explication: 'Renseigner le libellé du nouveau poste et son sens (charge ou income).' },
      { ordre: 4, seqCode: 68, explication: 'Créer le poste personnel via CHUB.POSTES.CREER.' },
      { ordre: 5, seqCode: 72, explication: 'Revenir sur le volet Plafonds.' },
      { ordre: 6, seqCode: 66, explication: 'Fixer ou modifier le plafond via CHUB.PLAFONDS.DEFINIR (`expectedRevision` requis).' },
    ],
  },
  {
    id: 'bpm.parcours.import-bancaire',
    titre: 'Importer un relevé bancaire CSV ou OFX sans doublon (Étape 2)',
    objectif: 'Analyser le relevé en aperçu sans écriture, vérifier la déduplication puis exécuter l’import atomique.',
    etapes: [
      { ordre: 1, seqCode: 63, explication: 'Ouvrir la boîte de dialogue d’import bancaire depuis Mouvements.' },
      { ordre: 2, seqCode: 90, explication: 'Analyser le contenu CSV/OFX via CHUB.MOUVEMENTS.IMPORT.APERCEVOIR.' },
      { ordre: 3, seqCode: 91, explication: 'Confirmer les lignes retenues via CHUB.MOUVEMENTS.IMPORT.EXECUTER (`requestKey`).' },
    ],
  },
  {
    id: 'bpm.parcours.projet-et-taches',
    titre: 'Créer un projet de la vie, allouer son enveloppe et doter une tâche (Étape 3)',
    objectif: 'Organiser un projet financé par le cycle ou le patrimoine sans créer de charge comptable tant qu’aucun flux n’est validé.',
    etapes: [
      { ordre: 1, seqCode: 43, explication: 'Ouvrir l’espace Projets de la vie.' },
      { ordre: 2, seqCode: 102, explication: 'Créer le projet via CHUB.PROJETS.CREER (title, fundingSource, requestKey).' },
      { ordre: 3, seqCode: 103, explication: 'Allouer l’enveloppe via CHUB.PROJET.ENVELOPPE.ALLOUER (réservation uniquement).' },
      { ordre: 4, seqCode: 105, explication: 'Créer une tâche avec heures prévues via CHUB.TACHES.CREER.' },
      { ordre: 5, seqCode: 106, explication: 'Attribuer sa part d’enveloppe via CHUB.TACHE.PART.DEFINIR.' },
    ],
  },
  {
    id: 'bpm.parcours.cloture-cycle',
    titre: 'Clôturer un cycle terminé et capitaliser son résultat (Étape 4)',
    objectif: 'Traiter les points ouverts pour débloquer `canClose`, figer le bilan et transférer une seule fois le résultat au patrimoine.',
    etapes: [
      { ordre: 1, seqCode: 18, explication: 'Ouvrir l’écran Clôture du cycle.' },
      { ordre: 2, seqCode: 107, explication: 'Lire les 4 sections et les points ouverts via CHUB.CLOTURE.PARCOURS.LIRE.' },
      { ordre: 3, seqCode: 108, explication: 'Arbitrer chaque point ouvert via CHUB.CLOTURE.DECIDER (defer / keep / cancel).' },
      { ordre: 4, seqCode: 84, explication: 'Finaliser irréversiblement le cycle via CHUB.CLOTURE.FINALISER.' },
      { ordre: 5, seqCode: 83, explication: 'Consulter le bilan figé dans Bilans des cycles.' },
    ],
  },
  {
    id: 'bpm.parcours.patrimoine-objectifs-actifs',
    titre: 'Piloter le patrimoine, créer un actif et poser un objectif daté (Étape 5)',
    objectif: 'Consulter liquidités et actifs, ajuster le cap de projection et créer un objectif daté suivi en euros courants.',
    etapes: [
      { ordre: 1, seqCode: 35, explication: 'Lire la décomposition patrimoniale via CHUB.PATRIMOINE.DETAIL.LIRE.' },
      { ordre: 2, seqCode: 78, explication: 'Enregistrer un actif patrimonial via CHUB.PATRIMOINE.ACTIFS.CREER (patrimoine / budget / mixte).' },
      { ordre: 3, seqCode: 34, explication: 'Ouvrir Objectif & Projection.' },
      { ordre: 4, seqCode: 73, explication: 'Enregistrer les hypothèses et le cap via CHUB.VISION.MODIFIER.' },
      { ordre: 5, seqCode: 37, explication: 'Créer un objectif daté via CHUB.OBJECTIFS.CREER (label, type, date, targetToday, requestKey).' },
      { ordre: 6, seqCode: 38, explication: 'Relire la liste des objectifs via CHUB.OBJECTIFS.LISTER.' },
    ],
  },
].map((p) => ({
  ...p,
  etapes: p.etapes.map((st) => ({
    ...st,
    uiId: PAR_SEQ.get(st.seqCode).id2iam,
    clePivot: PAR_SEQ.get(st.seqCode).clePivot,
    ...(PAR_SEQ.get(st.seqCode).chubDemande ? { chubDemande: PAR_SEQ.get(st.seqCode).chubDemande } : {}),
  })),
}));

const manuelJson = {
  schema: 'rjs-2iam-manuel-v2',
  version: '2.0.0',
  grammaireVersion: '1.0.0',
  appCode: 'mon-projet-de-vie',
  trigramme: 'BPM',
  appLabel: 'Mon projet de vie (BPM) — Budget, Projets & Patrimoine',
  namespace: 'mon-projet-de-vie',
  jambe: 'jambe1',
  sommeSeq: SOMME_SEQ,
  description: 'Manuel Utilisateur & IA-First vivant de Mon projet de vie (BPM · Jambe 1), aligné 1:1 avec le SSOT "2IAM" (`forecast-bpm`, 115 séquences, 18 écrans), les Clés Pivots PF-J1A-* et les contrats CHUB complets.',
  documentsLies: {
    pdfManuel: 'docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf',
    markdown3d: 'docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/MANUEL-BPM-IA-FIRST-3D.md',
    indexLiens: 'docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/00_INDEX_BPM_ET_LIENS_3D.md',
    inventairePivotMd: 'docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md',
    excelCarto2iam: 'docs/Documentation_Officielle/98_Travail/2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx',
    excelPilotagePlateforme: 'docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx',
    lockfile2iam: 'api/data/2iam/2iam-mapping-bpm.lock.json',
  },
  parcours: PARCOURS_BPM,
  ecrans: ECRANS.map((e) => ({
    seqCode: e.seqCode,
    uiId: e.id2iam,
    codeEcran: e.codeEcran,
    etape: e.etape,
    route: e.route,
    titre: e.titre,
    description: e.resume,
    fichier: e.fichier,
    clePivot: e.clePivot,
  })),
  elements: ELEMENTS.map((el) => {
    const ecranDest = ECRAN_PAR_CODE.get(el.ecranArrivee ?? el.ecran) ?? ECRANS[0];
    const kind = el.incidenceBack ? 'back_action' : (el.typeElement === 'bouton_navigation' ? 'ui_navigation' : 'ui_field');
    const backendActionId = kind === 'back_action'
      ? (el.couche === 'back' ? el.id2iam : (BACK_PAR_CHUB.get(el.chubDemande) ?? el.id2iam))
      : undefined;
    return {
      seqCode: el.seqCode,
      uiId: el.id2iam,
      attribut: el.attribut,
      kind,
      typeElement: el.typeElement,
      couche: el.couche,
      libelle: el.libelle,
      ecran: el.ecran,
      targetUiId: ecranDest.id2iam,
      clePivot: el.clePivot,
      fichier: el.fichier,
      ...(kind === 'ui_navigation' ? { route: el.routeUi ?? ecranDest.route } : {}),
      ...(kind === 'back_action' ? {
        backendActionId,
        chubDemande: el.chubDemande,
        methodeHttp: el.methodeHttp ?? 'POST',
        routeChub: el.routeChub ?? null,
        requeteModele: el.requeteModele ?? {},
        schemaEntree: el.schemaEntree ?? {},
        reglesMetier: el.reglesMetier ?? [],
        erreursPossibles: el.erreursPossibles ?? [],
      } : {}),
    };
  }),
};

const validManuel = validerManuel2iam(manuelJson);
if (!validManuel.ok) {
  throw new Error(`Validation validerManuel2iam échouée : ${validManuel.erreurs.join(' | ')}`);
}
writeFileSync(OUT_MANUEL, `${JSON.stringify(manuelJson, null, 2)}\n`, 'utf8');

// ────────────────────────── 5. Écriture de api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json ──────────────────────────

const poolJson = {
  schema: 'rjs-2iam-ids-pool-v1',
  version: '2.0.0',
  grammaireVersion: '1.0.0',
  cle: 'mon-projet-de-vie',
  idProjet: 'forecast-bpm',
  trigramme: 'BPM',
  genereLe: new Date().toISOString(),
  totalIds: TOUS.length,
  sommeSeq: SOMME_SEQ,
  items: TOUS.map((x) => {
    const ligneCode = x.couche === 'front' ? trouverLigneDansFichier(x.fichier, x.seqCode, x.attribut) : 1;
    return {
      seqCode: x.seqCode,
      id2iam: x.id2iam,
      espaceNommage: x.espace,
      trigramme: 'BPM',
      couche: x.couche,
      typeElement: x.typeElement,
      attribut: x.attribut || null,
      ecran: x.ecran,
      libelle: x.libelle,
      chubDemande: x.chubDemande ?? null,
      clePivot: x.clePivot,
      fichierSource: x.fichier,
      ligneCode,
      statut: 'actif',
      synchroniseJson: true,
    };
  }),
};
writeFileSync(OUT_POOL, `${JSON.stringify(poolJson, null, 2)}\n`, 'utf8');

// ────────────────────────── 6. Construction du Récapitulatif Structuré Clé Pivot → ID 2IAM + Séquence → Commandes CHUB ──────────────────────────

function commandesAssocieesDe(it) {
  if (it.chubDemande) return [it.chubDemande];
  if (it.typeElement === 'ecran') return COMMANDES_CHUB_PAR_ECRAN[it.ecran] ?? [];
  if (it.attribut && COMMANDES_CONTEXTE_CONTROLE[it.attribut]) return COMMANDES_CONTEXTE_CONTROLE[it.attribut];
  return [];
}

// Regroupement par Clé Pivot (PF-J1A-*), trié par séquence minimale croissante (1..115),
// avec tri croissant des séquences à l'intérieur de chaque groupe Clé Pivot.
const groupesPivot = new Map();
for (const item of poolJson.items) {
  const arr = groupesPivot.get(item.clePivot) ?? [];
  arr.push(item);
  groupesPivot.set(item.clePivot, arr);
}
const GROUPES_PIVOT_TRIES = [...groupesPivot.entries()]
  .map(([clePivot, items]) => {
    items.sort((a, b) => a.seqCode - b.seqCode);
    const meta = PIVOT_META.get(clePivot);
    const toutesCommandesGroupe = [...new Set(items.flatMap((x) => commandesAssocieesDe(x)))];
    return {
      clePivot,
      minSeq: items[0].seqCode,
      objet: meta?.nom ?? items[0].ecran,
      fichier: meta?.fichier ?? items[0].fichierSource,
      items,
      toutesCommandesGroupe,
    };
  })
  .sort((a, b) => a.minSeq - b.minSeq || a.clePivot.localeCompare(b.clePivot));

// Commandes CHUB BPM (sur les 91 de demandes.mjs) non associées directement en 1:1 à l'un des 115 IDs 2IAM
const CHUB_DIRECTS_115 = new Set(poolJson.items.map((x) => x.chubDemande).filter(Boolean));
const CHUB_COMPLEMENTAIRES_BPM = DEMANDES_BPM
  .filter((d) => !CHUB_DIRECTS_115.has(d.demande))
  .map((d) => ({
    clePivot: PIVOTS_PAR_OBJET.get(d.demande)?.pivot ?? '—',
    demande: d.demande,
    domaine: d.domaine,
    methode: d.methode,
    route: `/api/mon-projet-de-vie${d.route}`,
    exposition: d.exposition ?? 'ecran',
  }))
  .sort((a, b) => a.clePivot.localeCompare(b.clePivot) || a.demande.localeCompare(b.demande));

function formaterCommandesCell(it) {
  const cmds = commandesAssocieesDe(it);
  if (cmds.length) {
    const tag = it.chubDemande ? '' : (it.typeElement === 'ecran' ? '*(Écran)* ' : '*(Form/Nav)* ');
    return `${tag}${cmds.map((c) => `\`${c}\``).join(', ')}`;
  }
  const el = ELEMENTS.find((x) => x.seqCode === it.seqCode);
  if (el?.routeUi) return `Navigation UI → \`${el.routeUi}\``;
  return 'UI locale (Classe A)';
}

const rendreTableGroupesPivot = (subset) => [
  '| Clé Pivot (`PF-J1A-*`) · Objet | ID `2IAM` (en propre) | Séq. | Rôle / Type | Toutes les commandes `CHUB` associées |',
  '| :--- | :--- | :---: | :--- | :--- |',
  ...subset.flatMap((g) => g.items.map((it, idx) => {
    const colPivot = idx === 0
      ? `**\`${g.clePivot}\`** · \`${g.objet}\``
      : `↳ \`${g.clePivot}\``;
    const roleTxt = it.typeElement === 'ecran'
      ? `Écran \`${it.ecran}\``
      : `${it.libelle} (\`${it.ecran}\`)`;
    return `| ${colPivot} | \`${it.id2iam}\` | **#${it.seqCode}** | ${roleTxt} | ${formaterCommandesCell(it)} |`;
  })),
].join('\n');

const TABLE_STRUCTUREE_PIVOT_MD = rendreTableGroupesPivot(GROUPES_PIVOT_TRIES);
const TABLE_STRUCTUREE_TRANCHES_MD = [
  ['5.1 Clés Pivots (séquence minimale #1 à #43)', GROUPES_PIVOT_TRIES.filter((g) => g.minSeq <= 43)],
  ['5.2 Clés Pivots (séquence minimale #44 à #79)', GROUPES_PIVOT_TRIES.filter((g) => g.minSeq >= 44 && g.minSeq <= 79)],
  ['5.3 Clés Pivots (séquence minimale #80 à #115)', GROUPES_PIVOT_TRIES.filter((g) => g.minSeq >= 80)],
].map(([titre, grp]) => `### ${titre}\n\n${rendreTableGroupesPivot(grp)}`).join('\n\n');

const TABLE_CHUB_COMPLEMENTAIRES_MD = [
  '| Clé Pivot (`PF-J1A-*`) | Demande `CHUB` BPM (hors ID `2IAM` direct) | Domaine | Méthode & Route | Exposition |',
  '| :---: | :--- | :--- | :--- | :---: |',
  ...CHUB_COMPLEMENTAIRES_BPM.map((c) => `| \`${c.clePivot}\` | \`${c.demande}\` | ${c.domaine} | \`${c.methode} ${c.route}\` | ${c.exposition} |`),
].join('\n');

// Extraction dédiée BPM .md (02a_Application_N3_BPM_Mon_Projet_de_Vie.md)
const fichiersBpmUniques = [...PIVOTS_PAR_FICHIER.entries()].sort((a, b) => a[0].localeCompare(b[0]));
const idsParPivot = new Map();
for (const item of poolJson.items) {
  const arr = idsParPivot.get(item.clePivot) ?? [];
  arr.push(item);
  idsParPivot.set(item.clePivot, arr);
}

const mdBpmLines = [
  '# Jambe 1 · Application N3 — Mon projet de vie (BPM) · Inventaire Clés Pivots `PF-J1A-*` & Mapping `2IAM`',
  '',
  `> **Clés Pivots exactes (identiques à \`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx\` onglet \`03b_J1_Apps_N3_Demo\`)** : **${LIGNES_PIVOT_BPM.length} objets & fonctions** sur **${fichiersBpmUniques.length} fichiers** (Back, SQL et Front Angular)`,
  `> **Couverture \`2IAM\` (\`forecast-bpm\` · SSOT \`"2IAM"\` · Pivot Autonome \`:3430\`)** : **${TOUS.length} séquences actives (\`1..${TOUS.length}\`)**, \`Σ(seq) = ${SOMME_SEQ}\`, **${ECRANS.length} écrans**, **${GROUPES_PIVOT_TRIES.length} Clés Pivots porteuses**, **${Object.keys(CONTRATS_CHUB_BPM).length} contrats CHUB documentés** sur **${DEMANDES_BPM.length} demandes BPM**, **27 fichiers Angular greffés en Anneau 1 pur**`,
  '> **Documents liés** : [Manuel BPM PDF `RJSF-BPM-01`](../../BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf) · [Manuel IA-First 3D](../../BPM_Mon_Projet_de_Vie/MANUEL-BPM-IA-FIRST-3D.md) · [Index Liens 3D](../../BPM_Mon_Projet_de_Vie/00_INDEX_BPM_ET_LIENS_3D.md) · [Cartographie Excel 2IAM BPM](../../2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx) · [Pilotage Plateforme Excel](../00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx)',
  '',
  '---',
  '',
  `## 1. Récapitulatif structuré par Clé Pivot \`PF-J1A-*\` → ID \`2IAM\` & Séquence (\`1..${TOUS.length}\`) → Toutes commandes \`CHUB\``,
  '',
  `> **Règle de tri** : regroupement strict par **Clé Pivot (\`PF-J1A-*\`)**, ordonné par **séquence minimale croissante (\`#1\` → \`#${TOUS.length}\`)** (avec retour arrière ponctuel uniquement pour maintenir ensemble tous les IDs \`2IAM\` d’une même Clé Pivot).`,
  '',
  TABLE_STRUCTUREE_PIVOT_MD,
  '',
  '---',
  '',
  `## 2. Complément des ${CHUB_COMPLEMENTAIRES_BPM.length} autres commandes \`CHUB\` BPM (\`demandes.mjs\` · couverture totale ${DEMANDES_BPM.length}/${DEMANDES_BPM.length})`,
  '',
  TABLE_CHUB_COMPLEMENTAIRES_MD,
  '',
  '---',
  '',
  '## 3. Index séquentiel plat `1..115` (`numSeq` croissant)',
  '',
  '| Clé Pivot | Seq | ID `2IAM` | Attribut | Type | Écran | Demande CHUB | Fichier source (ligne) |',
  '| :--- | ---: | :--- | :--- | :--- | :--- | :--- | :--- |',
  ...poolJson.items.map((it) => `| \`${it.clePivot}\` | ${it.seqCode} | \`${it.id2iam}\` | ${it.attribut ? `\`${it.attribut}\`` : '—'} | ${it.typeElement} | \`${it.ecran}\` | ${it.chubDemande ? `\`${it.chubDemande}\`` : '—'} | \`${it.fichierSource}:${it.ligneCode}\` |`),
  '',
  '---',
  '',
  '## 4. Inventaire exhaustif des objets BPM (Back, SQL & Front Angular — Clés Pivots exactes `PF-J1A-*`)',
  '',
  '| Clé Pivot | Nom de l’objet / fonction | Nature | Fichier source | IDs `2IAM` rattachés | Rôle résumé |',
  '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ...LIGNES_PIVOT_BPM.map((r) => {
    const linked = idsParPivot.get(r.pivot) ?? [];
    const tag2m = linked.length ? linked.map((x) => `\`#${x.seqCode}\``).join(', ') : '—';
    return `| \`${r.pivot}\` | \`${r.nom}\` | ${r.nature} | \`${r.fichier}\` | ${tag2m} | ${r.role || '—'} |`;
  }),
  '',
];
writeFileSync(OUT_MD_BPM, mdBpmLines.join('\n'), 'utf8');

// ────────────────────────── 7. Manuel IA-First 3D (indexable directement par 2M8) & Index 3D ──────────────────────────

mkdirSync(OUT_DIR_BPM, { recursive: true });

const sectionsEcransMd = ECRANS.map((e) => {
  const els = ELEMENTS.filter((x) => x.ecran === e.codeEcran);
  const rows = els.map((x) => {
    const params = x.requeteModele ? `\`${JSON.stringify(x.requeteModele)}\`` : '—';
    return `| \`${x.clePivot}\` | **#${x.seqCode}** | \`${x.id2iam}\` | \`${x.attribut}\` | ${x.libelle} | ${x.chubDemande ? `\`${x.chubDemande}\`` : 'Navigation / UI'} | ${params} |`;
  });
  return [
    `### Écran \`${e.codeEcran}\` — ${e.titre} [\`${e.clePivot}\` · \`${e.id2iam} / ${e.seqCode}\`]`,
    '',
    `- **Route Angular** : \`${e.route}\` · **Étape parcours** : Étape ${e.etape} · **Parent Sitemap** : ${e.parent ? `\`${e.parent}\`` : 'Point d’entrée racine'}`,
    `- **Composant source** : [\`${e.fichier}\`](../../../../${e.fichier}) · **Clé Pivot** : \`${e.clePivot}\``,
    `- **Rôle fonctionnel** : ${e.resume}`,
    '',
    ...(rows.length ? [
      '| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |',
      '| :--- | :---: | :--- | :--- | :--- | :--- | :--- |',
      ...rows,
      '',
    ] : ['*(Écran d’enveloppe / composition directe ; navigation via le cadre `mpv-cadre.ts` `PF-J1A-0531` · `#10..#20`.)*', '']),
  ].join('\n');
}).join('\n');

const sectionsContratsMd = Object.entries(CONTRATS_CHUB_BPM).map(([demande, c]) => {
  const pivotDemande = PIVOTS_PAR_OBJET.get(demande)?.pivot ?? 'PF-J1A-0081';
  const seqs = ELEMENTS.filter((x) => x.chubDemande === demande).map((x) => `\`${x.id2iam} / ${x.seqCode}\``);
  return [
    `### \`${demande}\` [\`${pivotDemande}\`]`,
    '',
    `- **Route interne CHUB** : \`${c.methodeHttp} ${c.route}\` · **Contrôles \`2IAM\` liés** : ${seqs.length ? seqs.join(', ') : '—'}`,
    `- **Règles métier** : ${c.reglesMetier.join(' ')}`,
    `- **Erreurs possibles** : ${c.erreursPossibles.map((e) => `\`${e}\``).join(', ')}`,
    '- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :',
    '```json',
    JSON.stringify(c.requeteModele, null, 2),
    '```',
    '- **Schéma d’entrée déclaratif (`schemaEntree`)** :',
    '```json',
    JSON.stringify(c.schemaEntree, null, 2),
    '```',
    '',
  ].join('\n');
}).join('\n');

const sectionsParcoursMd = PARCOURS_BPM.map((p, idx) => [
  `### Parcours ${idx + 1} — ${p.titre} (\`${p.id}\`)`,
  '',
  `> **Objectif** : ${p.objectif}`,
  '',
  ...p.etapes.map((st) => `${st.ordre}. **#${st.seqCode}** (\`${st.uiId}\` · \`${st.clePivot}\`${st.chubDemande ? ` → \`${st.chubDemande}\`` : ''}) — ${st.explication}`),
  '',
].join('\n')).join('\n');

const md3d = [
  '# Manuel Complet Utilisateur & IA-First 3D — Mon projet de vie (BPM · Jambe 1)',
  '',
  '> **Référence** : `RJSF-BPM-01` · **Version** : `1.0` · **Date** : 30 décembre 2026',
  `> **Projet \`2IAM\`** : \`forecast-bpm\` · **${TOUS.length} séquences (\`1..${TOUS.length}\`)**, \`Σ(seq) = ${SOMME_SEQ}\`, **${ECRANS.length} écrans**, **${Object.keys(CONTRATS_CHUB_BPM).length} contrats CHUB documentés avec schémas exacts**`,
  '> **Indexation 3D** : ce document est conçu pour être lu directement par un humain **et** indexé par l’organe `2M8` (`2M_DOC_sections_ia`) pour relier chaque paragraphe aux Clés Pivots `PF-J1A-*` et aux couples `id2IAM / numSeq`.',
  '',
  '## 1. Chaîne complète des liens de référence (3D : Doc ↔ Pivot ↔ Code ↔ `2IAM`)',
  '',
  '- **PDF officiel** : [RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf](./RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf)',
  '- **Portail des liens BPM** : [00_INDEX_BPM_ET_LIENS_3D.md](./00_INDEX_BPM_ET_LIENS_3D.md)',
  '- **Inventaire BPM Clés Pivots `PF-J1A-*`** : [02a_Application_N3_BPM_Mon_Projet_de_Vie.md](../Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md)',
  '- **Inventaire complet Jambe 1 N3** : [02_Applications_N3_Jambe_1_Demo.md](../Plateforme_Forecast/03_Jambe_1/02_Applications_N3_Jambe_1_Demo.md)',
  '- **Classeur Pilotage Plateforme** : [00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx](../Plateforme_Forecast/00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx)',
  '- **Classeur Cartographie `2IAM` BPM** : [03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx](../2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx)',
  '- **Manuel JSON vivant RAM (`< 1 ms`)** : [mon-projet-de-vie.manuel-2iam.json](../../../../api/data/2iam/mon-projet-de-vie.manuel-2iam.json)',
  '- **Pool JSON IDs `2IAM` BPM** : [mon-projet-de-vie.ids-2iam.json](../../../../api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json)',
  '- **Lockfile séquences `1..115`** : [2iam-mapping-bpm.lock.json](../../../../api/data/2iam/2iam-mapping-bpm.lock.json)',
  '- **Règles métier & comptabilité sources** : [MON-PROJET-DE-VIE.md](../../../MON-PROJET-DE-VIE.md) · [COMPTABILITE-PROJET-DE-VIE.md](../../../COMPTABILITE-PROJET-DE-VIE.md) · [FINANCEMENT-PROJETS.md](../../../FINANCEMENT-PROJETS.md)',
  '- **Architecture & Protocole `2IAM`** : [RJSF-DA-00](../../02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf) · [RJSF-DA-01](../../02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf) · [RJSF-J2-2M-03](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf) · [RJSF-J2-2M-04](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf)',
  '',
  '## 2. Règles métier fondamentales de Mon projet de vie (BPM)',
  '',
  '- **Parcours en 6 étapes (`PF-J1A-0531`)** : `0. Mon quotidien & Prévisions`, `1. Préparer le cycle (Budget récurrent)`, `2. Vivre le cycle (Mouvements, Plafonds, Postes, Calendrier, Tâches)`, `3. Mener mes projets (Projets de la vie, Fiche projet, Règlements)`, `4. Clôturer le cycle (Clôture, Réglages, Bilans)`, `5. Faire grandir mon patrimoine (Patrimoine, Actifs, Objectif & Projection, Objectifs datés)`.',
  '- **Verrou de clôture séquentielle (`CYCLE_AWAITING_CLOSURE`)** : dès qu’un cycle passé est terminé et non clos, aucune écriture n’est acceptée dans le mois courant tant que les cycles antérieurs n’ont pas été clôturés dans l’ordre (écran `mpv-cloture` · `PF-J1A-0533` · `N3BPM61END / 7`).',
  '- **Double destination comptable** : une dépense/entrée imputée au **Cycle** affecte le résultat du cycle (capitalisé au Patrimoine à la clôture) ; imputée au **Patrimoine**, elle ajuste directement `bpm.patrimoineDisponible` sans toucher au cycle ni aux plafonds.',
  '- **Enveloppes et parts** : réserver une enveloppe ou une part de tâche ne crée aucun flux financier ; seuls les flux validés sur les tâches consomment la trésorerie. Le budget restant d’une tâche est calculé au prorata du temps restant.',
  '- **Plafonds automatiques (non bloquants)** : créés automatiquement au niveau du total des entrées récurrentes mensuelles lors de la première charge ; un retrait explicite les passe à `removed` sans réinitialisation ultérieure.',
  '- **Idempotence & Concurrence optimiste** : toute création exige `requestKey` (clé unique) ; toute modification/suppression exige `expectedRevision` (`409 STALE_VERSION` en cas d’accès concurrent).',
  '- **Protocole `2IAM` Pivot Autonome (`:3430`)** : l’IA interroge `CHUB.2IAM.SITEMAP.LIRE` + `CHUB.2IAM.ECRANS.LIRE` (`idProjet: "forecast-bpm"`) puis exécute via `CHUB.2IAM.PROTOCOLE.EXECUTER` (Dispatcheur `:3400` → Service Autonome `2IAM` `:3430` → Dispatcheur `:3400` → Jambe 1 `:3410`) avec sa session HMAC unique et verrou `protocole.iso_strict`, sans aucune dépendance à la Jambe 2.',
  '',
  '## 3. Cartographie écran par écran (18 écrans · Clés Pivots · `id2IAM / numSeq` · Paramètres CHUB)',
  '',
  sectionsEcransMd,
  '## 4. Parcours opérationnels complets (Humain & IA · 8 scénarios guidés)',
  '',
  sectionsParcoursMd,
  `## 5. Récapitulatif structuré Clé Pivot → ID \`2IAM\` & Séquence (\`1..${TOUS.length}\`) → Toutes commandes \`CHUB\``,
  '',
  `> Regroupé par **Clé Pivot (\`PF-J1A-*\`)** et trié par **séquence croissante (\`#1\` → \`#${TOUS.length}\`)** avec retour arrière uniquement pour garder ensemble tous les IDs \`2IAM\` d’une même Clé Pivot.`,
  '',
  TABLE_STRUCTUREE_TRANCHES_MD,
  '',
  `### 5.4 Complément des ${CHUB_COMPLEMENTAIRES_BPM.length} autres commandes \`CHUB\` BPM (\`91 / 91\` = 100 % de \`demandes.mjs\`)`,
  '',
  TABLE_CHUB_COMPLEMENTAIRES_MD,
  '',
  '## 6. Référence des contrats CHUB BPM (schémas d’entrée exacts & exemples JSON)',
  '',
  sectionsContratsMd,
].join('\n');
writeFileSync(OUT_MD_3D, md3d, 'utf8');

// ────────────────────────── 7b. Génération 100 % code-driven du Chapitre 6 PDF RJSF-BPM-01 ──────────────────────────

const tableContrats43Pdf = [
  '| Domaine | Demande `CHUB` exacte | Clé Pivot | Méthode & Route | Séq(s) `2IAM` | Champs requis / clés |',
  '| :--- | :--- | :---: | :--- | :---: | :--- |',
  ...Object.entries(CONTRATS_CHUB_BPM).map(([demande, c]) => {
    const metaDem = DEMANDES_BPM_MAP.get(demande);
    const pivot = PIVOTS_PAR_OBJET.get(demande)?.pivot ?? '—';
    const seqs = ELEMENTS.filter((x) => x.chubDemande === demande).map((x) => `\`#${x.seqCode}\``);
    const req = (c.schemaEntree?.required ?? []).map((k) => `\`${k}\``);
    const props = Object.keys(c.schemaEntree?.properties ?? {}).filter((k) => !(c.schemaEntree?.required ?? []).includes(k)).slice(0, 3).map((k) => `\`${k}\``);
    const champs = req.length ? `**Requis** : ${req.join(', ')}${props.length ? ` · opt. ${props.join(', ')}` : ''}` : (props.length ? `Opt. : ${props.join(', ')}` : '`{}`');
    return `| ${metaDem?.domaine ?? '—'} | \`${demande}\` | \`${pivot}\` | \`${c.methodeHttp} ${c.route.replace('/api/mon-projet-de-vie', '')}\` | ${seqs.length ? seqs.join(', ') : '—'} | ${champs} |`;
  }),
].join('\n');

const ch06Pdf = [
  '---',
  'titre: Contrats CHUB, Récapitulatif Structuré Clés Pivots ↔ 2IAM & Index 3D',
  'courant: Contrats CHUB & Récapitulatif Structuré',
  'chapeau: Découverte autonome des 43 contrats CHUB documentés, récapitulatif structuré intégral des 69 Clés Pivots englobant les 115 IDs 2IAM (ID en propre + Séquence + toutes les commandes CHUB associées), complément des 48 autres commandes BPM (91/91) et index alphabétique.',
  'image: la boucle 3D complète de BPM reliant Documentation, Clés Pivots PF-J1A-*, Pivot Autonome 2IAM (:3430) et Jambe 1 (:3410)',
  '---',
  '## Comment l’IA sait exactement quels paramètres envoyer à `CHUB`',
  '',
  'Dans **RJS Forecast + `2IAM` v2.0.0**, l’IA **n’invente jamais un paramètre**. Elle suit une **chaîne de découverte déterministe en 3 appels de lecture** vers le **Service Autonome `2IAM` (`:3430`, routé automatiquement par `:3400`)** :',
  '',
  '1. **Découvrir les écrans et chemins (`CHUB.2IAM.SITEMAP.LIRE`)** : avec `{ "idProjet": "forecast-bpm" }`, l’IA obtient les **`18` écrans** (`mpv-quotidien` à `mpv-projet`), leurs routes, leurs parents et le calcul de plus court chemin ;',
  '2. **Lire les contrôles et leurs contrats amont exacts (`CHUB.2IAM.ECRANS.LIRE`)** : avec `{ "idProjet": "forecast-bpm", "codeEcran": "mpv-objectifs-dates" }`, chaque contrôle retourné porte directement son **`seqCode`** (`37`), son **`id2iam`** (`N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE`), sa **`clePivot`** (`PF-J1A-0112`) et son bloc **`contratAmont`** extrait de `2M_elements_detail.proprietes_element` (`cibleAmont`, `requeteModele`, `schemaEntree`, `reglesMetier`, `erreursPossibles`) ;',
  '3. **Compléter avec le manuel vivant (`CHUB.2IAM.MANUEL.LIRE`)** : avec `{ "appCode": "mon-projet-de-vie" }`, l’IA récupère en `< 1 ms` le manuel JSON validé (`18` écrans, `97` contrôles, `8` parcours guidés) et peut interroger les sections 3D indexées dans `"2IAM"."2M_DOC_sections_ia"`.',
  '',
  '{{figure: chaine3dBpm2iam | Boucle 3D intégrale BPM ↔ Pivot Autonome 2IAM (:3430) : Axe X (Documentation PDF/MD 3D), Axe Y (Clés Pivots PF-J1A-* & Classeurs Excel), Axe Z (SSOT "2IAM" 115 séquences · 27 vues Anneau 1 pur · 43 contrats CHUB / 91 demandes BPM) et exécution 100 % ISO vers Jambe 1 (:3410). :: L’IA découvre ses paramètres de façon autonome, même lorsque la Jambe 2 est éteinte.}}',
  '',
  `## Référentiel synthétique exact des ${Object.keys(CONTRATS_CHUB_BPM).length} contrats \`CHUB\` BPM documentés`,
  '',
  'Ce tableau est **généré directement depuis le code source** (`scripts/donnees-contrats-chub-bpm.mjs`, `api/src/modules/mon-projet-de-vie/demandes.mjs` et `api/data/2iam/bpm.catalogue-2iam.json`) — **zéro écart garanti** :',
  '',
  tableContrats43Pdf,
  '',
  `## Récapitulatif structuré des clés : Clé Pivot (\`PF-J1A-*\`) → ID \`2IAM\` (en propre) & Séquence (\`#1..#${TOUS.length}\`) → Toutes commandes \`CHUB\``,
  '',
  `Ce tableau rassemble de façon **structurée** l’intégralité des **${GROUPES_PIVOT_TRIES.length} Clés Pivots** porteuses des **${TOUS.length} IDs \`2IAM\`** (\`Σ(seq) = ${SOMME_SEQ}\`). Chaque **Clé Pivot** englobe tous ses **IDs \`2IAM\` en propre** avec leur **numéro de séquence (\`#\`) juste à côté**, et en face **toutes les commandes \`CHUB\` associées** (toutes les commandes invoquées lorsqu’une clé/un écran en porte plusieurs). Le rangement suit l’ordre croissant des séquences (\`#1\` → \`#${TOUS.length}\`), en revenant en arrière uniquement pour maintenir groupés tous les IDs d’une même Clé Pivot :`,
  '',
  TABLE_STRUCTUREE_PIVOT_MD,
  '',
  `### Complément exhaustif des ${CHUB_COMPLEMENTAIRES_BPM.length} autres commandes \`CHUB\` BPM (\`91 / 91\` = 100 % de \`demandes.mjs\`)`,
  '',
  'Pour garantir une exhaustivité de **100 %** sur les `91` demandes `CHUB.*` déclarées dans `api/src/modules/mon-projet-de-vie/demandes.mjs`, voici les `48` commandes BPM complémentaires (principalement back-office et sous-actions de fiches), chacune rattachée à sa Clé Pivot exacte :',
  '',
  TABLE_CHUB_COMPLEMENTAIRES_MD,
  '',
  '## Preuves de réconciliation et de conformité certifiées',
  '',
  '- **Anneau 1 pur & Shadow Workspace 27/27** : les `27` fichiers Angular BPM portent **`105` attributs de séquence pure (`1..94`)** et **`0` identifiant long**. L’aller-retour `1..94 → id2IAM → 1..94` dans le Shadow Workspace est prouvé **bit-à-bit SHA-256** sur `27/27` fichiers ;',
  '- **Parité mathématique SSOT `"2IAM"`** : **`115` séquences actives (`1..115`, sentinelle `0`)**, `Σ(seq) = 115 × 116 / 2 = 6 670`, parité SQL ≡ Lockfile ≡ Pool JSON ≡ Excel **`03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx`** ;',
  '- **Architecture 4/4 & Herméticité** : exécution `2IAM` via le **Pivot Autonome `:3430`** (`100 %` agnostique des jambes, prouvé par `2iam-pivot-autonome-option-b.test.mjs`), **Moteur Autonome de Financement `:3440`** (`0` dépendance `pg_depend`, prouvé par `financement-autonome-3a.test.mjs`) et scellement `controle:gel-jambe1` à **`1 381 / 1 381` (`0` anomalie)**.',
  '',
  '## Table des figures',
  '',
  '{{liste: figures}}',
  '',
  '## Index alphabétique des clés `PF-J1A-*`, identifiants `2IAM` et demandes `CHUB`',
  '',
  '{{liste: index}}',
  '',
].join('\n');
writeFileSync(OUT_CH06_PDF, ch06Pdf, 'utf8');

const index3d = [
  '# Portail de Navigation 3D — Application BPM (« Mon projet de vie » · Jambe 1)',
  '',
  '> Point d’entrée unique reliant **toute la documentation**, **toutes les Clés Pivots `PF-J1A-*`**, **tous les attributs `2IAM` (`1..115`, `Σ = 6 670`)** et **tous les contrats CHUB** de l’application **Mon projet de vie (BPM)**.',
  '',
  '## 1. Artefacts principaux BPM (cliquables)',
  '',
  '| Axe 3D | Artefact | Rôle | Lien |',
  '| :---: | :--- | :--- | :--- |',
  '| **X (Doc)** | **Manuel Officiel BPM (PDF)** | Manuel complet illustré (6 étapes, 18 écrans, règles comptables, 8 parcours, contrats CHUB, table `PF-J1A-* ↔ 2IAM`) | [RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf](./RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf) |',
  '| **X (IA 3D)** | **Manuel IA-First 3D (`.md`)** | Version Markdown structurée indexée dans `"2IAM"."2M_DOC_sections_ia"` par `2M8` | [MANUEL-BPM-IA-FIRST-3D.md](./MANUEL-BPM-IA-FIRST-3D.md) |',
  `| **Y (Pivot)** | **Inventaire BPM Clés Pivots (\`.md\`)** | Extraction dédiée des \`${LIGNES_PIVOT_BPM.length}\` objets BPM avec leurs Clés Pivots exactes \`PF-J1A-*\` + tableau structuré \`Pivot → ID 2IAM + Séq. → CHUB\` | [02a_Application_N3_BPM_Mon_Projet_de_Vie.md](../Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md) |`,
  '| **Y (Pivot)** | **Inventaire Jambe 1 N3 (`.md`)** | Inventaire complet Jambe 1 N3 (`PF-J1A-0001..2309`) | [02_Applications_N3_Jambe_1_Demo.md](../Plateforme_Forecast/03_Jambe_1/02_Applications_N3_Jambe_1_Demo.md) |',
  '| **Y (Excel)** | **Pilotage Plateforme Forecast (`.xlsx`)** | Classeur maître 18 onglets (onglet `03b_J1_Apps_N3_Demo`) | [00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx](../Plateforme_Forecast/00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx) |',
  `| **Y/Z (Excel)** | **Cartographie \`2IAM\` BPM (\`.xlsx\`)** | Classeur dédié \`forecast-bpm\` (\`6\` onglets dont vue structurée Pivot → ID \`2IAM\` + Séq. → CHUB, \`115\` séquences, \`18\` écrans, \`${Object.keys(CONTRATS_CHUB_BPM).length}\` contrats CHUB exacts / \`${DEMANDES_BPM.length}\` demandes BPM, \`8\` parcours, \`=SUM=6 670\`) | [03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx](../2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx) |`,
  '| **Z (RAM)** | **Manuel JSON vivant `2IAM`** | Servi en `< 1 ms` par `CHUB.2IAM.MANUEL.LIRE` (`appCode: mon-projet-de-vie`) | [mon-projet-de-vie.manuel-2iam.json](../../../../api/data/2iam/mon-projet-de-vie.manuel-2iam.json) |',
  '| **Z (RAM)** | **Pool JSON IDs `2IAM` BPM** | Pool `115` IDs + lignes de code exactes (`CHUB.2IAM.IDS.POOL.LIRE`) | [mon-projet-de-vie.ids-2iam.json](../../../../api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json) |',
  '| **Z (Moteur)** | **Catalogue & Lockfile `2IAM` BPM** | Source d’import SSOT `"2IAM"` + lockfile déterministe SHA-256 | [bpm.catalogue-2iam.json](../../../../api/data/2iam/bpm.catalogue-2iam.json) · [2iam-mapping-bpm.lock.json](../../../../api/data/2iam/2iam-mapping-bpm.lock.json) |',
  '',
  '## 2. Documentation métier, architecture et protocole associée',
  '',
  '- **Docs métier BPM du dépôt** : [MON-PROJET-DE-VIE.md](../../../MON-PROJET-DE-VIE.md) · [COMPTABILITE-PROJET-DE-VIE.md](../../../COMPTABILITE-PROJET-DE-VIE.md) · [FINANCEMENT-PROJETS.md](../../../FINANCEMENT-PROJETS.md)',
  '- **Architecture Plateforme** : [RJSF-DA-00](../../02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf) · [RJSF-DA-01](../../02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf) · [RJSF-MR-01](../../02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf) · [RJSF-MR-02](../../02_Architecture/1_Socle_et_Moteurs/RJSF-MR-02_Moteur-de-Financement_Manuel-de-reference.pdf)',
  '- **Protocole & Moteur `2IAM` v2.0** : [INDEX_2IAM_v0.3.md](../../01_Methodes_et_Technologies/2_2IAM/INDEX_2IAM_v0.3.md) · [RJSF-J2-2M-01](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf) · [RJSF-J2-2M-02](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf) · [RJSF-J2-2M-03](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf) · [RJSF-J2-2M-04](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf)',
  '- **Règles de nommage & Cartographie globale** : [01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx](../2IAM/01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx) · [00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx](../../00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx)',
  '',
  '## 3. Code source principal BPM (Jambe 1 · Gelé SHA-256 re-scellé)',
  '',
  '- **Déclaration & Parcours Angular** : [mpv.application.ts](../../../../web/src/app/mon-projet-de-vie/mpv.application.ts) · [mpv-parcours.ts](../../../../web/src/app/mon-projet-de-vie/mpv-parcours.ts) · [mpv-cadre.ts](../../../../web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts)',
  '- **Catalogue & Routes Back CHUB (91 demandes)** : [demandes.mjs](../../../../api/src/modules/mon-projet-de-vie/demandes.mjs) · [routes.mjs](../../../../api/src/modules/mon-projet-de-vie/routes.mjs)',
  '- **Lectures & Calculs SQL BPM** : [14-projet-de-vie.sql](../../../../base-de-donnees/objets/14-projet-de-vie.sql) · [15-projets-finances.sql](../../../../base-de-donnees/objets/15-projets-finances.sql)',
  '- **Preuve automatisée Bi-CHUB Cross-Leg** : [2iam-lot7b-bpm-greffe-bi-chub.test.mjs](../../../../api/test/2iam-lot7b-bpm-greffe-bi-chub.test.mjs)',
  '',
].join('\n');
writeFileSync(OUT_INDEX_3D, index3d, 'utf8');

console.log(JSON.stringify({
  ok: true,
  totalSequences: TOUS.length,
  sommeSeq: SOMME_SEQ,
  totalEcrans: ECRANS.length,
  totalElements: ELEMENTS.length,
  totalParcours: PARCOURS_BPM.length,
  totalContratsChubDocumentes: Object.keys(CONTRATS_CHUB_BPM).length,
  totalObjetsPivotBpm: LIGNES_PIVOT_BPM.length,
  validationManuel: validManuel,
  fichiersGeneres: [
    path.relative(ROOT, OUT_CATALOGUE),
    path.relative(ROOT, OUT_MANUEL),
    path.relative(ROOT, OUT_POOL),
    path.relative(ROOT, OUT_MD_BPM),
    path.relative(ROOT, OUT_MD_3D),
    path.relative(ROOT, OUT_INDEX_3D),
  ],
}, null, 2));
