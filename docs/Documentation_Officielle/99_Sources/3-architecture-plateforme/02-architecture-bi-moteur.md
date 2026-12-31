---
titre: Architecture bi-moteur hermétique
chapeau: Pourquoi Forecast s'appuie sur deux moteurs autonomes et strictement séparés — le Moteur du site M_ et le Moteur de Financement F_ — et comment ils cohabitent sans jamais se mêler.
pieces: `M_`, `M_EXT_`, `F_`, `F_EXT_`, `m_shell`
---
## Deux moteurs, deux vocations complémentaires

RJS Forecast distingue nettement ce qui relève de la **mécanique générale d'une plateforme transactionnelle prévisionnelle** (`M_`, décrit en détail dans {{MR-01 § 3}}) et ce qui relève de la **mécanique spécialisée du financement par enveloppes** (`F_`, décrit dans {{MR-02 § 3}}).

| Axe de comparaison | Moteur du site (`M_`) | Moteur de Financement (`F_`) |
|---|---|---|
| Préfixes exclusifs | `M_` (SQL) / `m_` (JS) / `M_EXT_` | `F_` (SQL) / `f_` (JS) / `F_EXT_` |
| Emplacement disque | `m_moteur/base-de-donnees/`, `m_moteur/api/`, `m_moteur/shared/` | `f_moteur/` (dossier autonome complet) |
| Schéma PostgreSQL | `public` *(ou `chub_<id>` par CHUB parallèle)* | `"Financement"` *(ou `"Financement_<schema>"`, copie dédiée par CHUB)* |
| Découpage interne | `M1`–`M5` Général + `M6`–`M9` Forecast | `F1`–`F5` Général + `F6`–`F10` Forecast (enveloppes) |
| Branchement Forecast | Porte directement les modules `N0`–`N3` via `m_shell` | Relayé par un unique module N2 mince (`financement`) |
| Note d'autonomie boîte noire | `9,8 / 10` ({{MR-01 § 26}}) | `9,8 / 10` ({{MR-02 § 26}}) |

{{figure: bi-moteur-hermetique | Séparation hermétique entre le Moteur du site M_ et le Moteur de Financement F_. :: Aucun import croisé et aucun code mutualisé : chaque moteur sort d'un bloc sur une base PostgreSQL vierge.}}

:::detail Clés Pivots `PF-*` (section)
`financement` (`PF-J1N-0337`) — Onglet(s) : `03c_J1_Socle_N0_N2`.
:::

## Règle de zéro mutualisation

Il serait tentant de factoriser les utilitaires communs (cache, journal, reçus d'idempotence, résolution de formules) entre `M_` et `F_`. Forecast **interdit explicitement** cette mutualisation : une dépendance partagée empêcherait d'extraire `F_` dans une autre solution sans emporter une partie de `M_`. La duplication maîtrisée de ces briques d'infrastructure est un choix assumé au service de la portabilité.

## Bascule réelle des enveloppes Forecast sur le schéma Financement (Option 3A & Multi-CHUB)

Depuis le Lot 1 et son durcissement **Option 3A** (hermétisme SQL 100 % sans aucune vue cross-schéma, service HTTP autonome hors-jambe `:3440`, détachement complet de la Jambe 2), **100 % des calculs d'enveloppes** de Forecast (plafond, parts, engagé, réglé, disponible, reste, réservé, dépassements en attente/approuvés/facturés, retours, statut) s'exécutent dans le schéma hermétique `"Financement"` (`12` pistons, `6` tables de résultats `F_res_*`). L'ancien fichier SQL `10-financement-fn.sql` ne conserve que des passe-plats minces sans calcul, et le banc CI `api/test/f-equivalence-croisee.test.mjs` prouve l'égalité au centime près des **14 indicateurs** contre un moteur `F_` autonome.

En architecture **Multi-CHUB** (`docs/socle/MULTI-CHUB.md`, PR `#360`), **chaque CHUB parallèle déclaré dans `chubs[]` reçoit sa propre copie hermétique du Moteur de Financement** (`"Financement_<schema>"`, installée par `npm run base:installer:chub`) et peut exposer son propre service autonome `CHUB.MOTEUR_FINANCEMENT.*` via `financing.servicePort` — sans jamais partager ni emprunter le moteur Financement d'un autre CHUB.

:::retenir
La règle de préfixe (`^[Mm]_` pour `M_`, `^[Ff]_` pour `F_`) est vérifiée en CI sur 2 600+ fichiers (`npm run controle:moteur -- --verifier`) : un simple filtre suffit à extraire l'un ou l'autre moteur sans arracher un seul fil au reste du site.
:::

:::detail
Contrôle CI : `scripts/controle-moteur.mjs`, `api/test/f-moteur-autonome-ci.test.mjs`, `api/test/f-equivalence-croisee.test.mjs`. Voir aussi {{MR-01 § 26}} et {{MR-02 § 26}}.
:::

:::detail Clés Pivots `PF-*` (section)
`10-financement-fn.sql` (`PF-J1N-0331`) ; `scripts/controle-moteur.mjs` (`PF-GOU-0006`) — Onglet(s) : `03c_J1_Socle_N0_N2`, `05_Gouvernance_CI_Liv`.
:::
