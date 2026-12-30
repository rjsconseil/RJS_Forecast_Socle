// Garde-fou « aucun calcul métier en JavaScript » : les calculs se font en base (procédures de section, docs/PROCEDURES.md).
//   npm run controle:calculs-js                 tableau par famille et liste des fonctions qui calculent encore
//   npm run controle:calculs-js -- --verifier   échoue si une famille dépasse son plafond (il ne peut que baisser)
//   npm run controle:calculs-js -- --abaisser   abaisse les plafonds au compte actuel (PR en mode socle)
//   npm run controle:calculs-js -- --json       relevé complet en JSON
// Un calcul est repéré dans l'arbre syntaxique du code du site (api/src) et du moteur de Financement (f_moteur) : opération arithmétique (+ - * / %) entre
// valeurs (hors concaténation de textes, tri et index de boucle), affectation composée (+= -= …), Math.round/floor/…,
// agrégat .reduce(), sum() ou agregat(), formule réglable calcul(). Appeler une fonction pure (dates, conversions) n'est pas un calcul de la fonction appelante. Les fichiers techniques (validation, formats,
// serveur HTTP, sécurité, supervision, outils de contrôle) sont comptés à part : ils n'ont pas à passer en base.
// Règle de Roosevelt (17/12) : une fonction JavaScript PURE et performante reste en JavaScript (elle ne calcule
// qu'à partir de ses paramètres : dates, conversions, arrondis, petites formules). Seules les fonctions qui calculent
// à partir des DONNÉES (état, brouillon, collections, lectures) doivent passer en base : ce sont elles qui sont plafonnées.
// Contrôles de type (Roosevelt, 17/12) : un « est-ce un nombre ? » se fait quand la base renvoie la donnée, en forçant
// son type par une fonction SQL. Les contrôles de type JavaScript (Number.isInteger/isFinite/isNaN, Number(),
// parseInt/parseFloat, typeof … === 'number'|'boolean') sont donc comptés à part dans les familles métier, plafonnés,
// objectif 0. La validation des saisies (socle/validation.mjs) et le code technique n'y entrent pas.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FICHES } from '../m_moteur/shared/m_registrations.mjs';
import { F_FORECAST_ORGANS } from '../f_moteur/shared/f_manifest.mjs';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(RACINE, 'api/src');
const SOURCES = [SITE, path.join(RACINE, 'm_moteur'), path.join(RACINE, 'f_moteur')];
/** Chemin d'un fichier dans les familles : depuis api/src pour le site, depuis la racine pour le moteur. */
const relatif = (chemin) => path.relative(chemin.startsWith(SITE + path.sep) ? SITE : RACINE, chemin).split(path.sep).join('/');
export const CEILING_PATH = path.join(RACINE, 'scripts/controle-calculs-js-plafond.json');
const ts = createRequire(path.join(RACINE, 'web/package.json'))('typescript');

/** Famille de chaque fichier du site : la première règle qui correspond l'emporte. */
export const FAMILLES = [
  ['technique', /^(http|server|socle\/(validation|format-chiffres|auth|metrics-prometheus|http|seuils|formats|journal|rjsf-texte|object-management|data|scope|applications|index)|socle\/calc\/(controle-ecrans|champs|sources))/],
  ['technique', /^modules\/(administration|users)\//],
  ['financement', /^modules\/(financement\/|budget\/funding)/],
  // La partie du moteur de Financement orientée Forecast ; sa partie générale est technique, comme le moteur du site.
  ['financement', new RegExp(`^f_moteur/api/f_(${F_FORECAST_ORGANS.map((organe) => organe.id).join('|')})/`)],
  ['budget', /^modules\/budget\//],
  ['cycle', /^modules\/(cycle\/|mon-projet-de-vie\/(closing|bilans|meteo|cycle-state|parcours|composition))/],
  // Le calendrier est un module d'affichage des flux (Roosevelt, 18/12) : hors du programme, compté à part.
  ['affichage', /^modules\/calendar\//],
  ['patrimoine', /^modules\/patrimoine\//],
  ['noyau', /^modules\/core\//],
  // Chaque application inscrite est sa propre famille, suivie d'office (plafond 0 si le fichier des plafonds n'en dit rien).
  ...FICHES.map((f) => [f.id, new RegExp(`^modules/${f.id}/`)]),
  ['reglages', /^socle\/calc\//],
  ['technique', /./],
];
export const familleDe = (fichier) => FAMILLES.find(([, re]) => re.test(fichier))[0];

const MATH = /^(round|floor|ceil|max|min|abs|trunc|sign|pow)$/;
const ARITH = new Set([ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.SlashToken, ts.SyntaxKind.PercentToken, ts.SyntaxKind.AsteriskAsteriskToken]);
const COMPOSE = new Set([ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.AsteriskEqualsToken, ts.SyntaxKind.SlashEqualsToken, ts.SyntaxKind.PercentEqualsToken]);
const COMPTEURS = /^(i|j|k|n|idx|index|pos|depth|tries|attempt|ligne|offset)$/;

function texte(n) {
  return ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n);
}
/** Opération d'indexation ou de compteur (i + 1, list.length - 1) : pas un calcul métier. */
function technique(n) {
  const nom = (x) => (ts.isIdentifier(x) ? x.text : ts.isPropertyAccessExpression(x) ? x.name.text : '');
  return [n.left, n.right].some((x) => nom(x) === 'length' || COMPTEURS.test(nom(x)));
}
/** Accès aux données : l'état, le brouillon, une transaction, une collection ou un parcours du modèle. */
const DONNEES_ID = /^(state|draft|view|tx|socle|om|store|ctx|tous|objectsWith|indexBy|byId|positions|memo|lecture|fullView)$/;
const DONNEES_PROP = /^(state|draft|operations|recurrences|budgets|budgetCaps|tasks|coreProjects|closures|closureCaps|closureProjects|closingDecisions|cycles|cycleLinks|patrimoines|capitalizations|lifeGoals|bpmCompositions|envelopes|envelopeRequests|envelopeOverruns|envelopeReturns|costCenters|chargeCategories|creationRequests|journal)$/;
function litDesDonnees(fn) {
  let trouve = false;
  const voir = (n) => {
    if (trouve) return;
    if (ts.isIdentifier(n) && DONNEES_ID.test(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) trouve = true;
    else if (ts.isPropertyAccessExpression(n) && DONNEES_PROP.test(n.name.text)) trouve = true;
    else ts.forEachChild(n, voir);
  };
  ts.forEachChild(fn, voir);
  return trouve;
}

function nomDeFonction(n) {
  if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) && n.name) return n.name.getText();
  if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n))) {
    const p = n.parent;
    if (p && ts.isVariableDeclaration(p)) return p.name.getText();
    if (p && ts.isPropertyAssignment(p)) return p.name.getText();
  }
  return null;
}

export function scan() {
  const fichiers = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.mjs')) fichiers.push(p); } };
  SOURCES.forEach(walk);
  // Types déduits par TypeScript : un « + » entre textes est une concaténation, pas un calcul.
  const programme = ts.createProgram(fichiers, { allowJs: true, checkJs: false, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
  const checker = programme.getTypeChecker();
  const estTexte = (x) => { try { const t = checker.getTypeAtLocation(x); return !!(t.flags & ts.TypeFlags.StringLike) || (t.isUnion() && t.types.some((u) => u.flags & ts.TypeFlags.StringLike)); } catch { return false; } };
  /** Comparateur passé à .sort() : il ordonne, il ne calcule pas une donnée. */
  const dansUnTri = (n) => { for (let p = n.parent; p; p = p.parent) { if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && ts.isCallExpression(p.parent) && ts.isPropertyAccessExpression(p.parent.expression) && p.parent.expression.name.text === 'sort') return true; if (ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p)) return false; } return false; };
  const fonctions = new Map();
  const types = [];
  for (const chemin of fichiers) {
    const fichier = relatif(chemin);
    const src = programme.getSourceFile(chemin);
    const noter = (pile, sorte, n) => {
      const nom = pile.at(-1)?.nom ?? '(module)';
      const donnees = pile.length ? pile.some((x) => x.donnees) : true;
      const cle = `${fichier}#${nom}`;
      const f = fonctions.get(cle) ?? { fichier, fonction: nom, famille: familleDe(fichier), donnees, calculs: 0, sortes: {}, lignes: new Set() };
      f.calculs++; f.sortes[sorte] = (f.sortes[sorte] ?? 0) + 1;
      f.lignes.add(src.getLineAndCharacterOfPosition(n.getStart()).line + 1);
      fonctions.set(cle, f);
    };
    const visiter = (n, pile) => {
      const nom = nomDeFonction(n);
      const p = nom ? [...pile, { nom, donnees: litDesDonnees(n) }] : pile;
      if (ts.isBinaryExpression(n)) {
        const op = n.operatorToken.kind;
        const concat = op === ts.SyntaxKind.PlusToken && (texte(n.left) || texte(n.right) || estTexte(n.left) || estTexte(n.right));
        if (ARITH.has(op) && !concat && !technique(n) && !dansUnTri(n)) noter(p, 'arithmétique', n);
        else if (COMPOSE.has(op) && !texte(n.right) && !estTexte(n.left) && !technique(n)) noter(p, 'cumul', n);
      } else if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken && !ts.isNumericLiteral(n.operand)) {
        noter(p, 'arithmétique', n);
      } else if (ts.isCallExpression(n)) {
        const e = n.expression;
        if (ts.isPropertyAccessExpression(e) && e.expression.getText() === 'Math' && MATH.test(e.name.text)) noter(p, 'arrondi', n);
        else if (ts.isPropertyAccessExpression(e) && e.name.text === 'reduce') noter(p, 'agrégat', n);
        // Un total sur des données passe par la base, même écrit avec un petit utilitaire (sum).
        else if (ts.isIdentifier(e) && /^(sum|somme|agregat)$/.test(e.text)) noter(p, 'agrégat', n);
        // Une formule réglable (Réglages › Calculs de base) appliquée à des données : elle passe en base, traduite en SQL.
        else if (ts.isIdentifier(e) && e.text === 'calcul') noter(p, 'formule', n);
      }
      ts.forEachChild(n, (c) => visiter(c, p));
    };
    visiter(src, []);
    const fam = familleDe(fichier);
    if (fam !== 'technique' && fam !== 'affichage') {
      const voirType = (n) => {
        let type = false;
        if (ts.isCallExpression(n)) {
          const e = n.expression;
          if (ts.isPropertyAccessExpression(e) && e.expression.getText() === 'Number' && /^(isInteger|isFinite|isNaN|isSafeInteger|parseInt|parseFloat)$/.test(e.name.text)) type = true;
          else if (ts.isIdentifier(e) && /^(Number|parseInt|parseFloat|isNaN|isFinite)$/.test(e.text)) type = true;
        } else if (ts.isBinaryExpression(n) && /^(===|!==|==|!=)$/.test(n.operatorToken.getText())
          && [n.left, n.right].some((x) => ts.isTypeOfExpression(x)) && [n.left, n.right].some((x) => ts.isStringLiteral(x) && /^(number|boolean|bigint)$/.test(x.text))) type = true;
        if (type) {
          const ligne = src.getLineAndCharacterOfPosition(n.getStart()).line + 1;
          types.push({ famille: fam, fichier, ligne, texte: n.getText().slice(0, 80) });
        }
        ts.forEachChild(n, voirType);
      };
      voirType(src);
    }
  }
  const liste = [...fonctions.values()].map((f) => ({
    ...f, metier: f.famille, famille: !['technique', 'affichage'].includes(f.famille) && !f.donnees ? 'pure' : f.famille, lignes: [...f.lignes].sort((a, b) => a - b),
  }))
    .sort((a, b) => a.famille.localeCompare(b.famille) || a.fichier.localeCompare(b.fichier) || a.fonction.localeCompare(b.fonction));
  const parFamille = {};
  for (const f of liste) {
    const t = (parFamille[f.famille] ??= { fonctions: 0, calculs: 0, fichiers: new Set() });
    t.fonctions++; t.calculs += f.calculs; t.fichiers.add(f.fichier);
  }
  for (const t of Object.values(parFamille)) t.fichiers = t.fichiers.size;
  const typesParFamille = {};
  for (const t of types) typesParFamille[t.famille] = (typesParFamille[t.famille] ?? 0) + 1;
  return { fonctions: liste, parFamille, types, typesParFamille };
}

const plafonds = () => (fs.existsSync(CEILING_PATH) ? JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8')) : {});
export const METIER = ['budget', 'financement', 'cycle', 'patrimoine', 'noyau', ...FICHES.map((f) => f.id), 'reglages'];

export function verify(rapport = scan()) {
  const max = plafonds();
  const problems = [];
  for (const fam of METIER) {
    const n = rapport.parFamille[fam]?.fonctions ?? 0;
    if (n > (max[fam] ?? 0)) problems.push(`Famille ${fam} : ${n} fonctions calculent en JavaScript, plus que le plafond (${max[fam] ?? 0}). Fais faire ce calcul par une procédure de section en base (docs/PROCEDURES.md).`);
    const t = rapport.typesParFamille[fam] ?? 0;
    const tmax = max.types?.[fam] ?? 0;
    if (t > tmax) problems.push(`Famille ${fam} : ${t} contrôles de type en JavaScript, plus que le plafond (${tmax}). Force le type de la donnée dans le SQL qui la renvoie.`);
  }
  return { problems };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const rapport = scan();
  if (args.includes('--json')) fs.writeSync(1, JSON.stringify(rapport, null, 2) + '\n');
  else {
  if (args.includes('--abaisser')) {
    const avant = plafonds();
    const neuf = Object.fromEntries(METIER.map((f) => [f, Math.min(avant[f] ?? Infinity, rapport.parFamille[f]?.fonctions ?? 0)]));
    neuf.types = Object.fromEntries(METIER.map((f) => [f, Math.min(avant.types?.[f] ?? Infinity, rapport.typesParFamille[f] ?? 0)]));
    fs.writeFileSync(CEILING_PATH, JSON.stringify(neuf, null, 2) + '\n');
  }
  const total = METIER.reduce((s, f) => s + (rapport.parFamille[f]?.fonctions ?? 0), 0);
  console.log(`Calculs métier sur les données en JavaScript : ${total} fonctions. ` + METIER.map((f) => `${f} ${rapport.parFamille[f]?.fonctions ?? 0}`).join(', ')
    + ` (gardées en JavaScript : ${rapport.parFamille.pure?.fonctions ?? 0} fonctions pures, ${rapport.parFamille.technique?.fonctions ?? 0} techniques, ${rapport.parFamille.affichage?.fonctions ?? 0} du calendrier, module d'affichage hors programme).`);
  const totalTypes = METIER.reduce((s, f) => s + (rapport.typesParFamille[f] ?? 0), 0);
  console.log(`Contrôles de type en JavaScript (familles métier) : ${totalTypes}. ` + METIER.map((f) => `${f} ${rapport.typesParFamille[f] ?? 0}`).join(', ') + '.');
  if (args.includes('--liste')) for (const t of rapport.types) console.log(`  type:${t.famille.padEnd(11)} ${t.fichier}:${t.ligne} ${t.texte}`);
  if (args.includes('--liste')) for (const f of rapport.fonctions) if (!['technique', 'affichage'].includes(f.famille)) console.log(`  ${(f.famille === 'pure' ? 'pure:' + f.metier : f.famille).padEnd(16)} ${f.fichier}:${f.lignes[0]} ${f.fonction} (${f.calculs})`);
  if (args.includes('--verifier')) {
    const { problems } = verify(rapport);
    for (const p of problems) console.error(`✗ ${p}`);
    if (problems.length) process.exit(1);
  }
  }
}
