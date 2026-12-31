#!/usr/bin/env node
// Les chiffres de la Bible (docs/socle/) viennent du code. Ce script les calcule, puis compare :
//   1. chaque chiffre écrit dans les tomes (« 218 demandes », « 38 métriques »…) à sa valeur calculée ;
//   2. chaque inventaire du Tome 0 et du Tome 10 (demandes, erreurs, métriques, variables) à la liste du code ;
//   3. chaque fichier du dépôt cité entre accents graves : il doit exister. Chaque demande citée : elle doit être au catalogue ;
//   4. les champs reçus et les noms de code que les tomes expliquent (scripts/exactitude-bible.mjs) ;
//   5. la page générée docs/socle/CHIFFRES-DE-LA-BIBLE.md à ce que le code donne aujourd'hui.
// Les chiffres de la base viennent d'une base d'essai installée pour l'occasion (SOCLE_PG_URL_ESSAIS), jamais du site.
//
//   npm run bible:chiffres                  affiche les chiffres
//   npm run bible:chiffres -- --verifier    échoue au moindre écart (contrôle GitHub)
//   npm run bible:chiffres -- --maj         réécrit la page et corrige les chiffres dans les tomes ; un inventaire
//                                           incomplet reste à compléter à la main
//
// Ajouter un chiffre : une ligne dans `calculerFaits`, et une dans `REGLES` pour chaque façon de l'écrire.
// Un nombre qui change à chaque fichier ajouté (fichiers, lignes, tests) ne s'écrit pas dans la Bible.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createSocle } from '../m_moteur/api/m_index.mjs';
import { ERROR_HTTP } from '../m_moteur/api/m_errors.mjs';
import { CHUB_ROUTES_HTTP } from '../m_moteur/api/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { DEFAULT_DASHBOARD } from '../api/src/modules/mon-projet-de-vie/metrics.mjs';
import { CHAMPS_PRODUIT } from '../api/src/produit/champs.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES } from '../api/src/produit/chub-interfaces.mjs';
import { SAISIES_PRODUIT } from '../api/src/produit/saisies.mjs';
import { SEMANTIC_PAGES } from '../m_moteur/shared/m_targets.mjs';
import { FICHES } from '../m_moteur/shared/m_registrations.mjs';
import { CHAMPS_CLASSE_3, SOUS_TYPES_PILOTAGE } from '../m_moteur/shared/m_flows.mjs';
import { motsConnus, verifierLesNomsCites, verifierLesSorties } from './exactitude-bible.mjs';
import { ouvrirBaseEssai } from '../m_moteur/base-de-donnees/m_test_database.mjs';
import { DEMANDES_AUTONOMES_2IAM } from '../shared/moteurs-autonomes/adaptateur-2iam.mjs';
import { DEMANDES_AUTONOMES_FINANCEMENT } from '../shared/moteurs-autonomes/adaptateur-financement.mjs';

const RACINE = resolve(import.meta.dirname, '..');
const DOSSIER = join(RACINE, 'docs/socle');
export const PAGE = join(DOSSIER, 'CHIFFRES-DE-LA-BIBLE.md');

/** Les dix domaines du cœur BPM, dans l'ordre des chapitres 3 à 12 du Tome 0. */
const DOMAINES = ['interface', 'composition', 'cycle', 'pilotage', 'mouvements', 'operations', 'postes', 'cloture', 'patrimoine', 'projets'];
const estDuCoeur = (d) => d.demande.startsWith('CHUB.INTERFACE.') || d.acteur === 'mon-projet-de-vie';

/** Les applications qui ont leurs propres tables, et le nom du chiffre qui compte leurs procédures (`proceduresFb`…). */
const AVEC_TABLES = FICHES.filter((f) => f.section);
const cleProcedures = ({ section: { prefix } }) => `procedures${prefix[0]}${prefix.slice(1).toLowerCase()}`;

/** Les documents contrôlés : les tomes et les deux manuels du moteur. */
export function documentsDeLaBible() {
  return readdirSync(DOSSIER)
    .filter((f) => /^Tome\d+-.*\.md$/.test(f) || ['MANUEL-TECHNIQUE-MOTEUR.md', 'MOTEUR-M-EXT.md', 'README.md'].includes(f))
    .map((f) => ({ fichier: relative(RACINE, join(DOSSIER, f)), texte: readFileSync(join(DOSSIER, f), 'utf8') }));
}

function identifiantsMExt() {
  const trouves = new Set();
  const lire = (dossier) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'sauvegardes') lire(chemin); continue; }
      if (!/\.(mjs|sql)$/.test(e.name)) continue;
      // La table des anciens noms français n'est pas un branchement de plus.
      if (chemin.endsWith('installation/engine-names.mjs')) continue;
      for (const [nom] of readFileSync(chemin, 'utf8').matchAll(/\bM_EXT_(?:[012]|[CGHTL])_[A-Za-z][A-Za-z_]*/g)) trouves.add(nom);
    }
  };
  for (const d of ['api/src', 'base-de-donnees', 'shared', 'm_moteur']) lire(join(RACINE, d));
  return [...trouves];
}

const contrat = (nom) => JSON.parse(readFileSync(join(RACINE, 'api/test/contrat', nom), 'utf8'));
const sommeDesTailles = (o) => Object.values(o).reduce((n, v) => n + (Array.isArray(v) ? v.length : Object.keys(v).length), 0);

/** Compte ce que contient une base neuve, installée par base-de-donnees/. */
async function compterLaBase() {
  const essai = await ouvrirBaseEssai({ frais: true });
  const client = new pg.Client({ connectionString: essai.url });
  try {
    await client.connect();
    const { rows: [r] } = await client.query(`
      WITH ici AS (SELECT quote_ident(current_schema())::regnamespace AS n)
      SELECT
        (SELECT count(*)::int FROM pg_class, ici WHERE relnamespace = n AND relkind = 'r') AS tables,
        (SELECT count(*)::int FROM pg_class, ici WHERE relnamespace = n AND relkind = 'v') AS vues,
        (SELECT count(*)::int FROM pg_class, ici WHERE relnamespace = n AND relkind = 'i') AS index,
        (SELECT count(*)::int FROM pg_proc, ici WHERE pronamespace = n) AS fonctions,
        (SELECT count(*)::int FROM pg_constraint, ici WHERE connamespace = n AND contype = 'f') AS "clesEtrangeres",
        (SELECT count(*)::int FROM pg_constraint, ici WHERE connamespace = n AND contype = 'f' AND cardinality(conkey) > 1 AND condeferrable) AS "clesComposites",
        (SELECT count(*)::int FROM pg_constraint, ici WHERE connamespace = n AND contype = 'c') AS controles,
        (SELECT count(*)::int FROM "M_tables") AS collections,
        (SELECT count(*)::int FROM "M_formulas") AS formules,
        (SELECT count(*)::int FROM "M_settings") AS reglages,
        (SELECT count(*)::int FROM "M_lists") AS listes,
        (SELECT count(*)::int FROM "M_states") AS etats,
        (SELECT count(*)::int FROM "M_transitions") AS transitions,
        (SELECT count(*)::int FROM "M_diagnostics") AS diagnostics,
        (SELECT count(*)::int FROM "M_treatments") AS traitements,
        (SELECT count(*)::int FROM "M_procedures") AS procedures,
        (SELECT count(*)::int FROM "M_procedures" WHERE nom LIKE 'PROC\\_FN\\_%') AS "proceduresFn",
        ${AVEC_TABLES.map((f) => `(SELECT count(*)::int FROM "M_procedures" WHERE nom LIKE 'PROC\\_${f.section.prefix}\\_%') AS "${cleProcedures(f)}",`).join('\n        ')}
        (SELECT count(*)::int FROM "M_readings") AS lectures,
        (SELECT count(*)::int FROM "M_readings" WHERE procedure IS NULL) AS "lecturesDirectes",
        (SELECT count(*)::int FROM pg_class, ici WHERE relnamespace = n AND relkind = 'r' AND relname LIKE 'AA\\_MP\\_%') AS "tablesMesProjets",
        (SELECT count(*)::int FROM information_schema.columns WHERE table_schema = current_schema()) AS "colonnesBrutes"`);
    // Les noms que l'installation fabrique (procédures, tables de résultats, colonnes) ne sont pas tous écrits dans le code.
    const { rows: noms } = await client.query(`
      WITH ici AS (SELECT quote_ident(current_schema())::regnamespace AS n)
      SELECT p.proname::text AS nom FROM pg_proc p, ici WHERE p.pronamespace = n
      UNION SELECT c.relname::text FROM pg_class c, ici WHERE c.relnamespace = n
      UNION SELECT t.tgname::text FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid, ici WHERE c.relnamespace = n
      UNION SELECT column_name::text FROM information_schema.columns WHERE table_schema = current_schema()`);
    return { ...r, noms: noms.map((x) => x.nom) };
  } finally {
    await client.end().catch(() => {});
    await essai.supprimer();
  }
}

/** Calcule tous les chiffres et les inventaires, depuis le code et une base neuve. */
export async function releverLeCode() {
  const socle = await createSocle({ modules: SOCLE_MODULES, sansBase: true });
  let routesModules;
  let metriques;
  try {
    routesModules = SOCLE_MODULES.flatMap((m) => socle.routesOf(m));
    metriques = SOCLE_MODULES.flatMap((m) => m.metrics ?? []).filter((m) => m.key.startsWith('bpm.'));
  } finally {
    await socle.close();
  }
  const variables = SOCLE_MODULES.flatMap((m) => m.variables ?? []);
  const coeur = CHUB_CATALOGUE.filter(estDuCoeur);
  const bpm = CHUB_CATALOGUE.filter((d) => d.acteur === 'mon-projet-de-vie');
  const ext = identifiantsMExt();
  const { noms, ...base } = await compterLaBase();
  const compte = (liste, cle, valeur) => liste.filter((d) => d[cle] === valeur).length;
  const routesApi = contrat('routes-api.json');
  const cibles = new Set(CHUB_CATALOGUE.map((d) => `${d.methode} ${d.route}`));

  /** @type {Record<string, [number, string, string]>} clé → [valeur, ce que c'est, d'où ça vient] */
  const faits = {
    demandes: [CHUB_CATALOGUE.length, 'Demandes CHUB', 'api/src/produit/chub-catalogue.mjs'],
    routesModules: [routesModules.length, 'Routes déclarées par les modules N0 à N3', 'api/src/modules/'],
    routesHttp: [CHUB_ROUTES_HTTP.length, 'Cibles HTTP particulières', 'm_moteur/api/m_services/m_http.mjs'],
    alias: [CHUB_CATALOGUE.length - cibles.size, 'Demandes à clé fixe, sur une route déjà reliée', 'api/src/produit/chub-catalogue.mjs'],
    coeur: [coeur.length, 'Demandes du cœur BPM et de l’interface (fiches du Tome 0)', 'api/src/produit/chub-catalogue.mjs'],
    transverses: [CHUB_CATALOGUE.length - coeur.length, 'Autres demandes : socle, administration, noyau, services, applications', 'api/src/produit/chub-catalogue.mjs'],
    coeurGet: [compte(coeur, 'methode', 'GET'), 'Demandes du cœur en GET', 'api/src/produit/chub-catalogue.mjs'],
    coeurPost: [compte(coeur, 'methode', 'POST'), 'Demandes du cœur en POST', 'api/src/produit/chub-catalogue.mjs'],
    coeurPut: [compte(coeur, 'methode', 'PUT'), 'Demandes du cœur en PUT', 'api/src/produit/chub-catalogue.mjs'],
    routesBpm: [bpm.length, 'Routes du module Mon projet de vie', 'api/src/modules/mon-projet-de-vie/routes.mjs'],
    communes: [compte(coeur, 'exposition', 'mon-projet-de-vie'), 'Demandes exposées à l’écran Mon projet de vie', 'api/src/modules/mon-projet-de-vie/demandes.mjs'],
    astra: [0, 'Demandes étiquetées BPM-Astra (supprimé)', 'api/src/produit/chub-catalogue.mjs'],
    backOffice: [compte(coeur, 'exposition', 'mon-projet-de-vie-bo'), 'Demandes back-office Mon projet de vie', 'api/src/modules/mon-projet-de-vie/demandes.mjs'],
    horsMpv: [compte(coeur, 'exposition', 'mon-projet-de-vie-bo'), 'Demandes back-office hors écran', 'api/src/modules/mon-projet-de-vie/demandes.mjs'],
    interfaces: [CHUB_INTERFACES.length, 'Interfaces enregistrées', 'api/src/produit/chub-interfaces.mjs'],
    modules: [SOCLE_MODULES.length, 'Modules du serveur', 'api/src/modules/index.mjs'],
    routesApi: [Object.values(routesApi).reduce((n, l) => n + (Array.isArray(l) ? l.length : Object.keys(l).length), 0), 'Routes de l’API au contrat', 'api/test/contrat/routes-api.json'],
    exportsSite: [sommeDesTailles(contrat('interface-site.json')), 'Exports du grand noyau au contrat', 'api/test/contrat/interface-site.json'],
    erreurs: [Object.keys(ERROR_HTTP).length, 'Codes d’erreur', 'm_moteur/api/m_errors.mjs'],
    metriques: [metriques.length, 'Métriques bpm.*', 'api/src/modules/mon-projet-de-vie/metrics.mjs'],
    metriquesParDefaut: [DEFAULT_DASHBOARD.flatMap((s) => s.metrics).length, 'Métriques du tableau de bord par défaut', 'api/src/modules/mon-projet-de-vie/metrics.mjs'],
    variables: [variables.length, 'Variables sources des métriques', 'api/src/modules/'],
    pages: [SEMANTIC_PAGES.length, 'Pages sémantiques de /forecast', 'm_moteur/shared/m_targets.mjs'],
    classe3: [CHAMPS_CLASSE_3.length ?? CHAMPS_CLASSE_3.size, 'Champs de classe 3', 'm_moteur/shared/m_flows.mjs'],
    saisies: [Object.keys(SAISIES_PRODUIT).length, 'Champs saisis', 'api/src/produit/saisies.mjs'],
    champs: [Object.keys(CHAMPS_PRODUIT).length, 'Champs affichés', 'api/src/produit/champs.mjs'],
    identifiantsExt: [ext.length + 1, 'Identifiants M_EXT_ (bus M_EXT_sql compris)', 'api/src, base-de-donnees, shared'],
    pistonsSql: [ext.filter((n) => /^M_EXT_[012]_/.test(n)).length, 'Pistons SQL (familles 0, 1 et 2)', 'api/src, base-de-donnees'],
    extensionsJs: [ext.filter((n) => /^M_EXT_[CGHTL]_/.test(n)).length, 'Extensions JavaScript (familles C, G, H, T et L)', 'api/src'],
    tables: [base.tables, 'Tables', 'base neuve'],
    tablesMesProjets: [base.tablesMesProjets, 'Tables AA_MP_* de Mes projets', 'base neuve'],
    collections: [base.collections, 'Collections enregistrées (M_tables)', 'base neuve'],
    colonnes: [readFileSync(join(RACINE, 'docs/FORECAST-CHAMPS.csv'), 'utf8').trim().split('\n').length - 1, 'Colonnes des tables et des vues', 'docs/FORECAST-CHAMPS.csv'],
    vues: [base.vues, 'Vues', 'base neuve'],
    index: [base.index, 'Index', 'base neuve'],
    fonctions: [base.fonctions, 'Fonctions et procédures stockées', 'base neuve'],
    clesEtrangeres: [base.clesEtrangeres, 'Clés étrangères', 'base neuve'],
    clesComposites: [base.clesComposites, 'dont composites et DEFERRABLE', 'base neuve'],
    controles: [base.controles, 'Garanties CHECK', 'base neuve'],
    procedures: [base.procedures, 'Procédures de calcul (M_procedures)', 'base neuve'],
    proceduresSections: [AVEC_TABLES.reduce((n, f) => n - base[cleProcedures(f)], base.procedures - base.proceduresFn), 'dont procédures des cinq sections', 'base neuve'],
    proceduresFn: [base.proceduresFn, 'dont procédures du financement (FN)', 'base neuve'],
    ...Object.fromEntries(AVEC_TABLES.map((f) => [cleProcedures(f), [base[cleProcedures(f)], `dont procédures de ${f.libelle} (${f.section.prefix})`, 'base neuve']])),
    lectures: [base.lectures, 'Lectures nommées (M_readings)', 'base neuve'],
    lecturesDirectes: [base.lecturesDirectes, 'dont lectures sans procédure', 'base neuve'],
    formules: [base.formules, 'Formules (M_formulas)', 'base neuve'],
    reglages: [base.reglages, 'Réglages (M_settings)', 'base neuve'],
    listes: [base.listes, 'Lignes de listes (M_lists)', 'base neuve'],
    etats: [base.etats, 'États (M_states)', 'base neuve'],
    transitions: [base.transitions, 'Transitions (M_transitions)', 'base neuve'],
    diagnostics: [base.diagnostics, 'Diagnostics (M_diagnostics)', 'base neuve'],
    traitements: [base.traitements, 'Modèles de traitement (M_treatments)', 'base neuve'],
  };
  for (const [code, d] of Object.entries(SOUS_TYPES_PILOTAGE)) {
    faits[`classe${code}`] = [d.champs.length, `Champs de classe ${code}`, 'm_moteur/shared/m_flows.mjs'];
  }
  return {
    faits,
    coeur,
    demandes: [
      ...new Set([
        ...CHUB_CATALOGUE.map((d) => d.demande),
        ...Object.keys(DEMANDES_AUTONOMES_2IAM),
        ...Object.keys(DEMANDES_AUTONOMES_FINANCEMENT),
      ]),
    ],
    champs: contrat('champs-chub.json'),
    connu: motsConnus(noms),
    inventaires: {
      erreurs: Object.keys(ERROR_HTTP),
      metriques: metriques.map((m) => ({ cle: m.key, formule: m.formula })),
      variables: variables.map((v) => v.name),
    },
  };
}

// ---------- chiffres écrits dans le texte ----------

/** Dans une règle, `#` est le nombre contrôlé, avec son gras ou son code éventuels, suivi d'une espace. */
const NOMBRE = '(?<![\\d.,/–-])(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+)[*`]*[ \\u00a0\\u202f]+[*`]*';
const regle = (fait, motif) => ({ fait, motif, expression: new RegExp(motif.replace('#', () => NOMBRE), 'g') });

/** Les façons d'écrire chaque chiffre. Une règle sans emploi est une erreur : le contrôle ne doit pas se vider. */
export const REGLES = [
  regle('demandes', '#demandes[*`]* au catalogue'),
  regle('coeur', '#(?:demandes|appels|fiches|routes) du cœur'),
  regle('transverses', '#demandes (?:complémentaires|transverses)'),
  regle('routesModules', '#routes modules'),
  regle('routesHttp', '#cibles HTTP'),
  regle('alias', '#alias'),
  regle('coeurGet', '`#GET`'),
  regle('coeurPost', '`#POST`'),
  regle('coeurPut', '`#PUT`'),
  regle('routesBpm', '#routes (?:du module |métier|`?BPM`?)'),
  regle('communes', '#demandes (?:communes|déjà exposées)'),
  regle('horsMpv', '#(?:capacités (?:Back-Office|BO)|demandes prêtes hors MPV)'),
  regle('modules', '#modules(?= assemblés|[*`]* (?:du serveur|dans l))'),
  regle('routesApi', '#routes API'),
  regle('exportsSite', '#exports site'),
  regle('erreurs', '#codes (?:d[’\']erreur|`?DomainError|`?ERROR_HTTP)(?!`? majeurs)'),
  regle('metriques', '#métriques(?! par défaut| défaut)'),
  regle('metriquesParDefaut', '#métriques (?:par défaut|défaut)'),
  regle('variables', '#variables'),
  regle('pages', '#(?:pages sémantiques|`SEMANTIC_PAGES`)'),
  regle('classe3', '#clés exactes'),
  regle('classe4a', '#clés explicites'),
  regle('saisies', '#champs saisis'),
  regle('champs', '#champs affichés'),
  regle('identifiantsExt', '#identifiants `M_EXT_`'),
  regle('pistonsSql', '#pistons SQL'),
  regle('extensionsJs', '#extensions JS'),
  regle('tablesMesProjets', '#(?:tables|collections) (?:`?AA_MP_|isolées|de l\'application autonome Mes projets|— développée)'),
  regle('colonnes', '#colonnes SQL'),
  regle('clesComposites', '#(?:FK|clés étrangères) (?:composites )?`?DEFERRABLE'),
  regle('controles', '#`?CHECK'),
  regle('procedures', '#procédures[*`]* (?:SQL|de 83|par profil|actives)'),
  regle('proceduresSections', '#procédures sur les 5 sections'),
  regle('proceduresFn', '#procédures de la zone'),
  ...['b', 'c', 'd', 'e', 'f'].map((s) => ({ fait: `classe4${s}`, motif: `4${s} — N clés`, expression: new RegExp(`\`4${s}\` \\(\`\\w+\` — (\\d+) clés\\)`, 'g') })),
  ...[['collections', 'M_tables'], ['formules', 'M_formulas'], ['reglages', 'M_settings'], ['listes', 'M_lists'], ['diagnostics', 'M_diagnostics'],
    ['traitements', 'M_treatments'], ['lectures', 'M_readings'], ['interfaces', 'M_interfaces']]
    .map(([fait, table]) => ({ fait, motif: `| \`${table}\` | N |`, expression: new RegExp(`^\\| \`${table}\` \\| (\\d+) \\|`, 'gm') })),
];

const nombre = (texte) => Number(texte.replace(/[\s\u00a0\u202f]/g, ''));
const ligneDe = (texte, position) => texte.slice(0, position).split('\n').length;

/** Compare chaque chiffre du texte à sa valeur ; rend les écarts, et le texte corrigé. */
export function comparerLesChiffres(documents, faits, regles = REGLES) {
  const ecarts = [];
  const emplois = new Map(regles.map((r) => [r, 0]));
  const corriges = documents.map(({ fichier, texte }) => {
    const remplacements = [];
    for (const r of regles) {
      for (const m of texte.matchAll(r.expression)) {
        emplois.set(r, emplois.get(r) + 1);
        const attendu = faits[r.fait][0];
        if (nombre(m[1]) === attendu) continue;
        const debut = m.index + m[0].indexOf(m[1]);
        ecarts.push(`${fichier}:${ligneDe(texte, debut)} « ${m[0].trim()} » : le code en compte ${attendu} (${faits[r.fait][1]})`);
        // Garde l'espace des milliers de la phrase d'origine.
        const milliers = /[^\d]/.exec(m[1])?.[0] ?? '';
        remplacements.push([debut, m[1].length, String(attendu).replace(/\B(?=(\d{3})+$)/g, milliers)]);
      }
    }
    let corrige = texte;
    for (const [debut, longueur, valeur] of remplacements.sort((a, b) => b[0] - a[0])) {
      corrige = corrige.slice(0, debut) + valeur + corrige.slice(debut + longueur);
    }
    return { fichier, texte: corrige };
  });
  for (const [r, n] of emplois) if (!n) ecarts.push(`Règle sans emploi dans la Bible : ${r.fait} (${r.motif}). La retirer ou l'ajuster.`);
  return { ecarts, corriges };
}

// ---------- inventaires ----------

function comparerListes(nom, attendus, ecrits) {
  const manquants = attendus.filter((x) => !ecrits.includes(x));
  const enTrop = ecrits.filter((x) => !attendus.includes(x));
  return [
    ...manquants.map((x) => `${nom} : ${x} manque`),
    ...enTrop.map((x) => `${nom} : ${x} n'existe plus dans le code`),
  ];
}

/** La partie d'un texte comprise entre un titre et le titre suivant de même niveau ou d'un niveau supérieur. */
function section(texte, titre) {
  const debut = texte.search(titre);
  if (debut < 0) return '';
  const niveau = /^#+/.exec(texte.slice(debut))?.[0].length ?? 1;
  const reste = texte.slice(texte.indexOf('\n', debut) + 1);
  const fin = reste.search(new RegExp(`^#{1,${niveau}} `, 'm'));
  return fin < 0 ? reste : reste.slice(0, fin);
}
const colonne = (texte, expression) => [...texte.matchAll(expression)].map((m) => m[1]);

/** Compare les tableaux du Tome 0 et du Tome 10 aux listes du code. */
export function comparerLesInventaires(documents, { coeur, inventaires }) {
  const tome = (n) => documents.find((d) => d.fichier.includes(`/Tome${n}-`))?.texte ?? '';
  const t0 = tome(0);
  const t10 = tome(10);
  const ecarts = [
    ...comparerListes('Tome 0, codes d’erreur', inventaires.erreurs, colonne(section(t0, /^### Catalogue complet des \d+ codes/m), /^\| `([A-Z_]+)` \|/gm)),
    ...comparerListes('Tome 0, variables sources', inventaires.variables, colonne(section(t0, /^### Catalogue complet des \d+ variables/m), /^\| \d+ \| `([\w.]+)`/gm)),
  ];
  const lignes = [...section(t0, /^### Catalogue complet des \d+ métriques/m).matchAll(/^\| \d+ \| `(bpm\.\w+)` \|[^|]*\|[^|]*\| `([^`]+)`/gm)];
  ecarts.push(...comparerListes('Tome 0, métriques', inventaires.metriques.map((m) => m.cle), lignes.map((m) => m[1])));
  for (const { cle, formule } of inventaires.metriques) {
    const ecrite = lignes.find((l) => l[1] === cle)?.[2];
    if (ecrite && ecrite !== formule) ecarts.push(`Tome 0, métrique ${cle} : formule « ${ecrite} », le code a « ${formule} »`);
  }
  const demandes = coeur.map((d) => d.demande);
  ecarts.push(...comparerListes('Tome 0, fiches du cœur BPM', demandes, colonne(t0, /^### \d+\.\d+\.\d+ `(CHUB\.[A-Z_.]+)`/gm)));
  ecarts.push(...comparerListes('Tome 0, annexe 1', demandes, colonne(section(t0, /^# Annexe 1 /m), /^\| \*\*`(CHUB\.[A-Z_.]+)`\*\*/gm)));
  const repertoire = [...section(t10, /^### 16\.2 /m).matchAll(/^\| \d+ \| `(CHUB\.[A-Z_.]+)` \| `(\w+) ([^`]+)`/gm)];
  ecarts.push(...comparerListes('Tome 10, répertoire des demandes', demandes, repertoire.map((m) => m[1])));
  for (const [, demande, methode, route] of repertoire) {
    const d = coeur.find((x) => x.demande === demande);
    if (d && (d.methode !== methode || d.route !== route)) ecarts.push(`Tome 10, ${demande} : « ${methode} ${route} », le code a « ${d.methode} ${d.route} »`);
  }
  // Nombre d'appels par domaine : titres des chapitres et tableau de synthèse de l'annexe 1.
  const parDomaine = DOMAINES.map((nom) => coeur.filter((d) => d.domaine === nom));
  for (const m of t0.matchAll(/^#.*Domaine (\d) —.*\((\d+) appels/gm)) {
    if (parDomaine[m[1]].length !== Number(m[2])) ecarts.push(`Tome 0, « ${m[0]} » : le code en compte ${parDomaine[m[1]].length}`);
  }
  const expositions = ['chub', 'mon-projet-de-vie', 'astra', 'mon-projet-de-vie-bo'];
  for (const m of t0.matchAll(/^\| (\d)\. [^|]+\|[^|]+\| \*\*(\d+)\*\* \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|/gm)) {
    const liste = parDomaine[m[1]];
    const attendu = [liste.length, ...expositions.map((e) => liste.filter((d) => d.exposition === e).length)];
    if (attendu.join() !== m.slice(2, 7).map(Number).join()) ecarts.push(`Tome 0, synthèse du domaine ${m[1]} : ${m.slice(2, 7).join(' ')}, le code donne ${attendu.join(' ')}`);
  }
  return ecarts;
}

/** Les fichiers du dépôt cités entre accents graves doivent exister, sauf ceux que la phrase dit supprimés. */
export function verifierLesFichiersCites(documents, existe = (chemin) => existsSync(join(RACINE, chemin))) {
  const cite = /`((?:api|web|scripts|base-de-donnees|shared|deploy|docs|e2e)\/[\w./-]+\.(?:mjs|mts|ts|sql|md|json|html|scss|sh|csv))`/g;
  return documents.flatMap(({ fichier, texte }) => texte.split('\n').flatMap((ligne, i) => (/supprimé/.test(ligne) ? [] : [...ligne.matchAll(cite)]
    .filter((m) => !existe(m[1]))
    .map((m) => `${fichier}:${i + 1} cite ${m[1]}, qui n'existe pas`))));
}

/** Les demandes citées doivent être au catalogue (`CHUB.X.*` : au moins une). Le reste du nom peut suivre entre accolades. */
export function verifierLesDemandesCitees(documents, demandes) {
  const cite = /CHUB(?:\.[A-Z][A-Z_]*)+(\.\*|\.(?=[{<]))?/g;
  return documents.flatMap(({ fichier, texte }) => texte.split('\n').flatMap((ligne, i) => [...ligne.matchAll(cite)]
    .filter(([nom, suite]) => !(suite ? demandes.some((d) => d.startsWith(nom.replace('*', ''))) : demandes.includes(nom)))
    .filter(() => !/proposition/i.test(ligne))
    .map(([nom]) => `${fichier}:${i + 1} cite ${nom}, absente du catalogue`)));
}

// ---------- page générée ----------

export function ecrireLaPage(faits) {
  return `# Les chiffres de la Bible

Chaque chiffre vient du code ou d'une base neuve installée par [\`base-de-donnees/\`](../../base-de-donnees/README.md). Un contrôle GitHub échoue si un tome en écrit un autre.

Fichier généré par \`npm run bible:chiffres -- --maj\` : ne pas le modifier à la main.

| Quoi | Combien | D'où ça vient |
|---|---:|---|
${Object.values(faits).map(([n, quoi, source]) => `| ${quoi} | ${n} | ${source === 'base neuve' ? source : source.split(', ').map((s) => `\`${s}\``).join(', ')} |`).join('\n')}
`;
}

/** Tous les écarts entre la Bible et le code, et les documents corrigés. */
export async function controlerLaBible() {
  const releve = await releverLeCode();
  const documents = documentsDeLaBible();
  const { ecarts, corriges } = comparerLesChiffres(documents, releve.faits);
  const sorties = verifierLesSorties(corriges, releve.champs, releve.connu);
  const inventaires = [...comparerLesInventaires(corriges, releve), ...verifierLesFichiersCites(corriges), ...verifierLesDemandesCitees(corriges, releve.demandes),
    ...sorties.ecarts, ...verifierLesNomsCites(corriges, releve.connu)];
  const page = ecrireLaPage(releve.faits);
  let actuelle = '';
  try { actuelle = readFileSync(PAGE, 'utf8'); } catch { /* page absente : signalée ci-dessous */ }
  const pageAJour = actuelle === page;
  return { faits: releve.faits, fiches: sorties.fiches, ecarts, inventaires, page, pageAJour, documents, corriges };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const r = await controlerLaBible();
  if (process.argv.includes('--maj')) {
    r.corriges.forEach((d, i) => { if (d.texte !== r.documents[i].texte) writeFileSync(join(RACINE, d.fichier), d.texte); });
    writeFileSync(PAGE, r.page);
    const restants = [...r.ecarts.filter((e) => e.startsWith('Règle')), ...r.inventaires];
    console.log(`Bible : ${r.ecarts.length - r.ecarts.filter((e) => e.startsWith('Règle')).length} chiffre(s) corrigé(s), page des chiffres écrite.`);
    if (restants.length) { console.error(`✗ À corriger à la main :\n  ${restants.join('\n  ')}`); process.exitCode = 1; }
  } else {
    const ecarts = [...r.ecarts, ...r.inventaires, ...(r.pageAJour ? [] : [`${relative(RACINE, PAGE)} n'est plus à jour`])];
    if (!process.argv.includes('--verifier')) for (const [n, quoi] of Object.values(r.faits)) console.log(`${String(n).padStart(6)}  ${quoi}`);
    if (ecarts.length) {
      console.error(`✗ ${ecarts.length} écart(s) entre la Bible et le code :\n  ${ecarts.join('\n  ')}\nLancer « npm run bible:chiffres -- --maj », puis relire les tomes modifiés.`);
      if (process.argv.includes('--verifier')) process.exitCode = 1;
    } else console.log(`✓ Bible : ${Object.keys(r.faits).length} chiffres, 6 inventaires, les champs reçus de ${r.fiches} fiches et les noms cités conformes au code.`);
  }
}
