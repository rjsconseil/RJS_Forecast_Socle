// RJSF-J2-EP-01 · Suite d'Outils d'Exploitation — Architecture d'Ensemble sur Jambe 2 (v0.1).
import { coverJ2Ep01 } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-01',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/1_Vue_Ensemble_Suite',
  fichier: 'RJSF-J2-EP-01_Suite-Outils-Exploitation_Architecture-Ensemble_v0.1',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Base v0.1 · Suite d’Outils',
  reference: 'RJSF-J2-EP-01',
  genre: 'Dossier d’Architecture d’Ensemble — Suite d’Outils d’Exploitation',
  titre: 'Suite Outils d’Exploitation',
  tailleTitre: 34,
  sousTitre: 'Document unique de référence de l’ensemble de la Suite sur Jambe 2 : topologie Bi-CHUB 4/4, standard `EP_<TRIG>_*` (12 trigrammes, 37 tables `"Operations"` + schéma `"2IAM"`), découpage 1 N3 par outil et matrice des flux.',
  courant: 'Suite d’Outils d’Exploitation · Architecture d’Ensemble (RJSF-J2-EP-01 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2 · 04_Forecast_Exploitation_v0.1)',
  date: '29 décembre 2026',
  couleurs: { a: '#0f766e', fonce: '#134e4a', fond: '#f0fdfa', trait: '#99f6e4' },
  schemas: ['../rjsf-j2-ep-01/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-01 (Document chapeau d’architecture d’ensemble de la Suite d’Outils d’Exploitation)'],
    ['Position', 'Pilier 2 (`1_Vue_Ensemble_Suite/`) · base intermédiaire **v0.1** Jambe 2 (`04_Forecast_Exploitation_v0.1/`)'],
    ['Standard unifié', 'SQL : `EP_<TRIG>_*`, `EP_res_*`, `FUNC_EP_*` · JS : `ep_<trig>_*`, `ep<Trig>*` (hors `PRG_*` et `2M_*`)'],
    ['Périmètre BDD', '**12 trigrammes N3**, **37 tables** `"Operations"` (`35` OM + `2` seq., `0` table `2M_*`), **12 `EP_res_*`**, **12 `ep<Trig>*`** + schéma dédié `"2IAM"` (`31` tables `2M_*`, `:3430`)'],
    ['Topologie N3 / N2', 'Cible **1 N3 par outil** regroupé par famille · **1 Ligne de Service = 1 N2** · **1 seul `*-sync` par famille**'],
    ['Fiches pilotées', 'Complète **`RJSF-J2-EP-00`** et renvoie vers les **9 fiches individuelles `RJSF-J2-EP-02` à `EP-10`**'],
    ['Version & Date', 'Version `0.1` · 29 décembre 2026 · Responsable : Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce dossier constitue le **document unique de référence couvrant l’ensemble de la Suite d’Outils d’Exploitation sur la Jambe 2**. Il présente l’architecture **Bi-CHUB 4/4** (`:3410/:3420/:3430/:3440`, 5 schémas PG 17, détachement Option 3A de Financement `:3440` vis-à-vis de la Jambe 2), formalise le **standard de nommage unifié `EP_<TRIGRAMME>_*` / `ep_<trig>_*`** (12 trigrammes, 37 tables `"Operations"`, 12 tables résultats `EP_res_<TRIG>_*`, 12 lectures `ep<Trig>*`), fixe le **découpage cible 1 N3 par outil regroupé par famille**, édicte les règles structurelles N2 (`1 Ligne de Service = 1 N2` et `1 seul *-sync par famille`), cartographie la **matrice complète des flux inter-outils** et indexe les **9 fiches individuelles `RJSF-J2-EP-02` à `RJSF-J2-EP-10`**.',
  public: 'À Roosevelt JEAN-SIMON, aux architectes plateforme, aux équipes DevOps/MCO/SRE, aux développeurs de Forge Forecast et aux agents IA (`2IAM`) qui conçoivent, génèrent, supervisent ou font évoluer les outils d’exploitation de la Jambe 2.',
  perimetre: [
    ['Topologie Bi-CHUB 4/4', 'Même `M_`/`m_shell`, `8` modules N0–N2 filtrés sur J2 (`filtrerModulesJambe2`), Financement `:3440` détaché (Option 3A), Pivot Autonome `2IAM` `:3430` (`"2IAM"`, `31` tables `2M_*`)'],
    ['Standard `EP_<TRIG>_*`', 'Table normative des 12 trigrammes (`EXP`, `INS`, `DST`, `MCO`, `INC`, `SUP`, `PRF`, `TCK`, `OUT`, `NTF`, plus transitoires V2 `FID` & `IAM`), 37 tables `"Operations"`, 12 `EP_res_*` et 12 lectures `ep<Trig>*`'],
    ['Découpage Familles & N2', '1 N3 par outil (Familles 0, 1, 2, 3, Transverse, Atelier Forge + `2IAM`), règle `1 Ligne = 1 N2`, gabarit `*-sync` unique par famille vers `EP_OUT_tool_states`'],
    ['Flux & 9 Fiches `EP-02..10`', 'Matrice des 5 boucles inter-outils (Programme, Familles, Inter-familles, Ticketing `EP_TCK_*`, KB `PRG_kb_*`, `2IAM`) et table de renvoi exhaustive vers `RJSF-J2-EP-02` à `EP-10`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Création du document maître d’architecture d’ensemble `RJSF-J2-EP-01` v0.1 dans `04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/1_Vue_Ensemble_Suite/`, consolidant le standard `EP_<TRIG>_*` appliqué sur PostgreSQL 17 le 29 décembre 2026'],
  ],
  lies: [
    ['RJSF-J2-EP-00', 'Outil de Gestion du Programme (`PRG_*`) & Ticketing Unifié (`EP_TCK_*`) — Famille 0 (v0.1)'],
    ['RJSF-J2-EP-02..10', 'Les 9 fiches individuelles exactes : `EP-02` `EP_EXP`, `EP-03` `EP_INS`, `EP-04` `EP_DST`, `EP-05` `EP_MCO`, `EP-06` `EP_INC`, `EP-07` `EP_SUP`, `EP-08` `EP_PRF`, `EP-09` `EP_OUT`/`EP_NTF`, `EP-10` `EP_FRG` (Forge)'],
    ['RJSF-J2-2M-01..04', 'Dossier de la Technologie `2IAM` et du Moteur autonome `2M_` (`2M_*`, `2M_<TRIG>_*`, `2M_EXT_*`)'],
    ['RJSF-ST-00..03', 'Stratégie V2 → V3 (standardisation du nommage, 7 paliers, Forge Forecast et mapping `PF-* ↔ 2IAM`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (18 onglets · 12 683 clés pivots · 0 orphelin)'],
  ],
  couverture: () => coverJ2Ep01(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Topologie Bi-CHUB 4/4 et Standard Unifié EP_‹TRIGRAMME›_*',
      texte: 'Comment la Jambe 2 partage le même socle `M_`/`m_shell` que la Jambe 1 (avec Financement `:3440` détaché Option 3A et Pivot `2IAM` `:3430` hors-jambe), et comment le standard `EP_<TRIG>_*` unifie les 12 trigrammes et 37 tables `"Operations"`.',
      chapitres: ['01-symetrie-bi-jambe-et-identite-jambe2', '02-standard-nommage-ep-trigrammes-et-42-tables'],
    },
    {
      rang: 'II',
      titre: 'Découpage 1 N3 par Outil, Familles et Discipline N2',
      texte: 'Comment la Suite s’organise en applications N3 autonomes regroupées par famille, alimentées selon deux règles d’or intangibles : 1 Ligne de Service = 1 N2, et 1 seul N2 transverse `*-sync` par famille.',
      chapitres: ['03-decoupage-1-n3-par-outil-et-familles', '04-regles-n2-lignes-service-et-sync-famille'],
    },
    {
      rang: 'III',
      titre: 'Matrice des Flux Inter-Outils et Renvoi aux 9 Fiches',
      texte: 'Les cinq grandes boucles de circulation de l’information entre Programme, Familles, Ticketing, Base de Connaissance et 2IAM, suivies de la table officielle de renvoi vers RJSF-J2-EP-02 à EP-10 et des Clés Pivots `PF-*`.',
      chapitres: ['05-matrice-flux-inter-outils-et-boucles-360', '06-renvoi-9-fiches-individuelles-et-pivots-pf'],
    },
  ],
};
