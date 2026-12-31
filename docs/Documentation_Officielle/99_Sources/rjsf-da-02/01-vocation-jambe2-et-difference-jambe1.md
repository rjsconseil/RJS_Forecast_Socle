---
titre: Vocation de la Jambe 2 et différence souveraine avec la Jambe 1
courant: Vocation Jambe 2 vs Jambe 1
chapeau: Pourquoi RJS Forecast se compose de deux jambes jumelles sur un même moteur M_, ce qui distingue radicalement la Jambe 1 livrée nue de la Jambe 2 livrée complète, et les sept invariants absolus qui régissent Forecast d’Exploitation.
image: deux tours jumelles bâties sur le même socle technique (Jambe 1 :3410 et Jambe 2 :3420) complétées par deux Pivots Autonomes hors-jambe (2IAM :3430 et Financement F_ :3440 détaché de la Jambe 2)
pieces: `M_app_signatures`, `M_app_groups`, `M_app_module_params`, `EP_OUT_tool_states`, `F_EXT_4_envelopes`
---
## La seule différence fondamentale entre Jambe 1 et Jambe 2

D’un point de vue purement technique, **les piles CHUB métier (CHUB principal Jambe 1 et CHUB parallèles `chubs[]`, unifiés par `shared/exploitation/chub-stacks.mjs`) et la Plateforme Forecast d’Exploitation (Jambe 2) reposent exactement sur le même moteur du site `M_` `3.0.0`**, la même couche `m_shell`, le même goulet `CHUB`, les mêmes principes `P1`–`P6`, au sein du standard **Multi-CHUB V2.0** (`docs/socle/MULTI-CHUB.md`, contrôlé par `npm run controle:multi-chub`) où **la Jambe 2 ne dépend d’aucun CHUB** (résolution des comptes exclusivement via l’annuaire signé HMAC `shared/exploitation/identity-directory.mjs`), complétée par deux **Pivots Autonomes hors-jambe** : **`2IAM`** (`:3430`, schéma `"2IAM"`, **14/14** demandes `CHUB.2IAM.*` multi-CHUB) et **`Financement` `F_`** (`:3440` + copie dédiée par CHUB `moteur-financement-<id>`, Option 3A, **détaché de la Jambe 2**, zéro préfixe `j2::`).

Leur **unique différence fondamentale est leur vocation produit et leur contenu livré d’usine** :

| Dimension | Jambe 1 · Plateforme Forecast (`RJSF-DA-01`) | Jambe 2 · Forecast d’Exploitation (`RJSF-DA-02`) |
|---|---|---|
| **Vocation** | Châssis applicatif souverain destiné à héberger les applications métier propres aux DSI. | Plateforme dédiée à la gouvernance, la maintenance, le MCO, la supervision et l’outillage complet de la plateforme. |
| **Contenu livré en production** | **Livrée nue** (`M_ #1` + `11` modules `N0`–`N2` standards, `0` application N3 imposée ; `3` apps démo en mode `demo`). | **Livrée complète d’usine** : `8` N0–N2 filtrés (`filtrerModulesJambe2`, sans `financement`/`budget`/`patrimoine`), `14` N2 (`6 ops-*` + `8 dev-*`) et `3` N3 livrées (`programme`, `exp`, `forge` ; trajectoire cible `5` familles). |
| **Schémas PostgreSQL 17** | `public` (**`129`** t.) → Pivot Autonome `"Financement"` (`:3440`, `31` t.) ; + `chub_<id>` & `Financement_chub_<id>` par CHUB parallèle + Pivot `"2IAM"` (`:3430`). | `"Program"` (`98` t.) + `"Operations"` (`37` t. `EP_*`) = `135` t. (**détaché de `F_`**, zéro `j2::`, **0 lecture SQL vers les CHUB**) + Pivot `"2IAM"` (`:3430`). |
| **Moteur & CHUB** | Moteur `#1` + CHUB principal (`:3410`) + 0..N CHUB parallèles (`serveur-chub.mjs`) + Pivots `:3430`/`:3440`. | Moteur `#2` + instance Jambe 2 (`:3420`, **indépendante de tout CHUB** via annuaire signé `identity-directory.mjs`). |
| **Mode nominal & Garde-fou** | **Active** (Multi-CHUB `chubStacks` · redémarrage isolé `5 s` · garde-fou SHA-256 optionnel/rescellable sur `1 384` fichiers). | **Active & résiliente** (continue de servir ses comptes projetés même si un ou tous les CHUB sont arrêtés, refus collisions `16 384` comptes). |

{{figure: difference-jambe1-vs-jambe2 | Différence souveraine entre la Jambe 1 (Forecast livrée nue + démonstrations) et la Jambe 2 (Forecast d’Exploitation livrée complète). :: Les deux jambes partagent la même ingénierie M_ ; le Moteur Financement F_ (:3440) est détaché de la Jambe 2 (rattaché à Jambe 1) et le Moteur 2IAM (:3430) dessert les deux jambes en Pivot Autonome.}}

:::detail Clés Pivots `PF-*` (section)
`PF-J2S-0001..PF-J2S-1093` (04d_J2_m_shell) — Onglet(s) : `04d_J2_m_shell`.
:::

## Pourquoi cette séparation bi-jambe est un atout majeur pour une DSI

1. **Zéro contention opérationnelle.** Les sondes de supervision, exécutions MCO nocturnes, sauvegardes 3-2-1, journaux d’incidents et bilans de programme ne consomment ni le pool de connexions, ni les caches LRU, ni les tables du Moteur `#1` qui sert les utilisateurs métier.
2. **Preuve par l’exemple grandeur nature.** Toute la suite d’exploitation est bâtie **sur la plateforme Forecast elle-même** (Moteur `M_`, `N2`, `N3`, `M_app_groups`, `CHUB`, Angular). Elle prouve en conditions réelles la capacité du socle à porter un écosystème riche d’une dizaine d’applications N3 reliées entre elles.
3. **Souveraineté du déploiement.** Une DSI reçoit un ensemble cohérent et autonome : un châssis nu pour ses propres applications (Jambe 1) accompagné dès le premier jour de son atelier industriel d’installation, de MCO et de supervision (Jambe 2).

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Les sept invariants absolus de Forecast d’Exploitation

Aucune décision de conception ni aucune ligne de code sur la Jambe 2 ne peut déroger à ces **sept invariants** :

1. **Étanchéité absolue vis-à-vis de la Jambe 1.** Garde-fou SHA-256 optionnel/rescellable sur les `1 384` fichiers de la Jambe 1 (`npm run controle:gel-jambe1 = 0`) et zéro application tournant simultanément sur deux moteurs.
2. **Séparation hermétique des trois moteurs (`M_` ≠ `F_` ≠ `2M_`) & Détachement Financement J2.** Aucune mutualisation de code entre `M_`, `F_` (`:3440`, `jambe2Detachee: true`, zéro préfixe `j2::`) et `2IAM` (`:3430`, schéma `"2IAM"`) ; `0` dépendance SQL externe (`controle:moteur = 0`, `controle:moteur2iam`).
3. **Zéro calcul métier en JavaScript et en template Angular.** Tout indicateur, score, agrégat, chemin critique, SLA, Error Budget ou réconciliation 360° est calculé dans PostgreSQL 17 (`controle:calculs-js = 0`, `controle:calculs = 0`).
4. **Règle P1–P6 inviolable.** Portée stricte par module (`P1`), écriture exclusive dans son domaine (`P2`), guichet `object-management` (`P3`), lecture déclarée (`P4`), audit `M_journal` (`P5`) et hiérarchie typée des middlewares N2 (`P6`).
5. **1 outil d’exploitation = 1 application N3 dédiée, groupée par famille via `M_app_groups`.** Flexibilité maximale de livraison, d’activation et de test tout en conservant une coopération fonctionnelle contrôlée par famille.
6. **1 unique module N2 `transverse` obligatoire par famille (`<famille>-sync`) vers le pivot `EP_OUT_tool_states`.** Maîtrise durable de la complexité du bassin N2 et découplage total de l’Orchestrateur `PRG-00`.
7. **Goulet CHUB unique & Frontière #1 Angular.** 100 % des échanges front-back traversent `CHUB` ; 100 % des libellés visibles passent par `RJSF TM` (0 texte français en dur dans les composants).

:::retenir
La Jambe 2 n’est pas un outil annexe bricolé à côté de Forecast : c’est **la deuxième moitié de la plateforme**, construite selon les mêmes lois strictes que la Jambe 1 et livrée prête à exploiter.
:::

:::detail Clés Pivots `PF-*` (section)
`M_journal` (`PF-J2M-0652`) ; `M_app_groups` (`PF-J2M-0632`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::
