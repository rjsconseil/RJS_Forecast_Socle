// RJSF-DE-01 · Plateforme Forecast, Dossier d'architecture & Suite d'Exploitation (v0.6 · Plateforme nue DSI).
// Deuxième jambe de RJSF-DA-01 : décrit la « Plateforme nue » destinée aux DSI (Jambe 1 châssis nu M_ #1 + N0–N2,
// Moteur de Financement UNIQUE F_ connecté symétriquement aux deux jambes, Jambe 2 M_ #2 avec greffe intégrale
// des modules N0–N2 historiques, 6 middlewares ops-* N2, 4 familles de maintenance N3, protocole RJSF-OPS-EVENT v1.0
// et contrats d'interfaces réutilisables).
import { plateformeDeuxJambes } from './schemas-de01.mjs';

const repere = (...avant) => () => plateformeDeuxJambes({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: 'rjsf-de-01',
  dossier: '02_Architecture/3_Plateforme_Forecast_Exploitation',
  fichier: 'RJSF-DE-01_Plateforme-Forecast_Dossier-architecture',
  serie: 'RJS Forecast · Documentation d’exploitation',
  reference: 'RJSF-DE-01',
  genre: 'Dossier d’architecture — Plateforme nue & Suite d’Exploitation',
  titre: 'Plateforme Forecast',
  tailleTitre: 46,
  sousTitre: 'Architecture de la « Plateforme nue » pour DSI : deux jambes étanches, greffe des modules N0–N2 historiques sur le Moteur #2, accès symétrique à l’unique Moteur de Financement F_, quatre familles d’outils de maintenance N3 et sortie normalisée IA.',
  courant: 'Plateforme Forecast · Dossier d’architecture Plateforme nue',
  version: '0.8',
  etat: 'jalon mi-parcours aligné (1 outil = 1 N3 · 5 groupes M_app_groups · Pool N2 #1 live)',
  date: '30 décembre 2026',
  couleurs: { a: '#0e7490', fonce: '#0f2942', fond: '#eef6fa', trait: '#bae6fd' },
  schemas: ['schemas-de01.mjs'],
  identite: [
    ['Référence', 'RJSF-DE-01'],
    ['Titre', 'Plateforme Forecast, Dossier d’architecture — Plateforme nue & Suite d’Exploitation'],
    ['Version', '0.7, jalon mi-parcours aligné (greffe N0–N2, Pool N2 #1 live, 1 outil = 1 N3 + 5 groupes `M_app_groups`, renvoi vers `RJSF-DA-00` / `RJSF-DA-02` / `RJSF-DE-03`)'],
    ['Date', '28 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du code live vérifié sur PostgreSQL 17, des documents officiels `RJSF-MR-01` / `RJSF-MR-02` / `RJSF-DA-01` et du classeur `01_CARTOGRAPHIE-FONCTIONNELLE-PILOTAGE-PROGRAMME.xlsx`'],
    ['Destination', 'Atelier `docs/Documentation_Exploitation/` — dossier maître de la **livraison nue** de RJS Forecast destinée aux Directions des Systèmes d’Information (DSI)'],
  ],
  objet: 'Ce dossier maître fixe l’architecture de la **« Plateforme nue » RJS Forecast** livrée aux Directions des Systèmes d’Information (DSI) pour s’installer au cœur de leur système d’information. Il articule deux jambes strictement étanches (aucune application ne tourne sur deux jambes) : la **Jambe 1 nue** (`M_ #1` sur `public` + socle `N0`–`N2` prêt à accueillir les applications métier N3 propres à la DSI, sans aucune application historique embarquée), l’**unique Moteur de Financement `F_`** (`"Financement"`, non dupliqué, branché de façon strictement symétrique et identique sur les deux jambes), et la **Jambe 2 d’Exploitation** (`M_ #2` sur `"Program"` + `"Operations"`), dotée de la **copie greffée des 11 modules `N0`–`N2` historiques**, des **6 middlewares `ops-*` N2**, des **4 familles de maintenance N3** (10 produits livrés d’usine), du protocole `RJSF-OPS-EVENT v1.0` et d’interfaces réutilisables.',
  public: 'Aux Directions des Systèmes d’Information (DSI), architectes d’entreprise, développeurs, exploitants, paramétreurs et assistants IA qui déploient, maintiennent, supervisent ou bâtissent leurs applications souveraines sur la plateforme nue RJS Forecast.',
  perimetre: [
    ['Jambe 1 · Châssis nu', 'Moteur `M_ #1` (`public`, 128 tables, 362 routines) + 11 modules `N0`–`N2` standards, livrés **sans application N3 métier** pour recevoir le patrimoine applicatif de la DSI (les 3 apps historiques sont hors livraison nue)'],
    ['Pivots Autonomes `:3430`/`:3440`', 'Schéma `"Financement"` (`31` tables, `8` vues, `45` routines, `:3440`, Option 3A, **détaché de Jambe 2**, zéro `j2::`) + Schéma `"2IAM"` (`31` tables `2M_*`, `:3430`, Option B, BPM+Forge)'],
    ['Jambe 2 · Exploitation', 'Moteur `M_ #2` (`"Program"` `98` t. + `"Operations"` `37` t. `EP_*` = **`135` tables**, **`154` routines**) portant `8` N0–N2 filtrés (`filtrerModulesJambe2`), **`14` N2 livrés** (`6 ops-*` + `8 dev-*`) et `3` N3 livrées (`programme`, `exp`, `forge`)'],
    ['Règle d’étanchéité', 'Zéro application bi-jambe : chaque application tourne exclusivement sur le moteur de sa jambe (`M_ #1` pour les N3 de la DSI ; `M_ #2` pour la suite de maintenance), avec accès symétrique à l’unique `F_`'],
  ],
  historique: [
    ['0.5', '27 décembre 2026', 'Premier jalon maître à mi-parcours : synthèse plateforme actuelle (`RJSF-MR-01` + `RJSF-DA-01`), standardisation du Moteur `#2` (`"Program"` + `"Operations"`), protocole `RJSF-OPS-EVENT v1.0`, familles N3, 6 middlewares `ops-*` N2, contrats d’interfaces et trajectoire Pré-V1 → V1'],
    ['0.6', '27 décembre 2026', 'Positionnement produit **« Plateforme nue » pour DSI** : documentation de la **greffe intégrale par copie des 11 modules N0–N2 historiques** sur la Jambe 2 (`M_ #2`) et du **branchement symétrique sur l’unique Moteur de Financement `F_`** (`j2::`, prouvés sur PostgreSQL 17) ; règle stricte d’étanchéité par jambe (zéro application bi-jambe) et retrait des applications métier historiques de la livraison nue (4 familles de maintenance N3 sur Jambe 2)'],
    ['0.7', '28 décembre 2026', 'Alignement sur le modèle définitif **1 outil d’exploitation = 1 application N3 dédiée** regroupée par famille via les **5 groupes `M_app_groups`** (`grp_pilotage`, `grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`), livraison live du **Pool N2 #1** (`ops-etats-outils` + table pivot `EP_OUT_tool_states` + `48` champs `familyMetrics`), règle de l’unique N2 `transverse` `*-sync` par famille (`RJSF-DE-03 v1.1`) et inscription dans la pyramide `RJSF-DA-00` / `RJSF-DA-01` / `RJSF-DA-02`'],
  ],
  lies: [
    ['RJSF-DA-00', 'Plateforme Forecast Globale — Document Chapeau démonstratif (Jambe 1 + Jambe 2, v1.0)'],
    ['RJSF-DA-01', 'Plateforme Forecast, Dossier d’architecture — Bible Jambe 1 (v1.1 officielle)'],
    ['RJSF-DA-02', 'Plateforme Forecast d’Exploitation — Bible Jambe 2 (v1.0)'],
    ['RJSF-DE-02', 'Jambe 2 Autonome — Architecture temporaire sans Jambe 1 & Raccrochage JSON (v0.1)'],
    ['RJSF-DE-03', 'Spécification des Échanges Pilotage ↔ Familles N2 & Groupes N3 (v1.1)'],
    ['RJSF-MR-01', 'Moteur du site, Manuel de référence — `M_` 3.0.0 et `m_shell` (v1.2 officielle)'],
    ['RJSF-MR-02', 'Moteur de Financement, Manuel de référence — `F_` 1.0.0 (v1.2 officielle)'],
    ['RJSF-MD-01', 'Développement et paramétrage, Guide pratique — Usine `app:creer` (v1.1 officielle)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IF1-0001..PF-IF1-0055, PF-CHS-0001..PF-CHS-0070, PF-J2A-0001..PF-J2A-0908, PF-J2N-0001..PF-J2N-1055, …)'],
  ],
  couverture: () => plateformeDeuxJambes(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'La Plateforme nue et ses deux jambes étanches',
      texte: `Ce que reçoit une DSI dans la livraison nue de Forecast, comment le Moteur #2 standardise la Jambe 2 par greffe intégrale des modules N0–N2 historiques et comment l’unique Moteur de Financement F_ sert les deux jambes de façon symétrique.`,
      dessin: repere('j1', 'j2'),
      chapitres: ['01-panorama-plateforme-forecast', '02-moteur-2-standard-exploitation'],
    },
    {
      rang: 'II',
      titre: 'Pilotage Programme et protocole universel',
      texte: `Comment l’application principale de la Jambe 2 gouverne la construction des outils, coordonne leurs activités quotidiennes et lit une même sortie normalisée issue de tous les outils, des opérateurs, des agents IA et d’elle-même.`,
      dessin: repere('j2', 'chub'),
      chapitres: ['03-pilotage-programme-coordinateur', '04-protocole-sortie-normalisee-et-ia'],
    },
    {
      rang: 'III',
      titre: 'Quatre familles de maintenance N3 et double socle N2',
      texte: `Modélisation des quatre familles de maintenance N3 livrées d’usine sur la Jambe 2 (en excluant les apps historiques de la livraison nue), synergie entre les 7 middlewares N2 historiques greffés (dont le relais F_) et les 6 middlewares ops-* N2.`,
      dessin: repere('n2n3', 'chub'),
      chapitres: ['05-cinq-familles-produits-n3', '06-synergies-et-middlewares-n2'],
    },
    {
      rang: 'IV',
      titre: 'Interfaces réutilisables et livraison nue DSI',
      texte: `L’architecture d’interface en poupées russes partagée par tous les outils de la Jambe 2, les contrats d’écrans N3, la livraison nue intégrée pour une DSI et la feuille de route jusqu’à la V1.0 officielle.`,
      dessin: repere('ui'),
      chapitres: ['07-interfaces-reutilisables-n3', '08-livraison-integree-et-trajectoire-v1'],
    },
    {
      titre: 'Annexes',
      annexes: true,
      texte: `Le lexique consolidé de la plateforme nue, la cartographie complète des modules N0 à N3 des deux jambes, les passages propres au jalon mi-parcours, la table des figures et l’index des pièces.`,
      chapitres: ['A-lexique', 'B-cartographie-modules-complete', 'C-branchements', 'D-figures', 'E-index'],
    },
  ],
};
