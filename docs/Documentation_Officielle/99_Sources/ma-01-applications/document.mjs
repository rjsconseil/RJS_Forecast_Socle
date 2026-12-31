// RJSF-MA-01 · Les applications.
import { ficheV3 } from '../outils/corpus.mjs';
import { vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues([
  { cle: 'services', blocs: [['Budget', 'vert'], ['Patrimoine', 'vert'], ['Financement', 'vert']], titre: 'Des services communs', sous: 'écrits une seule fois' },
  { cle: 'chub', blocs: [['CHUB', 'orange']], titre: 'Un passage', sous: 'le même pour toutes' },
  { cle: 'vie', blocs: [['Vie', 'bleu'], ['Famille', 'violet'], ['Projets', 'pomme']], titre: 'La vie et l’argent', sous: 'le CHUB principal' },
  { cle: 'exploitation', retrait: 30, blocs: [['Suivi', 'rose'], ['Forge', 'gris']], titre: 'La plateforme', sous: 'la jambe 2' },
]);

export default ficheV3('ma-01-applications', {
  sousTitre: 'Ce que fait chaque application, ses notions, ses règles et les services qu’elle partage.',
  schemas: ['applications.mjs'],
  voir: ['MR-02', 'MR-04', 'MD-01', 'ME-02'],
  objet: 'Ce manuel présente les six applications de la plateforme et les espaces par section : à quoi elles servent, ce qu’on y trouve et les règles qui donnent leurs chiffres.',
  perimetre: [['Code', '`shared/applications/`, `api/src/modules/<app>/`, `web/src/app/<app>/`'], ['Hors périmètre', 'La création d’une application, traitée dans RJSF-MD-01']],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'La vie et l’argent', texte: 'Les applications du CHUB principal et les règles qu’elles partagent.', dessin: repere('services', 'vie'), chapitres: ['01-mon-projet-de-vie', '02-les-regles-de-l-argent', '03-financer-un-projet', '04-budget-famille', '05-financement', '06-les-espaces-par-section'] },
    { rang: 'II', titre: 'Faire vivre la plateforme', texte: 'Les applications de la jambe 2.', dessin: repere('exploitation'), chapitres: ['07-pilotage-programme', '08-suite-exploitation', '09-forge-forecast'] },
    { titre: 'Annexes', annexes: true, texte: 'Les services appelés par chaque application et la table des figures.', chapitres: ['A-services', 'C-figures'] },
  ],
});
