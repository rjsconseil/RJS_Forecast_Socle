// RJSF-ST-00 · Stratégie Générale V2 → V3 (Document Chapeau — racine Documentation_Officielle).
import { coverSt00 } from './schemas.mjs';

export default {
  cle: 'rjsf-st-00',
  dossier: '',
  fichier: 'RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble',
  serie: 'RJS Forecast · Stratégie & Pilotage Quotidien V2 → V3',
  reference: 'RJSF-ST-00',
  genre: 'Document Chapeau de Stratégie — Fin de V2 et Cap V3',
  titre: 'Stratégie V2 vers V3',
  tailleTitre: 42,
  sousTitre: 'Vue d’ensemble complète jusqu’à la validation V3 : standardisation du nommage, bascule en 7 paliers, Forge Forecast validée par bootstrap 100 % des outils V1 basiques, GIAM et mapping PF-* ↔ 2IAM.',
  courant: 'Stratégie V2 → V3 · Vue d’Ensemble (RJSF-ST-00)',
  version: '2.0',
  etat: 'document de travail quotidien (racine Documentation_Officielle)',
  date: '29 décembre 2026',
  couleurs: { a: '#0f172a', fonce: '#020617', fond: '#f1f5f9', trait: '#94a3b8' },
  schemas: ['../rjsf-st-00/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-ST-00'],
    ['Titre', 'Stratégie V2 vers V3 — Vue d’Ensemble et Cap Technologique'],
    ['Position', 'Document Chapeau placé directement à la racine de `docs/Documentation_Officielle/` (outil de pilotage quotidien V2)'],
    ['Version', '2.0 (alignée Plateforme V2.0 · 12 659 Clés Pivots `PF-*` · 32 PDF réconciliés)'],
    ['Date', '29 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce document rassemble l’intégralité de la stratégie permettant de clore la **version 2** de RJS Forecast dans des conditions irréprochables et d’ouvrir la **version 3**. Il pose la frontière exacte entre ce qui doit être livré en fin de V2 (**Forge Forecast** validée en ayant généré **100 % de la structure de tous les outils d’exploitation**, plus les **premières versions basiques** de ces outils et de leurs interfaces) et l’ambition de la V3 (**amener tous les outils à la même maturité que la plateforme elle-même** et **coder le moteur d’exécution 2IAM**).',
  public: 'À Roosevelt JEAN-SIMON pour le pilotage quotidien des paliers V2.1 à V2.7, aux agents IA opérant sur le code et la documentation via les Clés Pivots `PF-*`, et aux architectes DSI évaluant la trajectoire technologique de RJS Forecast.',
  perimetre: [
    ['Thème 1 · `RJSF-ST-01`', 'Standardisation du nommage `Forecast → Objets → Contexte 1–2 lettres → Variables`, granularité saine et génération par mots-clés'],
    ['Thème 2 · `RJSF-ST-02`', 'Bascule incrémentale maîtrisée vers la V3 en **7 paliers (`2.1` à `2.7`)** découpés en sous-étapes `.1 / .2 / .3` (marge de sécurité `2.8`–`2.9`)'],
    ['Thème 3 · `RJSF-ST-03`', 'Rôle actif de **GIAM** (concepts nommés dans le code), pré-structuration **2IAM** (V2 → exécution V3) et **Table de Mapping `Clé Pivot PF-* ↔ ID 2IAM`**'],
    ['Réconciliation globale', 'Alignement permanent entre les 32+ PDF officiels, les 18 `.md` d’objets et le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`'],
  ],
  historique: [
    ['2.0', '29 décembre 2026', 'Création initiale du dossier chapeau de stratégie V2 → V3 à la racine de `Documentation_Officielle/`, accompagné des trois volumes thématiques `RJSF-ST-01`, `RJSF-ST-02` et `RJSF-ST-03`'],
  ],
  lies: [
    ['RJSF-ST-01', 'Standardisation du Nommage — Objets, Contextes 1–2 lettres & Granularité des Variables (racine)'],
    ['RJSF-ST-02', 'Bascule Incrémentale Maîtrisée — Paliers `2.1` à `2.7` vers la V3 (racine)'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping `PF-* ↔ 2IAM` (racine)'],
    ['RJSF-DA-00', 'Vision & Architecture d’Ensemble de la Plateforme Forecast Bi-Jambe (`02_Architecture/`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (18 onglets · PF-IF0-0001..PF-GOU-0343 · 12 659 clés)'],
  ],
  couverture: () => coverSt00(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Cap V2 → V3 et Architecture de la Stratégie',
      texte: 'Clarifier sans ambiguïté le périmètre de fin de V2, le critère de validation de Forge Forecast, la promesse de la V3 et la chaîne GIAM → 2IAM → Forge Forecast.',
      chapitres: ['01-cap-v2-vs-v3-et-validation-forge', '02-chaine-giam-2iam-forge-et-triptyque'],
    },
    {
      rang: 'II',
      titre: 'Synthèse des Trois Chantiers Stratégiques',
      texte: 'Articulation opérationnelle des trois volumes thématiques RJSF-ST-01, RJSF-ST-02 et RJSF-ST-03 et boussole de pilotage quotidien.',
      chapitres: ['03-synthese-trois-piliers-et-gouvernance'],
    },
  ],
};
