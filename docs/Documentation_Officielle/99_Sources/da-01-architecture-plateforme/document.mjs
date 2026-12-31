// RJSF-DA-01 · Architecture de la plateforme.
import { ficheV3 } from '../outils/corpus.mjs';
import { PLATEFORME, vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues(PLATEFORME);

export default ficheV3('da-01-architecture-plateforme', {
  voir: ['DA-02', 'MR-01', 'MR-04', 'ME-02', 'ST-01'],
  sousTitre: 'Une façade, des CHUB, une jambe d’exploitation indépendante et trois moteurs séparés : ce qui compose RJS Forecast, et les règles qui le tiennent.',
  schemas: ['plateforme.mjs'],
  objet: 'Ce dossier décrit la plateforme entière : les programmes en marche, les moteurs, les niveaux de modules, le passage des demandes, la coquille du site, la sécurité et les contrôles. Il donne la vue d’ensemble ; les dix autres documents détaillent chacun une partie.',
  perimetre: [
    ['Programmes', 'Façade, CHUB, jambe 2, moteur 2IAM, moteur de Financement'],
    ['Chiffres', '564 demandes, 565 routes au contrat, 328 tables, cinq schémas (`docs/socle/CHIFFRES-DE-LA-BIBLE.md`)'],
  ],
  historique: [
    ['1.1', '26 décembre 2026', 'Plateforme à un seul serveur, trois applications'],
    ['1.0', '26 décembre 2026', 'Première version'],
  ],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Ce qui compose la plateforme', texte: 'Les règles, les programmes en marche et les trois moteurs.', dessin: repere('base', 'moteurs'), chapitres: ['01-philosophie-et-invariants', '02-la-plateforme-en-service', '03-trois-moteurs-separes'] },
    { rang: 'II', titre: 'Le serveur', texte: 'Comment les modules s’empilent, comment un service sert plusieurs applications, et par où passent les demandes.', dessin: repere('serveur', 'chub'), chapitres: ['04-niveaux-n0-a-n3', '05-modularite-signatures-et-groupes', '06-facade-et-chub'] },
    { rang: 'III', titre: 'Le site', texte: 'Une coquille neutre, des écrans séparés du réseau, et une expérience qui tient sur téléphone et sans connexion.', dessin: repere('coquille', 'applis'), chapitres: ['07-coquille-et-ecrans', '08-experience-mobile-et-accessibilite'] },
    { rang: 'IV', titre: 'Ce qui protège', texte: 'La sécurité, l’intégrité des données, l’exploitation et les contrôles.', dessin: repere(), chapitres: ['09-securite-et-integrite', '10-exploitation-et-controles'] },
    { titre: 'Annexes', annexes: true, texte: 'Le lexique commun aux onze documents, les modules du serveur, les figures et l’index.', chapitres: ['A-lexique', 'B-cartographie-modules', 'C-figures', 'D-index'] },
  ],
});
