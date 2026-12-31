// RJSF Texte Management › paquets : à l'ouverture, le site reçoit les textes communs et ceux de l'interface ouverte ; il
// demande ceux d'une autre interface au moment d'y entrer. Réglages, qui règle tous les textes, lit tout le contenu.
//
// Quel texte part avec quelle interface : l'index api/src/produit/textes/paquets-des-interfaces.json, tiré du code du site
// par « npm run textes:site » (m_site_usages.mjs). Un texte absent de l'index accompagne toutes les interfaces ; un texte
// propre à une interface (son fork) ne part qu'avec elle, sauf si l'index le dit commun ou employé ailleurs.
import { existsSync, readFileSync } from 'node:fs';
import { dictionnaireEnVigueur, forksEnVigueur, reglagesEnVigueur, TEXTES_DE_TOUT_LE_SITE, TEXTES_ORIGINE, textesEnVigueur } from './m_catalog.mjs';

const INDEX_URL = new URL('../../../../api/src/produit/textes/paquets-des-interfaces.json', import.meta.url);
/** @type {{ interfaces: string[], communs: string[], groupes: { interfaces: string[], cles: string[] }[] }} */
const INDEX = existsSync(INDEX_URL) ? JSON.parse(readFileSync(INDEX_URL, 'utf8')) : { interfaces: [], communs: [], groupes: [] };

/** Les interfaces qui ont leur paquet de textes. */
export const INTERFACES_A_PAQUET = Object.freeze([...INDEX.interfaces]);

/** Clé → les interfaces qui affichent ce texte ; un texte commun n'y est pas. */
const INTERFACES_DU_TEXTE = new Map(TEXTES_DE_TOUT_LE_SITE.flatMap((t) => ('interface' in t ? [[t.cle, [t.interface]]] : [])));
for (const cle of INDEX.communs) INTERFACES_DU_TEXTE.delete(cle);
for (const { interfaces, cles } of INDEX.groupes) for (const cle of cles) INTERFACES_DU_TEXTE.set(cle, interfaces);

/**
 * Le paquet de textes d'une interface : les textes communs et les siens, moins ceux que le site a déjà reçus en ouvrant
 * d'autres interfaces (`deja`). null pour une interface sans paquet : le site reçoit alors tout le contenu.
 * @param {string|null|undefined} id
 * @param {readonly string[]} [deja]
 */
export function paquetDeTextes(id, deja = []) {
  if (!id || !INTERFACES_A_PAQUET.includes(id)) return null;
  const recues = deja.filter((i) => INTERFACES_A_PAQUET.includes(i));
  return {
    interface: id,
    contient(cle) {
      const interfaces = INTERFACES_DU_TEXTE.get(cle);
      return interfaces ? interfaces.includes(id) && !interfaces.some((i) => recues.includes(i)) : !recues.length;
    },
  };
}

/**
 * Ce que le site lit de ses textes : le contenu en vigueur, entier ou réduit à un paquet, et de quoi l'écrire.
 * @param {import('./m_catalog.mjs').Paquet|null} [paquet]
 */
export function contenuDuSite(parameters, state, paquet = null) {
  return {
    textes: textesEnVigueur(parameters, state, paquet),
    termes: dictionnaireEnVigueur(),
    reglages: reglagesEnVigueur(),
    interfaces: forksEnVigueur(parameters, state, paquet),
    // L'interface servie (null : tout le contenu), et le nombre de textes du catalogue, entier ou non.
    paquet: paquet?.interface ?? null,
    nombre: TEXTES_ORIGINE.length,
  };
}
