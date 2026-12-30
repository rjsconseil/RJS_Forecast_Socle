// RJSF Texte Management › contenus des interfaces : le contenu STANDARD et un FORK par interface spécifique.
//
//   api/src/socle/rjsf-texte/contenus/
//     standard/                    le contenu de l'interface standard, BPM-Astra (tout le contenu du site)
//       textes-du-site.json        les textes, par clé
//       dictionnaire-du-socle.json les mots du dictionnaire (termes TS_…)
//       ambiguites.json            les ambiguïtés relevées par npm run rjsf:termes
//     <interface>/                 le fork d'une interface spécifique (ex. mon-projet-de-vie), mêmes fichiers
//       textes-du-site.json        ses textes à elle et les textes standard qu'elle réécrit
//       dictionnaire-du-socle.json les mots du dictionnaire qu'elle réécrit
//
// Un fork part de TOUT le contenu standard : comme un fork Git, il ne garde que ce qui diffère. Ce qu'il ne réécrit
// pas suit le standard en vigueur (un texte ou un mot corrigé dans le standard change aussi l'interface) ; ce qu'il
// réécrit ne bouge plus quand le standard change. Le moteur est unique (moteur.mjs) : il compose chaque phrase avec
// le contenu de l'interface en cours, le fork d'abord, puis le standard.
//
// Ajouter une interface spécifique = créer son dossier ici. Ses différences se règlent ensuite dans
// Réglages › RJSF TM › Contenus des interfaces (paramètres rjsf.interface.<id>.textes et rjsf.interface.<id>.mots).
import { AsyncLocalStorage } from 'node:async_hooks';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const DOSSIER = new URL('../../../../api/src/produit/textes/contenus/', import.meta.url);
const DICTIONNAIRE_PARTAGE = new URL('../../../../shared/rjsf-texte/dictionnaire-du-socle.json', import.meta.url);

/** Le dossier du contenu standard (interface standard : BPM-Astra). */
export const CONTENU_STANDARD = 'standard';

const lire = (id, fichier) => {
  if (id === CONTENU_STANDARD && fichier === 'dictionnaire-du-socle.json') {
    return existsSync(DICTIONNAIRE_PARTAGE) ? JSON.parse(readFileSync(DICTIONNAIRE_PARTAGE, 'utf8')) : null;
  }
  const url = new URL(`${id}/${fichier}`, DOSSIER);
  return existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : null;
};

/** Un fichier du contenu standard. */
export const lireStandard = (fichier) => lire(CONTENU_STANDARD, fichier);

/** Les interfaces spécifiques : un dossier chacune, à côté du dossier standard (ordre alphabétique). */
export const INTERFACES_SPECIFIQUES = Object.freeze(existsSync(DOSSIER)
  ? readdirSync(DOSSIER, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== CONTENU_STANDARD)
    .map((d) => d.name)
    .sort()
  : []);

/**
 * Le fork d'origine de chaque interface (tel que le dépôt le déclare) :
 * { id, label, familles, textes: [{ cle, famille, texte }], mots: [{ cle, mot, pluriel?, genre? }] }.
 */
export const FORKS = Object.freeze(Object.fromEntries(INTERFACES_SPECIFIQUES.map((id) => {
  const textes = lire(id, 'textes-du-site.json') ?? {};
  const dictionnaire = lire(id, 'dictionnaire-du-socle.json') ?? {};
  return [id, Object.freeze({
    id,
    label: textes.label ?? id,
    familles: Object.freeze([...(textes.familles ?? [])]),
    textes: Object.freeze((textes.textes ?? []).map(({ cle, famille, texte }) => ({ cle, famille, texte }))),
    mots: Object.freeze((dictionnaire.mots ?? []).map(({ cle, mot, pluriel, genre }) => ({ cle, mot, ...(pluriel ? { pluriel } : {}), ...(genre ? { genre } : {}) }))),
  })];
})));

/** Une interface spécifique connue ? */
export const estInterfaceSpecifique = (id) => typeof id === 'string' && Object.hasOwn(FORKS, id);

/** Les paramètres qui portent les différences réglées d'un fork. */
export const parametreDesTextes = (id) => `rjsf.interface.${id}.textes`;
export const parametreDesMots = (id) => `rjsf.interface.${id}.mots`;

// L'interface de la requête en cours (en-tête x-interface posé par le site) : null = interface standard.
const courante = new AsyncLocalStorage();

/** Exécute fn dans le contenu d'une interface (inconnue ou absente : le standard). */
export const dansLInterface = (id, fn) => courante.run(estInterfaceSpecifique(id) ? id : null, fn);

/** L'interface du contenu en cours : son id, ou null pour le standard. */
export const interfaceCourante = () => courante.getStore() ?? null;
