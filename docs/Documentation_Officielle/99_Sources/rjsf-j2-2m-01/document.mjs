// RJSF-J2-2M-01 · Moteur 2IAM (2M_) — Architecture, 10 Organes & Pistons 2M_EXT_{0-9}_ / 2M_EXT_{A-Z}_ (v0.3).
// Calqué rigoureusement sur la structure des manuels RJSF-MR-01 (Moteur du site M_) et RJSF-MR-02 (Moteur de Financement F_).
import { moteurEclate } from '../schemas/couvertures.mjs';

const TONS = {
  bloc: ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe'],
  equipement: ['#67e8f9', '#0891b2', '#155e75', '#cffafe'],
  socle: ['#3b0764', '#2e1065', '#1e1b4b', '#6d28d9'],
  verre: '109,40,217',
};
const BASE = {
  bloc: ['2M1', '2M2', '2M3', '2M4', '2M5'],
  equipement: ['2M6', '2M7', '2M8', '2M9', '2M10'],
  enveloppe: '2m_shell',
  nomGeneral: 'GÉNÉRAL',
  prises: 8,
  tons: TONS,
};
const repere = (...avant) => () => moteurEclate({ ...BASE, clair: true, avant: avant.length ? avant : null });

export default {
  cle: 'rjsf-j2-2m-01',
  dossier: '04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M',
  fichier: 'RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Technologie 2IAM · Moteur v2.0.0',
  reference: 'RJSF-J2-2M-01',
  genre: 'Manuel d’Architecture Moteur — Moteur 2IAM (2M_)',
  titre: 'Moteur 2IAM (2M_)',
  tailleTitre: 42,
  sousTitre: 'Architecture du troisième moteur autonome de Forecast (v2.0.0, SSOT "2IAM") : deux couches, dix organes 2M1–2M10, 18 pistons SQL 2M_EXT_{0-9}_ et 8 familles JS 2M_EXT_{A-Z}_.',
  courant: 'Moteur 2IAM (2M_) · Architecture & Pistons (RJSF-J2-2M-01 v0.3)',
  version: '0.3',
  etat: 'aligné code livré v2.0.0 (2m_moteur/ · 73 fichiers · SSOT "2IAM" · 0 anomalie CI)',
  date: '30 décembre 2026',
  couleurs: { a: '#6d28d9', fonce: '#2e1065', fond: '#f5f3ff', trait: '#c4b5fd' },
  schemas: ['../rjsf-j2-2m-01/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-2M-01'],
    ['Titre', 'Moteur 2IAM (`2M_`) — Architecture, 10 Organes & Système de Pistons (`2M_EXT_{0-9}_` / `2M_EXT_{A-Z}_`)'],
    ['Position', 'Pilier 1 (`1_Technologie_2IAM/1_Architecture_Moteur_2M/`) du corpus officiel **Technologie 2IAM** (Jambe 2)'],
    ['Filiation directe', 'Troisième moteur autonome de RJS Forecast, conçu sur l’exact patron architectural de **`RJSF-MR-01` (`M_`)** et **`RJSF-MR-02` (`F_`)**'],
    ['Préfixes canoniques', '**`2M_*`** (noyau du Moteur `2IAM`) · **`2M_<TRIG>_*`** (tout module reposant sur `2M_`) · **`2M_EXT_{0-9}_`** & **`2M_EXT_{A-Z}_`** (pistons)'],
    ['Version & Empreinte', '**v0.3** — aligné 100 % sur `2m_moteur/` **`v2.0.0`** (`v2.0.0+8f16939ff3c5`, 73 fichiers, 0 dépendance externe)'],
    ['Date', '30 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce manuel établit l’architecture canonique du **Moteur `2IAM` (`2M_`)** en version livrée **`v2.0.0`** (`2m_moteur/`, empreinte `v2.0.0+8f16939ff3c5`), troisième moteur boîte noire extractible de RJS Forecast, calqué sur le **Moteur du site (`M_`)** et le **Moteur de Financement (`F_`)**. Conçu comme un **protocole pur** (sans logique métier, sans RBAC hôte, sans Bassine ni catalogue de Modes stocké), il outille les **deux versants indissociables de `2IAM`** : **(1) Versant 1 — Compréhension 3D (`2M8`)** (sections documentaires ancrées sur Clés Pivots `PF-*` et `ID 2IAM`, Plan du Site BFS avec prérequis `#2`, et Écrans Annotés JSON/MD/SVG) ; **(2) Versant 2 — Protocole Amont & Actionnement `O(1)` (`2M9`)** (captures amont passerelle, preuve `100 % ISO`, vue *hot path* `2M_EXT_4_surface_execution` en `1` requête indexée, parcours guidés à la volée et verrou `protocole.iso_strict`). Il détaille ses deux couches, ses deux parties étanches, ses **dix organes (`2M1–2M10`)**, ses **31 tables** dans le SSOT unique **`"2IAM"`**, ses **18 pistons SQL `2M_EXT_{0-9}_`** et ses **8 familles JS `2M_EXT_{A-Z}_`**.',
  public: 'À Roosevelt JEAN-SIMON, aux architectes moteurs, aux développeurs de Forge Forecast et de la Jambe 2, et à tout assistant IA appelé à exploiter `2m_shell` ou à bâtir un module `2M_<TRIG>_*` sur le Moteur `2IAM`.',
  perimetre: [
    ['Moteur boîte noire (`2m_moteur/`)', 'Paquet autonome **`@2iam/moteur`** (`_2M_ENGINE_VERSION = \'2.0.0\'`, empreinte `v2.0.0+8f16939ff3c5`, **73 fichiers moteur**, **0 dépendance externe** hors `node:*`, `controle:moteur2iam = 0` anomalie sur 1 332 fichiers hôte)'],
    ['Base PG 17 — SSOT unique `"2IAM"`', 'Schéma PostgreSQL 17 dédié **`"2IAM"`** (exact miroir de `"Financement"` ; `"Operations"."2M_*"` et `2iam-modele-moteur2.sql` définitivement retirés) portant **31 tables** : **19 tables noyau** (`2M1–2M5`, dont 5 `2M_res_*` 2-RTT) + **12 tables métier** (`2M6` : 7, `2M8` : 4, `2M9` : 1 ; `2M7` et `2M10` : 0), **19 types neutres** et **19 contrats de base `\'GLOBAL\' v0.1`**'],
    ['Pistons SQL `2M_EXT_{0-9}_`', '**18 pistons natifs** : **8 prises d’admission d’étage 0** (3 Partie I + 5 Partie II toutes alimentées nativement) + **10 pistons natifs étages 1 à 6** (DAG strict `j < k`, dont **5 lectures 2-RTT `onDemand`** et le *hot path* O(1) `2M_EXT_4_surface_execution` mesuré à `1,79 ms` médiane / `2,93 ms` P95 sur 40 écrans / 200 contrôles), étages 7 à 9 ouverts aux hôtes'],
    ['Pistons JS `2M_EXT_{A-Z}_`', 'Table fermée `_2M_LETTERS` à **8 familles sobres** : 5 socles `M_`/`F_` (`C`, `G`, `H`, `L`, `T`) + 3 spécialisées protocole (`P` Projection O(1), **`R` Réconciliation** — seules 3 intrusions Partie II, `E` Émetteur trace neutre). Retrait définitif hors protocole de la Bassine et du catalogue de Modes stocké.'],
  ],
  historique: [
    ['0.3', '30 décembre 2026', 'Refonte complète alignée **0 % d’écart** sur `2m_moteur/` **`v2.0.0`** (`v2.0.0+8f16939ff3c5`, Lots 1 à 4) : Partie II purifiée en **1 organe = 1 pilier pur** (`2M6` mapping, `2M7` reconciliation, `2M8` cartographie V1, `2M9` protocole V2, `2M10` coherence), SSOT unique **`"2IAM"`** (`31` tables ; retrait définitif de `"Operations"."2M_*"`), **18 pistons SQL** (`8` prises 0 + `10` étages `1..6` dont `surface_execution` O(1) & `couverture_iso`), `19` types & `19` contrats `GLOBAL v0.1`, réglages natifs `reconciliation.auto_allouer` & `protocole.iso_strict`, et retrait définitif hors protocole de la Bassine et de `2M_MOD_catalogue`'],
    ['0.2', '30 décembre 2026', 'Alignement intermédiaire sur le premier prototype boîte noire `@2iam/moteur` (Lots `L01–L12`), banc des 3 montages PG 17 et règle CI d’encapsulation `2m_shell`'],
    ['0.1', '29 décembre 2026', 'Création fondatrice et recalibrage architectural : protocole en 4 anneaux, `2m_moteur/` à côté de `f_moteur/`, schéma PG 17 dédié `"2IAM"` et positionnement `2IAM` en amont de `CHUB`'],
  ],
  lies: [
    ['RJSF-MR-01 / MR-02', 'Manuels officiels du Moteur du site (`M_`) et du Moteur de Financement (`F_`), modèles directs du Moteur `2M_`'],
    ['RJSF-J2-2M-02', 'Modèle de Données `2M_*` (SSOT `"2IAM"`), 19 Types, Contrats *de facto* & Codage par Exception (v0.3)'],
    ['RJSF-J2-2M-03', 'Protocole `2IAM` : Deux Versants, Parcours à la Volée & Preuve 100 % ISO (v0.3)'],
    ['RJSF-J2-2M-04', 'Intégration `2IAM Forecast` — Anneau 1 Angular, 13 Demandes `CHUB.2IAM.*`, Bi-CHUB & Forge (v0.3)'],
    ['RJSF-J2-EP-00 / EP-01', 'Suite d’Outils d’Exploitation Jambe 2 (Programme & Ticketing `PRG_*`/`EP_TCK_*` et Vue d’Ensemble `EP_<TRIG>_*`)'],
  ],
  couverture: () => moteurEclate({
    ...BASE,
    legendes: [
      { titre: 'Coquille 2m_shell', sous: 'porte fermée · 8 familles 2M_EXT_{A-Z}_' },
      { titre: 'Protocole Pur 2IAM', sous: '2M6 à 2M10 · 1 organe = 1 pilier (12 tables)' },
      { titre: 'Partie Générale', sous: '2M1 à 2M5 · parité M1–M5 / F1–F5 (19 tables)' },
      { titre: 'PostgreSQL 17', sous: 'SSOT unique "2IAM" · 31 tables · 18 pistons' },
    ],
  }),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Filiation M_ → F_ → 2M_ et Anatomie',
      texte: 'Pourquoi 2IAM est un troisième moteur autonome boîte noire sur le calque de M_ et F_, comment la purification v2.0.0 répartit ses deux couches et dix organes, et comment reconnaître toute pièce 2M_, 2M_<TRIG>_* ou 2M_EXT_*.',
      dessin: repere(),
      chapitres: ['01-pourquoi-un-troisieme-moteur', '02-deux-couches-deux-parties-dix-organes', '03-reconnaitre-une-piece-2m'],
    },
    {
      rang: 'II',
      titre: 'Les Dix Organes du Moteur 2M_',
      texte: 'L’examen exact de chaque organe dans son ordre topologique strict : le bloc général 100 % paritaire M1–M5 / F1–F5 (2M1 à 2M5), puis les cinq piliers purs du protocole 2IAM (2M6 Mapping, 2M7 Réconciliation, 2M8 Cartographie V1, 2M9 Protocole V2, 2M10 Cohérence).',
      dessin: repere('bloc', 'equipement'),
      chapitres: ['04-partie-generale-2m1-a-2m5', '05-partie-pilotage-ia-2m6-a-2m10'],
    },
    {
      rang: 'III',
      titre: 'Pistons 2M_EXT_{0-9}_ et {A-Z}_',
      texte: 'Le cœur mécanique qui rend le Moteur 2IAM universellement branchable : les 8 prises d’admission de l’étage 0, les 10 pistons natifs du DAG SQL (étages 1 à 6, dont 5 lectures 2-RTT et le hot path O(1) surface_execution), les étages 7 à 9 ouverts et les 8 familles fermées de pistons JavaScript.',
      dessin: repere('enveloppe'),
      chapitres: ['06-pistons-sql-dag-2m-ext-0-a-9', '07-pistons-lettre-2m-ext-a-z'],
    },
    {
      rang: 'IV',
      titre: 'Parcours, Contrôle Statique et SSOT',
      texte: 'Voir les dix organes et les pistons opérer ensemble sur cinq parcours complets (Versant 1, Versant 2, parcours à la volée, refus normatifs et réconciliation Shadow), verrouiller l’isolation par 2m_control.mjs et vérifier les preuves PG 17 livrées aux Lots 1 à 4.',
      dessin: repere(),
      chapitres: ['08-quatre-parcours-bout-en-bout', '09-controle-statique-extraction-et-bascule-v3'],
    },
    {
      titre: 'Annexe',
      annexes: true,
      texte: 'Table complète de correspondance architecturale entre le Moteur du site (M_), le Moteur de Financement (F_) et le Moteur 2IAM (2M_ v2.0.0), accompagnée des fichiers sources et contrôles vérifiés du dépôt.',
      chapitres: ['A-correspondances-m-f-2m'],
    },
  ],
};
