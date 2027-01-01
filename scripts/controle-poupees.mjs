// Contrôle des poupées russes de l'exploitation (docs/socle/POUPEES-RUSSES.md) : plateforme, suite, application, famille,
// outil, bloc. Chaque poupée ne connaît que celle qui la contient ; ce contrôle le vérifie dans le code.
//   npm run controle:poupees                 décrit les applications, leurs familles, leurs outils et les écarts
//   npm run controle:poupees -- --verifier   échoue au moindre écart (aucun plafond : la suite part de zéro)
// Une application de la suite est trouvée par sa fiche (`<application>.application.ts` qui appelle
// `defineSuiteApplication`) : rien ne la nomme ici.
import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FAMILLES_OPS_EVENT } from '../shared/produit/protocole-ops-event.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'web/src/app';
const SUITE = 'suite-cadre';
const MANIFESTE = 'docs/Documentation_Officielle/99_Sources/manifeste-outils.json';
const ICONES = 'presentation/styles/_icons.scss';

/** Les feuilles et le code du site, tests exclus, par chemin depuis `web/src/app` (les jetons sont juste au-dessus). */
export function lireSite() {
  const base = path.join(root, SITE);
  return new Map(fs.readdirSync(path.join(base, '..'), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(ts|scss|html)$/.test(f.name) && !f.name.endsWith('.spec.ts'))
    .map((f) => path.join(f.parentPath, f.name))
    .map((f) => [path.relative(base, f).split(path.sep).join('/'), fs.readFileSync(f, 'utf8')]));
}

export const lireManifeste = () => JSON.parse(fs.readFileSync(path.join(root, MANIFESTE), 'utf8')).documents;

/** Le code sans ses commentaires : une adresse citée dans une explication n'est pas une adresse employée. */
const sansCommentaires = (src) => src.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

const importsDe = (src) => [...src.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)].map((m) => m[1]);
function cible(fichier, relatif) {
  const t = path.posix.join(path.posix.dirname(fichier), relatif);
  return t === SUITE ? `${SUITE}/index.ts` : /\.(ts|scss|json)$/.test(t) ? t : `${t}.ts`;
}

/** La fiche d'une application, telle que le site la lit : ses types retirés, ses écrans non chargés. */
function lireFiche(src) {
  const brut = stripTypeScriptTypes(src);
  const corps = brut.replace(/^import .*$/gm, '').replace(/^export /gm, '');
  // Ce que la fiche importe ne sert qu'à en tirer la déclaration du site : ici, des fonctions vides.
  const importes = [...brut.matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(','))
    .map((n) => n.trim().split(/\s+as\s+/).at(-1)).filter((n) => /^\w+$/.test(n));
  let fiche = null;
  new Function(...importes, corps)(...importes.map((n) => (n === 'defineSuiteApplication' ? (f) => (fiche = f) : () => ({}))));
  return fiche;
}

/** Les applications de la suite : { dossier, fichier, fiche }. */
export const applications = (site) => [...site]
  .filter(([f, src]) => /^[^/]+\/[^/]+\.application\.ts$/.test(f) && src.includes('defineSuiteApplication('))
  .map(([fichier, src]) => ({ dossier: fichier.split('/')[0], fichier, fiche: lireFiche(src) }));

// Dans quelle poupée un fichier se trouve.
function etage(fichier, apps) {
  const [dossier, sous] = fichier.split('/');
  if (dossier === SUITE) return fichier.split('/').length > 2 ? `suite:${sous}` : sous === 'index.ts' ? 'suite:index' : 'suite:numeros';
  const app = apps.find((a) => a.dossier === dossier);
  if (!app) return null;
  if (fichier === app.fichier) return 'app:fiche';
  if (fichier.endsWith('.etats.ts')) return 'app:etats';
  return `app:${sous}`;
}

/** Ce que chaque étage a le droit d'importer parmi les poupées. Le reste du site suit ses propres règles. */
const PERMIS = {
  'suite:contrat': ['suite:contrat'],
  'suite:blocs': ['suite:contrat', 'suite:blocs'],
  'suite:tampon': ['suite:contrat', 'suite:tampon'],
  'suite:cadre': ['suite:contrat', 'suite:blocs', 'suite:tampon', 'suite:cadre', 'suite:numeros'],
  'suite:numeros': ['suite:contrat'],
  'suite:styles': ['suite:styles'],
  // L'aide des essais : aucun écran ne la charge, seuls les essais (`*.spec.ts`, hors contrôle) l'importent.
  'suite:essais': ['suite:contrat'],
  'app:fiche': ['suite:contrat', 'app:cadre', 'app:vues', 'app:gestion'],
  'app:etats': ['suite:index', 'app:tampon'],
  'app:tampon': ['suite:index', 'app:tampon'],
  'app:vues': ['suite:index', 'app:etats', 'app:tampon'],
  'app:cadre': ['suite:index', 'app:fiche', 'app:etats', 'app:tampon', 'app:cadre'],
  // Un bloc repris d'une autre application (« Un bloc repris » de la notice) : il ne tient que par la fiche, et s'enlève d'un
  // coup. Ni les outils, ni le cadre, ni le tampon de l'application n'ont le droit de s'appuyer dessus, et lui non plus.
  'app:gestion': ['suite:index', 'suite:contrat', 'app:gestion'],
};
const NOM = {
  'suite:contrat': 'le contrat', 'suite:blocs': 'un bloc', 'suite:tampon': 'le relais de la suite', 'suite:cadre': 'le cadre commun',
  'suite:numeros': 'les numéros 2IAM', 'suite:index': "l'entrée de la suite", 'suite:styles': 'les feuilles de la suite', 'suite:essais': "l'aide des essais", 'app:fiche': 'la fiche',
  'app:etats': 'les états', 'app:tampon': 'le tampon', 'app:vues': 'un outil', 'app:cadre': "le cadre de l'application", 'app:gestion': 'un bloc repris',
};

function frontieres(site, apps, ecart) {
  for (const [fichier, src] of site) {
    const ici = etage(fichier, apps);
    if (!ici || ici === 'suite:index') continue;
    if (!PERMIS[ici]) { ecart(fichier, "ce dossier n'est pas une poupée connue (cadre, vues, tampon, fiche, états)"); continue; }
    for (const relatif of importsDe(src)) {
      const but = cible(fichier, relatif), la = etage(but, apps);
      if (!la || !site.has(but)) continue;
      if (ici.startsWith('suite:') && la.startsWith('app:')) ecart(fichier, `la suite ne connaît aucune application (${but})`);
      else if (ici.startsWith('app:') && la.startsWith('app:') && but.split('/')[0] !== fichier.split('/')[0]) ecart(fichier, `une application n'en connaît pas une autre (${but})`);
      else if (!PERMIS[ici].includes(la)) ecart(fichier, `${NOM[ici]} n'importe pas ${NOM[la] ?? la} (${but})`);
    }
  }
}

function fiches(site, apps, manifeste, ecart) {
  const officiels = new Map(manifeste.map((d) => [d.cle, d]));
  const vus = new Set(), noms = new Map();
  const officiel = (fichier, outil, famille, adresse) => {
    const doc = officiels.get(outil.code);
    if (!doc) { ecart(fichier, `${outil.code} n'est pas dans le manifeste des outils`); return; }
    vus.add(outil.code);
    if (doc.famille !== famille.ops) ecart(fichier, `${outil.code} est rangé en « ${famille.ops} », le manifeste dit « ${doc.famille} »`);
    if (adresse && doc.routeApp !== adresse) ecart(fichier, `${outil.code} s'ouvre à ${adresse}, le manifeste dit ${doc.routeApp}`);
  };
  for (const { fichier, fiche } of apps) for (const famille of fiche.families) {
    if (!FAMILLES_OPS_EVENT.includes(famille.ops)) ecart(fichier, `« ${famille.ops} » n'est pas une famille d'événements`);
    for (const outil of famille.tools) {
      if (noms.has(outil.id)) ecart(fichier, `le nom d'outil « ${outil.id} » sert déjà dans ${noms.get(outil.id)}`);
      noms.set(outil.id, fichier);
      if (outil.code) officiel(fichier, outil, famille, outil.path ? `${fiche.basePath}/${outil.path}` : fiche.basePath);
    }
    for (const lien of famille.linked ?? []) if (lien.code) officiel(fichier, lien, famille);
  }
  // Une page du site hors de la suite (`admin`, `reglages`) se nomme par son id dans le plan.
  const plan = [...site].filter(([f]) => !etage(f, apps)).map(([, src]) => src).join('\n');
  const connu = (id) => noms.has(id) || new RegExp(`\\bid: '${id}'`).test(plan);
  for (const { fichier, fiche } of apps) for (const lien of fiche.families.flatMap((f) => f.linked ?? [])) if (!connu(lien.id)) ecart(fichier, `aucun écran ne s'appelle « ${lien.id} »`);
  for (const code of officiels.keys()) if (apps.length && !vus.has(code)) ecart(MANIFESTE, `${code} n'est montré par aucune fiche`);
  return connu;
}

const RENVOIS = [/\btool: '([\w-]+)'/g, /'([\w-]+)'\s*\|\s*suiteLink\b/g, /\bsuiteAddress\('([\w-]+)'/g, /\b(?:links|liens)\.(?:link|open|openItem)\('([\w-]+)'/g, /\bnaviguer2iam\('[^']*', '[^']*', '([\w-]+)'/g];

function ecrans(site, apps, connu, ecart) {
  const bases = apps.map((a) => a.fiche.basePath.slice(1)).join('|');
  const adresse = new RegExp(`['"\`]/(?:${bases})(?:[/?#][^'"\`]*)?['"\`]`, 'g');
  const communes = new Set([...site].filter(([f]) => f.startsWith(`${SUITE}/styles/`)).flatMap(([, src]) => [...src.matchAll(/\.(suite-[\w-]+)/g)].map((m) => m[1])));
  const toutes = [...site.values()].join('\n');
  const jetons = new Set([...toutes.matchAll(/(--[a-zA-Z][\w-]*)\s*:/g), ...toutes.matchAll(/setProperty\('(--[\w-]+)'/g), ...toutes.matchAll(/\[style\.(--[\w-]+)/g)].map((m) => m[1]));
  const engendres = [...toutes.matchAll(/(--[a-zA-Z][\w-]*)#\{/g)].map((m) => m[1]);
  for (const [fichier, brut] of site) {
    const ici = etage(fichier, apps);
    if (!ici || fichier.endsWith('.json')) continue;
    const src = sansCommentaires(brut);
    for (const m of src.matchAll(/var\((--[\w-]+)/g)) {
      if (!jetons.has(m[1]) && !engendres.some((p) => m[1].startsWith(p))) ecart(fichier, `le jeton ${m[1]} n'existe pas : le style ne s'applique pas`);
    }
    if (ici !== 'app:fiche') {
      for (const motif of RENVOIS) for (const m of src.matchAll(motif)) if (!connu(m[1])) ecart(fichier, `aucun outil ne s'appelle « ${m[1]} »`);
    }
    if (ici === 'app:vues' || ici === 'app:cadre' || ici === 'suite:cadre' || ici === 'suite:blocs') {
      for (const m of src.matchAll(adresse)) ecart(fichier, `l'adresse ${m[0]} est écrite à la main : nommer l'outil (suiteLink, SuiteLinks)`);
      if (/\}\}\s*%/.test(src)) ecart(fichier, 'un pourcentage est mis en forme à la main (pipe pct, suiteRate)');
      for (const m of src.matchAll(/<rjs-suite-badge[^>]*\[label\]="[\w.$()?]+\.(status|severity|outcome|etat|kind)"/g)) ecart(fichier, `un état du serveur (« ${m[1]} ») s'affiche tel quel : rjs-suite-state le traduit`);
    }
    if (ici !== 'app:vues' && ici !== 'app:cadre') continue;
    for (const styles of src.matchAll(/styles: (?:\[\s*)?`([^`]*)`/g)) for (const m of styles[1].matchAll(/\.(suite-[\w-]+)/g)) {
      if (communes.has(m[1])) ecart(fichier, `la classe commune .${m[1]} est redéfinie dans un écran`);
    }
    if (ici === 'app:vues') {
      if (!/template: `\s*<div class="astra-page">/.test(src)) ecart(fichier, "la racine d'un outil est <div class=\"astra-page\">");
      if (!src.includes('<rjs-suite-phase')) ecart(fichier, "un outil range son contenu dans des étapes (rjs-suite-phase)");
    }
  }
}

function pictogrammes(site, ecart) {
  const fichier = `${SUITE}/contrat/suite-icons.ts`;
  if (!site.has(fichier) || !site.has(ICONES)) return;
  const liste = new Set([...site.get(fichier).split('SUITE_ICONS')[1].split(']')[0].matchAll(/'([\w-]+)'/g)].map((m) => m[1]));
  const feuille = new Set([...site.get(ICONES).matchAll(/\[data-astra-icon='([\w-]+)'\]/g)].map((m) => m[1]));
  for (const nom of liste) if (!feuille.has(nom)) ecart(fichier, `l'icône « ${nom} » n'est pas dans la feuille du site`);
  for (const nom of feuille) if (!liste.has(nom)) ecart(fichier, `l'icône « ${nom} » de la feuille du site manque à la liste`);
}

function genealogie(site, manifeste, ecart) {
  const fichierJson = 'shared/suite/genealogie-suite.gen.json';
  const cheminJson = path.join(root, fichierJson);
  const fichierTs = `${SUITE}/contrat/suite-genealogie.gen.ts`;
  if (!fs.existsSync(cheminJson) || !site.has(fichierTs)) {
    ecart(fichierJson, 'la table généalogique compilée manque : lancer « npm run genealogie:suite »');
    return;
  }
  const data = JSON.parse(fs.readFileSync(cheminJson, 'utf8'));
  const tables = Object.values(data.tablesParPersonne ?? {});
  const idsPersonnes = new Set(tables.map((t) => t.personneId));
  const idsRelations = new Set();
  const parCode = new Map();
  let totalLignes = 0;

  for (const t of tables) {
    const prefixeAttendu = `N${t.niveau}_`;
    if (!t.nomTable.startsWith(prefixeAttendu)) {
      ecart(fichierJson, `la table « ${t.nomTable} » doit porter son niveau (${prefixeAttendu}) dans son nom`);
    }
    if (!data.lignees?.[t.lignee]) {
      ecart(fichierJson, `« ${t.nomTable} » déclare une lignée inconnue « ${t.lignee} »`);
    }
    if (t.code) parCode.set(t.code, t);
    for (const l of t.lignes ?? []) {
      totalLignes += 1;
      if (l.personneId !== t.personneId) ecart(fichierJson, `« ${t.nomTable} » : une ligne ne porte pas le même personneId`);
      if (l.niveau !== t.niveau || l.nomTable !== t.nomTable) ecart(fichierJson, `« ${t.nomTable} » : niveau ou nomTable incohérent sur ${l.relationId}`);
      if (!idsPersonnes.has(l.autreId)) ecart(fichierJson, `« ${t.nomTable} » : autreId inconnu « ${l.autreId} »`);
      if (idsRelations.has(l.relationId)) ecart(fichierJson, `relationId dupliqué « ${l.relationId} »`);
      idsRelations.add(l.relationId);
    }
  }
  if ((data.tableResultat ?? []).length !== totalLignes) {
    ecart(fichierJson, `tableResultat (${(data.tableResultat ?? []).length}) diffère de la somme des tables personne (${totalLignes})`);
  }
  const tsSrc = site.get(fichierTs);
  for (const t of tables) {
    if (!tsSrc.includes(`"${t.nomTable}": {`)) {
      ecart(fichierTs, `la table « ${t.nomTable} » manque dans la projection TypeScript : lancer « npm run genealogie:suite »`);
    }
  }
  for (const doc of manifeste) {
    const t = parCode.get(doc.cle);
    if (!t) { ecart(fichierJson, `${doc.cle} manque à la généalogie de la suite`); continue; }
    const lignee = data.lignees[t.lignee];
    if (lignee && lignee.ops !== doc.famille) {
      ecart(fichierJson, `${doc.cle} est en lignée « ${t.lignee} » dans la généalogie, le manifeste dit « ${doc.famille} »`);
    }
  }
}

/** Tous les écarts, `fichier : ce qui ne va pas`. */
export function controler(site = lireSite(), manifeste = lireManifeste()) {
  const ecarts = [];
  const ecart = (fichier, texte) => ecarts.push(`${fichier} : ${texte}`);
  const apps = applications(site);
  if (!apps.length) ecart(SITE, 'aucune application de la suite trouvée');
  frontieres(site, apps, ecart);
  const connu = fiches(site, apps, manifeste, ecart);
  ecrans(site, apps, connu, ecart);
  pictogrammes(site, ecart);
  genealogie(site, manifeste, ecart);
  return [...new Set(ecarts)];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const site = lireSite(), ecarts = controler(site);
  const apps = applications(site);
  const outils = apps.flatMap((a) => a.fiche.families.flatMap((f) => f.tools));
  if (!process.argv.includes('--verifier')) for (const { fiche } of apps) {
    console.log(`\n${fiche.id}  ${fiche.basePath}`);
    for (const f of fiche.families) {
      console.log(`  ${f.id}  (${f.ops})`);
      for (const o of f.tools) console.log(`    ${o.id.padEnd(26)} ${(o.code ?? '').padEnd(11)} ${fiche.basePath}${o.path ? `/${o.path}` : ''}`);
      for (const l of f.linked ?? []) console.log(`    ${l.id.padEnd(26)} ${(l.code ?? '').padEnd(11)} (rangé ailleurs)`);
    }
  }
  if (ecarts.length) {
    console.error(`\n✗ Poupées russes : ${ecarts.length} écart(s).\n${ecarts.map((e) => `  - ${e}`).join('\n')}`);
    if (process.argv.includes('--verifier')) process.exit(1);
  } else console.log(`✓ Poupées russes : ${apps.length} applications, ${outils.length} outils, chaque poupée ne connaît que la sienne.`);
}
