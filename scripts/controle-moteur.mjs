// Garde-fou du moteur (règles M_ / m_ / M_EXT_ — Architecture V2).
// Vérifie statiquement l'intégralité du dépôt :
//   1. INTERDICTION M_ / m_ HORS PÉRIMÈTRE MOTEUR :
//      - aucun fichier ne peut commencer par « M_ » ou « m_ » hors des dossiers moteur ;
//      - aucun objet SQL (TABLE, VIEW, FUNCTION, PROCEDURE, TRIGGER, INDEX) ne peut être déclaré sous « M_… »
//        hors de base-de-donnees/moteur/ ;
//      - aucune déclaration JS/TS (function, class, const/let/var, export) ne peut porter un identifiant
//        commençant par « M_ » ou « m_ » hors du périmètre moteur, à la SEULE exception des branchements
//        d'extensions « M_EXT_… » conformes à la grammaire officielle.
//   2. GRAMMAIRE STRICTE M_EXT_ :
//      - bus racine :         M_EXT_<bus>         (ex. M_EXT_flux, M_EXT_elements, M_EXT_points, M_EXT_regles)
//      - étage DAG ordonné :  M_EXT_<0-9>_<nom>   (ex. M_EXT_0_mouvements, M_EXT_1_flux, M_EXT_2_enveloppes)
//      - levier / hook typé : M_EXT_<C|G|H|T|L>_<Nom> (Catalogue, Garde, Hook, Transform, Levier)
//   3. DAG STRICT M_EXT_{0-9}_ (j < k) :
//      - un objet ou une branche d'étage k ne peut référencer aucun étage M_EXT_j_* avec j >= k.
//
// Usage :
//   node scripts/controle-moteur.mjs --verifier
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');

/** Préfixes de chemins relatifs autorisés à déclarer des éléments du moteur (`M_` / `m_`). */
export const PERIMETRES_MOTEUR = [
  'base-de-donnees/moteur/',
  'api/src/moteur/',
  'shared/moteur/',
  'scripts/controle-moteur.mjs',
  'api/test/',
];

const DOSSIERS_SCANNES = ['base-de-donnees', 'api/src', 'shared', 'scripts', 'web/src'];
const EXTENSIONS_CODE = new Set(['.mjs', '.js', '.ts', '.sql']);
const DOSSIERS_IGNORES = new Set(['node_modules', 'dist', '.angular', 'sauvegardes', 'contenus']);

/** Grammaire officielle des identifiants M_EXT_*. */
export const RE_EXT_BUS = /^M_EXT_[a-z][a-z0-9_]*$/;
export const RE_EXT_ETAGE = /^M_EXT_([0-9])_[a-z][a-z0-9_]*$/;
export const RE_EXT_TYPED = /^M_EXT_(C|G|H|T|L)_[A-Za-z][A-Za-z0-9_]*$/;

export function estNomMExtValide(nom) {
  return RE_EXT_ETAGE.test(nom) || RE_EXT_TYPED.test(nom) || RE_EXT_BUS.test(nom);
}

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
 * @param {{ sousDossiers?: string[], interdireOutils?: boolean }} [options]
 */
export function analyserMoteur(rootDir = ROOT, { sousDossiers = DOSSIERS_SCANNES, interdireOutils = true } = {}) {
  const fichiers = listerFichiers(rootDir, sousDossiers);
  const problemes = [];
  const extensions = new Set();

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
      // 1b. Déclaration SQL d'objet M_* hors base-de-donnees/moteur/.
      if (!dansMoteur) {
        const reSql = /CREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|VIEW|MATERIALIZED\s+VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(M_\w+)"?/gi;
        for (const m of sansCom.matchAll(reSql)) {
          problemes.push(`${rel} : déclaration SQL « ${m[1]} » interdite hors de base-de-donnees/moteur/ (préfixe M_ réservé au moteur).`);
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
      // 4. Isolation stricte du moteur JS (`api/src/moteur/` et `shared/moteur/`) :
      //    aucun import relatif vers `api/src/modules/`, `api/src/produit/` ou `shared/produit/`.
      if (rel.startsWith('api/src/moteur/') || rel.startsWith('shared/moteur/')) {
        const reImp = /(?:from|import)\s*\(?\s*['"](\.\.?\/[^'"]+)['"]/g;
        for (const m of sansCom.matchAll(reImp)) {
          const cible = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
          if (cible.startsWith('api/src/modules/') || cible.startsWith('api/src/produit/') || cible.startsWith('shared/produit/')) {
            problemes.push(`${rel} : violation d’isolation moteur — import interdit vers « ${cible} » (le moteur doit rester 100 % agnostique du métier).`);
          }
        }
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
  console.log(`Contrôle moteur : ${rapport.fichiersScannes} fichiers scannés, ${rapport.extensions.length} identifiant(s) M_EXT_, ${rapport.problemes.length} anomalie(s).`);
  for (const p of rapport.problemes) console.error(`✖ ${p}`);
  if (rapport.problemes.length) process.exit(1);
}
