// RJSF-ST-02 · Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 (racine Documentation_Officielle).
import { coverSt02 } from './schemas.mjs';

export default {
  cle: 'rjsf-st-02',
  dossier: '',
  fichier: 'RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3',
  serie: 'RJS Forecast · Stratégie V2 → V3 · Thème 2',
  reference: 'RJSF-ST-02',
  genre: 'Plan de Bascule Incrémentale — Paliers 2.1 à 2.7 vers V3',
  titre: 'Bascule V2 vers V3',
  tailleTitre: 42,
  sousTitre: 'Plan maîtrisé en 7 paliers (2.1 à 2.7, réserve 2.8–2.9) × 3 sous-étapes (.1 / .2 / .3) pour valider Forge Forecast en générant 100 % des outils V1 basiques avant d’ouvrir la V3.',
  courant: 'Stratégie V2 → V3 · Bascule par Paliers (RJSF-ST-02)',
  version: '2.1',
  etat: 'document de travail quotidien (racine Documentation_Officielle · aligné v2.0.0)',
  date: '30 décembre 2026',
  couleurs: { a: '#065f46', fonce: '#022c22', fond: '#ecfdf5', trait: '#6ee7b7' },
  schemas: ['../rjsf-st-02/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-ST-02'],
    ['Titre', 'Bascule Incrémentale Maîtrisée — Paliers `2.1` à `2.7` vers la V3'],
    ['Position', 'Thème 2 de la stratégie V2 → V3 (`RJSF-ST-00`), placé à la racine de `docs/Documentation_Officielle/`'],
    ['Architecture de paliers', '**7 paliers proposés (`2.1` à `2.7`)** × **3 sous-étapes (`.1`, `.2`, `.3`)** = 21 états intermédiaires atomiques (`2.8`–`2.9` en réserve)'],
    ['Version', '2.1'],
    ['Date', '30 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce document définit la **trajectoire incrémentale complète** pour passer de la V2.0 actuelle à l’ouverture officielle de la V3 **sans jamais prendre le risque de fragiliser le code en modifiant trop d’endroits simultanément**. Il propose un découpage optimal en **7 paliers (`2.1` à `2.7`)** — en dessous du plafond de 9 étapes — qui met d’abord **Forge Forecast** en état de marche, prouve la Forge en lui faisant coder **100 % de la structure de tous les outils d’exploitation** en **V1 basique** (fonctionnalités essentielles et interfaces V1 basiques), puis ouvre la **V3** dédiée à la pleine maturité des outils et à la généralisation du moteur `2IAM` v2.0.0 (déjà livré sur `:3430`).',
  public: 'À Roosevelt JEAN-SIMON pour piloter et arbitrer l’avancement sous-palier par sous-palier, ainsi qu’aux agents IA exécutant chaque lot atomique sans dérive.',
  perimetre: [
    ['Mécanique `.1 / .2 / .3`', 'Découpage répliqué de chaque palier en 3 états intermédiaires nommés, testables et réversibles'],
    ['Paliers `2.1` & `2.2`', 'Arbitrage des normes (`RJSF-ST-01`), SSOT `"2IAM"` (`31` tables, `209` IDs sur `2` projets : Forge `94` + BPM `115`), Pivot `rjs-moteur-autonome-v1` (`:3430`/`:3440`) et finalisation V1 de **Forge Forecast**'],
    ['Paliers `2.3` à `2.6`', 'Bootstrap à **100 % par la Forge** des 4 familles (`programme`, Maintenance, MCO, Supervision) en **V1 basiques** (back + interfaces)'],
    ['Palier `2.7` & Cap V3', 'Harmonisation rétroactive, synchronisation 3-voies, porte de validation V2 finale et ouverture de la V3 (maturité + généralisation 2IAM)'],
  ],
  historique: [
    ['2.0', '29 décembre 2026', 'Création initiale du plan de bascule incrémentale en 7 paliers (`2.1` à `2.7`, réserve `2.8`–`2.9`) à la racine de `Documentation_Officielle/`'],
    ['2.1', '30 décembre 2026', 'Alignement `v2.0.0` live : SSOT `"2IAM"` (`31` tables, `18` pistons, `209` IDs actifs sur `2` projets : Forge `94` `Σ = 4 465` + BPM `115` `Σ = 6 670`, `0` doublon `"Operations"`), table `2M_pivots_registre`, et Pivot Autonome `rjs-moteur-autonome-v1` (`2IAM :3430` + Financement `:3440` Option 3A détaché J2, `/healthz 4/4`)'],
  ],
  lies: [
    ['RJSF-ST-00', 'Stratégie V2 vers V3 — Vue d’Ensemble (document chapeau, racine)'],
    ['RJSF-ST-01', 'Standardisation du Nommage — Objets, Contextes 1–2 lettres & Variables (racine)'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration 2IAM & SSOT `"2IAM"` `v2.0.0` (racine)'],
    ['RJSF-DA-02', 'Dossier d’Architecture — Plateforme Forecast d’Exploitation (`02_Architecture/3_Plateforme_Forecast_Exploitation/`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (paliers reliés aux 18 onglets)'],
  ],
  couverture: () => coverSt02(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Principes et mécanique des paliers',
      texte: 'Pourquoi 7 paliers optimisés (sur 9 maximum) et pourquoi chaque palier se décompose systématiquement en trois états intermédiaires nommés .1, .2 et .3.',
      chapitres: ['01-principes-bascule-et-mecanique-3-etapes'],
    },
    {
      rang: 'II',
      titre: 'Paliers 2.1 à 2.7 et ouverture V3',
      texte: 'Détail opérationnel des 7 paliers, de leurs 21 sous-étapes, des critères de validation de Forge Forecast et de la porte d’entrée en V3.',
      chapitres: ['02-paliers-2-1-a-2-3-normes-forge-et-programme', '03-paliers-2-4-a-2-7-bootstrap-outils-et-porte-v3'],
    },
  ],
};
