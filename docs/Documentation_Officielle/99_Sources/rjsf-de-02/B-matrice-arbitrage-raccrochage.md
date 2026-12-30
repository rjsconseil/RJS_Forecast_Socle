---
titre: Matrice d’arbitrage des quatre modes de raccrochage
chapeau: Synthèse comparative prête pour la prise de décision finale lorsque la Jambe 2 aura franchi sa porte de maturité.
---
## Comparatif synthétique des modes A, B, C et D

| Critère de décision | Mode A · Mono-PG (`DE-01`) | Mode B · Sharding PG | Mode C · Plateforme nue DSI | Mode D · Fédération OIDC |
|---|---|---|---|---|
| **Valeur JSON (`mode` dans `plateforme-topologie.json`)** | `"bi-jambe"` *(nominal V2.0)* | `"jambe2-seule"` | `"jambe1-seule"` | `"federe"` |
| **Nombre de serveurs PG 17** | `1` (`4` schémas) | `2` (`SOCLE_PG_URL_EXP`) | `1` ou `2` (au choix) | `1` par Jambe 1 + `1` Jambe 2 |
| **Nombre de serveurs API** | `1` (bus `CHUB` unique) | `1` (bus `CHUB` unique) | `1` (bus `CHUB` unique) | `N` Jambe 1 + `1` Jambe 2 |
| **Auth / SSO** | Unique sur Moteur `#1` | Unique sur Moteur `#1` | Copie directe J2 → J1 | Annuaire externe OIDC DSI |
| **Effort réconciliation SSO** | Modéré si doublons | Modéré si doublons | **Minimal (0 doublon)** | **Minimal (UUID OIDC)** |
| **Pivots Autonomes (`2IAM` `:3430` & `F_` `:3440`)** | `2IAM` `:3430` + `F_` `:3440` (J1 seule, J2 détachée) | `2IAM` `:3430` seul (`F_` détaché) | `2IAM` `:3430` + `F_` `:3440` | Bi-CHUB signé vers `:3430`/`:3440` |
| **Survie Ops si Jambe 1 tombe** | Dégradée (même process) | Dégradée (même process) | Selon variante A/B | **Totale (serveur dédié)** |
| **Complexité d’exploitation** | Très faible | Moyenne | Faible | Élevée (parc multi-sites) |
| **Cible idéale** | Poste local, PME, 1 site | Haute volumétrie 1 site | **Livraison nue DSI neuve** | **Parc DSI multi-instances** |

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) — Onglet(s) : `02a_CHUB_Facade_Topo`.
:::

## Synthèse des 5 surfaces de divergence au raccrochage

| Surface | Risque | État dès aujourd’hui (`RJSF-DE-02` v0.1) | Action requise au raccrochage |
|---|---|---|---|
| **1 · Identités (`SY_users` / `SY_credentials`)** | Élevé | Comptes locaux isolés dans `"Program"` | Transfert UUIDs vers `public` (Mode C), table de correspondance (A/B) ou OIDC (D). |
| **2 · Moteur `F_` (`"Financement"`)** | **Nul (détaché)** | **Isolé** (Option 3A `:3440`, `jambe2Detachee: true`, zéro `j2::`) | Maintenir `npm run base:detacher-financement-jambe2` (`externalViewDeps = 0`). |
| **3 · Routes `N0`–`N2`, `CHUB` & `M_interfaces`** | Modéré | Isolé derrière `SOCLE_MODE=jambe2-seule` | Rebasculer `SOCLE_MODE=complet` (A/B/C) ou conserver autonome (D). |
| **4 · Versions `M_`/`F_` & `REG_parameters`** | Modéré | Contrôlé par `M_store` et `m_rechargerDepuis` | Aligner les 2 bases sur la même release avant bascule. |
| **5 · RBAC, `M_app_signatures` & `M_app_groups`** | Faible | Déjà isolés dans `"Program"` | Reconnaître les 4 rôles d’exploitation dans le SSO cible. |

:::detail Clés Pivots `PF-*` (section)
`SY_users` (`PF-J2M-0677`) ; `SY_credentials` (`PF-J2M-0676`) ; `M_interfaces` (`PF-J2M-0651`) ; `REG_parameters` (`PF-J2M-0670`) ; `M_store` (`PF-J2M-0665`) ; `m_rechargerDepuis` (`PF-J2M-0303`) ; `M_app_signatures` (`PF-J2M-0634`) ; `M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-J2I-0001..PF-J2I-0003` | **Jambe 2 · Instance CHUB #2 & Projecteur SSO Z…** | `04a_J2_CHUB_Instance_SSO` |
| `PF-J2S-0001..PF-J2S-1093` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1978` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-IF1-0001..PF-IF1-0055` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-J2A-0001..PF-J2A-0908` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1055` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-CHS-0028` | `api/src/server.mjs` | `02b_CHUB_Serveur_Auth` |
| `PF-J2S-0011` | `SOCLE_MODULES` | `04d_J2_m_shell` |
| `PF-J2S-0110` | `createSocle` | `04d_J2_m_shell` |
| `PF-J2S-0012` | `SOCLE_MODULES_JAMBE2_AUTONOME` | `04d_J2_m_shell` |
| `PF-CHC-0014` | `mon-projet-de-vie` | `02c_CHUB_Catalogue_Client` |
| `PF-CHC-0011` | `famille` | `02c_CHUB_Catalogue_Client` |
| `PF-CHC-0012` | `financer` | `02c_CHUB_Catalogue_Client` |
| `PF-J2A-0243` | `programme` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0666` | `exp` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0633` | `M_app_module_params` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0651` | `M_interfaces` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-0010` | `api/src/modules/index.mjs` | `04d_J2_m_shell` |
| `PF-CHS-0001` | `api/src/moteur/m_services/m_chub_bu…` | `02b_CHUB_Serveur_Auth` |
| `PF-CHS-0024` | `api/src/moteur/m_services/m_http.mjs` | `02b_CHUB_Serveur_Auth` |
| `PF-J2M-0565` | `base-de-donnees/scripts/base.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0692` | `financement` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0688` | `budget` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0694` | `patrimoine` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0691` | `cycle` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0689` | `calendar` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0693` | `navigation` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0690` | `core` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0695` | `users` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0687` | `administration` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0666` | `M_tables` | `04e_J2_Moteur2_Prg_Ops` |
| *+20 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
