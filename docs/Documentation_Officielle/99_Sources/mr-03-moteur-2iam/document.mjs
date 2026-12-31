// RJSF-MR-03 · Moteur 2IAM.
import { ficheV3 } from '../outils/corpus.mjs';
import { vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues([
  { cle: 'base', blocs: [['Schéma 2IAM', 'nuit']], titre: 'Sa propre base', sous: '32 tables, aucune lecture ailleurs' },
  { cle: 'general', blocs: [['Ranger', 'rose'], ['Calculer', 'rose']], titre: 'Partie générale', sous: 'ranger, calculer, servir' },
  { cle: 'carte', blocs: [['Nommer', 'violet'], ['Cartographier', 'violet']], titre: 'Comprendre', sous: 'numéros, plan du site, écrans' },
  { cle: 'agir', retrait: 40, blocs: [['Exécuter', 'orange']], titre: 'Agir', sous: 'toujours par CHUB' },
]);

export default ficheV3('mr-03-moteur-2iam', {
  sousTitre: 'Le moteur qui permet à une IA de lire un site et d’agir dessus par les mêmes portes qu’une personne.',
  schemas: ['moteur-2iam.mjs'],
  voir: ['DA-02', 'MR-01', 'MR-04', 'ST-01'],
  objet: 'Ce manuel décrit le moteur 2IAM : ses organes, sa façon de numéroter les écrans, la lecture d’un site par une IA, l’exécution d’une action, ses quatorze demandes et ses limites avant une ouverture à une IA.',
  perimetre: [['Code', '`2m_moteur/`, version 2.0.0 du moteur'], ['Schéma', '`2IAM` : 32 tables'], ['Projets décrits', 'Mon projet de vie et Forge Forecast']],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Le moteur', texte: 'Ses organes, ses étages et sa façon de nommer.', dessin: repere('base', 'general'), chapitres: ['01-dix-organes', '02-identifiants'] },
    { rang: 'II', titre: 'Lire et agir', texte: 'Comment une IA comprend un site, puis agit dessus.', dessin: repere('carte', 'agir'), chapitres: ['03-comprendre-un-site', '04-agir', '05-quatorze-demandes', '06-installer-et-exploiter'] },
    { titre: 'Annexe', annexes: true, texte: 'La table des figures.', chapitres: ['C-figures'] },
  ],
});
