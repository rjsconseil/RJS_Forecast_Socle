// Garde-fou du moteur (règles M_ / m_ / M_EXT_ — Architecture V2).
// Vérifie statiquement l'intégralité du dépôt :
//   1. INTERDICTION M_ / m_ HORS PÉRIMÈTRE MOTEUR :
//      - aucun fichier ne peut commencer par « M_ » ou « m_ » hors des dossiers moteur ;
//      - aucun objet SQL (TABLE, VIEW, FUNCTION, PROCEDURE, TRIGGER, INDEX) ne peut être déclaré sous « M_… »
//        hors de m_moteur/base-de-donnees/ ;
//      - aucune déclaration JS/TS (function, class, const/let/var, export) ne peut porter un identifiant
//        commençant par « M_ » ou « m_ » hors du périmètre moteur, à la SEULE exception des branchements
//        d'extensions « M_EXT_… » conformes à la grammaire officielle.
//   2. GRAMMAIRE STRICTE M_EXT_ :
//      - bus racine :         M_EXT_<bus>         (ex. M_EXT_flows, M_EXT_items, M_EXT_points, M_EXT_rules)
//      - étage DAG ordonné :  M_EXT_<0-9>_<nom>   (ex. M_EXT_0_movements, M_EXT_1_flows, M_EXT_2_envelopes)
//      - levier / hook typé : M_EXT_<C|G|H|T|L>_<Nom> (Catalogue, Garde, Hook, Transform, Levier)
//   3. DAG STRICT M_EXT_{0-9}_ (j < k) :
//      - un objet ou une branche d'étage k ne peut référencer aucun étage M_EXT_j_* avec j >= k.
//   4. ISOLATION DES IMPORTS MOTEUR (`m_moteur/api/`, `m_moteur/shared/`) :
//      - aucun import relatif vers `api/src/modules/`, `api/src/produit/` ou `shared/produit/`.
//   5. ANTI-FUITES PRODUIT DANS LE MOTEUR (`m_moteur/api/`, `m_moteur/shared/`, `m_moteur/base-de-donnees/`) :
//      - aucune référence aux tables métier RJS Forecast (`CL_bpm_compositions`, `MP_*`, `PT_*`, `MQ_operations`,
//        `MB_recurrences`, `MB_cost_centers`, `MB_budgets`, `FN_abandons`) ni aux routes/chemins produit
//        (`/bpm-astra`, `/mon-projet-de-vie`, `astra-parts.ts`). Le vocabulaire financier/forecast (`M_envelopes`,
//        `M_budget_caps`, `budgetId`) et l'outillage Angular (D1/D3) restent pleinement légitimes.
//   6. ZÉRO PISTON MORT `M_EXT_{0-9}_*` :
//      - chaque bus d'étage 0 déclaré dans `M_EXT_C_stage0Contracts` doit être alimenté par au moins un module
//        (`api/src/modules/`) ET consommé dans `m_moteur/base-de-donnees/` ;
//      - chaque étage SQL `M_EXT_<k>_*` (k >= 1) défini dans `m_moteur/base-de-donnees/*.sql` doit être référencé
//        hors de son fichier de définition (par `base-de-donnees/objets/` ou un étage supérieur).
//
//
// Le moteur de Financement (`F_` / `f_` / `F_EXT_`) suit les mêmes règles, avec son propre contrôle : `f_moteur/f_control.mjs`.
//
// Usage :
//   node scripts/controle-moteur.mjs --verifier
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RE_EXT_BUS, RE_EXT_ETAGE, RE_EXT_TYPED, estNomMExtValide } from '../m_moteur/shared/m_grammar.mjs';
import { FICHES } from '../m_moteur/shared/m_registrations.mjs';
import { f_controlSources } from '../f_moteur/f_control.mjs';

export { RE_EXT_BUS, RE_EXT_ETAGE, RE_EXT_TYPED, estNomMExtValide };

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');

/** Préfixes de chemins relatifs autorisés à déclarer des éléments du moteur (`M_` / `m_`). */
export const PERIMETRES_MOTEUR = [
  'm_moteur/base-de-donnees/',
  'm_moteur/api/',
  'm_moteur/shared/',
  'scripts/controle-moteur.mjs',
  'api/test/',
];

const DOSSIERS_SCANNES = ['m_moteur', 'base-de-donnees', 'api/src', 'shared', 'scripts', 'web/src'];
const EXTENSIONS_CODE = new Set(['.mjs', '.js', '.ts', '.sql']);
const DOSSIERS_IGNORES = new Set(['node_modules', 'dist', '.angular', 'sauvegardes', 'contenus']);

/** Identifiants/tables/chemins strictement spécifiques au produit RJS Forecast, interdits dans le moteur (Règle 5). */
export const RE_FUITE_PRODUIT_MOTEUR = /\b(?:CL_bpm_compositions|bpmCompositionId|MP_core_projects|MP_tasks|PT_patrimoines|PT_capitalizations|PT_life_goals|MQ_operations|MB_recurrences|MB_cost_centers|MB_budgets|FN_abandons|FN_envelope_rules)\b|\/bpm-astra\b|\/mon-projet-de-vie\b|astra\/astra-parts\.ts/;

const PREFIXES_DE_FORECAST = ['[Mm]', 'CL', 'MP', 'MQ', 'MB', 'PT', 'FN', 'REG', 'SY', 'AA', ...FICHES.flatMap((f) => (f.section ? [f.section.prefix] : []))];

/** Ce que Forecast dit au contrôle du moteur de Financement : où lire, qui parle à ce moteur, et les mots qui n'y entrent jamais. */
export const CONTROLE_FINANCEMENT = {
  folders: DOSSIERS_SCANNES,
  // Le relais N2, la prise d'installation SQL, le contrôle d'intégrité de base et le répertoire des objets (lecture seule) parlent au
  // moteur `F_` ; aucun autre fichier Forecast.
  callers: [
    'scripts/controle-moteur.mjs',
    'scripts/controle-calculs-js.mjs',
    'scripts/empaqueter-moteurs.mjs',
    'scripts/generer-repertoire-documentation.mjs',
    'api/src/modules/financement/index.mjs',
    'base-de-donnees/installation/financement.mjs',
    'base-de-donnees/objets/10-financement-fn.sql',
    'base-de-donnees/scripts/verifier.mjs',
    'shared/moteurs-autonomes/adaptateur-financement.mjs',
  ],
  ignored: ['sauvegardes'],
  hostWords: new RegExp(`(?<![\\w$])(?:${PREFIXES_DE_FORECAST.join('|')})_[A-Za-z]\\w*|/bpm-astra\\b|/mon-projet-de-vie\\b|\\brjs\\b`),
};

/** Étages SQL autonomes de `M_` volontairement relayés dans Forecast par un moteur dédié (M8 → moteur `F_`), mais conservés pour l'extractibilité de `M_`. */
const ETAGES_RELAYES_EXTERNE = new Set(['M_EXT_2_envelopes']);

export function estDansPerimetreMoteur(relPath) {
  const norm = relPath.split(path.sep).join('/');
  return PERIMETRES_MOTEUR.some((p) => (p.endsWith('/') ? norm.startsWith(p) : norm === p));
}

function listerFichiers(rootDir, sousDossiers = DOSSIERS_SCANNES) {
  const result = [];
  const marcher = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (DOSSIERS_IGNORES.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        marcher(full);
      } else if (EXTENSIONS_CODE.has(path.extname(entry.name))) {
        result.push(full);
      }
    }
  };
  for (const d of sousDossiers) marcher(path.join(rootDir, d));
  return result.sort();
}

function retirerCommentairesJS(texte) {
  return texte
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
}

function retirerCommentairesSQL(texte) {
  return texte
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, '');
}

/**
 * Extrait les définitions SQL d'étages `M_EXT_<k>_<nom>` et vérifie que leur corps ne référence aucun
 * `M_EXT_<j>_<autre>` avec `j >= k`.
 */
export function verifierDagMExt(texte, relPath) {
  const problemes = [];
  const propre = retirerCommentairesSQL(texte);
  // 1. Vues / fonctions / procédures SQL définissant un étage M_EXT_<k>_...
  const defs = /CREATE\s+(?:OR\s+REPLACE\s+)?(?:VIEW|MATERIALIZED\s+VIEW|FUNCTION|PROCEDURE)\s+"?(M_EXT_([0-9])_[a-z][a-z0-9_]*)"?\b([\s\S]*?)(?:;\s*(?=\n|$)|(?=\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:VIEW|FUNCTION|PROCEDURE|TRIGGER|TABLE)))/gi;
  for (const m of propre.matchAll(defs)) {
    const nom = m[1];
    const k = Number(m[2]);
    const corps = m[3];
    for (const ref of corps.matchAll(/\b(M_EXT_([0-9])_[a-z][a-z0-9_]*)\b/g)) {
      const cible = ref[1];
      const j = Number(ref[2]);
      if (cible === nom) continue;
      if (j >= k) {
        problemes.push(`${relPath} : violation DAG M_EXT_ — l'étage ${nom} (k=${k}) ne peut pas référencer ${cible} (j=${j} >= ${k}).`);
      }
    }
  }
  return problemes;
}

/**
 * Analyse un répertoire racine selon les règles du moteur `M_` / `m_` / `M_EXT_`.
 * @param {string} [rootDir]
 * @param {{ sousDossiers?: string[], interdireOutils?: boolean, verifierPistonsMorts?: boolean }} [options]
 */
export function analyserMoteur(rootDir = ROOT, {
  sousDossiers = DOSSIERS_SCANNES,
  interdireOutils = true,
  verifierPistonsMorts = rootDir === ROOT,
} = {}) {
  const fichiers = listerFichiers(rootDir, sousDossiers);
  const problemes = [];
  const extensions = new Set();
  const busEtage0Declares = new Set();
  const busEtage0Alimentes = new Set();
  const busEtage0Consommes = new Set();
  const etagesSqlDefinis = new Map(); // nom -> relPath
  const etagesSqlReferences = new Map(); // nom -> Set<relPath>

  for (const full of fichiers) {
    const rel = path.relative(rootDir, full).split(path.sep).join('/');
    const base = path.basename(full);
    const ext = path.extname(full);
    const dansMoteur = estDansPerimetreMoteur(rel);
    const contenu = fs.readFileSync(full, 'utf8');

    // 1a. Nom de fichier commençant par M_ ou m_ hors périmètre moteur.
    if (!dansMoteur && /^[Mm]_/.test(base)) {
      problemes.push(`${rel} : nom de fichier réservé au moteur (préfixe M_/m_ interdit hors du périmètre moteur).`);
    }

    // 2. Grammaire stricte de tous les identifiants M_EXT_* (hors commentaires et hors préfixe nu 'M_EXT_').
    const sansCom = ext === '.sql' ? retirerCommentairesSQL(contenu) : retirerCommentairesJS(contenu);
    if (rel !== 'scripts/controle-moteur.mjs') {
      for (const m of sansCom.matchAll(/\b(M_EXT_[A-Za-z0-9_]+)\b/g)) {
        const ident = m[1];
        if (!estNomMExtValide(ident)) {
          problemes.push(`${rel} : identifiant « ${ident} » non conforme à la grammaire M_EXT_ (attendu M_EXT_<bus>, M_EXT_<0-9>_<nom> ou M_EXT_<C|G|H|T|L>_<Nom>).`);
        } else {
          extensions.add(ident);
        }
      }
    }

    if (ext === '.sql') {
      // 1b. Déclaration SQL d'objet M_* hors m_moteur/base-de-donnees/.
      if (!dansMoteur) {
        const reSql = /CREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|VIEW|MATERIALIZED\s+VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(M_\w+)"?/gi;
        for (const m of sansCom.matchAll(reSql)) {
          problemes.push(`${rel} : déclaration SQL « ${m[1]} » interdite hors de m_moteur/base-de-donnees/ (préfixe M_ réservé au moteur).`);
        }
      }
      // 3. DAG strict sur les définitions SQL d'étages M_EXT_{0-9}_*.
      problemes.push(...verifierDagMExt(contenu, rel));
      if (interdireOutils && /\boutils\./i.test(sansCom)) {
        problemes.push(`${rel} : référence au schéma obsolète « outils. » (le moteur vit dans current_schema() sous M_*).`);
      }
    } else {
      // 1c. Déclarations JS/TS de symboles M_* ou m_* hors périmètre moteur (sauf M_EXT_* valides).
      if (!dansMoteur) {
        const lignes = sansCom.split('\n');
        const reDecl = /\b(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\*?\s+|class\s+|(?:const|let|var)\s+)([Mm]_[A-Za-z0-9_]+)\b/g;
        lignes.forEach((ligne, idx) => {
          for (const m of ligne.matchAll(reDecl)) {
            const nom = m[1];
            if (nom.startsWith('M_EXT_') && estNomMExtValide(nom)) continue;
            problemes.push(`${rel}:${idx + 1} : identifiant « ${nom} » interdit hors du périmètre moteur (préfixe M_/m_ réservé au moteur).`);
          }
        });
      }
      if (interdireOutils && rel !== 'scripts/controle-moteur.mjs' && rel !== 'scripts/controle-procedures.mjs' && /\boutils\."?(?:FUNC|PROC|PARAM)_/.test(sansCom)) {
        problemes.push(`${rel} : référence au schéma obsolète « outils. » (le moteur vit dans current_schema() sous M_*).`);
      }
      // 4. Isolation stricte du moteur JS (`m_moteur/api/`, `m_moteur/shared/`, et noyau autonome `m_moteur/base-de-donnees/` hors `m_installer.mjs`) :
      //    aucun import relatif vers `api/src/modules/`, `api/src/produit/`, `shared/produit/`, `base-de-donnees/schema/`, `base-de-donnees/installation/` ou `scripts/`.
      if (
        rel.startsWith('m_moteur/api/')
        || rel.startsWith('m_moteur/shared/')
        || (rel.startsWith('m_moteur/base-de-donnees/') && rel !== 'm_moteur/base-de-donnees/m_installer.mjs')
      ) {
        const reImp = /(?:from|import)\s*\(?\s*['"](\.\.?\/[^'"]+)['"]/g;
        for (const m of sansCom.matchAll(reImp)) {
          const cible = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
          if (
            cible.startsWith('api/src/modules/')
            || cible.startsWith('api/src/produit/')
            || cible.startsWith('shared/produit/')
            || cible.startsWith('base-de-donnees/schema/')
            || cible.startsWith('base-de-donnees/installation/')
            || cible.startsWith('scripts/')
          ) {
            problemes.push(`${rel} : violation d’isolation moteur — import interdit vers « ${cible} » (le moteur doit rester 100 % agnostique du métier).`);
          }
        }
      }
    }

    // 5. Anti-fuites produit dans le moteur (tables métier RJS Forecast et routes produit interdites).
    //    `m_moteur/base-de-donnees/m_tables.mjs` porte exclusivement la table historique `M_TABLE_RENAMES`.
    if (
      (rel.startsWith('m_moteur/api/') || rel.startsWith('m_moteur/shared/') || rel.startsWith('m_moteur/base-de-donnees/'))
      && rel !== 'm_moteur/base-de-donnees/m_tables.mjs'
    ) {
      const mFuite = RE_FUITE_PRODUIT_MOTEUR.exec(sansCom);
      if (mFuite) {
        problemes.push(`${rel} : fuite produit dans le moteur — référence interdite à « ${mFuite[0]} » (déplacer vers api/src/produit/ ou passer par M_EXT_).`);
      }
    }

    // Collecte pour la règle 6 (zéro piston mort M_EXT_{0-9}_*).
    if (verifierPistonsMorts) {
      if (rel === 'm_moteur/base-de-donnees/m_extensions_sql.mjs') {
        for (const m of sansCom.matchAll(/\b(M_EXT_0_[a-z][a-z0-9_]*)\s*:/g)) busEtage0Declares.add(m[1]);
      }
      if (rel.startsWith('api/src/modules/')) {
        for (const m of sansCom.matchAll(/bus\s*:\s*['"](M_EXT_0_[a-z][a-z0-9_]*)['"]/g)) busEtage0Alimentes.add(m[1]);
      }
      if (rel.startsWith('m_moteur/base-de-donnees/') && ext === '.sql') {
        for (const m of sansCom.matchAll(/\b(M_EXT_0_[a-z][a-z0-9_]*)\b/g)) busEtage0Consommes.add(m[1]);
        const reDefEtage = /CREATE\s+(?:OR\s+REPLACE\s+)?(?:VIEW|MATERIALIZED\s+VIEW|FUNCTION|PROCEDURE)\s+"?(M_EXT_([1-9])_[a-z][a-z0-9_]*)"?\b/gi;
        for (const m of sansCom.matchAll(reDefEtage)) etagesSqlDefinis.set(m[1], rel);
      }
      if (ext === '.sql') {
        for (const m of sansCom.matchAll(/\b(M_EXT_[1-9]_[a-z][a-z0-9_]*)\b/g)) {
          if (!etagesSqlReferences.has(m[1])) etagesSqlReferences.set(m[1], new Set());
          etagesSqlReferences.get(m[1]).add(rel);
        }
      }
    }
  }

  // 6. Zéro piston mort : chaque bus d'étage 0 est alimenté & consommé, et chaque étage k >= 1 est consommé hors de sa définition.
  if (verifierPistonsMorts) {
    for (const bus of busEtage0Declares) {
      if (!busEtage0Alimentes.has(bus)) {
        problemes.push(`m_moteur/base-de-donnees/m_extensions_sql.mjs : piston mort — le bus « ${bus} » n'est alimenté par aucun module (api/src/modules/).`);
      }
      if (!busEtage0Consommes.has(bus)) {
        problemes.push(`m_moteur/base-de-donnees/m_extensions_sql.mjs : piston mort — le bus « ${bus} » n'est consommé par aucun organe SQL (m_moteur/base-de-donnees/).`);
      }
    }
    for (const [nom, defRel] of etagesSqlDefinis) {
      if (ETAGES_RELAYES_EXTERNE.has(nom)) continue;
      const refs = etagesSqlReferences.get(nom) ?? new Set();
      const consommeHorsDef = [...refs].some((r) => r !== defRel);
      if (!consommeHorsDef) {
        problemes.push(`${defRel} : piston mort — l'étage « ${nom} » n'est consommé par aucun objet SQL externe.`);
      }
    }
  }

  return {
    fichiersScannes: fichiers.length,
    extensions: [...extensions].sort(),
    problemes,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rapport = analyserMoteur(ROOT);
  const financement = f_controlSources({ root: ROOT, ...CONTROLE_FINANCEMENT });
  console.log(`Contrôle moteur : ${rapport.fichiersScannes} fichiers scannés, ${rapport.extensions.length} identifiant(s) M_EXT_, ${rapport.problemes.length} anomalie(s).`);
  console.log(`Contrôle du moteur de Financement : ${financement.files} fichiers lus, ${financement.problems.length} anomalie(s).`);
  const problemes = [...rapport.problemes, ...financement.problems];
  for (const p of problemes) console.error(`✖ ${p}`);
  if (problemes.length) process.exit(1);
}
