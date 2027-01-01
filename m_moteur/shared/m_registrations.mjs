// Applications inscrites — une fiche par application, et rien d'autre à remplir ailleurs.
//
// Une application (module de niveau 3) s'inscrit en posant sa fiche `shared/applications/<id>.json`. Le serveur, la base,
// les contrôles et les fichiers générés du site lisent les fiches ; aucune liste centrale ne nomme une application.
// Ce lecteur ne connaît aucune application : il lit, vérifie et range. Mode d'emploi : docs/APPLICATIONS.md.
//
// Un chemin est relatif à la racine du dépôt. « chemin#nom » désigne ce qu'un fichier exporte sous ce nom.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const RACINE = new URL('../../', import.meta.url);
const DOSSIER = 'shared/applications/';
const ID = /^[a-z][a-z0-9-]*$/;
const PREFIXE = /^[A-Z]{2,5}$/;
const CATEGORIES_AUTORISEES = Object.freeze(['metier', 'exploitation', 'programme']);

/** Les rubriques d'une fiche. Les autres clés sont refusées : une faute de frappe ne passe pas en silence. */
const RUBRIQUES = {
  id: 'texte', ordre: 'nombre', libelle: 'texte', module: 'chemin',
  categorie: 'texte', moteur: 'texte', schemaPg: 'texte',
  section: 'objet', interfaces: 'liste', demandes: 'chemin', etats: 'chemin', calculs: 'objet', champs: 'chemin',
  sql: 'liste', installation: 'liste', essais: 'objet',
};
const OBLIGATOIRES = ['id', 'ordre', 'libelle', 'module', 'interfaces'];
const SECTION = ['prefix', 'order', 'verb', 'promise', 'decides', 'collections'];
const INTERFACE = ['id', 'code', 'libelle', 'role', 'basePath', 'description', 'site'];

const refuser = (fiche, message) => { throw new Error(`Fiche d'application ${fiche} : ${message}`); };
const sorteDe = (v) => (Array.isArray(v) ? 'liste' : typeof v === 'string' ? 'texte' : typeof v === 'number' ? 'nombre' : v && typeof v === 'object' ? 'objet' : 'absent');
const figer = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(figer); Object.freeze(v); }
  return v;
};

function verifierCles(nom, objet, cles, quoi) {
  for (const cle of Object.keys(objet)) if (!cles.includes(cle)) refuser(nom, `${quoi} : clé inconnue « ${cle} » (attendu : ${cles.join(', ')}).`);
  for (const cle of cles) if (objet[cle] === undefined || objet[cle] === '') refuser(nom, `${quoi} : « ${cle} » manque.`);
}

/** Vérifie une fiche et la complète : la section porte l'identifiant et le libellé de l'application. */
export function normaliserFiche(fiche, nom = fiche?.id, source = null) {
  for (const cle of OBLIGATOIRES) if (fiche?.[cle] === undefined) refuser(nom, `« ${cle} » manque.`);
  for (const [cle, valeur] of Object.entries(fiche)) {
    const attendue = RUBRIQUES[cle];
    if (!attendue) refuser(nom, `rubrique inconnue « ${cle} » (attendu : ${Object.keys(RUBRIQUES).join(', ')}).`);
    if (sorteDe(valeur) !== (attendue === 'chemin' ? 'texte' : attendue)) refuser(nom, `« ${cle} » : ${attendue} attendu.`);
  }
  if (!ID.test(fiche.id)) refuser(nom, `identifiant invalide (${fiche.id}).`);
  if (nom !== fiche.id) refuser(nom, `le fichier porte l'identifiant de l'application : ${fiche.id}.json.`);
  if (fiche.categorie !== undefined && !CATEGORIES_AUTORISEES.includes(fiche.categorie)) {
    refuser(nom, `catégorie invalide (${fiche.categorie}, attendu : ${CATEGORIES_AUTORISEES.join(', ')}).`);
  }
  if (fiche.moteur !== undefined && !ID.test(fiche.moteur)) {
    refuser(nom, `identifiant de moteur invalide (${fiche.moteur}).`);
  }
  for (const i of fiche.interfaces) verifierCles(nom, i, INTERFACE, `interface ${i.code ?? i.id}`);
  if (fiche.calculs) verifierCles(nom, fiche.calculs, ['famille', 'fichier'], 'calculs');
  let section = null;
  if (fiche.section) {
    verifierCles(nom, fiche.section, SECTION, 'section');
    if (!PREFIXE.test(fiche.section.prefix)) refuser(nom, `préfixe de tables invalide (${fiche.section.prefix}).`);
    section = { key: fiche.id, label: fiche.libelle, tone: null, technique: true, ...fiche.section };
  }
  return figer({
    categorie: 'metier', moteur: 'principal',
    demandes: null, etats: null, calculs: null, champs: null, sql: [], installation: [], essais: {},
    ...fiche, section, fiche: source,
  });
}

/** Vérifie que deux fiches ne se marchent pas dessus. */
export function verifierEnsemble(fiches) {
  const unique = (valeurs, quoi) => {
    const double = valeurs.find((v, i) => valeurs.indexOf(v) !== i);
    if (double !== undefined) throw new Error(`Fiches d'application : ${quoi} en double (${double}).`);
  };
  const interfaces = fiches.flatMap((f) => f.interfaces);
  unique(fiches.map((f) => f.id), 'identifiant');
  unique(fiches.map((f) => f.ordre), 'ordre');
  unique(fiches.flatMap((f) => (f.section ? [f.section.prefix] : [])), 'préfixe de tables');
  unique(interfaces.map((i) => i.id), "numéro d'interface");
  unique(interfaces.map((i) => i.code), "code d'interface");
  unique(interfaces.map((i) => i.basePath), "adresse d'interface");
  return fiches;
}

function lireDossier(chemin) {
  const dossier = new URL(chemin, RACINE);
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier).filter((f) => f.endsWith('.json')).map((f) =>
    normaliserFiche(JSON.parse(readFileSync(new URL(f, dossier), 'utf8')), f.slice(0, -'.json'.length), chemin + f));
}

/**
 * Les fiches du dépôt, dans l'ordre des applications. Un test ajoute une application d'essai par
 * `SOCLE_APPLICATIONS_ESSAI`, un dossier de fiches relatif à la racine du dépôt.
 */
export function lireFiches({ essai = process.env.SOCLE_APPLICATIONS_ESSAI } = {}) {
  const fiches = [...lireDossier(DOSSIER), ...(essai ? lireDossier(`${essai.replace(/\/+$/, '')}/`) : [])];
  return Object.freeze(verifierEnsemble(fiches.sort((a, b) => a.ordre - b.ordre)));
}

export const FICHES = lireFiches();

/** « chemin#nom » : l'adresse du fichier et le nom exporté (« default » s'il n'est pas dit). */
export function lirePiece(piece) {
  const [chemin, nom = 'default'] = piece.split('#');
  return { chemin, nom, url: new URL(chemin, RACINE) };
}

/** Charge ce qu'une fiche désigne par « chemin#nom ». */
export async function chargerPiece(piece) {
  const { chemin, nom, url } = lirePiece(piece);
  const contenu = (await import(url.href))[nom];
  if (contenu === undefined) throw new Error(`Fiche d'application : ${chemin} n'exporte pas « ${nom} ».`);
  return contenu;
}

/** Charge un fichier entier, pour ses exports ou pour ce qu'il déclare en se chargeant. */
export const chargerFichier = (chemin) => import(new URL(chemin, RACINE).href);

/** Les fichiers d'une fiche dont la base installée dépend : ils entrent dans la version de l'installation. */
export const fichiersDInstallation = (fiche) => [...new Set([
  ...fiche.sql, ...fiche.installation, ...[fiche.fiche, fiche.etats, fiche.champs, fiche.calculs?.fichier].filter(Boolean),
])];
