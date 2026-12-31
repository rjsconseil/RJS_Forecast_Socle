// Les fichiers tirés du catalogue des textes et du code du site (m_moteur/api/m_services/m_text/m_site_catalog.mjs) :
// le catalogue embarqué par le site, les textes de sa coquille et l'index des textes de chaque interface.
//   npm run textes:site                 les régénère
//   npm run textes:site -- --verifier   échoue si l'un d'eux n'est pas à jour
import path from 'node:path';
import { ecrireCatalogueDuSite, projectionsPerimees } from '../m_moteur/api/m_services/m_text/m_site_catalog.mjs';

if (process.argv.includes('--verifier')) {
  const perimees = projectionsPerimees().map(([fichier]) => path.basename(fichier));
  if (perimees.length) {
    console.error(`✗ Textes du site pas à jour (${perimees.join(', ')}) : lance « npm run textes:site ».`);
    process.exit(1);
  }
  console.log('✓ Textes du site à jour.');
} else {
  console.log(ecrireCatalogueDuSite() ? '✓ Textes du site régénérés.' : '✓ Textes du site déjà à jour.');
}
