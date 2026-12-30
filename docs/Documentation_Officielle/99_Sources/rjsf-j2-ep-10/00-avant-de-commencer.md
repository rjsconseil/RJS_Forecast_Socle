---
titre: Avant de commencer
chapeau: Pourquoi Forge Forecast (/forge) est le point de contrôle ultime entre la Jambe 2 V2 et l’industrialisation V3 de la plateforme.
---

**Forge Forecast** (application N3 **`forge`**, route `/forge`, identifiant 2IAM **`N3FRG252END`**, trigramme **`FRG`**) clôt la série des fiches d’outils d’exploitation (`RJSF-J2-EP-00`, architecture d’ensemble `EP-01`, et les 9 fiches individuelles `EP-02..10`) sur la Jambe 2.

Contrairement aux outils d’exploitation quotidienne (`EP_PRG`, `EP_TCK`, `EP_MCO`, `EP_INS`, `EP_DST`, `EP_INC`, `EP_SUP`, `EP_PRF`, `EP_OUT`/`EP_NTF`), **Forge Forecast** est l’**atelier souverain de construction logicielle** de la plateforme : c’est lui qui conçoit, génère, valide et réaligne les enveloppes d’applications N3, leurs lignes de service N2, leurs paramètres CHUB et leurs identifiants `2IAM`.

Elle incarne à ce titre le **point de contrôle ultime du passage V2 → V3** : aucune bascule définitive en V3 n’est ouverte tant que Forge n’a pas prouvé sa capacité à générer et contrôler **100 % de la structure de l’ensemble des outils d’exploitation de la Jambe 2**.

| Attribut | Valeur de référence (`v0.1` · code live) |
| --- | --- |
| **Application N3 & Route** | `forge` (`N3FRG252END`) · `/forge` (5 écrans Angular Cadre 1) |
| **Bassin N2 Forge** | 3 transverses communes (`INT`, `GEN`, `VCI`) + `ops-2iam` (`IAM`) + 5 lignes métier (`FAP`, `FLG`, `FID`, `FMI`, `FCH`) |
| **Tables V2 `"Operations"`** | `EP_FID_ids` (`i2i`), `EP_FID_seq_n3`, `EP_FID_seq_n2`, `EP_IAM_action_logs` (`i2l`) |
| **Moteur `2IAM` live** | Pivot Autonome `2IAM` v2.0.0 hors-jambe (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`) — `base-de-donnees/installation/moteur-2iam.mjs` + `2m_moteur/base-de-donnees/` |
| **Demandes CHUB** | `24` demandes `CHUB.DEV.*` (CHUB `#2`) + `13` demandes `CHUB.2IAM.*` (dont `8` routées vers le Pivot Autonome `:3430`) |

:::retenir Auto-exemplarité architecturale
Forge Forecast applique à son propre code 100 % des lois qu’elle impose aux autres applications : loi R1 (`1 ligne = 1 N2 unique`), loi R2 (`0 appel direct N3 → transverse`), zéro calcul métier en JS, traçabilité 2IAM intégrale et interdiction absolue d’écrire dans le périmètre scellé de la Jambe 1.
:::
