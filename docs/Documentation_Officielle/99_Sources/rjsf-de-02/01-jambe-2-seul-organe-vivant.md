---
titre: La Jambe 2, seul organe vivant de Forecast
chapeau: Architecture de la Jambe 2 autonome et totalement indépendante de tout CHUB (en mode nominal V2.0 Multi-CHUB via l’annuaire signé identity-directory.mjs comme en mode jambe2-seule) : 2 schémas dédiés "Program" + "Operations" (Financement détaché), auth locale et bus CHUB autonome.
image: un organisme complet qui respire, s’authentifie, s’administre et calcule sur ses trois schémas propres pendant que la Jambe 1 demeure débranchée
pieces: `M_tables`, `M_interfaces`, `M_store`, `SY_users`, `SY_credentials`, `m_http.mjs`, `m_chub_bus.mjs`, `F_VIEW_integrity`
---
## Coupure nette : zéro Jambe 1 en base et en mémoire

Lorsque RJS Forecast démarre en mode **`SOCLE_MODE=jambe2-seule`** (`npm run api:jambe2`), la séparation avec la Jambe 1 n’est pas cosmétique : elle est **physique et vérifiable** à chaque strate :

1. **Indépendance complète de la Jambe 2 dans tous les modes (PR `#360`).** Même en mode nominal `bi-jambe` Multi-CHUB (`api/data/plateforme-topologie.json`), `scripts/serveur-jambe2.mjs` **ne lit plus jamais la table SQL `public."SY_users"` d’aucun CHUB** : elle interroge uniquement l’annuaire signé HTTP (`shared/exploitation/identity-directory.mjs` → `GET /internal/identity/v1/<userId>`) et continue de servir ses comptes déjà projetés même si un ou tous les CHUB sont arrêtés. En mode de déploiement optionnel `jambe2-seule`, la Jambe 2 tourne sans aucun CHUB sur ses **2 schémas dédiés** **`"Program"`** (`98` tables, `154` routines) et **`"Operations"`** (`37` tables `EP_*`), **détachée de `"Financement"`** (Option 3A `:3440`), avec accès optionnel au Pivot Autonome `"2IAM"` (`:3430`).
2. **Zéro instance du Moteur `#1` en Node.js.** Dans `api/src/server.mjs`, `SOCLE_MODULES` (Jambe 1) n’est jamais instancié : un unique `createSocle()` est ouvert sur le schéma `"Program"` avec l’assemblage dédié **`SOCLE_MODULES_JAMBE2_AUTONOME`**.
3. **Zéro application métier historique exposée.** Les trois applications historiques de la Jambe 1 (`mon-projet-de-vie`, `famille`, `financer`) sont absentes du registre mémoire ; toute tentative d’appel d’une demande CHUB Jambe 1 renvoie immédiatement **`404 NOT_FOUND`** (*Acteur back-office indisponible*).

{{figure: jambe2-autonome-architecture | Architecture complète de la Jambe 2 coupée de la Jambe 1 (mode SOCLE_MODE=jambe2-seule). :: Seuls trois schémas PostgreSQL 17 vivent ("Program", "Operations", "Financement"). La Jambe 1 est hors circuit actif tout en restant intacte dans le dépôt pour son raccrochage futur.}}

:::detail Clés Pivots `PF-*` (section)
`api/src/server.mjs` (`PF-CHS-0028`) ; `SOCLE_MODULES` (`PF-J2S-0011`) ; `createSocle` (`PF-J2S-0110`) ; `SOCLE_MODULES_JAMBE2_AUTONOME` (`PF-J2S-0012`) ; `mon-projet-de-vie` (`PF-CHC-0014`) ; `famille` (`PF-CHC-0011`) ; `financer` (`PF-CHC-0012`) — Onglet(s) : `02b_CHUB_Serveur_Auth`, `04d_J2_m_shell`, `02c_CHUB_Catalogue_Client`.
:::

## Les six strates en mode autonome (`S1` à `S6`)

Couper la Jambe 1 n’affaiblit aucun des six invariants fondamentaux de Forecast ({{DA-01 § 1.2}}). Les six strates fonctionnent intégralement à l’intérieur du périmètre autonome de la Jambe 2 :

| Strate | Comportement en mode `jambe2-seule` | Différence vs mode bi-jambe (`DE-01`) |
|---|---|---|
| **`S1` · PostgreSQL 17** | **2 schémas dédiés Jambe 2** : `"Program"` (`98` tables, `154` routines = `102` f. + `52` p.) et `"Operations"` (`37` tables `EP_*`) = **`135` tables** (+ Pivot `"2IAM"` `:3430`). | Aucun schéma `public` ni `"Financement"` requis (`financement.jambe2Detachee: true`, zéro `j2::`). |
| **`S2` · Enveloppes Moteur** | Un seul `m_shell` connecté à `"Program"` (qui qualifie `"Operations"` via `M_tables.schema_name`) + enveloppe `f_` sur `"Financement"`. | Un seul pool PostgreSQL et un seul cache LRU ; zéro moteur secondaire. |
| **`S3` · Modules `N0`–`N3`** | **`25` modules** filtrés via `filtrerModulesJambe2()` : `8` modules `N0`–`N2` (sans `financement`/`budget`/`patrimoine`) + `14` N2 (`6 ops-*` + `8 dev-*`) + `3` N3 (`programme`, `exp`, `forge`). | En mode bi-jambe, les routes HTTP `N0`–`N2` du Moteur `#2` étaient coupées (`routes: () => []`) ; en mode autonome, elles sont **actives**. |
| **`S4` · Bus unique `CHUB`** | `createHttpHandler(socle, { authMode, moteurUnique: 'exploitation' })` : l’option `moteurUnique` lie toutes les demandes `CHUB.PRG.*`, `CHUB.EXP.*`, `CHUB.SESSION.*`, `CHUB.ADMIN.*`, `CHUB.FINANCEMENT.*`, `CHUB.BUDGET.*` au seul `socle` Jambe 2. | Zéro projection SSO externe ; les demandes N3 Jambe 1 sont rejetées en `404`. |
| **`S5` · Habitacle & Coquille** | `/api/chub/interface` lit `"Program"."M_interfaces"`, où l’interface **`programme`** (`id = 5`, `/programme`) est activée par défaut dès l’installation. | La porte `/forecast` ouvre directement `Pilotage_Programme_Core` sans jamais passer par `public`. |
| **`S6` · Interfaces Angular** | Seules les interfaces des **4 familles de maintenance** (construites sur `Cadre 1 · suite-cadre`) + la console `/admin` de la Jambe 2 sont servies. | Aucun écran client Jambe 1 exposé pendant la phase de construction. |

:::detail Clés Pivots `PF-*` (section)
`SOCLE_MODULES_JAMBE2_AUTONOME` (`PF-J2S-0012`) ; `programme` (`PF-J2A-0243`) ; `exp` (`PF-J2A-0666`) — Onglet(s) : `04d_J2_m_shell`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Authentification, RBAC, Administration et Santé 100 % locaux

Pour être véritablement autonome sans béquille vers la Jambe 1, la Jambe 2 assure localement les quatre fonctions système vitales :

1. **Comptes, mots de passe `scrypt`, 2FA TOTP et cookies HMAC dans `"Program"`.** Les demandes `CHUB.SESSION.INSCRIRE`, `CONNECTER`, `DECONNECTER`, `TOTP.*` écrivent et vérifient directement dans `"Program"."SY_users"` et `"Program"."SY_credentials"`.
2. **RBAC local actif dès l’inscription.** Tout nouvel inscrit reçoit par défaut le rôle `member` et se voit refuser `CHUB.ADMIN.*` en **`403 Forbidden`** ; la promotion en `admin` dans `"Program"."SY_credentials"` déverrouille immédiatement `/admin` et les réglages de la Jambe 2.
3. **Console `/admin` et réglages `REG_*` propres à `"Program"`.** `CHUB.ADMIN.MODULES.LISTER` n’affiche que les `13` modules actifs de la Jambe 2 (`11` `N0`–`N2` + `programme` + `exp`), et chaque levier `M_app_module_params` est administrable à chaud dans `"Program"`.
4. **Sonde `/api/health` indépendante.** En mode `jambe2-seule`, `GET /api/health` interroge exclusivement le Moteur `#2` et répond `200 { "status": "ok", "mode": "exploitation-autonome", "schema": "Program" }` — l’état de la Jambe 1 n’a strictement aucune influence.

:::retenir
Avec `SOCLE_MODE=jambe2-seule`, la coupure de la Jambe 1 est complète et vérifiable : zéro table `public`, zéro module Jambe 1 en mémoire, Auth/RBAC/Admin/`M_interfaces`/CHUB 100 % locaux dans `"Program"`, et rejet `404` de toute route Jambe 1.
:::

:::detail
Pièces techniques du mode autonome : `api/src/modules/index.mjs` (`SOCLE_MODULES_JAMBE2_AUTONOME`), `api/src/moteur/m_services/m_chub_bus.mjs` (`moteurUnique`), `api/src/moteur/m_services/m_http.mjs`, `api/src/server.mjs` (`SOCLE_MODE=jambe2-seule`), `base-de-donnees/scripts/base.mjs` (`installer-jambe2` / `verifier-jambe2`).
:::

:::detail Clés Pivots `PF-*` (section)
`programme` (`PF-J2A-0243`) ; `exp` (`PF-J2A-0666`) ; `M_app_module_params` (`PF-J2M-0633`) ; `M_interfaces` (`PF-J2M-0651`) ; `api/src/modules/index.mjs` (`PF-J2S-0010`) ; `SOCLE_MODULES_JAMBE2_AUTONOME` (`PF-J2S-0012`) ; `api/src/moteur/m_services/m_chub_bus.mjs` (`PF-CHS-0001`) ; `api/src/moteur/m_services/m_http.mjs` (`PF-CHS-0024`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::
