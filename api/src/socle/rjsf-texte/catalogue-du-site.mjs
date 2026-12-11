// Le catalogue des textes tel que le site l'embarque : clé → texte d'origine, sans les familles ni les commentaires
// (ils ne servent qu'au serveur et à Réglages, qui les lisent dans textes-du-site.json). Le site charge ce fichier dès
// l'ouverture : chaque écran affiche ses textes au premier rendu. Retirer le nom de famille répété sur chaque texte
// allège le paquet initial d'environ 230 ko, sans rien changer aux textes.
//
// Une seule source : api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json. Le fichier du site en est tiré par
// `npm run textes:site` (les scripts qui réécrivent le catalogue le régénèrent eux-mêmes) ; le test
// api/test/catalogue-du-site.test.mjs vérifie qu'il est à jour.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORKS } from './contenus.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
export const CATALOGUE = path.join(ROOT, 'api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json');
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

/** Réécrit le fichier du site ; renvoie vrai s'il a changé. */
export function ecrireCatalogueDuSite(catalogue) {
  const attendu = catalogueDuSite(catalogue);
  const actuel = fs.existsSync(CATALOGUE_DU_SITE) ? fs.readFileSync(CATALOGUE_DU_SITE, 'utf8') : '';
  if (attendu === actuel) return false;
  fs.writeFileSync(CATALOGUE_DU_SITE, attendu);
  return true;
}
