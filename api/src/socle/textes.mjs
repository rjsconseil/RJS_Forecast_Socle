// Textes de l'interface (Réglages › Vocabulaire › Textes de l'interface) : les phrases que le serveur écrit pour les
// écrans (explications de la météo…) et les textes d'aide des écrans du site se déclarent ici une fois, par une clé, et se règlent depuis
// Réglages, avec le même vocabulaire que le reste du site. Une phrase peut porter des valeurs entre accolades
// (`{montant}`) : le code les remplit ; un texte réglé ne peut employer que les valeurs de son texte d'origine.
// Table vivante, comme les listes système : alignée sur le réglage à chaque lecture de l'état.
import { readFileSync } from 'node:fs';
import { fail } from './errors.mjs';

export const TEXTES_PARAMETER = 'vocabulaire.textes';

const CATALOGUE = JSON.parse(readFileSync(new URL('./textes-du-site.json', import.meta.url), 'utf8'));

/** Familles des textes, dans l'ordre de la page (météo écrite par le serveur, puis aides des écrans). */
export const FAMILLES_DE_TEXTES = CATALOGUE.familles;

/** Textes d'origine, déclarés une fois dans textes-du-site.json (lu aussi par le site). */
export const TEXTES_ORIGINE = CATALOGUE.textes.map(({ cle, famille, texte }) => ({ cle, famille, texte }));

/** Longueur maximale d'un texte réglé. */
export const TEXTE_MAX = 800;

const VALEUR = /\{([A-Za-z]+)\}/g;
const valeursDe = (texte) => new Set([...texte.matchAll(VALEUR)].map((m) => m[1]));
const ORIGINE = new Map(TEXTES_ORIGINE.map((x) => [x.cle, x]));

export function validateTextes(v) {
  const ok = Array.isArray(v) && v.length === TEXTES_ORIGINE.length
    && v.every((x) => x && typeof x === 'object' && ORIGINE.has(x.cle) && typeof x.texte === 'string' && x.texte.trim() && x.texte.length <= TEXTE_MAX)
    && new Set(v.map((x) => x.cle)).size === v.length;
  if (!ok) fail('VALIDATION', `Textes de l’interface : les mêmes textes qu’à l’origine (on ne peut ni en ajouter ni en retirer), chacun non vide, ${TEXTE_MAX} caractères au plus.`, { field: 'value' });
  for (const x of v) {
    const admises = valeursDe(ORIGINE.get(x.cle).texte);
    for (const n of valeursDe(x.texte)) {
      if (!admises.has(n)) fail('VALIDATION', `Texte « ${x.cle} » : la valeur {${n}} n’existe pas. Valeurs admises : ${[...admises].map((a) => `{${a}}`).join(', ') || 'aucune'}.`, { field: 'value', cle: x.cle });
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

/** Un texte de l'interface en vigueur, ses valeurs `{nom}` remplies (une valeur absente reste écrite telle quelle). */
export function texteDuSite(cle, valeurs = {}) {
  const brut = EN_VIGUEUR.get(cle) ?? ORIGINE.get(cle)?.texte;
  if (brut === undefined) throw new Error(`Texte de l’interface inconnu : ${cle}`);
  return brut.replace(VALEUR, (m, n) => (Object.hasOwn(valeurs, n) ? String(valeurs[n]) : m));
}

/** Aligne la table vivante sur le réglage de l'état lu (une comparaison de révision tant que rien ne change). */
export function synchroniserTextes(parameters, state) {
  if (!parameters.defs.has(TEXTES_PARAMETER)) return;
  const s = String(state.parameters?.[TEXTES_PARAMETER]?.revision ?? 0);
  if (s === signature) return;
  signature = s;
  EN_VIGUEUR.clear();
  for (const x of parameters.value(state, TEXTES_PARAMETER)) EN_VIGUEUR.set(x.cle, x.texte);
}

export function reinitialiserTextes() {
  signature = null;
  EN_VIGUEUR.clear();
}

/** Les textes en vigueur, avec leur famille, leur texte d'origine et leurs valeurs (pour la page de réglage). */
export function textesOf(parameters, state) {
  const p = parameters.effective(state, TEXTES_PARAMETER);
  const actuels = new Map(p.value.map((x) => [x.cle, x.texte]));
  return {
    familles: FAMILLES_DE_TEXTES,
    textes: TEXTES_ORIGINE.map((o) => ({ cle: o.cle, famille: o.famille, texte: actuels.get(o.cle) ?? o.texte, origine: o.texte, valeurs: [...valeursDe(o.texte)] })),
    parameter: { key: p.key, label: p.label, description: p.description, revision: p.revision, origin: p.origin },
  };
}

/** Les textes en vigueur, par clé (lecture ouverte à tout profil connecté : le site les affiche). */
export function textesEnVigueur(parameters, state) {
  const actuels = new Map(parameters.value(state, TEXTES_PARAMETER).map((x) => [x.cle, x.texte]));
  return Object.fromEntries(TEXTES_ORIGINE.map((o) => [o.cle, actuels.get(o.cle) ?? o.texte]));
}
