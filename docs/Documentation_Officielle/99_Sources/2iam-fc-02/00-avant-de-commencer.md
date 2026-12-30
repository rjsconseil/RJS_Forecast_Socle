---
titre: Avant de commencer
chapeau: Ce registre relie la grammaire officielle 2IAM, les tables live EP_FID_* en PG 17, le pont SSOT "2IAM"."2M_seq_mapping" (seqCode 1..94, Σ(seq) = 4 465), le code en Anneau 1 pur et la certification VCI.
---

Le présent document **`2IAM-FC-02`** (`v0.2`, aligné `v2.0.0`) est le compagnon concret et certifié de **`2IAM-FC-01`** et **`RJSF-ST-03`**. Il documente de bout en bout le système d’identifiants 2IAM implémenté sur l’application pilote **`Forge Forecast V1`** (`N3FRG` et ses **5 Lignes N2** `FAP`, `FCH`, `FID`, `FLG`, `FMI` + **4 Transverses** `GEN`, `IAM`, `INT`, `VCI`) :

1. **Grammaire canonique `v1.0.0`** dédiée aux espaces **`N3`** et **`N2`** (extensible aux autres objets de la plateforme) ;
2. **Séquences gérées UNIQUEMENT sur le type d’objet (`N3` ou `N2`, sans aucun retour à 0 par trigramme)** dans deux tables PostgreSQL 17 dédiées (`"Operations"."EP_FID_seq_n3"` et `"Operations"."EP_FID_seq_n2"`), pilotées par les triggers `"TRIG_AFT_EP_FID_forger_id"` et `"TRIG_AFT_EP_FID_reinit_seq"` sur `"Operations"."EP_FID_ids"` (journalisation dans `"Operations"."EP_IAM_action_logs"`) ;
3. **Pont vers le SSOT unique `"2IAM"."2M_seq_mapping"`** (`2m_moteur/ v2.0.0`) : table d’indirection non recyclable `0..94` (sentinelle `0` = `SENTINELLE_0`, **`1..94`** actifs, **`Σ(seq) = 4 465`**), verrouillée dans `api/data/2iam/2iam-mapping.lock.json` et consommée par les vues Angular en **Anneau 1 pur** (`rjs2iam="<seqCode>"`) ;
4. **Ligne de Service #4 séparée (`dev-fab-maj-code-ids` / `N2FMI182END`)** permettant de réinitialiser les séquences par espace, de recalculer `"Operations"."EP_FID_ids"` et de réaligner atomiquement le code source ;
5. **Module N2 Transverse de validation de cohérence (`dev-val-coherence-ids` / `N2VCI342END`)** contrôlant la correspondance bi-directionnelle **Base (`EP_FID_*`) ↔ SSOT (`"2IAM"`) ↔ Code ↔ Pool JSON** (`0` manquant, `0` orphelin, `0` retour à 0 de séquence) ;
6. **Registre exhaustif des 94 identifiants présents dans le code** (**52 `N3`** `01..512`, **42 `N2`** `01..412`, **35 Front**, **59 Back**, **13 `END`**, **81 `AND`**), généré automatiquement depuis le pool JSON synchronisé (`synchroniseJson = 1`) et un scan live des 16 fichiers sources porteurs d’IDs, avec **en 1re colonne la valeur exacte de l’ID et en 2e colonne son `seqCode` (`1..94`)**.

Deux classeurs Excel complémentaires résident dans le même dossier (`98_Travail/2IAM/`) :
- `01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx` — Référentiel normatif des règles, séquenceur continu N3/N2, trigrammes et gouvernance N2 ;
- `02_CARTOGRAPHIE-IDS-2IAM-FORGE-FORECAST.xlsx` — Cartographie complète et filtrable des 94 IDs certifiés.

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-02 · RJSF-ST-03 · 2IAM-FC-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`) ; `PF-J2A-0001..PF-J2A-0907` (`04b_J2_Apps_N3_Exp_Forge`) ; `PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`) ; `PF-J2M-0001..PF-J2M-1999` (`04e_J2_Moteur2_Prg_Ops`).
:::
