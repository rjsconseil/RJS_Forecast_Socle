// Ce que la Bible explique, comparé au code (appelé par scripts/chiffres-bible.mjs) :
//   1. les champs qu'une fiche du Tome 0 dit recevoir (« Sortie ») existent dans la réponse relevée par le contrat
//      (api/test/contrat/champs-chub.json) ;
//   2. les objets de la base et les noms de code cités entre accents graves existent.
// Le contrat vient d'un scénario : un champ qu'il ne peut pas voir (facultatif `?`, liste restée vide, objet absent)
// est accepté si son nom existe dans le code.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RACINE = resolve(import.meta.dirname, '..');
const OUVRE = '{(<[';
const FERME = '})>]';

/** Position du signe qui ferme le groupe ouvert en `debut` (−1 s'il n'est jamais fermé). */
function finDuGroupe(texte, debut) {
  let profondeur = 0;
  for (let i = debut; i < texte.length; i++) {
    if (OUVRE.includes(texte[i])) profondeur++;
    else if (FERME.includes(texte[i]) && !(texte[i] === '>' && '=-'.includes(texte[i - 1])) && --profondeur === 0) return i;
  }
  return -1;
}

/** Les champs écrits `{ a, b?: string, c: { d } }`, avec leur chemin (`c.d`). Une remarque entre parenthèses est ignorée. */
export function champsEcrits(corps, chemin = '') {
  const trouves = [];
  let debut = 0;
  const lire = (morceau) => {
    const m = /^\s*'?([A-Za-z_][\w-]*)'?(?:\[\])?(\?)?([\s\S]*)$/.exec(morceau);
    if (!m) return;
    const nom = chemin ? `${chemin}.${m[1]}` : m[1];
    trouves.push({ nom, facultatif: !!m[2] });
    const suite = m[3].replace(/\([^)]*\)/g, (remarque) => ' '.repeat(remarque.length));
    const ouverture = suite.indexOf('{');
    const fin = ouverture < 0 ? -1 : finDuGroupe(suite, ouverture);
    if (fin > 0) trouves.push(...champsEcrits(suite.slice(ouverture + 1, fin), nom));
  };
  for (let i = 0; i < corps.length; i++) {
    if (OUVRE.includes(corps[i])) i = Math.max(i, finDuGroupe(corps, i));
    else if (corps[i] === ',') { lire(corps.slice(debut, i)); debut = i + 1; }
  }
  lire(corps.slice(debut));
  return trouves;
}

/** Un chemin du contrat sans ses marques de liste ni de clé variable : `rows[].taux.{cle}` → `rows.taux`. */
const chemin = (cle) => cle.replace(/\[\]/g, '').replace(/\.\{\w+\}/g, '').replace(/^\./, '');

/** Compare les champs reçus écrits dans chaque fiche au contrat relevé. */
export function verifierLesSorties(documents, contrat, connu) {
  const ecarts = [];
  let fiches = 0;
  for (const { fichier, texte } of documents) {
    const lignes = texte.split('\n');
    let demande = null;
    lignes.forEach((ligne, i) => {
      demande = /^#+ .*?`(CHUB(?:\.[A-Z_]+)+)`/.exec(ligne)?.[1] ?? demande;
      if (!demande || !/Sortie \(`donnees`\)/.test(ligne) || !contrat[demande]) return;
      // La forme suit sur la même ligne, ou sur la première puce en dessous.
      const forme = ligne.includes('{') ? ligne : (lignes[i + 1] ?? '');
      const ouverture = forme.indexOf('{');
      const fin = ouverture < 0 ? -1 : finDuGroupe(forme, ouverture);
      if (fin < 0) return;
      fiches++;
      const releve = new Map(Object.entries(contrat[demande].sortie).map(([cle, type]) => [chemin(cle), type]));
      const detaille = (parent) => [...releve.keys()].some((cle) => cle.startsWith(`${parent}.`));
      for (const { nom, facultatif } of champsEcrits(forme.slice(ouverture + 1, fin))) {
        if (releve.has(nom)) continue;
        const parent = nom.slice(0, Math.max(0, nom.lastIndexOf('.')));
        const invisible = facultatif || (parent && !detaille(parent));
        if (invisible && connu(nom.slice(nom.lastIndexOf('.') + 1))) continue;
        ecarts.push(`${fichier}:${i + 1} ${demande} ne rend pas « ${nom} »`);
      }
    });
  }
  return { fiches, ecarts };
}

/** Noms proposés pour plus tard (Tome 8, § 3 et annexe D) ou donnés en modèle : ils n'existent pas, et c'est voulu. */
const PROPOSES = new Set(['PT_assets', 'projectKind', 'reserverEnveloppeSurPrevu', 'enveloppesReserveesCycle', 'depensesTachesCycle',
  'provisionPeriods', 'provisionStartKey', 'provisionedCents', 'nomLecture']);

/** Les objets de la base (`PROC_MB_…`, `M_versions`) et les noms composés (`expectedRevision`) cités doivent exister. */
export function verifierLesNomsCites(documents, connu) {
  const nom = /(?<![\w$.<-])(?:(?:M|PROC|FUNC|TRIG|MQ|MP|MB|PT|CL|FN|REG|SY)_\w*[a-z]\w*|[a-z]+[a-z0-9]*(?:[A-Z][a-z0-9]+)+)(?![\w<{…*])/g;
  return documents.flatMap(({ fichier, texte }) => texte.split('\n').flatMap((ligne, i) => (/supprimé/.test(ligne) ? [] : [...ligne.matchAll(/`([^`]+)`/g)]
    .flatMap(([, extrait]) => extrait.match(nom) ?? [])
    .filter((mot) => !mot.endsWith('_') && !PROPOSES.has(mot) && !connu(mot))
    .map((mot) => `${fichier}:${i + 1} cite ${mot}, absent du code`))));
}

/** Tous les mots du code, plus les noms d'une base neuve. */
export function motsConnus(nomsDeLaBase = []) {
  const mots = new Set(nomsDeLaBase);
  const lire = (dossier) => {
    for (const e of readdirSync(join(RACINE, dossier), { withFileTypes: true })) {
      const suite = join(dossier, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'dist', 'coverage'].includes(e.name) && !e.name.startsWith('.')) lire(suite); continue; }
      if (!/\.(mjs|mts|ts|sql|html|json)$/.test(e.name)) continue;
      for (const [mot] of readFileSync(join(RACINE, suite), 'utf8').matchAll(/[A-Za-z_]\w*/g)) mots.add(mot);
    }
  };
  for (const d of ['api', 'shared', 'base-de-donnees', 'm_moteur', 'f_moteur', 'scripts', 'web/src']) lire(d);
  return (mot) => mots.has(mot);
}
