---
titre: Discipline Living Mirror, Double Évaluation et Promotion v1.0
chapeau: Comment GIAM Forecast empêche la dérive silencieuse dans le temps et arbitre toute évolution par l’Autorité du Réel.
---
## Les 4 contrôles du *Living Mirror* (`GIAM V6 · D.5`) dans un SI DSI

Une architecture peut respecter 100 % des règles verticales le jour 1 et diverger silencieusement six mois plus tard si deux briques partagent une copie plutôt qu’un lien vivant. `GIAM Forecast` impose les **4 contrôles de GIAM V6 (`D.5`)** :

| Contrôle `D.5` | Application concrète dans `GIAM Forecast` & RJS Forecast V2.0 |
| --- | --- |
| **1. Source** | Identifier la source autoritative unique (ex. `m_chub_bus`, `M_formules`, `SOCLE_N0_N2`, `suite-cadre`, `2IAM-01`) et sa version. |
| **2. Conformité verticale** | Vérifier que chaque descendant applique les invariants de sa strate (`api:check`, `controle:moteur`, `controle:procedures`, `controle:calculs-js`). |
| **3. Comportement horizontal** | Tester l’échange effectif entre objets pairs (`topologie-bi-chub.test.mjs`, `contrat-socle`, tests `M_app_groups`, porte active **`controle:moteur2iam`**). |
| **4. Évolution** | Appliquer une mutation légitime à la source (ex. modifier une formule partagée `envelopes.ceiling` ou un contrat CHUB) et vérifier que tous les descendants héritent sans rupture sémantique. |

:::detail Clés Pivots `PF-*` (section)
`M_formules` (`PF-J1M-0594` · `PF-J2M-0650`) ; `SOCLE_N0_N2` (`PF-J1S-0009` · `PF-J2S-0013`) ; `M_app_groups` (`PF-J1M-0575` · `PF-J2M-0632`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03d_J1_m_shell`.
:::

## Séparation stricte : Conformité CI vs Autorité du Réel (`GIAM V6 · G.1–G.3`)

GIAM V6 établit que **la réalité est l’arbitre final à la fois de l’objet et de la méthode**. En conséquence, `GIAM Forecast` interdit de confondre un voyant CI vert avec une preuve de valeur terrain :

| Matrice `GIAM V6 (G.1)` | Propriété réelle vérifiée | Propriété réelle en échec |
| --- | --- | --- |
| **Conformité `GIAM Forecast` présente** | Preuve compatible : confirmer la contribution effective de la loi (`G.3`). | Inspecter l’implémentation, les conditions d’exploitation **et** la formulation de la loi (manque-t-il une condition ?). |
| **Conformité `GIAM Forecast` absente** | **Contre-exemple potentiel** : examiner si un autre mécanisme produit l’effet et s’il faut restreindre la portée de la loi. | Diagnostiquer la cause réelle puis tester l’introduction contrôlée de la loi et vérifier si la propriété revient. |

## Grille de maturité et critères de promotion `v0.1` → `v1.0`

Ce document vit actuellement dans **`98_Travail/GIAM_Forecast/`** en version `v0.1`. Il sera promu en **`v1.0` officielle** dans **`01_Methodes_et_Technologies/1_GIAM_Forecast/`** dès que les 5 critères suivants seront réunis :

| # | Critère de promotion `v0.1 → v1.0` | État actuel (`v0.1`) |
| --- | --- | --- |
| **P1** | Validation de la Table des 12 Lois et du Dictionnaire de Nommage par l’auteur (`Roosevelt`). | En revue |
| **P2** | Alignement complet avec **RJS Forecast V2.0 Bi-CHUB** (`npm run check` `16` étapes + `controle:moteur2iam` + `topologie:verifier` + preuves PG 17 `/healthz 4/4`). | **Acquis** |
| **P3** | Mise en œuvre d’au moins **1 contrôle Living Mirror (`D.5`)** automatisé dans `Forge Forecast` (`RJSF-DEV-01`). | À bâtir (V2.1) |
| **P4** | Première épreuve de **validation indépendante (`G.5`)** : un opérateur ou une DSI applique `GIAM Forecast` sur un cas neuf sans assistance directe de l’auteur. | Ouvert |
| **P5** | Synchronisation complète des sources (`99_Sources/giam-fc-01/`) et 0 défaut géométrique PDF. | **Acquis** |

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `04b_J2_Apps_N3_Exp_Forge`.
:::
