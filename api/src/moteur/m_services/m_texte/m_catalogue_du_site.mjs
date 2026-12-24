// Trois projections de la même source, tirées par « npm run textes:site » :
//   - le catalogue complet du site, qui sert de secours et à l'édition des sources ;
//   - les textes de sa coquille : ses déclarations ont besoin de leurs libellés avant le démarrage d'Angular ;
//   - l'index des paquets, qui dit au serveur quels textes accompagnent chaque interface (m_paquets.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORKS } from './m_contenus.mjs';
import { usagesDesTextes } from './m_usages_du_site.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
/** Le fichier qui démarre le site : tout ce qu'il importe directement est chargé à l'ouverture. */
export const ENTREE_DU_SITE = path.join(ROOT, 'web/src/main.ts');
export const CATALOGUE = path.join(ROOT, 'api/src/produit/textes/contenus/standard/textes-du-site.json');
export const CATALOGUE_DU_SITE = path.join(ROOT, 'web/src/app/core/rjsf-texte/textes-du-site.site.json');

/** Le contenu du fichier du site, tiré du catalogue (même ordre que le catalogue). */
export function catalogueDuSite(catalogue = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8')), forks = FORKS) {
  const site = {
    $commentaire: 'Généré par « npm run textes:site » depuis api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json : ne pas modifier à la main. Clé → texte d’origine, tel que le site l’embarque.',
    textes: Object.fromEntries(catalogue.textes.map((t) => [t.cle, t.texte])),
    // Le fork d'origine de chaque interface spécifique (contenus/<interface>/) : ses textes et ses mots du dictionnaire.
    interfaces: Object.fromEntries(Object.values(forks).map((f) => [f.id, {
      textes: Object.fromEntries(f.textes.map((t) => [t.cle, t.texte])),
      mots: Object.fromEntries(f.mots.map(({ cle, ...m }) => [cle, m])),
    }])),
  };
  return `${JSON.stringify(site, null, 1)}\n`;
}

export const CATALOGUE_INITIAL = path.join(path.dirname(CATALOGUE_DU_SITE), 'textes-initiaux.site.json');
export const INDEX_DES_PAQUETS = path.join(ROOT, 'api/src/produit/textes/paquets-des-interfaces.json');

/** Les textes que la coquille du site nomme : les seuls qu'elle puisse lire avant la réponse du serveur. */
function catalogueInitial(site, usages) {
  const extraire = (textes) => Object.fromEntries(Object.entries(textes).filter(([cle]) => usages.coquille.has(cle)));
  return JSON.stringify({
    nombre: Object.keys(site.textes).length, textes: extraire(site.textes),
    interfaces: Object.fromEntries(Object.entries(site.interfaces).map(([id, f]) => [id, { ...f, textes: extraire(f.textes) }])),
  }, null, 1) + '\n';
}

/** Les textes qui n'accompagnent que certaines interfaces ; ceux qu'aucun écran ne nomme restent communs. */
function indexDesPaquets(site, usages) {
  const communs = [];
  /** @type {Map<string, string[]>} */
  const groupes = new Map();
  const proprietaires = new Map(Object.entries(site.interfaces).flatMap(([id, f]) => Object.keys(f.textes).filter((cle) => !Object.hasOwn(site.textes, cle)).map((cle) => [cle, id])));
  for (const cle of [...Object.keys(site.textes), ...proprietaires.keys()].sort()) {
    const proprietaire = proprietaires.get(cle);
    if (usages.communes.has(cle)) {
      if (proprietaire) communs.push(cle);
      continue;
    }
    const lecteurs = [...usages.interfaces].filter(([, cles]) => cles.has(cle)).map(([id]) => id);
    const interfaces = [...new Set([...lecteurs, ...(proprietaire ? [proprietaire] : [])])].sort();
    // Un texte propre que son interface seule affiche suit la règle : rien à noter.
    if (!interfaces.length || (proprietaire && interfaces.length === 1)) continue;
    const groupe = interfaces.join(' ');
    groupes.set(groupe, [...(groupes.get(groupe) ?? []), cle]);
  }
  return JSON.stringify({
    $commentaire: 'Généré par « npm run textes:site » depuis le code du site : ne pas modifier à la main. Un texte standard absent d’ici accompagne toutes les interfaces ; un texte propre à une interface ne part qu’avec elle, sauf s’il est noté ici (communs : le cadre ou une page commune le nomme).',
    interfaces: [...usages.interfaces.keys()].sort(),
    communs,
    groupes: [...groupes].sort(([a], [b]) => (a < b ? -1 : 1)).map(([groupe, cles]) => ({ interfaces: groupe.split(' '), cles })),
  }, null, 1) + '\n';
}

/** Chaque fichier tiré du catalogue et du code du site, avec le contenu qu'il doit avoir. */
export function projectionsDuSite(catalogue) {
  const complet = catalogueDuSite(catalogue);
  const site = JSON.parse(complet);
  const connues = new Set([...Object.keys(site.textes), ...Object.values(site.interfaces).flatMap((f) => Object.keys(f.textes))]);
  const usages = usagesDesTextes({ entree: ENTREE_DU_SITE, connues });
  return [[CATALOGUE_DU_SITE, complet], [CATALOGUE_INITIAL, catalogueInitial(site, usages)], [INDEX_DES_PAQUETS, indexDesPaquets(site, usages)]];
}

/** Les fichiers qui ne suivent plus le catalogue ou le code du site. */
export const projectionsPerimees = (catalogue) => projectionsDuSite(catalogue)
  .filter(([fichier, attendu]) => !fs.existsSync(fichier) || fs.readFileSync(fichier, 'utf8') !== attendu);

export function ecrireCatalogueDuSite(catalogue) {
  const perimees = projectionsPerimees(catalogue);
  for (const [fichier, attendu] of perimees) fs.writeFileSync(fichier, attendu);
  return perimees.length > 0;
}
