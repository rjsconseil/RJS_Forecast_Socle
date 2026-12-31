// RJSF-MR-04 · CHUB.
import { ficheV3 } from '../outils/corpus.mjs';
import { vues } from '../schemas/pile.mjs';

const { couverture, repere } = vues([
  { cle: 'modules', blocs: [['Modules', 'gris']], titre: 'Des modules', sous: 'ils appliquent les règles' },
  { cle: 'garde', blocs: [['Droits', 'violet'], ['Forme', 'violet'], ['Clé', 'violet']], titre: 'Des contrôles', sous: 'écrits une fois pour tous' },
  { cle: 'bus', blocs: [['CHUB', 'orange']], titre: 'Un passage unique', sous: 'trois adresses, 564 demandes' },
  { cle: 'ecrans', retrait: 30, blocs: [['Écrans', 'bleu'], ['Outils', 'bleu']], titre: 'Des intentions', sous: 'jamais une adresse de module' },
]);

export default ficheV3('mr-04-chub', {
  sousTitre: 'Le passage unique entre les écrans et le serveur : ce qu’il reçoit, ce qu’il contrôle, ce qu’il répond.',
  schemas: ['chub.mjs'],
  voir: ['DA-02', 'MR-01', 'MR-03', 'MD-01'],
  objet: 'Ce manuel est la référence de CHUB : ses trois adresses, le contrat d’une demande, les protections d’une écriture, la lecture d’une réponse, les erreurs et la façon d’ajouter une demande.',
  perimetre: [['Code', '`m_moteur/api/m_services/m_chub_*.mjs`, `api/src/produit/chub-catalogue.mjs`, `web/src/app/chub/`'], ['Catalogue', '564 demandes, plus 6 pour le moteur de Financement']],
  couverture,
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Le contrat', texte: 'Le passage unique, la fiche d’une demande et les protections d’une écriture.', dessin: repere('garde', 'bus'), chapitres: ['01-le-passage-unique', '02-le-contrat-d-une-demande', '03-ecrire-sans-risque'] },
    { rang: 'II', titre: 'Au quotidien', texte: 'Lire une réponse, réagir à une erreur, trouver une cause, ajouter une demande.', dessin: repere('ecrans', 'bus'), chapitres: ['04-lire-une-reponse', '05-les-erreurs', '06-trouver-une-cause', '07-ajouter-une-demande'] },
    { titre: 'Annexes', annexes: true, texte: 'Les domaines du catalogue et la table des figures.', chapitres: ['A-domaines', 'C-figures'] },
  ],
});
