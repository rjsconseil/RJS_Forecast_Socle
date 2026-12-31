// RJSF-DA-02 · Architecture multi-CHUB.
import { ficheV3 } from '../outils/corpus.mjs';
import { vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues([
  { cle: 'base', blocs: [['chub_a', 'nuit'], ['chub_b', 'nuit'], ['Commun', 'nuit']], titre: 'Des données séparées', sous: 'un schéma ou une base par CHUB' },
  { cle: 'moteurs', blocs: [['M_ F_', 'bleu'], ['M_ F_', 'bleu'], ['2M_', 'rose']], titre: 'Des moteurs par CHUB', sous: '2IAM est commun à tous' },
  { cle: 'chub', blocs: [['CHUB A', 'violet'], ['CHUB B', 'violet'], ['Jambe 2', 'gris']], titre: 'Des CHUB côte à côte', sous: 'et une jambe 2 indépendante' },
  { cle: 'facade', retrait: 40, blocs: [['Façade', 'orange']], titre: 'Une seule façade', sous: 'elle choisit le CHUB, puis le service' },
]);

export default ficheV3('da-02-architecture-multi-chub', {
  sousTitre: 'Autant de CHUB que nécessaire derrière une seule façade, chacun avec sa pile, ses comptes et ses données.',
  schemas: ['multi-chub.mjs'],
  voir: ['MR-04', 'ME-01', 'ME-02', 'ST-01'],
  objet: 'Ce dossier explique comment la plateforme grandit : ce qu’est un CHUB, quand ajouter une réplique ou un CHUB, comment les comptes et les données restent séparés, ce qui se passe en cas de panne et ce que la campagne de charge a mesuré.',
  perimetre: [
    ['Code', 'Modèle multi-CHUB et ses optimisations, demandes de fusion 358, 360 et 367'],
    ['Mesures', 'Campagne de charge du 31 décembre 2026, un CHUB en quatre répliques'],
  ],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Le modèle', texte: 'Ce qui compose un CHUB, comment la façade choisit, et comment les comptes restent séparés.', dessin: repere('chub', 'facade'), chapitres: ['01-vue-d-ensemble', '02-la-facade', '03-comptes-et-secrets'] },
    { rang: 'II', titre: 'Le faire vivre', texte: 'Où vivent les données, comment créer un CHUB, et ce qui se passe quand quelque chose tombe.', dessin: repere('base', 'moteurs'), chapitres: ['04-les-donnees', '05-la-vie-d-un-chub', '06-quand-quelque-chose-tombe'] },
    { rang: 'III', titre: 'Grandir', texte: 'Ce qui a été mesuré, comment choisir une taille, et la suite des travaux.', dessin: repere(), chapitres: ['07-mesures-et-dimensionnement', '08-decisions-et-suite'] },
    { titre: 'Annexe', annexes: true, texte: 'La table des figures.', chapitres: ['C-figures'] },
  ],
});
