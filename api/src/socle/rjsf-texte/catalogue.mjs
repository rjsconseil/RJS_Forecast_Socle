// RJSF Texte Management › catalogue des textes de l'interface (Réglages › RJSF Texte Management) : les phrases que le serveur écrit pour les
// écrans (explications de la météo…) et les textes d'aide des écrans du site se déclarent ici une fois, par une clé, et se règlent depuis
// Réglages, avec le même vocabulaire que le reste du site. Une phrase peut porter des valeurs entre accolades
// (`{montant}`) : le code les remplit ; un texte réglé ne peut employer que les valeurs de son texte d'origine. Elle peut
// aussi porter des termes du dictionnaire du socle (`{terme:TS_Poste}`) et des accords au nombre (moteur.mjs).
// Table vivante, comme les listes système : alignée sur le réglage à chaque lecture de l'état.
import { readFileSync } from 'node:fs';
import { fail } from '../errors.mjs';
import { composer, FORMATS_DE_VALEUR, migrerTrous, REGLAGES_DU_MOTEUR_ORIGINE, trousDe } from './moteur.mjs';
import { CLES_RENOMMEES } from '../vocabulaire.mjs';
import { centsInsecables, date, euros, heure, nombre, pourcentage } from '../format-chiffres.mjs';
import { listeSysteme } from '../listes-systeme.mjs';

export const TEXTES_PARAMETER = 'vocabulaire.textes';

const CATALOGUE = JSON.parse(readFileSync(new URL('./textes-du-site.json', import.meta.url), 'utf8'));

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
let parametreDuNom = () => null;
/** Déclare comment trouver le paramètre du nom d'une clé (`bpm.revenus`, `champ.paidCents`, `saisie.label`…). */
export function declarerNoms(fn) { parametreDuNom = fn; }
export const parametreDuNomDe = (cle) => parametreDuNom(cle);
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

export function validateTextes(v) {
  const ok = Array.isArray(v) && v.length === TEXTES_ORIGINE.length
    && v.every((x) => x && typeof x === 'object' && ORIGINE.has(x.cle) && typeof x.texte === 'string' && x.texte.trim() && x.texte.length <= TEXTE_MAX)
    && new Set(v.map((x) => x.cle)).size === v.length;
  if (!ok) fail('VALIDATION', `Textes de l’interface : les mêmes textes qu’à l’origine (on ne peut ni en ajouter ni en retirer), chacun non vide, ${TEXTE_MAX} caractères au plus.`, { field: 'value' });
  const connus = new Set(Object.keys(TERMES));
  for (const x of v) {
    const admises = valeursDe(ORIGINE.get(x.cle).texte);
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
    const nomsDOrigine = trousDe(ORIGINE.get(x.cle).texte).noms;
    for (const n of trous.noms) {
      if (!nomsDOrigine.has(n) && !parametreDuNom(n)) fail('VALIDATION', `Texte « ${x.cle} » : {nom:${n}} ne nomme aucun champ, calcul ou saisie de Réglages › Calculs.`, { field: 'value', cle: x.cle });
    }
    for (const l of trous.listes.values()) {
      if (!listeConnue(l)) fail('VALIDATION', `Texte « ${x.cle} » : la liste « ${l} » n’existe pas (Réglages › Formats et listes).`, { field: 'value', cle: x.cle });
    }
  }
}

export function registerTextes(parameters) {
  parameters.register({ key: TEXTES_PARAMETER, type: 'list', default: TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte })), validate: validateTextes,
    module: 'administration', group: 'Vocabulaire', label: 'Textes de l’interface',
    description: 'Les phrases que le serveur écrit pour les écrans (météo) et les textes d’aide des écrans, réglables avec le vocabulaire du site. Les valeurs entre accolades sont remplies par le site.' });
  reinitialiserTextes();
}

const EN_VIGUEUR = new Map();
let signature = null;
/** Le dictionnaire du socle en vigueur (clé → { mot, pluriel, genre }) et les réglages du moteur, tenus par index.mjs. */
let TERMES = {};
let REGLAGES = REGLAGES_DU_MOTEUR_ORIGINE;

/** Remplace le dictionnaire et les réglages du moteur en vigueur (lecture de l'état, ou origine). */
export function appliquerDictionnaire(termes, reglages = REGLAGES_DU_MOTEUR_ORIGINE) {
  TERMES = termes;
  REGLAGES = reglages;
}
export const dictionnaireEnVigueur = () => TERMES;
export const reglagesEnVigueur = () => REGLAGES;

/** Un texte de l'interface en vigueur, composé : valeurs, termes du dictionnaire et accords (une valeur absente reste écrite telle quelle). */
export function texteDuSite(cle, valeurs = {}) {
  const brut = EN_VIGUEUR.get(cle) ?? ORIGINE.get(cle)?.texte;
  if (brut === undefined) throw new Error(`Texte de l’interface inconnu : ${cle}`);
  return composer(brut, valeurs, TERMES, REGLAGES, OUTILS);
}

/** Aligne la table vivante sur le réglage de l'état lu (une comparaison de révision tant que rien ne change). */
export function synchroniserTextes(parameters, state) {
  if (!parameters.defs.has(TEXTES_PARAMETER)) return;
  const s = String(state.parameters?.[TEXTES_PARAMETER]?.revision ?? 0);
  if (s === signature) return;
  signature = s;
  EN_VIGUEUR.clear();
  for (const x of parameters.value(state, TEXTES_PARAMETER)) EN_VIGUEUR.set(x.cle, aJour(x.texte));
}

export function reinitialiserTextes() {
  signature = null;
  EN_VIGUEUR.clear();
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

/** Les textes en vigueur, par clé (lecture ouverte à tout profil connecté : le site les affiche). */
export function textesEnVigueur(parameters, state) {
  const actuels = new Map(parameters.value(state, TEXTES_PARAMETER).map((x) => [x.cle, aJour(x.texte)]));
  return Object.fromEntries(TEXTES_ORIGINE.map((o) => [o.cle, actuels.get(o.cle) ?? o.texte]));
}
