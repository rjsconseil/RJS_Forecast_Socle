// RJSF-MR-02 · Moteur de Financement, Manuel de référence. Les chapitres sont les fichiers `.md` de ce dossier.
// Même plan que RJSF-MR-01 : un chapitre porte le même numéro dans les deux manuels.
import { moteurEclate } from '../schemas/couvertures.mjs';

const TONS = {
  bloc: ['#9fd8cf', '#2a9d8f', '#1f7f74', '#dff5f1'],
  equipement: ['#c3b3fb', '#8a72e2', '#6f57cb', '#e8e1ff'],
  socle: ['#12544d', '#0c3d38', '#082e2a', '#3b8a80'],
  verre: '15,118,110',
};
const BASE = { bloc: ['F1', 'F2', 'F3', 'F4', 'F5'], equipement: ['F6', 'F7', 'F8', 'F9', 'F10'], enveloppe: 'f_ + N2', prises: 5, tons: TONS };
const repere = (...avant) => () => moteurEclate({ ...BASE, clair: true, avant: avant.length ? avant : null });

export default {
  cle: '2-moteur-de-financement',
  dossier: '02_Architecture/1_Socle_et_Moteurs',
  fichier: 'RJSF-MR-02_Moteur-de-Financement_Manuel-de-reference',
  serie: 'RJS Forecast · Documentation officielle',
  reference: 'RJSF-MR-02',
  genre: 'Manuel de référence',
  titre: 'Moteur de Financement',
  tailleTitre: 43,
  sousTitre: 'Les objets `F_`, le code `f_` et le module N2 qui le relaie : comment une enveloppe naît, se remplit, se dépasse et se termine.',
  courant: 'Moteur de Financement · Manuel de référence',
  version: '1.2',
  etat: 'proposée à la validation',
  date: '31 décembre 2026',
  couleurs: { a: '#0f766e', fonce: '#0b3b37', fond: '#e9f7f4', trait: '#9fd3ca' },
  schemas: ['financement.mjs'],
  moteur: {
    bloc: ['F1', 'F2', 'F3', 'F4', 'F5'],
    equipement: ['F6', 'F7', 'F8', 'F9', 'F10'],
    nomBloc: 'Partie générale',
    nomEquipement: 'Orienté Forecast',
    nomPrises: 'F_EXT_',
    nomEnveloppe: 'f_ et le module N2',
    calculateur: 'porte le programme',
    programme: [
      ['F_setting_values', 'les réglages changés'],
      ['F_formula_values', 'les formules changées'],
      ['F_envelope_rules', 'les règles gardées par enveloppe'],
      ['F_receipts', 'le carnet de reçus'],
      ['F_setting_history', 'le carnet des changements'],
    ],
    tonsBloc: ['#b4e2db', '#2a9d8f', '#1f7f74', '#e4f6f3'],
    tonsEquipement: ['#d3c7fd', '#8a72e2', '#6f57cb', '#f0ebff'],
    cable: '#0f766e',
    trait: '#84c7be',
    halo: '#e4f4f1',
  },
  identite: [
    ['Référence', 'RJSF-MR-02'],
    ['Titre', 'Moteur de Financement, Manuel de référence'],
    ['Version', '1.2, proposée à la validation'],
    ['Date', '31 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du code, de la base installée et des documents du dépôt'],
    ['Validation', 'Version 1.1 validée par Roosevelt JEAN-SIMON ; version 1.2 en attente de sa validation'],
  ],
  objet: 'Ce manuel explique le Moteur de Financement : ses deux couches, ses dix organes, et la vie d’une enveloppe de son ouverture à sa clôture. Il suit le même plan que le manuel du Moteur du site (RJSF-MR-01), dont ce moteur est issu : un chapitre porte le même numéro dans les deux documents.',
  public: 'À toute personne, ou à tout assistant IA, qui doit comprendre, faire évoluer ou exploiter RJS Forecast. Il se lit d’un bout à l’autre. Avoir lu RJSF-MR-01 aide, sans être obligatoire : les idées communes sont rappelées, avec leur origine.',
  perimetre: [
    ['Site', 'RJS Forecast 1.3.0, branche principale du dépôt au 30 décembre 2026'],
    ['Moteur', 'Version `1.0.0` (`@rjs/moteur-financement`) : le dossier `f_moteur/`, et son relais N2 `api/src/modules/financement/`'],
    ['Base', 'Schéma `Financement` installé et actif en production ; aucune de ses pièces ne dépend d’un autre schéma'],
    ['Relevés', 'Les nombres cités ont été lus dans le code et dans la base installée, en lecture seule'],
  ],
  historique: [
    ['1.2', '31 décembre 2026', 'Texte relu face au code du jour. Encadrés restés à l’état du 25 décembre, nombres, chemins et figures corrigés ; chapitres 19, 23 et 25 repris pour le montage actuel, où le site verse ses données et où le moteur calcule ; sixième lecture, quatre leviers, service autonome et contrôle de ses droits ajoutés ; pièces du Moteur du site citées par leurs noms anglais'],
    ['1.1', '26 décembre 2026', 'Cockpit opérationnel `/financement` complet (12 demandes CHUB couvrant arbitrage des demandes, facturation des dépassements, retours, libération, reprise et clôture), relecture ciblée `lotsApres` et empaquetage boîte noire `@rjs/moteur-financement` avec publication `release.yml`'],
    ['1.0', '26 décembre 2026', 'Passage en version 1.0 officielle (Lot 1 livré) : bascule réelle des enveloppes Forecast sur le schéma `"Financement"`, équivalence croisée CI 14/14, `F_setting_history`, `F_PROC_purge_journal`, `F_DEFAULT_LOCALE` (`en`/`fr`) et purge des utilitaires morts du relais N2'],
    ['0.10', '26 décembre 2026', 'Ajout de la Partie VI (chapitre 26) : extraction boîte noire, installation sur PostgreSQL 17 vierge, résultats du banc autonome (3 montages, 500 enveloppes, comparaison 14/14) et notation de robustesse'],
    ['0.9', '25 décembre 2026', 'Texte relu en entier et comparé au code sur les points douteux ; abandon, reprise et relais précisés'],
    ['0.8', '25 décembre 2026', 'Première version complète, livrée avant relecture'],
  ],
  lies: [
    ['RJSF-MR-01', 'Moteur du site, Manuel de référence (v1.2, l’origine, même plan que celui-ci)'],
    ['RJSF-DA-01', 'Plateforme Forecast, Dossier d’architecture (v1.1)'],
    ['RJSF-MD-01', 'Développement et paramétrage, Guide pratique (v1.1)'],
    ['RJSF-RP-02', 'Répertoire des pièces du Moteur de Financement (classeur xlsx, à paraître)'],
    ['RJSF-RA-01', 'Rapport d’audit des deux moteurs (à paraître)'],
  ],
  couverture: () => moteurEclate({
    ...BASE,
    legendes: [
      { titre: 'f_ et le module N2', sous: 'les câbles, en JavaScript' },
      { titre: 'Orienté Forecast', sous: 'tout ce qui touche aux enveloppes' },
      { titre: 'Partie générale', sous: 'le bloc, sans enveloppe' },
      { titre: 'PostgreSQL', sous: 'le schéma Financement' },
    ],
  }),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Faire connaissance', texte: `Pourquoi un second moteur, ce qu'il doit au premier, et comment reconnaître ses pièces.

Ces quatre chapitres reprennent l'image de la voiture, née avec le Moteur du site, et disent ce qui change quand on la prête à un autre moteur.`, dessin: repere(), chapitres: ['01-pourquoi-un-second-moteur', '02-une-image-empruntee', '03-deux-couches-dix-organes', '04-reconnaitre-une-piece'] },
    { rang: 'II', titre: 'La base du moteur', texte: `Les règles et les calculs du moteur vivent dans un schéma PostgreSQL à lui.

Les cinq premiers chapitres décrivent la partie générale : se connaître, se régler, calculer, garder, protéger. Les cinq suivants décrivent la partie orientée Forecast : le temps, la période, les enveloppes, leur répartition, et la transmission qui relie le tout à un hôte.`, dessin: repere('bloc', 'equipement'), chapitres: ['05-un-moteur-qui-se-connait', '06-valeurs-d-usine-et-regles', '07-de-la-formule-au-calcul', '08-ne-jamais-calculer-deux-fois', '09-des-donnees-qui-se-tiennent', '10-le-temps-et-les-mouvements', '11-la-periode-pretee', '12-les-enveloppes', '13-repartir-et-mesurer', '14-la-transmission'] },
    { rang: 'III', titre: 'Le code f_ et son relais', texte: `Dans le Moteur du site, la seconde couche s'appelle le m_shell. Ici, elle a deux étages : le code \`f_\`, livré avec le moteur, et le module Financement (N2), qui le branche sur Forecast.

On suit le chemin naturel : assembler, stocker, écrire, lire, relayer, puis décider.`, dessin: repere('enveloppe'), chapitres: ['15-assembler-les-organes', '16-stockage-et-transaction', '17-ecrire-les-objets', '18-lire-regler-s-adresser', '19-le-module-n2', '20-decider-facturer-arreter'] },
    { rang: 'IV', titre: 'Tout ensemble', texte: `Une même enveloppe, celle du vélo de Léa, suivie de son ouverture à son abandon.

Un seul chapitre, quatre trajets. Chacun reprend, dans l'ordre où elles interviennent, les pièces des trois premières parties.`, dessin: repere(), chapitres: ['21-quatre-parcours'] },
    { rang: 'V', titre: 'Faire vivre le moteur', texte: `L'installer, le mettre à jour, l'enlever, le faire tourner seul ou chez un hôte, le contrôler.

Le chapitre 23 décrit le montage de Forecast, où le site garde les objets et où le moteur calcule. Le dernier dit ce que le moteur ne fait pas, et ce qu'il faut surveiller.`, dessin: repere(), chapitres: ['22-installer-mettre-a-jour-enlever', '23-seul-ou-branche', '24-les-garde-fous', '25-limites-connues'] },
    { rang: 'VI', titre: 'Banc d’épreuve autonome', texte: `Sortir le moteur du dépôt, l'installer sur une base PostgreSQL 17 vierge hors du projet, l'éprouver seul, sur un hôte étranger puis réduit à sa partie générale, et noter sa robustesse.`, dessin: repere(), chapitres: ['26-banc-autonome-et-validation'] },
    { titre: 'Annexes', annexes: true, texte: `Le lexique, les passages qui décrivent le branchement du jour, la table des figures, l'index des pièces, et la table qui met en face chaque pièce \`F_\` et la pièce \`M_\` dont elle est issue.`, chapitres: ['A-lexique', 'B-branchement', 'C-figures', 'D-index', 'E-correspondances'] },
  ],
};
