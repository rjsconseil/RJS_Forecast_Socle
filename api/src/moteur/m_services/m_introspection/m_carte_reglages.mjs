// Carte des réglages : pour chaque page du site, les réglages qui la pilotent (textes, noms de chiffres et calculs,
// formats, listes, seuils et couleurs, paramètres), et pour chaque réglage, les pages où il agit.
//
// Tirée du dépôt à la demande, comme le contrôle des calculs à l'écran (calc/controle-ecrans.mjs) : rien n'est saisi à la
// main, donc rien ne se désynchronise.
//   1. Les pages : les parties de BPM-Astra (astra/astra-parts.ts : pages, écrans secondaires, fiches), les pages des
//      applications autonomes inscrites (sections/*/application/inscription.ts), les pages de l'interface Mon projet de
//      vie (mon-projet-de-vie/parcours/*.ts, une déclaration par étape) et les pages de la section Réglages.
//   2. L'écran de chaque page : l'adresse métier (`source`) est résolue dans les déclarations de routes du site
//      (`'adresse' … import('../../../../../socle/écran')`), un écran propre (`own`, `ecran`) par son import.
//   3. Les composants affichés : l'écran, puis les composants qu'il importe (fichiers qui déclarent un @Component), de
//      proche en proche dans web/src/app. Le cadre commun (menu, barre du haut) n'est compté sur aucune page.
//   4. Les réglages employés par ces composants : toute chaîne qui est une clé connue (texte du catalogue, paramètre,
//      calcul, nom de chiffre), les listes lues par `listeDuSite('clé')`, les formats de chiffres appelés et les seuils lus.
// Pure : le serveur lui passe les clés connues (paramètres déclarés, calculs du registre) ; `npm run controle:carte` la
// vérifie (chaque page a son écran, chaque réglage employé est connu).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { manifestSection, webAppDir } from '../m_manifeste.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
export const APP_DIR = path.join(root, 'web/src/app');

const rel = (file) => path.relative(webAppDir(), file).split(path.sep).join('/');
const read = (file) => fs.readFileSync(file, 'utf8');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const isSource = (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && !f.endsWith('.d.ts');

/** Résout un import relatif (`./x`, `../y/z`) depuis un fichier, vers un fichier .ts existant. */
function resolveImport(from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(from), spec);
  for (const c of [base + '.ts', path.join(base, 'index.ts'), base]) if (c.endsWith('.ts') && fs.existsSync(c)) return c;
  return null;
}

/** Les familles de réglages, dans l'ordre où la section Réglages les présente. */
export const FAMILLES_DE_LA_CARTE = Object.freeze([
  { cle: 'calculs', label: 'Calculs et noms des chiffres' },
  { cle: 'textes', label: 'Textes des pages' },
  { cle: 'termes', label: 'Termes du dictionnaire' },
  { cle: 'formats', label: 'Formats' },
  { cle: 'listes', label: 'Listes' },
  { cle: 'seuils', label: 'Seuils et couleurs' },
  { cle: 'parametres', label: 'Paramètres du site' },
]);

/** Formats de chiffres : la fonction ou le pipe appelé → les réglages de Formats qui décident de son écriture. */
const FORMATS_APPELES = {
  montant: { re: /\|\s*(cents|signedCents|euros|figureValue)\b|\b(cents|signedCents|euros|figureValue|formatNumber)\(/, cles: ['format.montant.tableau.decimales', 'format.montant.carte.decimales', 'format.separateur.decimal', 'format.separateur.milliers'] },
  pourcentage: { re: /\|\s*pct\b|\b(pct|percentText)\(/, cles: ['format.pourcentage.decimales', 'format.pourcentage.espace', 'format.separateur.decimal'] },
  date: { re: /\|\s*shortDate\b|\b(shortDate|dateEnClair|plageDeDates|moisAnnee)\(/, cles: ['format.date.style'] },
  heure: { re: /\|\s*hours\b|\b(heure|dateHeure)\(/, cles: ['format.heure.style'] },
  abrege: { re: /\beurosAbreges\(/, cles: ['format.montant.abreger'] },
};

/** Seuils et couleurs lus par une fonction du site (core/seuils.ts) plutôt que par leur clé. */
const SEUILS_APPELES = [
  { re: /\btoneDeConsommation\(/, cles: ['seuil.jauges', 'couleur.jauges'] },
  { re: /\bepargneAtteinte\(/, cles: ['seuil.epargne.atteinte'] },
];

/** Déclarations de routes du site : adresse → écran (fichier), lues dans toutes les sources. */
export function routesDuSite(files) {
  const map = new Map();
  for (const file of files) {
    const src = read(file);
    if (!src.includes('import(')) continue;
    const consts = new Map();
    for (const m of src.matchAll(/const\s+(\w+)\s*=\s*\(\)\s*=>\s*import\('([^']+)'\)/g)) consts.set(m[1], resolveImport(file, m[2]));
    let enAttente = null;
    const ecranDeLigne = (line) => {
      const direct = line.match(/import\('([^']+)'\)/)?.[1];
      if (direct) return resolveImport(file, direct);
      for (const [name, target] of consts) if (target && new RegExp(`(?:loadComponent:\\s*|,\\s*)${name}\\b`).test(line)) return target;
      return null;
    };
    for (const line of src.split('\n')) {
      const adresse = line.match(/(?:path:\s*|subpage\(\s*)'([^']*)'/)?.[1];
      const ecran = ecranDeLigne(line);
      if (adresse != null && ecran) { if (!map.has(adresse)) map.set(adresse, ecran); enAttente = null; continue; }
      if (adresse != null) { enAttente = adresse; continue; }
      // Route écrite sur plusieurs lignes : l'écran suit son adresse.
      if (enAttente != null && /loadComponent:/.test(line) && ecran) { if (!map.has(enAttente)) map.set(enAttente, ecran); enAttente = null; }
    }
  }
  return map;
}

/** Les objets `{ slug: '…', … }` d'une déclaration, accolades équilibrées (un objet peut s'écrire sur plusieurs lignes). */
function objetsAvecSlug(src) {
  const out = [];
  for (const m of src.matchAll(/\{\s*slug: '/g)) {
    let i = m.index;
    for (let depth = 0; i < src.length; i++) if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break;
    out.push(src.slice(m.index, i + 1));
  }
  return out;
}

/** Configuration déclarative des interfaces Angular scannées (enregistrée par le produit via `m_enregistrerSourcesCarte`). */
const SOURCES_CARTE = {
  basePrincipale: '',
  fichierParties: null,
  /** @type {Array<{ base: string, section: string, parcours: string }>} */
  parcoursInterfaces: [],
  fichierReglages: 'platform/reglage-du-site.ts',
  /** Pages complémentaires déclarées (administration, applications sans dossier parcours/, noyau, portail). */
  /** @type {Array<{ url: string, label: string, section: string, ecran: string, source?: string | null, application?: boolean }>} */
  pagesSupplementaires: [],
  /** Composants de cadre/coquille rattachés à chaque section (ou '*' pour toutes les pages d'une section). */
  /** @type {Record<string, string[]>} */
  cadresParSection: {},
};

/**
 * Enregistre les points d'entrée d'interfaces Angular d'un produit pour le scanner moteur de carte des réglages (D1).
 * @param {{ basePrincipale?: string, fichierParties?: string | null, parcoursInterfaces?: Array<{ base: string, section: string, parcours: string }>, fichierReglages?: string, pagesSupplementaires?: Array<{ url: string, label: string, section: string, ecran: string, source?: string | null, application?: boolean }>, cadresParSection?: Record<string, string[]> }} [config]
 */
export function m_enregistrerSourcesCarte(config = {}) {
  if (config.basePrincipale !== undefined) SOURCES_CARTE.basePrincipale = config.basePrincipale;
  if (config.fichierParties !== undefined) SOURCES_CARTE.fichierParties = config.fichierParties;
  if (Array.isArray(config.parcoursInterfaces)) SOURCES_CARTE.parcoursInterfaces = [...config.parcoursInterfaces];
  if (config.fichierReglages !== undefined) SOURCES_CARTE.fichierReglages = config.fichierReglages;
  if (Array.isArray(config.pagesSupplementaires)) SOURCES_CARTE.pagesSupplementaires = [...config.pagesSupplementaires];
  if (config.cadresParSection && typeof config.cadresParSection === 'object') SOURCES_CARTE.cadresParSection = { ...config.cadresParSection };
}

/**
 * Les pages du site, telles que le menu les nomme : adresse, nom, section, et l'écran qui les affiche.
 * `libelle` : le texte d'une clé du catalogue (les déclarations qui nomment leurs pages par une clé de texte).
 */
export function pagesDuSite(routes, libelle = (cle) => cle) {
  const appDir = webAppDir();
  const basePrincipale = SOURCES_CARTE.basePrincipale || '';
  const pages = [];
  if (SOURCES_CARTE.fichierParties) {
    const partiesFile = path.join(appDir, SOURCES_CARTE.fichierParties);
    if (fs.existsSync(partiesFile)) {
      const partiesSrc = read(partiesFile);
      const ecranDe = (source, own) => (own ? resolveImport(partiesFile, own) : routes.get(source) ?? null);
      for (const bloc of partiesSrc.split(/\n  \{\n    key: '/).slice(1)) {
        const section = bloc.match(/^(\w+)'/)[1];
        for (const m of bloc.matchAll(/\{ slug: '([^']*)', label: '([^']+)'(?:, source: '([^']+)')?(?:, own: \(\) => import\('([^']+)'\))?/g)) {
          pages.push({ url: basePrincipale + (m[1] ? '/' + m[1] : ''), label: m[2], section, ecran: ecranDe(m[3], m[4]), source: m[3] ?? null });
        }
      }
      const sectionOf = (slug) => pages.find((p) => p.url === basePrincipale + '/' + slug)?.section ?? null;
      const labelOf = (slug) => pages.find((p) => p.url === basePrincipale + '/' + slug)?.label ?? slug;
      for (const m of partiesSrc.matchAll(/\['([^']+)', '([^']+)', '([^']+)'\]/g)) {
        const [, slug, parent, source] = m;
        pages.push({ url: basePrincipale + '/' + slug, label: null, parentLabel: labelOf(parent), section: sectionOf(parent), ecran: routes.get(source) ?? null, source });
      }
      for (const m of partiesSrc.matchAll(/\['([^']+)', '([^']+)', '([^']+)', '([^']+)'\]/g)) {
        const [, slug, label, source, parent] = m;
        pages.push({ url: basePrincipale + '/' + slug, label, parentLabel: labelOf(parent), section: sectionOf(parent), ecran: routes.get(source) ?? null, source });
      }
    }
  }
  // Pages des applications autonomes inscrites.
  const sectionsDir = path.join(appDir, 'sections');
  if (fs.existsSync(sectionsDir)) {
    for (const file of walk(sectionsDir).filter((f) => f.endsWith('/application/inscription.ts'))) {
      const src = read(file);
      const section = src.match(/section: '(\w+)'/)?.[1] ?? null;
      for (const m of src.matchAll(/\{ slug: '([^']+)', label: '([^']+)', ecran: \(\) => import\('([^']+)'\)/g)) {
        pages.push({ url: basePrincipale + '/' + m[1], label: m[2], section, ecran: resolveImport(file, m[3]), source: null, application: true });
      }
    }
  }
  // Pages des interfaces à parcours déclarées.
  for (const iface of SOURCES_CARTE.parcoursInterfaces) {
    const parcours = path.join(appDir, iface.parcours);
    const etapes = fs.existsSync(parcours) ? fs.readdirSync(parcours).filter((f) => isSource(f)).map((f) => path.join(parcours, f)) : [];
    const rang = (file) => Number(read(file).match(/numero: (\d+)/)?.[1] ?? 99);
    for (const file of etapes.sort((a, b) => rang(a) - rang(b))) {
      for (const objet of objetsAvecSlug(read(file))) {
        const slug = objet.match(/slug: '([^']*)'/)[1];
        const cle = objet.match(/label: '([^']+)'/)?.[1] ?? null;
        const source = objet.match(/source: '([^']+)'/)?.[1] ?? null;
        const chargeur = objet.match(/ecran: (\w+)[, }]/)?.[1];
        const cible = chargeur ? read(file).split('const ' + chargeur + ' = ')[1]?.split(';')[0] : null;
        const ecran = (cible ? 'ecran: ' + cible : objet).match(/ecran: \(\) => import\('([^']+)'\)/)?.[1];
        pages.push({
          url: iface.base + (slug ? '/' + slug : ''), label: cle ? libelle(cle) : slug, section: iface.section,
          ecran: ecran ? resolveImport(file, ecran) : null, source,
        });
      }
    }
  }
  // Pages de la section Réglages : une page par slug, son écran `reglages/pages/<slug>.page.ts`.
  const reglagesFile = SOURCES_CARTE.fichierReglages ? path.join(appDir, SOURCES_CARTE.fichierReglages) : null;
  if (reglagesFile && fs.existsSync(reglagesFile)) {
    const reglages = read(reglagesFile);
    const bloc = reglages.match(/export const REGLAGES_PAGES[^=]*=\s*\[([\s\S]*?)\n\];/)?.[1] ?? '';
    for (const m of bloc.matchAll(/\{ slug: '([^']+)', label: '([^']+)'/g)) {
      const ecran = path.join(appDir, `reglages/pages/${m[1]}.page.ts`);
      pages.push({ url: '/reglages/' + m[1], label: m[2], section: 'reglages', ecran: fs.existsSync(ecran) ? ecran : null, source: null });
    }
  }
  // Pages complémentaires déclarées (administration, applications sans dossier parcours/, noyau, coquille).
  const urlsDeja = new Set(pages.map((p) => p.url));
  for (const extra of SOURCES_CARTE.pagesSupplementaires) {
    if (urlsDeja.has(extra.url)) continue;
    const ecran = extra.ecran ? path.join(appDir, extra.ecran) : null;
    pages.push({
      url: extra.url,
      label: extra.label,
      section: extra.section,
      ecran: ecran && fs.existsSync(ecran) ? ecran : null,
      source: extra.source ?? null,
      application: Boolean(extra.application),
    });
    urlsDeja.add(extra.url);
  }
  for (const p of pages) if (!p.label) p.label = p.parentLabel;
  return pages;
}

/** Fichiers de composants qu'un import désigne : le fichier lui-même, ou à travers un fichier qui réexporte (index.ts). */
function composantsImportes(from, spec, names, cache, depth = 0) {
  const target = resolveImport(from, spec);
  if (!target || depth > 3) return [];
  if (!cache.has(target)) cache.set(target, read(target));
  const src = cache.get(target);
  if (/@(?:Component|Directive)\(/.test(src) || /\.(?:controller|relais)\.ts$/.test(target)) {
    // À travers un index : seulement le fichier qui déclare un des noms importés.
    const declare = (n) => new RegExp(`export\\s+(?:abstract\\s+)?(?:class|const|function)\\s+${n}\\b`).test(src);
    return depth === 0 || !names.length || names.some(declare) ? [target] : [];
  }
  const out = [];
  for (const m of src.matchAll(/export\s*(?:\{([^}]*)\}|\*)\s*from '(\.[^']+)'/g)) {
    const reexporte = m[1] ? m[1].split(',').map((n) => n.trim().split(/\s+as\s+/).pop()) : null;
    if (reexporte && !names.some((n) => reexporte.includes(n))) continue;
    out.push(...composantsImportes(target, m[2], names, cache, depth + 1));
  }
  return out;
}

/** Les composants affichés par un écran : lui, puis ses imports qui déclarent un @Component, de proche en proche. */
export function composantsDe(ecran, cache = new Map()) {
  const seen = new Set();
  const todo = [ecran];
  while (todo.length) {
    const file = todo.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    const src = read(file);
    for (const m of src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from '(\.[^']+)'|import\s+\w+\s+from '(\.[^']+)'/g)) {
      if (/^import\s*type/.test(m[0])) continue;
      const names = (m[1] ?? '').split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      for (const target of composantsImportes(file, m[2] ?? m[3], names, cache)) if (!seen.has(target)) todo.push(target);
    }
  }
  return [...seen];
}

const ajoute = (map, cle, valeur) => { if (!map.has(cle)) map.set(cle, new Set()); map.get(cle).add(valeur); };

/** Les réglages qu'un fichier d'écran emploie, par famille. `cles` : les clés connues du socle. */
export function reglagesDuFichier(file, cles) {
  let src = read(file);
  const html = src.match(/templateUrl:\s*'([^']+)'/)?.[1];
  if (html) { const f = path.resolve(path.dirname(file), html); if (fs.existsSync(f)) src += '\n' + read(f); }
  const out = Object.fromEntries(FAMILLES_DE_LA_CARTE.map((f) => [f.cle, new Set()]));
  for (const m of src.matchAll(/'([A-Za-z0-9_.\-:]+)'/g)) {
    const k = m[1];
    if (cles.textes.has(k)) {
      out.textes.add(k);
      for (const t of cles.termesDuTexte.get(k) ?? []) out.termes.add(t);
    } else if (cles.calculs.has(k)) out.calculs.add(k);
    else if (cles.parametres.has(k)) out[k.startsWith('format.') ? 'formats' : k.startsWith('seuil.') || k.startsWith('couleur.') || k.startsWith('borne.') ? 'seuils' : k.startsWith('liste.') ? 'listes' : 'parametres'].add(k);
  }
  for (const m of src.matchAll(/\blisteDuSite(?:<[^>]*>)?\(\s*'([^']+)'/g)) out.listes.add('liste.' + m[1]);
  for (const f of Object.values(FORMATS_APPELES)) if (f.re.test(src)) for (const k of f.cles) out.formats.add(k);
  for (const s of SEUILS_APPELES) if (s.re.test(src)) for (const k of s.cles) out.seuils.add(k);
  for (const m of src.matchAll(/\bseuils\(\)\.(\w+)/g)) { const k = cles.champsDeSeuil.get(m[1]); if (k) out.seuils.add(k); }
  return out;
}

/**
 * La carte : les pages et leurs réglages, et pour chaque réglage les pages où il agit.
 * @param {{ textes: Set<string>, termesDuTexte: Map<string, string[]>, calculs: Set<string>, parametres: Set<string>, champsDeSeuil: Map<string, string>, libelle?: (cle: string) => string }} cles
 */
export function carteDesReglages(cles, { fresh = false } = {}) {
  const fromManifest = manifestSection('carte', { fresh });
  if (fromManifest) return fromManifest;
  const appDir = webAppDir();
  if (!fs.existsSync(appDir)) return null;
  const files = walk(appDir).filter(isSource);
  const routes = routesDuSite(files);
  const cache = new Map();
  const parFichier = new Map();
  const reglagesDe = (f) => { if (!parFichier.has(f)) parFichier.set(f, reglagesDuFichier(f, cles)); return parFichier.get(f); };
  const parReglage = Object.fromEntries(FAMILLES_DE_LA_CARTE.map((f) => [f.cle, new Map()]));
  const pages = pagesDuSite(routes, cles.libelle).map((p) => {
    const cadres = (SOURCES_CARTE.cadresParSection[p.section] ?? [])
      .map((relPath) => path.join(appDir, relPath))
      .filter((f) => fs.existsSync(f));
    const composants = [...new Set([
      ...(p.ecran ? composantsDe(p.ecran, cache) : []),
      ...cadres.flatMap((c) => composantsDe(c, cache)),
    ])];
    const reglages = Object.fromEntries(FAMILLES_DE_LA_CARTE.map((f) => [f.cle, new Set()]));
    for (const c of composants) for (const [fam, keys] of Object.entries(reglagesDe(c))) for (const k of keys) reglages[fam].add(k);
    for (const [fam, keys] of Object.entries(reglages)) for (const k of keys) ajoute(parReglage[fam], k, p.url);
    return {
      url: p.url, label: p.label, section: p.section, application: Boolean(p.application),
      ecran: p.ecran ? rel(p.ecran) : null, source: p.source, composants: composants.map(rel).sort(),
      reglages: Object.fromEntries(Object.entries(reglages).map(([fam, keys]) => [fam, [...keys].sort()])),
      totaux: Object.fromEntries(Object.entries(reglages).map(([fam, keys]) => [fam, keys.size])),
    };
  });
  const reglages = Object.fromEntries(Object.entries(parReglage).map(([fam, map]) => [fam, Object.fromEntries([...map].sort(([a], [b]) => a.localeCompare(b)).map(([k, urls]) => [k, [...urls].sort()]))]));
  // Écrans du site qu'aucune page n'atteint : leurs réglages n'ont pas d'adresse où les voir.
  const atteints = new Set(pages.flatMap((p) => p.composants));
  const composantsDuSite = files.filter((f) => /@Component\(/.test(read(f))).map(rel);
  return {
    familles: FAMILLES_DE_LA_CARTE,
    pages,
    reglages,
    pagesSansEcran: pages.filter((p) => !p.ecran).map((p) => p.url),
    composantsHorsPages: composantsDuSite.filter((f) => !atteints.has(f)).sort(),
    totaux: {
      pages: pages.length,
      ...Object.fromEntries(Object.entries(reglages).map(([fam, m]) => [fam, Object.keys(m).length])),
    },
  };
}

/**
 * Les clés connues du socle, tirées de ses déclarations : paramètres (547 au 9/12/2026), calculs (clé de la formule ou du
 * nom, sans son préfixe de paramètre), textes du catalogue et leurs termes, champs des seuils. `libelle` compose le texte
 * d'une clé (nom d'une page déclaré par une clé de texte) ; sans lui, la carte garde la clé.
 */
export function clesConnues({ parametres, textes, trousDe, seuils, libelle = (cle) => cle }) {
  const params = new Set(parametres);
  const calculs = new Set();
  for (const k of params) {
    const m = k.match(/^(?:metric|metric-label|calcul|calcul-source)\.(.+)$/);
    if (m) calculs.add(m[1]);
  }
  const termesDuTexte = new Map(textes.map((t) => [t.cle, [...trousDe(t.texte).termes]]));
  return {
    parametres: params,
    calculs,
    textes: new Set(textes.map((t) => t.cle)),
    termesDuTexte,
    champsDeSeuil: new Map(seuils.map((s) => [s.field, s.key])),
    libelle,
  };
}
