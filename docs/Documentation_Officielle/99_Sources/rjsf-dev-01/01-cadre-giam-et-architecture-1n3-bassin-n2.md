---
titre: Cadre GIAM Forecast et architecture 1 N3 + Bassin N2
chapeau: Comment Forge Forecast vit sur la Jambe 2 avec une seule application N3 et un bassin N2 strictement conforme à P1, P2 et P6.
image: De CHUB #2 et l’unique application N3 forge jusqu’aux 12 Fabriques N2 et aux 6 middlewares transverses du bassin.
---
## Définition du Cadre (*Frame* GIAM V6 · `E.2`) de `Forge Forecast`

| Dimension du *Frame* GIAM V6 | Spécification pour `Forge Forecast` |
| --- | --- |
| **Nature & finalité** | Usine interne de conception, génération, paramétrage, certification et reconstruction des briques de RJS Forecast, livrée d’usine avec la plateforme sur la **Jambe 2**. |
| **Frontière & ancrage** | Réside sur **Jambe 2 (`CHUB #2`, `:3420`, `"Program"` + `"Operations"` `37` tables)** ; jamais installée dans la Jambe 1 (`:3410`, `"public"`). Cohabite en **Bi-CHUB 4/4** (**5 schémas PG 17**) avec deux Pivots Autonomes hors-jambe : **`2IAM` (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`)** et **Financement (`:3440`, schéma `"Financement"`, Option 3A détaché de la Jambe 2 via `MODULES_EXCLUS_JAMBE2_FINANCEMENT`)**. |
| **Invariants hérités** | Les **12 Lois de `GIAM Forecast`** (`GIAM-FC-01`), les **4 contrôles Living Mirror (`D.5`)**, le verrou optionnel/rescellable de gel Jambe 1 (`1 381` fichiers SHA-256), `0` calcul métier JS et le protocole Pur **`2IAM` v2.0**. |
| **Critères du réel** | Temps de création d’un N2/N3 conforme CI, zéro contrefaçon latérale, capacité d’une IA à piloter l’usine via `2IAM` puis à enrichir le code généré, preuve de reconstruction intégrale *Bootstrap*. |
| **Décisions laissées ouvertes** | Choix des activités activées par une DSI, personnalisation du code métier après génération, création de Modes `2IAM` internes à chaque équipe. |

:::detail Clés Pivots `PF-*` (section)
`PF-J2I-0001..PF-J2I-0003` (04a_J2_CHUB_Instance_SSO) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-GOU-0001..PF-GOU-0358` (05_Gouvernance_CI_Liv) — Onglet(s) : `04a_J2_CHUB_Instance_SSO`, `04b_J2_Apps_N3_Exp_Forge`, `05_Gouvernance_CI_Liv`.
:::

## Architecture en deux sous-strates N2 sous une unique application N3

Pour garantir **zéro dispersion côté utilisateur** et **zéro violation de `P1`/`P6` côté serveur**, `Forge Forecast` adopte une topologie en entonnoir à **trois étages sous CHUB #2** :

1. **Étage N3 — Une seule application (`forge`, préfixe `CHUB.DEV.*`, `24` demandes livrées)** : elle présente une activité par grande opération de construction ou de paramétrage (`5` écrans Angular livrés dont `/forge/chub`), route chaque demande vers sa ligne N2 et n’embarque aucune logique métier lourde.
2. **Rangée supérieure N2 — Lignes / Fabriques N2 d’Activité (`role: 'metier'`, `0` dépendance latérale `P6`)** :
   - **Livrées V1 (`5` lignes opérationnelles)** : `dev-fab-applications` (`FAP`), `dev-fab-lignes-n2` (`FLG`), `dev-fab-2iam-ids` (`FID`), `dev-fab-maj-code-ids` (`FMI`) et `dev-fab-chub` (`FCH`).
   - **Feuille de route cible V2/V3 (`12` Fabriques `F1..F12`)** : extension vers `dev-fab-schema-sql`, `dev-fab-topologie`, `dev-fab-moteur-site`, `dev-fab-moteur-finance`, `dev-fab-coquille-ui`, `dev-fab-bootstrap`, etc. *(voir Chapitre 3)*.
3. **Rangée inférieure N2 — Middlewares Transverses du Bassin (`role: 'transverse'`)** :
   - **Livrés V1 (`4` transverses opérationnels)** : `ops-2iam` (pont vers le Pivot Autonome `:3430`), `dev-introspection`, `dev-generateur` et `dev-val-coherence-ids`.
   - **Feuille de route cible V2/V3 (`+3` transverses)** : `dev-modele` (Blueprints), `dev-certification` (CI orchestrée) et `dev-sync` (remontée Pivot `EP_OUT_tool_states`).

{{figure: architectureForgeBassin | Architecture complète sous CHUB de Forge Forecast :: Une unique application N3 route chaque activité vers l’une des 12 Fabriques N2, qui délèguent toutes leurs primitives communes aux 6 middlewares transverses du bassin.}}

:::detail Clés Pivots `PF-*` (section)
`forge` (`PF-J2A-0028`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::
