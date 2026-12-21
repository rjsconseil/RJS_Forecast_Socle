// Deux projections de la même source. Les déclarations synchrones du plan ont besoin de leurs libellés
// avant le démarrage d’Angular. Le catalogue complet sert de secours et à l’édition des sources.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORKS } from './m_contenus.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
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

/** Seules les déclarations chargées avant les pages peuvent consommer un texte avant l'initialisation HTTP. */
export function catalogueInitial(complet = catalogueDuSite()) {
  const site = JSON.parse(complet);
  const racine = path.join(ROOT, 'web/src/app');
  const cles = new Set();
  for (const fichier of fs.readdirSync(racine, { recursive: true })) {
    if (!fichier.endsWith('.ts') || fichier.endsWith('.spec.ts') || /(?:^|[/\\])(pages|testing|ui)[/\\]/.test(fichier)) continue;
    const code = fs.readFileSync(path.join(racine, fichier), 'utf8').replace(/template:\s*`[^`]*`/g, '');
    for (const m of code.matchAll(/['"]([a-z]+(?:\.[a-zA-Z0-9-]+)+)['"]/g)) cles.add(m[1]);
  }
  const extraire = (textes) => Object.fromEntries(Object.entries(textes).filter(([cle]) => cles.has(cle)));
  return JSON.stringify({
    nombre: Object.keys(site.textes).length, textes: extraire(site.textes),
    interfaces: Object.fromEntries(Object.entries(site.interfaces).map(([id, f]) => [id, { ...f, textes: extraire(f.textes) }])),
  }, null, 1) + '\n';
}

export function ecrireCatalogueDuSite(catalogue) {
  const complet = catalogueDuSite(catalogue);
  let change = false;
  for (const [fichier, attendu] of [[CATALOGUE_DU_SITE, complet], [CATALOGUE_INITIAL, catalogueInitial(complet)]]) {
    if (fs.existsSync(fichier) && fs.readFileSync(fichier, 'utf8') === attendu) continue;
    fs.writeFileSync(fichier, attendu);
    change = true;
  }
  return change;
}
