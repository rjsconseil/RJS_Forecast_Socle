// Le catalogue des textes embarqué par le site (web/src/app/core/rjsf-texte/textes-du-site.site.json), tiré de
// api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json : clé → texte, sans les familles.
//   npm run textes:site                 régénère le fichier du site
//   npm run textes:site -- --verifier   échoue si le fichier du site n'est pas à jour
import fs from 'node:fs';
import { CATALOGUE_DU_SITE, CATALOGUE_INITIAL, catalogueInitial, catalogueDuSite, ecrireCatalogueDuSite } from '../api/src/moteur/m_services/m_texte/m_catalogue_du_site.mjs';

if (process.argv.includes('--verifier')) {
  const actuel = fs.existsSync(CATALOGUE_DU_SITE) ? fs.readFileSync(CATALOGUE_DU_SITE, 'utf8') : '';
  if (actuel !== catalogueDuSite() || !fs.existsSync(CATALOGUE_INITIAL) || fs.readFileSync(CATALOGUE_INITIAL, 'utf8') !== catalogueInitial()) {
    console.error('✗ Le catalogue des textes du site n’est pas à jour : lance « npm run textes:site ».');
    process.exit(1);
  }
  console.log('✓ Catalogue des textes du site à jour.');
} else {
  console.log(ecrireCatalogueDuSite() ? '✓ Catalogue des textes du site régénéré.' : '✓ Catalogue des textes du site déjà à jour.');
}
