// Contrôle de Mon projet de vie (docs/ARCHITECTURE.md § 9) : l'interface ne garde que ce qu'elle affiche.
//
// Mon projet de vie est parti d'une copie de BPM-Astra et se spécialise en retirant. Ce contrôle empêche la copie de
// regrossir. Il refuse, dans web/src/app/mon-projet-de-vie/ :
//   1. un fichier que le site ne charge jamais (à partir de web/src/main.ts ; un test seul ne le fait pas vivre) ;
//   2. une déclaration ou un membre de classe que ni le code ni un gabarit n'emploie ;
//   3. une règle de style qui nomme une classe absente des gabarits des composants qui chargent sa feuille ;
//   4. un fichier de plus de 400 lignes, tests compris (le jeu de réponses généré par `npm run fixtures:web` à part).
//      Les fichiers plus longs au départ sont dans scripts/controle-mpv-plafond.json : ils ne peuvent que diminuer.
// La limite de taille vaut aussi pour les composants du calendrier commun (web/src/app/calendar/, .ts et .html).
//
//   npm run controle:mpv                     relevé
//   npm run controle:mpv -- --verifier       sortie 1 au premier écart (CI)
//   npm run controle:mpv -- --elaguer        retire des feuilles les règles sans effet (3)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { canMatch } from './styles-extract.mjs';

const racine = resolve(import.meta.dirname, '..');
const src = join(racine, 'web/src');
const mpv = join(src, 'app/mon-projet-de-vie');
const web = createRequire(join(racine, 'web/package.json'));
const ts = web('typescript');
const scss = web('postcss-scss');

export const LIGNES_MAX = 400;
/** Réponses d'API générées par `npm run fixtures:web` : ni écrites ni relues à la main. */
const GENERES = new Set(['bpm/testing/api-fixtures.json']);
/** Taille admise des fichiers encore trop longs, en attendant leur découpage. */
const PLAFONDS = JSON.parse(readFileSync(join(import.meta.dirname, 'controle-mpv-plafond.json'), 'utf8')).lignes;
/** Méthodes appelées par Angular, jamais nommées dans le code. */
const CYCLE_DE_VIE = /^ng(OnInit|OnDestroy|OnChanges|DoCheck|After\w+)$/;

const parcourir = (dossier) => readdirSync(dossier, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
const lire = (() => { const lus = new Map(); return (f) => lus.get(f) ?? (lus.set(f, readFileSync(f, 'utf8')), lus.get(f)); })();
const court = (f) => relative(mpv, f);
const estTest = (f) => /\.(spec|testing)\.ts$/.test(f) || f.includes('/testing/');
const lignesDe = (f) => lire(f).replace(/\n$/, '').split('\n').length;
const mots = (texte) => texte.match(/[A-Za-z_][\w-]*/g) ?? [];

/** Feuille visée par `@use './x'` ou `styleUrl` : `x.scss`, `_x.scss` ou le chemin tel quel. */
function feuille(depuis, cible) {
  const base = resolve(dirname(depuis), cible);
  return [base, `${base}.scss`, join(dirname(base), `_${basename(base)}.scss`)].find((f) => extname(f) === '.scss' && existsSync(f));
}
const feuillesUtilisees = (f) => [...lire(f).matchAll(/@(?:use|forward|import)\s+['"]([^'"]+)/g)].map((m) => feuille(f, m[1])).filter(Boolean);

/** Gabarits et feuilles nommés par un fichier de composant (`templateUrl`, `styleUrl`, `styleUrls`, constantes comprises). */
function ressources(f) {
  const chemins = [...lire(f).matchAll(/['"](\.{1,2}\/[^'"]+\.(?:html|scss))['"]/g)].map((m) => resolve(dirname(f), m[1]));
  return chemins.filter(existsSync);
}

/** Tous les fichiers que le site charge, en partant de main.ts (imports différés compris). */
export function fichiersCharges(entree = join(src, 'main.ts')) {
  const vus = new Set();
  const file = [entree];
  while (file.length) {
    const f = file.pop();
    if (vus.has(f)) continue;
    vus.add(f);
    if (f.endsWith('.scss')) file.push(...feuillesUtilisees(f));
    if (!f.endsWith('.ts')) continue;
    file.push(...ressources(f));
    for (const { fileName } of ts.preProcessFile(lire(f), true, true).importedFiles) {
      if (!fileName.startsWith('.')) continue;
      const base = resolve(dirname(f), fileName);
      const cible = [`${base}.ts`, join(base, 'index.ts')].find(existsSync);
      if (cible) file.push(cible);
    }
  }
  return vus;
}

/** Déclarations et membres de Mon projet de vie que ni le code chargé ni un gabarit n'emploie. */
export function declarationsSansUsage(charges) {
  const fichiers = [...charges].filter((f) => f.endsWith('.ts'));
  const programme = ts.createProgram(fichiers, {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.Preserve, moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true, experimentalDecorators: true, skipLibCheck: true, noEmit: true, types: [],
  });
  const types = programme.getTypeChecker();
  const reel = (s) => (s && s.flags & ts.SymbolFlags.Alias ? types.getAliasedSymbol(s) : s);
  // Par déclaration et non par symbole : TypeScript recrée les symboles des membres quand il précise le type de `this`.
  const utilises = new Set();
  const noter = (s) => s.declarations?.forEach((d) => utilises.add(d));
  const declares = [];
  const gabarits = [];
  const estImport = (n) => ts.findAncestor(n, (p) => ts.isImportDeclaration(p) || ts.isExportDeclaration(p));
  for (const f of fichiers) {
    const source = programme.getSourceFile(f);
    const deMpv = f.startsWith(mpv + '/');
    if (deMpv) gabarits.push(...ressources(f).filter((r) => r.endsWith('.html')).map(lire));
    const visiter = (n) => {
      if (deMpv && ts.isPropertyAssignment(n) && /^(template|host)$/.test(n.name.getText())) gabarits.push(n.initializer.getText());
      if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
        const parent = n.parent;
        const declare = parent.name === n && !ts.isPropertyAccessExpression(parent) && !ts.isShorthandPropertyAssignment(parent) && !ts.isBindingElement(parent);
        if (!declare && !estImport(n)) {
          const brut = ts.isShorthandPropertyAssignment(parent) ? types.getShorthandAssignmentValueSymbol(parent) : types.getSymbolAtLocation(n);
          const s = reel(brut);
          // Un usage à l'intérieur de sa propre déclaration (récursion) ne compte pas.
          if (s && !s.declarations?.some((d) => ts.findAncestor(n, (p) => p === d) && !ts.isClassDeclaration(d))) noter(s);
        }
        if (ts.isBindingElement(parent)) {
          const type = types.getTypeAtLocation(parent.parent);
          const s = type.getProperty((parent.propertyName ?? parent.name).getText());
          if (s) noter(s);
        }
      }
      if (deMpv) {
        const auNiveauDuFichier = n.parent === source || (ts.isVariableDeclaration(n) && n.parent?.parent?.parent === source);
        const nommee = ts.isClassDeclaration(n) || ts.isFunctionDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isVariableDeclaration(n);
        if (auNiveauDuFichier && nommee && n.name && ts.isIdentifier(n.name)) declares.push([f, n]);
        if (ts.isClassElement(n) && n.name && ts.isClassDeclaration(n.parent)) declares.push([f, n]);
      }
      ts.forEachChild(n, visiter);
    };
    visiter(source);
  }
  const nommes = new Set(gabarits.flatMap((g) => g.match(/[A-Za-z_$][\w$]*/g) ?? []));
  return declares.filter(([, n]) => {
    const nom = n.name.getText();
    // Un effet vit par lui-même ; un décorateur (@HostListener) ou Angular appelle la méthode.
    if (CYCLE_DE_VIE.test(nom) || nommes.has(nom)) return false;
    if (ts.isClassElement(n) && ts.canHaveDecorators(n) && ts.getDecorators(n)?.length) return false;
    if (ts.isPropertyDeclaration(n) && /^(effect|afterRenderEffect|afterNextRender)\(/.test(n.initializer?.getText() ?? '')) return false;
    if (utilises.has(n)) return false;
    // Un membre imposé par une interface ou une classe mère est employé à travers elle.
    const classe = ts.isClassElement(n) && n.parent;
    return !(classe && classe.heritageClauses?.some((h) => h.types.some((t) => types.getTypeAtLocation(t).getProperty(nom))));
  }).map(([f, n]) => {
    const source = n.getSourceFile();
    return { fichier: court(f), ligne: source.getLineAndCharacterOfPosition(n.name.getStart()).line + 1, nom: n.name.getText() };
  });
}

/** Règles de style sans effet : l'encapsulation d'Angular ne les applique qu'aux gabarits qui chargent la feuille. */
export function reglesSansEffet(charges, { elaguer = false } = {}) {
  const composants = [...charges].filter((f) => f.startsWith(mpv + '/') && f.endsWith('.ts'));
  // Les classes calculées (`tone: 'is-late'`) viennent de fichiers sans gabarit : elles valent pour toutes les feuilles.
  const calcules = composants.filter((f) => !/@Component\(/.test(lire(f))).flatMap((f) => (lire(f).match(/'[^'\n]*'|`[^`]*`/g) ?? []).flatMap(mots));
  const usages = new Map();
  const relier = (f, connus) => {
    if (!f.startsWith(mpv + '/')) return;
    usages.set(f, [...(usages.get(f) ?? []), ...connus]);
    for (const g of feuillesUtilisees(f)) relier(g, connus);
  };
  for (const f of composants) {
    const liees = ressources(f);
    const connus = [...mots(lire(f)), ...liees.filter((r) => r.endsWith('.html')).flatMap((r) => mots(lire(r)))];
    for (const r of liees.filter((x) => x.endsWith('.scss'))) relier(r, connus);
  }
  const trouvees = [];
  for (const [f, connus] of usages) {
    const noms = new Set([...connus, ...calcules]);
    const prefixes = [...noms].filter((n) => n.endsWith('-'));
    const vivantes = { has: (c) => noms.has(c) || /^(cdk|ng|mat)-/.test(c) || prefixes.some((p) => c.startsWith(p)) };
    const feuilleLue = scss.parse(lire(f));
    const morts = [];
    feuilleLue.walkRules((regle) => {
      if (regle.parent?.type === 'atrule' && /keyframes$/.test(regle.parent.name)) return;
      const gardes = regle.selectors.filter((s) => /#\{/.test(s) || canMatch(s, vivantes));
      if (gardes.length === regle.selectors.length) return;
      morts.push({ fichier: court(f), ligne: regle.source.start.line, nom: regle.selectors.filter((s) => !gardes.includes(s)).join(', ') });
      if (elaguer) { if (gardes.length) regle.selectors = gardes; else regle.remove(); }
    });
    if (elaguer && morts.length) {
      let vide = true;
      while (vide) { vide = false; feuilleLue.walkAtRules((a) => { if (a.nodes && !a.nodes.length) { a.remove(); vide = true; } }); }
      writeFileSync(f, feuilleLue.toString(scss.syntax ?? scss).replace(/^\n+/, ''));
    }
    trouvees.push(...morts);
  }
  return trouvees;
}

/** Fichiers de plus de 400 lignes, tests compris. */
export function fichiersTropLongs(plafonds = PLAFONDS) {
  const calendrier = parcourir(join(src, 'app/calendar')).filter((f) => /\.(ts|html)$/.test(f));
  return [...parcourir(mpv), ...calendrier]
    .filter((f) => /\.(ts|html|scss|json)$/.test(f) && !GENERES.has(court(f)))
    .map((f) => ({ fichier: court(f), lignes: lignesDe(f) }))
    .filter((f) => f.lignes > (plafonds[f.fichier] ?? LIGNES_MAX)).sort((a, b) => b.lignes - a.lignes);
}

export function releverMpv(options) {
  const charges = fichiersCharges();
  return {
    inutilises: parcourir(mpv).filter((f) => /\.(ts|html|scss)$/.test(f) && !estTest(f) && !charges.has(f)).map(court),
    sansUsage: declarationsSansUsage(charges),
    styles: reglesSansEffet(charges, options),
    longs: fichiersTropLongs(),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = releverMpv({ elaguer: process.argv.includes('--elaguer') });
  const dire = (titre, lignes) => { if (lignes.length) console.log(`${titre} (${lignes.length})\n${lignes.map((l) => `  ${l}`).join('\n')}`); };
  dire('Fichiers jamais chargés par le site', r.inutilises);
  dire('Déclarations sans usage', r.sansUsage.map((d) => `${d.fichier}:${d.ligne} ${d.nom}`));
  dire('Règles de style sans effet', r.styles.map((d) => `${d.fichier}:${d.ligne} ${d.nom}`));
  dire(`Fichiers de plus de ${LIGNES_MAX} lignes`, r.longs.map((f) => `${f.fichier} : ${f.lignes}`));
  const ecarts = r.inutilises.length + r.sansUsage.length + r.styles.length + r.longs.length;
  console.log(ecarts ? `✗ ${ecarts} écart(s) dans Mon projet de vie` : `✓ Mon projet de vie : tout est employé, ${Object.keys(PLAFONDS).length ? `${Object.keys(PLAFONDS).length} fichier(s) encore à` : 'aucun fichier à'} plus de ${LIGNES_MAX} lignes`);
  if (process.argv.includes('--verifier') && ecarts) process.exit(1);
}
