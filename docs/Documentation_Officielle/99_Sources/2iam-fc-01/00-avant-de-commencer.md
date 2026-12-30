---
titre: Avant de commencer
chapeau: Comment 2IAM Forecast spécialise la technologie agnostique 2IAM-01 v0.2 sur RJS Forecast V2.0 (Lots 1–7B & Option B :3430) avec 0 % d’écart sur le code et le moteur 2m_moteur/ v2.0.0.
---

Là où **`2IAM-01` v0.2** formalise le protocole pur **Interface IA Machine** (préfixe moteur **`2M_`**) de façon 100 % indépendante de toute stack, le présent document **`2IAM-FC-01` v0.2 (`2IAM Forecast`)** en établit **l’implémentation exacte, livrée et auditée sur RJS Forecast V2.0 (Lots 1 à 7B & Option B)**.

L’architecture livrée répond simultanément à **trois impératifs opérationnels acquis** :

1. **Prouver `2IAM` en conditions réelles sur `Forge Forecast` (Jambe 2) et `Mon projet de vie` BPM (Jambe 1 · Lot 7B)** : empreinte front **Anneau 1 pure** de **`174` attributs séquences sur `33` vues (`0` ID long)** (`69` séquences sur `6` vues Forge + `105` séquences sur `27` vues BPM re-scellées au Gel Jambe 1 `1 381/1 381`), **`209` IDs actifs** (`94` Forge `Σ = 4 465` + `115` BPM `Σ = 6 670`, `18` écrans, `43` contrats / `91` CHUB, `124` sections 3D) ;
2. **Garantir un positionnement strictement EN AMONT de `CHUB` via le Pivot Autonome hors-jambe `:3430`** (`Option B`, `rjs-moteur-autonome-v1`, `/api/moteurs/2iam`, servant **`8/13` demandes `CHUB.2IAM.*`** agnostiquement des Jambes 1 et 2, `/healthz 4/4` avec Financement `:3440` détaché de la Jambe 2) adossé au **SSOT unique PostgreSQL 17 `"2IAM"`** (`2m_moteur/` v2.0.0, `73` fichiers, `31` tables, `19` types neutres, `28` contrats actifs, `18` pistons SQL), sans aucune table `EXP_2iam_*`, sans doublon `"Operations"."2M_*"` et sans Bassine ni Catalogue de Modes stocké ;
3. **Industrialiser le pilotage multi-applications sans réécriture du socle** (`rjs-2iam.directive.ts`, `CHUB.2IAM.*`, `adaptateur-2iam.mjs`, `ops-2iam`, `pont-moteur-2iam.mjs`, `2m_moteur/`), en ne laissant à activer en production locale que la bascule permanente `protocole.iso_strict = true` sur `rjs_forecast` et la consolidation V3 de `EP_FID_*` / `EP_IAM_*`.

:::detail Ancrage granulaire des Clés Pivots `PF-*`
En application de la règle normative `2IAM` d’ancrage au paragraphe, chaque paragraphe de ce document porte directement ses Clés Pivots `PF-*` exactes issues du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`PF-IF1-*`, `PF-J2A-*`, `PF-J2N-*`, `PF-J2S-*`, `PF-J2M-*`, `PF-CHF-*`, `PF-J2I-*`, `PF-GOU-*`), en dépendance de **RJSF-DA-02** et **`2IAM-01` v0.2**.
:::
