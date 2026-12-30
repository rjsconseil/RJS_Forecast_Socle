---
titre: Avant de commencer
chapeau: Pourquoi Forge Forecast est le point d’aboutissement logique de la plateforme V2.0 et la clé du Creator Focus (GIAM V6).
---

À partir de la **V2.0**, l’architecture **Bi-CHUB 4/4** de **RJS Forecast** (`:3410` Jambe 1 active, `:3420` Jambe 2 Exploitation, `:3430` Pivot Autonome `2IAM` Option B hors-jambe, `:3440` Pivot Autonome Financement Option 3A détaché de la Jambe 2, **5 schémas PostgreSQL 17**) atteint un palier de maturité suffisant pour **geler son étalement fonctionnel**.

Pour préserver la maîtrise du produit sans imposer au créateur de tout retenir en mémoire (**Loi `L12` — *Creator Focus* de `GIAM Forecast`**), l’étape suivante consiste à doter la Jambe 2 d’**une unique application N3 d’aide au développement : `Forge Forecast`**.

- **Périmètre de cette `v0.1` (V1 livrée vs cible V2/V3)** : spécification Back-End (sous CHUB `#2`) de l’unique application N3 `forge` (`24` demandes `CHUB.DEV.*`) — distinguant clairement les **9 middlewares V1 déjà livrés et vérifiés sur PG 17** (**4 transverses** `ops-2iam`, `dev-introspection`, `dev-generateur`, `dev-val-coherence-ids` + **5 lignes N2** `dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`, ainsi que la **Console CHUB `/forge/chub`** livrée) de la **cible complète V2/V3** (**6 transverses** + **12 Fabriques N2** d’activité) et de l’intégration avec le **Pivot Autonome `2IAM` v2.0.0 (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`)**.
- **Horizon ultime** : parvenir, à maturité, à **reconstruire intégralement de A à Z une plateforme identique à RJS Forecast** uniquement depuis `Forge Forecast` (piloté par un humain ou par une IA via `2IAM Forecast`).

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-02 · RJSF-DE-03 · 2IAM-FC-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF1-0001..PF-IF1-0055` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2S-0001..PF-J2S-1093` (04d_J2_m_shell) ; `PF-J2M-0001..PF-J2M-1978` (04e_J2_Moteur2_Prg_Ops).
:::
