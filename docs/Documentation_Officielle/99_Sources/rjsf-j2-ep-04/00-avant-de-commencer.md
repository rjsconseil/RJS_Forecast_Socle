---
titre: Avant de commencer
chapeau: Comment l’outil EP-DST gouverne la distribution d’applications N3 sans collision de schéma ni suppression destructrice en cascade, et comment parcourir cette fiche.
---
## Ce que couvre la fiche `RJSF-J2-EP-04`

Sur la Plateforme RJS Forecast, les applications métier et opérationnelles de niveau **N3** (`mon-projet-de-vie`, `famille`, `financer`, `programme`, `exp` et futures apps construites par Forge) doivent pouvoir être empaquetées, contrôlées, installées sur plusieurs instances et retirées sans jamais corrompre une autre application ni un moteur partagé. C’est la responsabilité de l’outil **EP-DST** (`api/src/modules/exp/distrib/index.mjs`, brique `EXP-P3` / Lot D).

Cette fiche détaille l’implémentation exacte en quatre chapitres :

1. **Mission, ancrage et standard `.rjs-app.tgz`** : format de manifeste `rjs-forecast-app-package/1.0`, empreinte SHA-256 et catalogue initial des cinq applications N3 du socle (`1.3.0`).
2. **Modèle de données `EP_DST_*` et objets JS `ep_dst_*`** : les quatre tables `"Operations"` (`edp`, `edr`, `edi`, `edc`), leurs constantes de statuts et le service `ep_dst_creerServiceDistrib`.
3. **Contrats CHUB, calculs SQL et interface MPV** : les huit demandes `CHUB.EXP.DISTRIB.*`, les procédures PostgreSQL 17 `FUNC_EP_DST_compatibilite` et `FUNC_EP_DST_matrice_flotte`, la désinstallation symétrique en 2 temps (`SQLSTATE 2BP01`) et la vue `/exploitation/catalogue-n3`.
4. **Flux inter-outils, pivot `EP_OUT_tool_states`, `2IAM` et clés `PF-*`** : lien avec `EP-EXP`, remontée `mnt-sync` (`OUT-MNT-02`), pré-structuration `2IAM` et inventaire complet des clés pivots `PF-*`.

:::retenir Garde-fous non négociables de EP-DST
- **Zéro calcul de compatibilité en JavaScript** : 100 % des collisions (`sqlPrefix`, `chubPrefix`, `basePath`) et des prérequis N2/socle sont vérifiés en PostgreSQL 17 par `FUNC_EP_DST_compatibilite`.
- **Interface standard protégée** : `mon-projet-de-vie` ne peut jamais être désinstallée (`FORBIDDEN_BY_RULE`).
- **Zéro `DROP ... CASCADE`** : la purge des données du Temps 2 exécute exclusivement `DROP TABLE "<schema>"."<table>" RESTRICT`, laissant PostgreSQL lever `SQLSTATE 2BP01` au moindre objet étranger dépendant.
:::
