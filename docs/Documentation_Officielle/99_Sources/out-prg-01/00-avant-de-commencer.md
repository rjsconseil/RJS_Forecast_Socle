---
titre: Avant de commencer
chapeau: Comment lire cette fiche outil de la Famille 0 et comment elle s’articule avec les 9 fiches des Familles 1, 2 et 3.
---

La plateforme **RJS Forecast d’Exploitation (Jambe 2)** organise son outillage opérationnel en **quatre familles complémentaires** (`0_Pilotage_Programme`, `1_Maintenance`, `2_MCO`, `3_Supervision`), complétées à terme par les outils d’aide au développement (`Forge Forecast`).

Jusqu’ici, les 9 outils des Familles 1 à 3 disposaient chacun de leur fiche dédiée (`OUT-MNT-01..03`, `OUT-MCO-01..03`, `OUT-SUP-01..03`), tandis que l’outil maître de la **Famille 0 (`Pilotage Programme`)** n’était décrit que dans les dossiers d’architecture (`RJSF-DA-02` et `RJSF-DE-03`). La présente fiche **`OUT-PRG-01` v2.0** comble ce manque et rend le répertoire `03_Operationnel/2_Outils_Exploitation/` parfaitement symétrique.

| Famille | Dossier opérationnel | Outils couverts | Rôle |
| --- | --- | --- | --- |
| **0 · Pilotage Programme** | `0_Pilotage_Programme/` | **`OUT-PRG-01`** *(ce document)* | Poste de commandement maître, gouvernance, tickets, KB, pivot 360° et portail |
| **1 · Maintenance** | `1_Maintenance/` | `OUT-MNT-01..03` | Installation, YAML, catalogue/distribution N3 `.rjs-app.tgz`, administration PG/moteurs |
| **2 · MCO** | `2_MCO/` | `OUT-MCO-01..03` | Nuits vérifiées, sauvegardes 3-2-1, 12 runbooks incidents, ordonnanceur MCO |
| **3 · Supervision** | `3_Supervision/` | `OUT-SUP-01..03` | Métriques Prometheus, alertes SQL, 5 sondes SLO, baselines PG 17 et capacité T1–T4 |

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-02 · RJSF-DE-03** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF1-0001..PF-IF1-0051` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2M-0001..PF-J2M-1977` (04e_J2_Moteur2_Prg_Ops).
:::
