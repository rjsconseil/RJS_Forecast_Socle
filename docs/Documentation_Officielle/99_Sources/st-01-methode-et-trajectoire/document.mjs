// RJSF-ST-01 · Méthode, limites et trajectoire.
import { ficheV3 } from '../outils/corpus.mjs';
import { vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues([
  { cle: 'methode', blocs: [['GIAM', 'violet']], titre: 'Une méthode', sous: 'douze règles' },
  { cle: 'plateforme', blocs: [['Plateforme V3', 'indigo']], titre: 'Une plateforme', sous: 'ce qui existe et fonctionne' },
  { cle: 'limites', blocs: [['Limites', 'ambre'], ['Choix', 'ambre']], titre: 'Des limites dites', sous: 'et des décisions ouvertes' },
  { cle: 'suite', retrait: 30, blocs: [['La suite', 'vert']], titre: 'Une suite', sous: 'dans un ordre qui protège' },
]);

export default ficheV3('st-01-methode-et-trajectoire', {
  sousTitre: 'Les règles qui guident la plateforme, ce que la V3 ne fait pas encore, et l’ordre des travaux.',
  schemas: ['trajectoire.mjs'],
  voir: ['DA-02', 'MR-03', 'MD-01', 'ME-01'],
  objet: 'Ce document dit d’où viennent les choix de la plateforme, ce qui n’est pas fait, ce qui reste à décider et dans quel ordre avancer. Les autres documents ne décrivent que ce qui existe.',
  perimetre: [['Méthode', 'GIAM Forecast, tirée de GIAM V6'], ['Remplace', 'Les quatre documents de stratégie V2 vers V3, dont les objectifs non atteints sont repris ici']],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'La méthode', texte: 'Les douze règles et la façon de nommer.', dessin: repere('methode', 'plateforme'), chapitres: ['01-les-douze-regles', '02-les-noms'] },
    { rang: 'II', titre: 'Où en est la V3', texte: 'Ce qu’elle n’a pas encore, ce qu’on sait imparfait, ce qui vient et ce qu’il faut décider.', dessin: repere('limites', 'suite'), chapitres: ['03-ce-que-la-v3-ne-contient-pas', '04-les-limites-connues', '05-les-travaux', '06-les-decisions-a-prendre', '07-ce-que-la-v3-a-aligne'] },
    { titre: 'Annexe', annexes: true, texte: 'La table des figures.', chapitres: ['C-figures'] },
  ],
});
