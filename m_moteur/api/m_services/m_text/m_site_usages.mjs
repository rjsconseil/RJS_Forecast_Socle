// RJSF Texte Management › quelles interfaces affichent chaque texte, lu dans le code du site. Outil de développement :
// « npm run textes:site » en tire l'index que le serveur suit pour n'envoyer à une interface que ses textes (m_bundles.mjs).
//
// Le site est un seul programme. Sa COQUILLE (tout ce que `main.ts` importe directement : cadre, menu, déclarations) est
// là dès l'ouverture ; ses PAGES arrivent à la demande (`import('…')`). D'où trois sortes de textes :
//   - nommé par la coquille : nécessaire avant toute page, donc commun ;
//   - nommé par une page que la coquille ouvre elle-même (noyau, administration, Réglages, connexion) : commun aussi ;
//   - nommé seulement par des pages qu'une interface ouvre : il part avec elle (ou avec chacune des interfaces qui le nomment).
// Une interface se reconnaît à sa déclaration (`: ApplicationDeclaration = { id: …`) ; ses pages sont celles qu'ouvre cette
// déclaration, avec les fichiers que le site n'importe que par elle.
//
// Dans le doute un texte reste commun : il est servi en trop, jamais en moins. Un import ou une déclaration illisible
// arrête l'outil plutôt que de fausser l'index.
import fs from 'node:fs';
import path from 'node:path';

const SUFFIXES = ['', '.ts', '.mjs', '.js', '.json', '/index.ts'];
const COMMENTAIRES = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm;
const IMPORT = /\b(?:import|export)\s+(type\s+)?[\w$*{},\s]*?\bfrom\s*['"]([^'"]+)['"]/g;
const IMPORT_NU = /(?:^|;)\s*import\s*['"]([^'"]+)['"]/gm;
const IMPORT_A_LA_DEMANDE = /\bimport\(\s*([^)]*?)\s*\)/g;
const GABARIT = /templateUrl:\s*['"`]([^'"`]+)['"`]/;
const CLE = /['"`]([a-z][a-zA-Z0-9-]*(?:\.[a-zA-Z0-9-]+)+)['"`]/g;
/** Une déclaration, écrite telle quelle ou passée à une fonction qui la complète (`= avecUnBloc({ id: …`). */
const DECLARATION = /:\s*ApplicationDeclaration\s*=\s*(?:\w+\(\s*)?\{\s*(?:id:\s*(?:['"]([^'"]+)['"]|(\w+))\s*,|(\.\.\.))?/g;

/** Le fichier du site qu'un import désigne ; null pour une bibliothèque. */
function fichierImporte(depuis, chemin) {
  if (!chemin.startsWith('.')) return null;
  const base = path.resolve(path.dirname(depuis), chemin);
  const trouve = SUFFIXES.map((s) => base + s).find((f) => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
  if (!trouve) throw new Error(`${depuis} : import « ${chemin} » introuvable.`);
  return trouve;
}

/** Lit chaque fichier une fois : ce qu'il importe, les pages qu'il ouvre à la demande, les clés de texte qu'il nomme. */
function lecteur(connues) {
  const lus = new Map();
  return function lire(fichier) {
    const deja = lus.get(fichier);
    if (deja) return deja;
    const code = fichier.endsWith('.json') ? '' : fs.readFileSync(fichier, 'utf8');
    const nu = code.replace(COMMENTAIRES, '');
    const vers = (chemin) => fichierImporte(fichier, chemin);
    const imports = [...nu.matchAll(IMPORT)].filter((m) => !m[1]).map((m) => vers(m[2])).concat([...nu.matchAll(IMPORT_NU)].map((m) => vers(m[1])));
    const ouvre = [...nu.matchAll(IMPORT_A_LA_DEMANDE)].map((m) => {
      const chemin = /^['"`]([^'"`$]+)['"`]$/.exec(m[1])?.[1];
      if (!chemin) throw new Error(`${fichier} : import(${m[1]}) illisible, écrire son chemin en toutes lettres.`);
      return vers(chemin);
    });
    const gabarit = GABARIT.exec(nu)?.[1];
    const affiche = gabarit ? code + fs.readFileSync(path.resolve(path.dirname(fichier), gabarit), 'utf8') : code;
    const cles = [...affiche.matchAll(CLE)].map((m) => m[1]).filter((cle) => connues.has(cle));
    const lu = { nu, imports: imports.filter(Boolean), ouvre: ouvre.filter(Boolean), cles: new Set(cles) };
    lus.set(fichier, lu);
    return lu;
  };
}

/** L'interface qu'un fichier déclare ; null s'il n'en déclare pas (une déclaration qui en complète une autre, `...X`, n'en est pas une). */
function interfaceDeclaree(fichier, lire) {
  const { nu, imports } = lire(fichier);
  const declarations = [...nu.matchAll(DECLARATION)];
  if (declarations.length !== [...nu.matchAll(/:\s*ApplicationDeclaration\s*=(?![=>])/g)].length) throw new Error(`${fichier} : déclaration d'application illisible, l'écrire en toutes lettres ({ id: … }).`);
  const ids = declarations.filter((m) => !m[3]).map(([, ecrit, constante]) => {
    const valeur = constante && new RegExp(`\\bconst\\s+${constante}\\b[^=;]*=\\s*['"]([^'"]+)['"]`);
    const id = ecrit ?? (valeur ? [fichier, ...imports].map((f) => valeur.exec(lire(f).nu)?.[1]).find(Boolean) : undefined);
    if (!id) throw new Error(`${fichier} : déclaration d'application sans identifiant lisible (première propriété : id).`);
    return id;
  });
  if (ids.length > 1) throw new Error(`${fichier} : une seule déclaration d'application par fichier.`);
  return ids[0] ?? null;
}

/**
 * Qui nomme chaque texte du site.
 * @param {{ entree: string, connues: Set<string> }} site `entree` : le fichier qui démarre le site ; `connues` : les clés du catalogue.
 * @returns {{ coquille: Set<string>, communes: Set<string>, interfaces: Map<string, Set<string>> }}
 *   les clés nommées par la coquille, par la coquille ou une page commune, puis par les pages de chaque interface.
 */
export function usagesDesTextes({ entree, connues }) {
  const lire = lecteur(connues);
  const atteints = (racines, { sauf = new Set(), aLaDemande = false } = {}) => {
    const vus = new Set();
    const pile = [...racines];
    while (pile.length) {
      const fichier = pile.pop();
      if (vus.has(fichier) || sauf.has(fichier)) continue;
      vus.add(fichier);
      const { imports, ouvre } = lire(fichier);
      pile.push(...imports, ...(aLaDemande ? ouvre : []));
    }
    return vus;
  };
  const clesDe = (fichiers) => new Set([...fichiers].flatMap((f) => [...lire(f).cles]));

  const coquille = atteints([entree]);
  const declarations = new Map([...coquille].map((f) => /** @type {[string, string|null]} */ ([f, interfaceDeclaree(f, lire)])).filter(([, id]) => id));
  const autresQue = (fichier) => new Set([...declarations.keys()].filter((f) => f !== fichier));
  const sansLesInterfaces = atteints([entree], { sauf: autresQue(null) });
  /** Les pages que ces fichiers de la coquille ouvrent, avec tout ce qu'elles chargent en plus de la coquille. */
  const pagesDe = (fichiers) => atteints([...fichiers].flatMap((f) => lire(f).ouvre), { sauf: coquille, aLaDemande: true });

  return {
    coquille: clesDe(coquille),
    communes: clesDe([...coquille, ...pagesDe(sansLesInterfaces)]),
    interfaces: new Map([...declarations].map(([fichier, id]) => {
      const propres = [...atteints([fichier], { sauf: autresQue(fichier) })].filter((f) => !sansLesInterfaces.has(f));
      return /** @type {[string, Set<string>]} */ ([id, clesDe(pagesDe(propres))]);
    })),
  };
}
