// RJSF-MR-01 · Moteur du site, Manuel de référence. Les chapitres sont les fichiers `.md` de ce dossier.
import { moteurEclate } from '../schemas/couvertures.mjs';

const TONS = {
  bloc: ['#8fb0fa', '#4a74dd', '#3458bd', '#d5e1ff'],
  equipement: ['#c3b3fb', '#8a72e2', '#6f57cb', '#e8e1ff'],
  socle: ['#2a3f8c', '#1f3178', '#192862', '#5068b8'],
};
const BASE = { bloc: ['M1', 'M2', 'M3', 'M4', 'M5'], equipement: ['M6', 'M7', 'M8', 'M9'], enveloppe: 'm_shell', tons: TONS };
/** Le moteur en filigrane, une couche mise en avant : le repère des pages de partie. */
const repere = (...avant) => () => moteurEclate({ ...BASE, clair: true, avant: avant.length ? avant : null });

export default {
  cle: '1-moteur-du-site',
  dossier: '02_Architecture/1_Socle_et_Moteurs',
  fichier: 'RJSF-MR-01_Moteur-du-site_Manuel-de-reference',
  serie: 'RJS Forecast · Documentation officielle',
  reference: 'RJSF-MR-01',
  genre: 'Manuel de référence',
  titre: 'Moteur du site',
  sousTitre: 'Les objets `M_` de la base et le m_shell qui les actionne : comment ils préparent, calculent et gardent tous les chiffres de RJS Forecast.',
  courant: 'Moteur du site · Manuel de référence',
  version: '1.2',
  etat: 'proposée à la validation',
  date: '31 décembre 2026',
  couleurs: { a: '#1e40af', fonce: '#12235c', fond: '#eef3fe', trait: '#b9cbf5' },
  schemas: ['site.mjs'],
  // Ce que les schémas communs aux deux manuels lisent : les noms et les couleurs de ce moteur.
  moteur: {
    bloc: ['M1', 'M2', 'M3', 'M4', 'M5'],
    equipement: ['M6', 'M7', 'M8', 'M9'],
    nomBloc: 'Moteur Général',
    nomEquipement: 'Moteur Forecast',
    nomPrises: 'M_EXT_',
    nomEnveloppe: 'm_shell',
    calculateur: 'porte le programme',
    programme: [
      ['REG_parameters', 'la cartographie du site'],
      ['REG_profile_parameters', 'les préférences du conducteur'],
      ['REG_settings_journal', 'le carnet des reprogrammations'],
      ['REG_settings_snapshots', 'les cartographies sauvegardées'],
      ['REG_settings_rights', 'l’accès à la prise'],
      ['SY_creation_requests', 'le carnet de reçus'],
    ],
    tonsBloc: ['#a9c2fb', '#4a74dd', '#3458bd', '#e3ebff'],
    tonsEquipement: ['#d3c7fd', '#8a72e2', '#6f57cb', '#f0ebff'],
    cable: '#1e40af',
    trait: '#94b2f0',
    halo: '#eef3fe',
  },
  identite: [
    ['Référence', 'RJSF-MR-01'],
    ['Titre', 'Moteur du site, Manuel de référence'],
    ['Version', '1.2, proposée à la validation'],
    ['Date', '31 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du code, de la base installée et des documents du dépôt'],
    ['Validation', 'Version 1.1 validée par Roosevelt JEAN-SIMON ; version 1.2 en attente de sa validation'],
  ],
  objet: 'Ce manuel explique le Moteur du site : ce que contiennent ses deux couches, comment elles travaillent ensemble et ce qu’elles garantissent. Il se lit d’un bout à l’autre. Il est la référence des autres documents : le manuel du Moteur de Financement et le dossier d’architecture de la plateforme y renvoient.',
  public: 'À toute personne, ou à tout assistant IA, qui doit comprendre, faire évoluer ou exploiter RJS Forecast. Aucune connaissance de PostgreSQL ou de JavaScript n’est nécessaire pour suivre le texte ; les noms exacts des pièces sont donnés pour pouvoir passer au code.',
  perimetre: [
    ['Site', 'RJS Forecast 1.3.0, dépôt au 26 décembre 2026 ; noms et dossiers du Moteur au 31 décembre 2026'],
    ['Moteur', 'Version 3.0.0 (`@rjs/moteur-site`) : dossiers `m_moteur/base-de-donnees/`, `m_moteur/api/` et `m_moteur/shared/`'],
    ['Base', 'PostgreSQL 17 (CI et exploitation), 128 tables, 362 fonctions/procédures, 16 triggers `M_TRIG_transition_*` actifs'],
    ['Relevés', 'Les nombres cités ont été lus dans le code et dans la base installée, en lecture seule'],
  ],
  historique: [
    ['1.2', '31 décembre 2026', 'Pièces du Moteur citées par leurs noms anglais et dossiers réunis sous `m_moteur/`, dans le texte et les figures ; encadré du chapitre 12, annexe B et nombre de demandes CHUB du chapitre 19 mis à jour'],
    ['1.1', '26 décembre 2026', 'Relecture post-écriture ciblée par lot (`lotsApres` : `9,03 ms` p50 sur 10 800 opérations, `17,94 ms` sur 50 400), validation JSON Schema 100 % active, limitation `429`, 41 codes d’erreur, paquet `@rjs/moteur-site` et contrôle CI du corpus PDF'],
    ['1.0', '26 décembre 2026', 'Passage en version 1.0 officielle (Lot 2 livré) : alignement CI sur PostgreSQL 17, purge M_journal pilotée (`M_PROC_archive_journal`), parité SQL dynamique `seuil.jauges`, activation permanente des 16 triggers `M_TRIG_transition_*`, nettoyage commentaires résiduels'],
    ['0.10', '26 décembre 2026', 'Mise à jour du chapitre 26 : découplage de m_reload.mjs, options déclaratives complètes de m_installStandalone, désinstallateur 2 temps m_uninstallStandalone (anti-CASCADE) et trigger SQL optionnel sur M_transitions (note 9,8 / 10)'],
    ['0.9', '26 décembre 2026', 'Ajout de la partie VI (chapitre 26) : banc d’épreuve autonome sur base PostgreSQL 17 vierge hors dépôt (Moteur Général, Moteur Complet, m_shell, charge LRU et notation de robustesse)'],
    ['0.8', '25 décembre 2026', 'Première version complète, soumise à relecture'],
  ],
  lies: [
    ['RJSF-MR-02', 'Moteur de Financement, Manuel de référence (v1.2, même plan que celui-ci)'],
    ['RJSF-DA-01', 'Plateforme Forecast, Dossier d’architecture (v1.1)'],
    ['RJSF-MD-01', 'Développement et paramétrage, Guide pratique (v1.1)'],
    ['RJSF-RP-01', 'Répertoire des pièces du Moteur du site (classeur xlsx, à paraître)'],
    ['RJSF-RA-01', 'Rapport d’audit des deux moteurs (à paraître)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-J1M-0001..PF-J1M-1625, PF-J1S-0001..PF-J1S-0803, PF-J2M-0001..PF-J2M-1977, PF-J2S-0001..PF-J2S-1087)'],
  ],
  couverture: () => moteurEclate({
    ...BASE,
    legendes: [
      { titre: 'm_shell', sous: 'les câbles, en JavaScript' },
      { titre: 'Moteur Forecast', sous: 'l’équipement de prévision' },
      { titre: 'Moteur Général', sous: 'le bloc, qui prépare et calcule' },
      { titre: 'PostgreSQL', sous: 'le châssis qui porte la base' },
    ],
  }),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Faire connaissance', texte: `Avant d'ouvrir le capot, il faut savoir à quoi sert le Moteur, à quoi il ressemble et comment reconnaître ses pièces.

Ces quatre chapitres posent les mots et l'image qui serviront jusqu'à la fin.`, dessin: repere(), chapitres: ['01-pourquoi-un-moteur', '02-un-moteur-et-sa-cartographie', '03-deux-couches-dix-organes', '04-reconnaitre-une-piece'] },
    { rang: 'II', titre: 'La base du Moteur', texte: `C'est ici que se trouvent les pièces et que se font les calculs. Tout ce qui suit vit dans PostgreSQL.

Les cinq premiers chapitres décrivent le Moteur Général, le bloc : comment il se connaît, se règle, calcule, garde ses résultats et protège ses données. Les cinq suivants décrivent le Moteur Forecast, l'équipement de prévision, et la transmission qui relie le tout aux modules.`, dessin: repere('bloc', 'equipement'), chapitres: ['05-un-moteur-qui-se-connait', '06-valeurs-d-usine-et-programme', '07-de-la-formule-au-calcul', '08-ne-jamais-calculer-deux-fois', '09-des-donnees-qui-se-tiennent', '10-le-temps', '11-cycles-clotures-instantanes', '12-les-enveloppes', '13-limiter-et-comparer', '14-la-transmission'] },
    { rang: 'III', titre: 'Le m_shell', texte: `La base sait calculer, mais elle ne parle à personne. Le m_shell est la couche qui l'entoure et l'actionne : c'est lui que rencontrent les modules et les écrans.

On suit ici le chemin naturel : assembler les modules, garder en mémoire, écrire, lire, répondre au monde extérieur, puis se projeter.`, dessin: repere('enveloppe'), chapitres: ['15-assembler-les-modules', '16-memoire-et-transaction', '17-ecrire-object-management', '18-lire-et-reconnaitre', '19-parler-au-monde', '20-se-projeter'] },
    { rang: 'IV', titre: 'Tout ensemble', texte: `Les pièces ont été décrites une par une. Il reste à les voir travailler en même temps.

Un seul chapitre, quatre trajets : lire, écrire, régler, clôturer. Chacun reprend, dans l'ordre où elles interviennent, les pièces des trois premières parties.`, dessin: repere(), chapitres: ['21-quatre-parcours'] },
    { rang: 'V', titre: 'Faire vivre le Moteur', texte: `Un moteur s'installe, s'entretient, reçoit de nouveaux équipements et se contrôle.

Cette partie s'adresse à ceux qui en auront la charge. Elle se termine par ce que le Moteur ne fait pas encore.`, dessin: repere(), chapitres: ['22-installer-et-mettre-a-jour', '23-brancher-et-faire-grandir', '24-les-garde-fous', '25-limites-connues'] },
    { rang: 'VI', titre: 'Banc d’épreuve autonome', texte: `Décrire le Moteur ne suffit pas : il faut le sortir physiquement du site, le poser sur une base vierge avec ses tables de paramétrage et son m_shell, puis le mettre sous charge.

Ce chapitre consigne la procédure d'extraction, les relevés sur PostgreSQL 17, les constats terrain et la note de robustesse.`, dessin: repere(), chapitres: ['26-banc-autonome-et-validation'] },
    { titre: 'Annexes', annexes: true, texte: `Le lexique des mots du Moteur, les passages à reprendre le jour de la bascule, la table des figures et l'index des pièces.`, chapitres: ['A-lexique', 'B-branchement', 'C-figures', 'D-index'] },
  ],
};
