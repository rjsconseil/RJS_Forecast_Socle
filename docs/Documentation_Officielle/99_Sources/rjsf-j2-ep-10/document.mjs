// RJSF-J2-EP-10 · Fiche Outil d'Exploitation EP_FRG — Forge Forecast, Atelier de Construction N3 (v0.1, Jambe 2).
import { coverEpFrg } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-10',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-10_Outil-EP-FRG_Forge-Forecast-Atelier-Construction_v0.1',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Base v0.1 · Fiches Outils',
  reference: 'RJSF-J2-EP-10',
  genre: 'Fiche Outil d’Exploitation — Atelier Souverain Forge Forecast',
  titre: 'EP_FRG : Forge Forecast',
  tailleTitre: 34,
  sousTitre: 'Atelier /forge (porte V2 → V3) : bassin N2 ordonné, loi 1:1, Console CHUB 4 colonnes & cellules, cycle IDs 2IAM 0 → 1 et validation finale.',
  courant: 'Fiche Outil EP_FRG · Forge Forecast — Atelier de Construction (RJSF-J2-EP-10 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#6d28d9', fonce: '#2e1065', fond: '#f5f3ff', trait: '#c4b5fd' },
  schemas: ['../rjsf-j2-ep-10/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-10 (Application N3 : `forge` · ID 2IAM : `N3FRG252END` · Trigramme : `FRG`)'],
    ['Position stratégique', 'Atelier souverain de construction N3/N2 sur Jambe 2 — **point de contrôle ultime V2 → V3**'],
    ['Routes UI (5 écrans)', '`/forge`, `/forge/creer`, `/forge/manuel`, `/forge/chub`, `/forge/journal-2iam`'],
    ['Bassin N2 ordonné', '3 transverses communes (`dev-introspection`, `dev-generateur`, `dev-val-coherence-ids`) + `ops-2iam` + 5 lignes métier (`dev-fab-*`)'],
    ['Tables `"Operations"` & `"2IAM"`', '`EP_FID_ids` (`94`), `EP_FID_seq_n3`/`n2`, `EP_IAM_action_logs` + Pivot Autonome `2IAM` `:3430` (`"2IAM"`, `31` tables `2M_*`)'],
    ['Triggers & Fonctions SQL', '`TRIG_AFT_EP_FID_forger_id`, `TRIG_AFT_EP_FID_reinit_seq`, `FUNC_EP_FID_*`, `FUNC_EP_IAM_logs_*` (`forge-moteur2.sql`) + `2M_EXT_*` (`moteur-2iam.mjs`)'],
    ['Préfixes CHUB', '`CHUB.DEV.*` (24 demandes sur CHUB #2) + `CHUB.2IAM.*` (13 demandes, dont 8 routées vers `:3430`)'],
    ['Version', '0.1 — base de travail intermédiaire Jambe 2 · 29 décembre 2026'],
  ],
  objet: 'Cette dixième et ultime fiche documente **Forge Forecast (`EP_FRG`, `/forge`)**, l’atelier souverain de construction d’applications N3 et de modules N2 de la Jambe 2. Elle détaille son bassin N2 ordonné respectant la loi stricte **« 1 ligne de service = 1 N2 unique »**, sa **Console Paramètres & Multi-Instances CHUB** (`/forge/chub`, 4 colonnes Amont/Aval/Nom/Valeur, Dry-Run → Appliquer, cellules 1k/10k/100k), sa chaîne complète des identifiants `2IAM` (`EP_FID_ids`, séquences `EP_FID_seq_n3`/`n2`, synchro `0 → 1`, journal `EP_IAM_action_logs` avant bascule `2M_*` V3) et son critère de validation finale avant la V3.',
  public: 'À Roosevelt JEAN-SIMON, aux architectes plateforme, aux développeurs d’applications N3 et de lignes de service N2, et aux agents IA opérant dans l’écosystème 2IAM Forecast.',
  perimetre: [
    ['Bassin N2 & Lois R1/R2', '3 transverses communes (`INT`, `GEN`, `VCI`) + 5 lignes métier (`FAP`, `FLG`, `FID`, `FMI`, `FCH`), règle 1:1 stricte, budget perf et bouclier Gel Jambe 1'],
    ['Console CHUB (`/forge/chub`)', 'Table 4 colonnes `Amont | Aval | Nom | Valeur`, masquage secrets `***`, modes topologiques, cellules 1k/10k/100k, Dry-Run → écriture atomique'],
    ['Cycle 2IAM & Pivot `:3430`', '`EP_FID_ids` (`94`), `FORGE_SEQ` (`1..94`), `2iam-mapping.lock.json`, synchro `0 → 1`, `EP_IAM_action_logs` et Pivot Autonome `2IAM` `:3430` (`"2IAM"`, `31` tables `2M_*`)'],
    ['Validation Ultime V2 → V3', 'Preuve de complétude : Forge génère 100 % de la structure de tous les outils d’exploitation de la Jambe 2 avec 0 écart Living Mirror et 0 orphelin VCI'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Création de la fiche d’outil d’exploitation `RJSF-J2-EP-10` (Jambe 2 · v0.1), alignée sur `api/src/modules/forge/`, `dev-*`, `ops-2iam`, `forge-moteur2.sql`, `base-de-donnees/installation/moteur-2iam.mjs` et `2m_moteur/base-de-donnees/` (Pivot Autonome `2IAM` `:3430`)'],
  ],
  lies: [
    ['RJSF-J2-EP-00', 'Outil de Gestion du Programme (`PRG_*`) & Ticketing Unifié (`EP_TCK_*`) — Famille 0 (v0.1)'],
    ['RJSF-J2-EP-01', 'Architecture d’ensemble de la Suite d’Outils d’Exploitation Jambe 2 (`EP_<TRIG>_*`, v0.1)'],
    ['RJSF-J2-2M-01', 'Moteur Autonome `2IAM` (`2M_` v2.0.0 · `:3430`, schéma `"2IAM"`, `31` tables `2M_*`) — Architecture, 10 Organes & 18 Pistons'],
    ['RJSF-ST-01 / ST-02 / ST-03', 'Stratégie V2 → V3 : Nommage Objets & Variables, Paliers 2.1–2.7 et Mapping `PF-* ↔ 2IAM`'],
    ['RJSF-J2-EP-02..09', 'Les 8 autres fiches outils individuels d’exploitation dont la structure valide Forge avant bascule V3'],
  ],
  couverture: () => coverEpFrg(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Bassin N2 et Console CHUB',
      texte: 'Comment Forge Forecast applique à elle-même l’architecture exemplaire N3 ↔ 5 lignes de service N2 ↔ transverses communes, puis expose la Console Paramètres & Multi-Instances CHUB.',
      chapitres: ['01-architecture-bassin-n2-et-regle-unicite', '02-console-parametres-et-multi-instances-chub'],
    },
    {
      rang: 'II',
      titre: 'IDs 2IAM et validation V3',
      texte: 'Comment les triggers PostgreSQL 17 forgent les IDs continus N3/N2, synchronisent le pool JSON RAM et tracent chaque action avant la bascule V3 sur le Moteur 2IAM et la preuve de génération intégrale.',
      chapitres: ['03-cycle-ids-2iam-base-json-et-journal-v2-v3', '04-contrats-chub-et-validation-ultime-v2-v3'],
    },
  ],
};
