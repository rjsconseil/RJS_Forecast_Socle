// RJSF-ME-01 · Installation et déploiement.
import { ficheV3 } from '../outils/corpus.mjs';
import { vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues([
  { cle: 'machine', blocs: [['Mac', 'gris'], ['Linux', 'gris'], ['Docker', 'gris']], titre: 'Une machine', sous: 'Node 22 et PostgreSQL 17' },
  { cle: 'base', blocs: [['Base installée', 'nuit']], titre: 'Une base prête', sous: 'installée par commande' },
  { cle: 'programmes', blocs: [['Façade', 'orange'], ['CHUB', 'orange'], ['Moteurs', 'indigo']], titre: 'Des programmes', sous: 'décrits par la topologie' },
  { cle: 'preuve', retrait: 30, blocs: [['Contrôle', 'vert']], titre: 'Une preuve', sous: 'avant toute ouverture' },
]);

export default ficheV3('me-01-installation-deploiement', {
  sousTitre: 'Installer, configurer, mettre en ligne, mettre à jour et revenir en arrière.',
  schemas: ['installation.mjs'],
  voir: ['DA-02', 'MD-01', 'ME-02'],
  objet: 'Ce manuel donne les gestes d’installation et de livraison de la plateforme : choisir une méthode, préparer la machine et la base, régler, démarrer, contrôler, mettre à jour et annuler.',
  perimetre: [['Code', '`base-de-donnees/scripts/`, `scripts/livraison/`, `scripts/exploitation/`, `deploy/`'], ['Hors périmètre', 'La surveillance et les incidents, traités dans RJSF-ME-02']],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Installer', texte: 'Choisir sa méthode, préparer la base, régler et démarrer.', dessin: repere('machine', 'base', 'programmes'), chapitres: ['01-choisir-sa-methode', '02-installer-la-base', '03-regler', '04-sur-un-mac', '05-sur-un-serveur-ou-docker'] },
    { rang: 'II', titre: 'Livrer', texte: 'Contrôler avant d’ouvrir, mettre à jour, revenir en arrière, automatiser.', dessin: repere('programmes', 'preuve'), chapitres: ['06-controler-avant-d-ouvrir', '07-mettre-a-jour', '08-revenir-en-arriere', '09-automatiser'] },
    { titre: 'Annexes', annexes: true, texte: 'Les variables d’environnement et la table des figures.', chapitres: ['A-variables', 'C-figures'] },
  ],
});
