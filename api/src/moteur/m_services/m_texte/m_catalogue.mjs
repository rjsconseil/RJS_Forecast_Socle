// RJSF Texte Management › catalogue des textes de l'interface (Réglages › RJSF Texte Management) : les phrases que le serveur écrit pour les
// écrans (explications de la météo…) et les textes d'aide des écrans du site se déclarent ici une fois, par une clé, et se règlent depuis
// Réglages, avec le même vocabulaire que le reste du site. Une phrase peut porter des valeurs entre accolades
// (`{montant}`) : le code les remplit ; un texte réglé ne peut employer que les valeurs de son texte d'origine. Elle peut
// aussi porter des termes du dictionnaire du socle (`{terme:TS_Poste}`) et des accords au nombre (moteur.mjs).
// Table vivante, comme les listes système : alignée sur le réglage à chaque lecture de l'état.
import { existsSync, readFileSync } from 'node:fs';
import { m_cacheParametre } from '../../m_contexte.mjs';
import { fail } from '../../m_erreurs.mjs';
import { composer, FORMATS_DE_VALEUR, migrerTrous, REGLAGES_DU_MOTEUR_ORIGINE, trousDe } from '../../../../../shared/moteur/m_texte.mjs';
import { CLES_RENOMMEES } from '../../m_reglages/m_vocabulaire.mjs';
import { centsInsecables, date, euros, heure, nombre, pourcentage } from '../../m_reglages/m_format_chiffres.mjs';
import { listeSysteme } from '../../m_reglages/m_listes_systeme.mjs';
import { relireLibelles } from './m_cles_historiques.mjs';
import { FORKS, INTERFACES_SPECIFIQUES, interfaceCourante, parametreDesMots, parametreDesTextes } from './m_contenus.mjs';

export const TEXTES_PARAMETER = 'vocabulaire.textes';

const CATALOGUE_URL = new URL('../../../produit/textes/contenus/standard/textes-du-site.json', import.meta.url);
const CATALOGUE = existsSync(CATALOGUE_URL)
  ? JSON.parse(readFileSync(CATALOGUE_URL, 'utf8'))
  : { familles: [], textes: [] };

/** Familles des textes, dans l'ordre de la page (météo écrite par le serveur, puis aides des écrans). */
export const FAMILLES_DE_TEXTES = CATALOGUE.familles;

/** Textes d'origine, déclarés une fois dans textes-du-site.json (lu aussi par le site). */
export const TEXTES_ORIGINE = CATALOGUE.textes.map(({ cle, famille, texte }) => ({ cle, famille, texte }));

/** Longueur maximale d'un texte réglé. */
export const TEXTE_MAX = 800;

const valeursDe = (texte) => trousDe(texte).valeurs;

// ---------- Le moteur branché sur les autres réglages (formats, noms des calculs, listes) ----------

/** Un nombre lisible, sinon undefined (la valeur s'écrit alors telle quelle : un témoin, « Inconnu »…). */
const chiffre = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
const siChiffre = (f) => (v) => { const n = chiffre(v); return n === undefined ? undefined : f(n); };
/** Les formats d'un trou `{valeur|format}`, écrits selon Réglages › Formats et listes (mêmes règles que le site). */
const FORMATEURS = {
  montant: siChiffre((c) => centsInsecables(c)),
  'montant-carte': siChiffre((c) => centsInsecables(c, 'carte')),
  euros: siChiffre((v) => euros(v, undefined, true)),
  pourcentage: siChiffre((v) => pourcentage(v)),
  nombre: siChiffre((v) => nombre(v)),
  date: (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v)) ? date(String(v)) : undefined),
  heure: (v) => heure(v) || undefined,
};

/** Le paramètre qui porte le nom réglé d'une clé `{nom:…}` (déclaré par Réglages › Calculs), null si la clé est inconnue. */
/** @type {(cle:string) => string|null} */
let parametreDuNom = () => null;
/** Déclare comment trouver le paramètre du nom d'une clé (`bpm.revenus`, `champ.paidCents`, `saisie.label`…). */
export function declarerNoms(fn) { parametreDuNom = fn; }
export const parametreDuNomDe = (cle) => parametreDuNom(cle);
/** @type {(cle:string) => string|undefined} */
let nomLu = () => undefined;
/** Branche la lecture des noms réglés sur l'état lu (appelé à chaque lecture de l'état). */
export function appliquerNoms(lire) { nomLu = lire ?? (() => undefined); }

/** Les outils du moteur côté serveur : formats, noms et libellés de listes en vigueur. */
export const OUTILS = Object.freeze({
  formater: (format, v) => FORMATEURS[format]?.(v),
  nom: (cle) => nomLu(cle),
  liste: (cle, valeur) => { try { return listeSysteme(cle)?.[valeur]; } catch { return undefined; } },
});

/** Une liste système connue ? */
const listeConnue = (cle) => { try { return Boolean(listeSysteme(cle)); } catch { return false; } };
/** Un texte réglé, ses trous de terme portés sur les clés en vigueur (réglage enregistré avant un renommage de clé). */
const aJour = (texte) => migrerTrous(texte, CLES_RENOMMEES);
const ORIGINE = new Map(TEXTES_ORIGINE.map((x) => [x.cle, x]));

/** Vérifie un texte réglé contre son texte d'origine : valeurs, termes, formes, formats, noms et listes. */
function verifierUnTexte(x, origine) {
  const connus = new Set(Object.keys(termesActuels()));
  const admises = valeursDe(origine);
  const trous = trousDe(aJour(x.texte));
  for (const n of trous.valeurs) {
    if (!admises.has(n)) fail('VALIDATION', `Texte « ${x.cle} » : la valeur {${n}} n’existe pas. Valeurs admises : ${[...admises].map((a) => `{${a}}`).join(', ') || 'aucune'}.`, { field: 'value', cle: x.cle });
  }
  for (const t of trous.termes) {
    if (!connus.has(t)) fail('VALIDATION', `Texte « ${x.cle} » : le terme {terme:${t}} n’est pas dans le dictionnaire du socle (Réglages › Vocabulaire).`, { field: 'value', cle: x.cle });
  }
  for (const f of trous.formesInconnues) {
    fail('VALIDATION', `Texte « ${x.cle} » : la forme « ${f} » n’existe pas (singulier, pluriel, le, les, un, des, de, du, au, ou #valeur).`, { field: 'value', cle: x.cle });
  }
  for (const f of trous.formatsInconnus) {
    fail('VALIDATION', `Texte « ${x.cle} » : le format « ${f} » n’existe pas (${FORMATS_DE_VALEUR.join(', ')}).`, { field: 'value', cle: x.cle });
  }
  // Un {nom:} déjà dans le texte d'origine est vérifié une fois pour toutes au démarrage (test « noms d'origine ») ;
  // seuls ceux qu'un réglage ajoute sont contrôlés ici.
  const nomsDOrigine = trousDe(origine).noms;
  for (const n of trous.noms) {
    if (!nomsDOrigine.has(n) && !parametreDuNom(n)) fail('VALIDATION', `Texte « ${x.cle} » : {nom:${n}} ne nomme aucun champ, calcul ou saisie de Réglages › Calculs.`, { field: 'value', cle: x.cle });
  }
  for (const l of trous.listes.values()) {
    if (!listeConnue(l)) fail('VALIDATION', `Texte « ${x.cle} » : la liste « ${l} » n’existe pas (Réglages › Formats et listes).`, { field: 'value', cle: x.cle });
  }
}

export function validateTextes(v) {
  const ok = Array.isArray(v) && v.length === TEXTES_ORIGINE.length
    && v.every((x) => x && typeof x === 'object' && ORIGINE.has(x.cle) && typeof x.texte === 'string' && x.texte.trim() && x.texte.length <= TEXTE_MAX)
    && new Set(v.map((x) => x.cle)).size === v.length;
  if (!ok) fail('VALIDATION', `Textes de l’interface : les mêmes textes qu’à l’origine (on ne peut ni en ajouter ni en retirer), chacun non vide, ${TEXTE_MAX} caractères au plus.`, { field: 'value' });
  for (const x of v) verifierUnTexte(x, ORIGINE.get(x.cle).texte);
}

// ---------- Les forks des interfaces spécifiques (contenus.mjs) ----------

/** Les textes d'origine de chaque fork : clé → { cle, famille, texte } (ses textes à elle et ceux qu'elle réécrit). */
const ORIGINE_DES_FORKS = Object.fromEntries(INTERFACES_SPECIFIQUES.map((id) => [id, new Map(FORKS[id].textes.map((x) => [x.cle, x]))]));

/**
 * Tous les textes d'origine du site : le standard, puis les textes propres de chaque interface spécifique (clés absentes
 * du standard), avec leur famille et leur interface. Ce que les contrôles (clés employées, carte des réglages, sources
 * du contenu) doivent connaître.
 */
export const TEXTES_DE_TOUT_LE_SITE = Object.freeze([
  ...TEXTES_ORIGINE,
  ...INTERFACES_SPECIFIQUES.flatMap((id) => FORKS[id].textes.filter((x) => !ORIGINE.has(x.cle)).map((x) => ({ ...x, interface: id }))),
]);

/** Le texte d'origine d'une clé dans une interface : celui de son fork, sinon le standard. */
export const origineDans = (id, cle) => (id ? ORIGINE_DES_FORKS[id]?.get(cle) : undefined) ?? ORIGINE.get(cle) ?? proprietaire(cle)?.origine;

/** Le fork qui possède une clé absente du standard (un texte propre à une interface), avec son texte d'origine. */
function proprietaire(cle) {
  for (const id of INTERFACES_SPECIFIQUES) {
    const origine = ORIGINE_DES_FORKS[id].get(cle);
    if (origine) return { id, origine };
  }
  return null;
}

/** Les textes qu'un fork réécrit ou ajoute : la liste n'a que ses différences avec le standard. */
export function validateTextesDuFork(id) {
  return (v) => {
    const ok = Array.isArray(v)
      && v.every((x) => x && typeof x === 'object' && typeof x.cle === 'string' && origineDans(id, x.cle) && typeof x.texte === 'string' && x.texte.trim() && x.texte.length <= TEXTE_MAX)
      && new Set(v.map((x) => x.cle)).size === v.length;
    if (!ok) fail('VALIDATION', `Contenu de « ${FORKS[id].label} » : des textes du standard ou de l’interface, une fois chacun, non vides, ${TEXTE_MAX} caractères au plus.`, { field: 'value' });
    for (const x of v) verifierUnTexte(x, origineDans(id, x.cle).texte);
  };
}

/** Les mots du dictionnaire qu'un fork réécrit : un terme standard existant, un mot, un genre et un pluriel facultatifs. */
export function validateMotsDuFork(id) {
  return (v) => {
    const ok = Array.isArray(v)
      && v.every((m) => m && typeof m === 'object' && Object.hasOwn(termesActuels(), m.cle) && typeof m.mot === 'string' && m.mot.trim() && m.mot.length <= 60
        && (m.genre === undefined || m.genre === 'm' || m.genre === 'f') && (m.pluriel === undefined || (typeof m.pluriel === 'string' && m.pluriel.length <= 60)))
      && new Set(v.map((m) => m.cle)).size === v.length;
    if (!ok) fail('VALIDATION', `Dictionnaire de « ${FORKS[id].label} » : des termes du dictionnaire standard (TS_…), une fois chacun, avec un mot de 60 caractères au plus et un genre m ou f.`, { field: 'value' });
  };
}

export function registerTextes(parameters) {
  parameters.register({ key: TEXTES_PARAMETER, type: 'list', default: TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte })), validate: validateTextes, readStored: relireLibelles,
    module: 'administration', group: 'Vocabulaire', label: 'Textes de l’interface',
    description: 'Les phrases que le serveur écrit pour les écrans (météo) et les textes d’aide des écrans, réglables avec le vocabulaire du site. Les valeurs entre accolades sont remplies par le site.' });
  for (const id of INTERFACES_SPECIFIQUES) {
    const { label } = FORKS[id];
    parameters.register({ key: parametreDesTextes(id), type: 'list', default: FORKS[id].textes.map(({ cle, texte }) => ({ cle, texte })), validate: validateTextesDuFork(id),
      readStored: relireLibelles,
      module: 'administration', group: 'Contenus des interfaces', label: `${label} : textes`,
      description: `Le fork des textes de l’interface « ${label} » : ses textes à elle et les textes standard qu’elle réécrit. Tout autre texte suit le standard.` });
    parameters.register({ key: parametreDesMots(id), type: 'list', default: FORKS[id].mots.map((m) => ({ ...m })), validate: validateMotsDuFork(id),
      module: 'administration', group: 'Contenus des interfaces', label: `${label} : mots du dictionnaire`,
      description: `Le fork du dictionnaire de l’interface « ${label} » : les termes standard (TS_…) qu’elle écrit autrement. Tout autre terme suit le standard.` });
  }
  reinitialiserTextes();
}

const m_defaultStore = { termes: {}, reglages: REGLAGES_DU_MOTEUR_ORIGINE };
const m_cacheTextes = m_cacheParametre('m_rjsf_textes', {
  creer: () => ({
    enVigueur: new Map(),
    textesSig: null,
    termes: null,
    reglages: null,
    forksEnVigueur: new Map(),
    signaturesDesForks: new Map(),
  }),
  reinitialiser: (s) => {
    s.textesSig = null;
    s.enVigueur.clear();
    s.signaturesDesForks.clear();
    s.forksEnVigueur.clear();
  },
});
const rt = () => m_cacheTextes.get();
const termesActuels = () => rt().termes ?? m_defaultStore.termes;
const reglagesActuels = () => rt().reglages ?? m_defaultStore.reglages;

/** Remplace le dictionnaire et les réglages du moteur en vigueur (lecture de l'état, ou origine). */
export function appliquerDictionnaire(termes, reglages = REGLAGES_DU_MOTEUR_ORIGINE) {
  const s = rt();
  s.termes = termes;
  s.reglages = reglages;
  // Si appelé hors instance (init module), met aussi à jour la base par défaut des nouvelles instances.
  if (!s.textesSig && !s.enVigueur.size) {
    m_defaultStore.termes = termes;
    m_defaultStore.reglages = reglages;
  }
}
export const dictionnaireEnVigueur = () => termesActuels();
/** Le dictionnaire de l'interface en cours : le standard, ou le fork de l'interface par-dessus le standard. */
export const dictionnaireDeLInterface = () => { const id = interfaceCourante(); return id ? termesDuFork(forkEnVigueur(id)) : termesActuels(); };
export const reglagesEnVigueur = () => reglagesActuels();

/** Un texte de l'interface en vigueur, composé : valeurs, termes du dictionnaire et accords (une valeur absente reste écrite telle quelle). */
export function texteDuSite(cle, valeurs = {}) {
  const id = interfaceCourante();
  const fork = id ? forkEnVigueur(id) : null;
  // Le fork de l'interface en cours, puis le standard ; un texte propre à une autre interface s'écrit avec le fork qui le possède.
  const brut = fork?.textes.get(cle) ?? rt().enVigueur.get(cle) ?? (proprietaire(cle) ? forkEnVigueur(proprietaire(cle).id).textes.get(cle) : undefined) ?? origineDans(id, cle)?.texte;
  if (brut === undefined) throw new Error(`Texte de l’interface inconnu : ${cle}`);
  return composer(brut, valeurs, fork ? termesDuFork(fork) : termesActuels(), reglagesActuels(), OUTILS);
}

/** Les différences en vigueur de chaque fork : textes (clé → texte) et mots (clé → { mot, genre?, pluriel? }). */
const forkDe = (textes, mots) => ({ textes: new Map(textes.map((x) => [x.cle, aJour(x.texte)])), mots: new Map(mots.map((m) => [m.cle, m])), cache: null });
const forkEnVigueur = (id) => rt().forksEnVigueur.get(id) ?? forkDe(FORKS[id].textes, FORKS[id].mots);

/** Un terme réécrit par un fork : son mot, son genre (sinon celui du standard), son pluriel s'il en donne un. */
export const termeDuFork = (standard, m) => ({ mot: m.mot, genre: m.genre ?? standard?.genre ?? 'm', ...(m.pluriel ? { pluriel: m.pluriel } : {}) });

/** Le dictionnaire d'un fork : le standard en vigueur, ses termes réécrits par-dessus (recalculé quand le standard change). */
function termesDuFork(fork) {
  const curTermes = termesActuels();
  if (!fork.mots.size) return curTermes;
  if (fork.cache?.base !== curTermes) {
    const termes = { ...curTermes };
    for (const [cle, m] of fork.mots) if (Object.hasOwn(curTermes, cle)) termes[cle] = termeDuFork(curTermes[cle], m);
    fork.cache = { base: curTermes, termes };
  }
  return fork.cache.termes;
}

/** Aligne la table vivante sur le réglage de l'état lu (une comparaison de révision tant que rien ne change). */
export function synchroniserTextes(parameters, state) {
  if (!parameters.defs.has(TEXTES_PARAMETER)) return;
  const store = rt();
  const s = String(state.parameters?.[TEXTES_PARAMETER]?.revision ?? 0);
  if (s !== store.textesSig) {
    store.textesSig = s;
    store.enVigueur.clear();
    for (const x of parameters.value(state, TEXTES_PARAMETER)) store.enVigueur.set(x.cle, aJour(x.texte));
  }
  for (const id of INTERFACES_SPECIFIQUES) {
    if (!parameters.defs.has(parametreDesTextes(id))) continue;
    const sf = `${state.parameters?.[parametreDesTextes(id)]?.revision ?? 0}:${state.parameters?.[parametreDesMots(id)]?.revision ?? 0}`;
    if (store.signaturesDesForks.get(id) === sf) continue;
    store.signaturesDesForks.set(id, sf);
    store.forksEnVigueur.set(id, forkDe(parameters.value(state, parametreDesTextes(id)), parameters.value(state, parametreDesMots(id))));
  }
}

export function reinitialiserTextes() {
  const store = rt();
  store.textesSig = null;
  store.enVigueur.clear();
  store.signaturesDesForks.clear();
  store.forksEnVigueur.clear();
}

/** Les textes en vigueur, avec leur famille, leur texte d'origine et leurs valeurs (pour la page de réglage). */
export function textesOf(parameters, state) {
  const p = parameters.effective(state, TEXTES_PARAMETER);
  const actuels = new Map(p.value.map((x) => [x.cle, aJour(x.texte)]));
  return {
    familles: FAMILLES_DE_TEXTES,
    textes: TEXTES_ORIGINE.map((o) => {
      const texte = actuels.get(o.cle) ?? o.texte;
      const trous = trousDe(texte);
      return { cle: o.cle, famille: o.famille, texte, origine: o.texte, valeurs: [...valeursDe(o.texte)], termes: [...trous.termes], accords: trous.accords };
    }),
    parameter: { key: p.key, label: p.label, description: p.description, revision: p.revision, origin: p.origin },
  };
}

/** @typedef {{ interface: string, contient: (cle: string) => boolean }} Paquet Les textes d'une interface (m_paquets.mjs). */

/**
 * Les textes en vigueur, par clé (lecture ouverte à tout profil connecté : le site les affiche) ; avec un paquet, les siens.
 * @param {Paquet|null} [paquet]
 */
export function textesEnVigueur(parameters, state, paquet = null) {
  const servi = (x) => !paquet || paquet.contient(x.cle);
  const actuels = new Map(parameters.value(state, TEXTES_PARAMETER).filter(servi).map((x) => [x.cle, aJour(x.texte)]));
  return Object.fromEntries(TEXTES_ORIGINE.filter(servi).map((o) => [o.cle, actuels.get(o.cle) ?? o.texte]));
}

/**
 * Les forks en vigueur, par interface : { id: { textes: clé → texte, mots: clé → { mot, genre?, pluriel? } } }. Avec un
 * paquet : le fork de son interface en entier ; des autres, les seuls textes propres que le paquet contient aussi.
 * @param {Paquet|null} [paquet]
 */
export function forksEnVigueur(parameters, state, paquet = null) {
  const servi = (id, x) => !paquet || paquet.interface === id || (!ORIGINE.has(x.cle) && paquet.contient(x.cle));
  return Object.fromEntries(INTERFACES_SPECIFIQUES.filter((id) => parameters.defs.has(parametreDesTextes(id))).map((id) => [id, {
    // Une personnalisation antérieure ne connaît pas forcément les nouvelles clés propres à l'interface.
    textes: Object.fromEntries([...FORKS[id].textes.filter(t => !ORIGINE.has(t.cle)), ...parameters.value(state, parametreDesTextes(id))]
      .filter((x) => servi(id, x)).map((x) => [x.cle, aJour(x.texte)])),
    mots: Object.fromEntries(parameters.value(state, parametreDesMots(id)).map((m) => [m.cle, m])),
  }]));
}

/** Ce que Réglages › RJSF TM › Contenus des interfaces affiche : chaque fork, ses origines et ses différences réglées. */
export function contenusDesInterfaces(parameters, state) {
  const reglage = (key) => {
    const p = parameters.effective(state, key);
    return { key: p.key, label: p.label, description: p.description, value: p.value, defaultValue: p.defaultValue, revision: p.revision, origin: p.origin };
  };
  return {
    interfaces: INTERFACES_SPECIFIQUES.filter((id) => parameters.defs.has(parametreDesTextes(id))).map((id) => ({
      id, label: FORKS[id].label, familles: FORKS[id].familles,
      // Les textes propres au fork (absents du standard), avec leur famille : la page les range à part.
      propres: FORKS[id].textes.filter((x) => !ORIGINE.has(x.cle)),
      textes: reglage(parametreDesTextes(id)),
      mots: reglage(parametreDesMots(id)),
    })),
  };
}
