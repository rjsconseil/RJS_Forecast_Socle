---
titre: Socle technique de la Jambe 2 — Moteur #2, CHUB #2 et Pivots Autonomes
courant: Socle technique Moteur #2, CHUB #2 et Pivots
chapeau: Anatomie des six strates techniques de la Jambe 2 : PostgreSQL 17 (2 schémas dédiés "Program" + "Operations" au sein des 5 schémas plateforme), Moteur #2 standard, 8 modules N0–N2 filtrés (Financement détaché vers :3440) et Pivot Autonome 2IAM (:3430).
image: un châssis à six étages où tout ce qui se trouve sous le niveau N2 reste rigoureusement standard et identique à la Jambe 1
pieces: `M_tables`, `M_procedures`, `M_readings`, `M_transitions`, `M_app_signatures`, `M_app_groups`, `M_app_module_params`, `F_EXT_4_envelopes`, `F_VIEW_integrity`
---
## Les six strates hermétiques de la Jambe 2 (`S1` à `S6`)

La Jambe 2 reproduit fidèlement la stratification en **six strates hermétiques** établie dans {{DA-01 § 1.1}}, en la faisant tourner sur son propre moteur et ses propres schémas PostgreSQL 17 :

{{figure: architecture-six-strates-jambe2 | Empilement complet des six strates techniques S1 à S6 de la Plateforme Forecast d’Exploitation (Jambe 2). :: Sous le niveau N2, aucune ligne du moteur M_ n’est dupliquée ni forkée ; toute la spécialisation d’exploitation vit dans les couches N2, N3, CHUB et Habitacle.}}

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) — Onglet(s) : `01a_IFACE_Cadre0`.
:::

## Cloisonnement PostgreSQL 17 — 2 schémas dédiés Jambe 2 (sur 5 schémas plateforme)

Au sein des **5 schémas socles** de la base PostgreSQL 17 (`public` `129` t., `"Program"`, `"Operations"`, `"Financement"`, `"2IAM"` = `326` tables socles, complétés de 2 schémas par CHUB supplémentaire), la Jambe 2 exploite **2 schémas dédiés** (`135` tables, `154` routines), entièrement détachés de `"Financement"` (`:3440`), **sans aucune lecture SQL sur les schémas CHUB** (annuaire signé HTTP `identity-directory.mjs`), et reliés via la façade au schéma autonome `"2IAM"` (`:3430`) (via la colonne `schema_name` ajoutée à `M_tables` dans le moteur `M_`, {{MR-01 § 15}}) :

| Schéma PostgreSQL 17 | Rôle sur la Jambe 2 | Familles d’objets hébergées |
|---|---|---|
| **`"Program"`** (`98` t.) | Siège du **Moteur `#2`** et de la gouvernance de programme | `30` tables `M_*` noyau + `9` `SY_`/`REG_` + `15` `PRG_*` + `20` `MP_`/`AA_MP_` + `24` `*_res_*`/`M_details` (`10` vues, `102` f., `52` p. ; `0` table `FN_`/`MB_`/`MQ_`/`PT_`/`CL_`/`FB_`). |
| **`"Operations"`** (`37` t.) | Siège des **données d’exploitation, Forge & Pivot 360°** | `35` tables OM normées aux 12 trigrammes **`EP_<TRIG>_*`** (`EP_OUT_*`, `EP_TCK_*`, `EP_INC_*`, `EP_MCO_*`, `EP_EXP_*`, `EP_INS_*`, `EP_DST_*`, `EP_SUP_*`, `EP_PRF_*`, `EP_NTF_*`, `EP_FID_ids`, `EP_IAM_action_logs`) + `2` séquences (`EP_FID_seq_n2`/`n3`). |
| **`"Financement"`** *(Pivot `:3440`, hors J2)* | **Pivot Autonome `F_` Option 3A** (rattaché Jambe 1) | `31` tables `F_*`, `8` vues (`F_VIEW_integrity = 0`), `45` routines (`32` f. + `13` p.) — **détaché de la Jambe 2** (`jambe2Detachee: true`, `prefixeJambe2: null`, `0` dép. SQL externe). |
| **`"2IAM"`** *(Pivot `:3430`, hors-jambe)* | **Pivot Autonome `2M_` Option B** (BPM + Forge) | `31` tables `2M_*` (retrait définitif Bassine/`2M_modes_stockes`), `14` vues (`2M_VIEW_integrite = 0`), `27` f., `12` p., `209` séquences live (`115` BPM + `94` Forge). |

### Garantie de non-pollution et d’autonomie

- **Qualification explicite `"<schema>"."<table>"`.** Le Moteur `#2` résidant dans `"Program"` pilote nativement les tables `"Operations"."EP_*"` sans jamais dépendre d’un `search_path` implicite ambigu.
- **Zéro fuite vers `public`.** En mode autonome (`SOCLE_MODE=jambe2-seule`, {{DE-02 § 1}}), la Jambe 2 fonctionne intégralement avec authentification locale, RBAC 5 rôles, administration, santé `/api/health` et bus CHUB sans aucune table ni processus de la Jambe 1.

:::detail Clés Pivots `PF-*` (section)
`M_tables` (`PF-J2M-0666`) ; `SY_creation_requests` (`PF-J2M-0675`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `EP_OUT_tool_capabilities` (`PF-J2M-0711`) ; `EP_OUT_tool_state_history` (`PF-J2M-0712`) ; `EP_OUT_tools` (`PF-J2M-0714`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Socle N0–N2 filtré (8 modules) et détachement complet de `F_` (Option 3A)

Depuis le détachement du Moteur de Financement hors de la Jambe 2 (`npm run base:detacher-financement-jambe2`, Option 3A), `api/src/modules/exploitation/index.mjs` applique **`MODULES_EXCLUS_JAMBE2_FINANCEMENT = Set(['financement', 'budget', 'patrimoine'])`** via **`filtrerModulesJambe2()`** au démarrage de CHUB #2 (`scripts/serveur-jambe2.mjs`). La Jambe 2 embarque ainsi exactement **`8` modules `N0`–`N2`** du socle commun (plus `14` `MIDDLEWARES_EXPLOITATION_N2` et `3` N3 = **`25` modules** montés sur Moteur `#2`) :

1. **Niveau `N0` (3 modules)** : `users` (**indépendance totale vis-à-vis de tout CHUB** via l’annuaire signé `shared/exploitation/identity-directory.mjs` → `GET /internal/identity/v1/<userId>`, profils `<chubId>:<email>`, `keepRoles`, coalescing anti-concurrence sur premier accès, tolérance à l’arrêt de tous les CHUB), `administration`, `object-management`.
2. **Niveau `N1` (1 module)** : `core` (`MP_core_projects`, `MP_tasks` dans `"Program"`).
3. **Niveau `N2` socle retenus (4 modules)** : `cycle`, `calendar`, `navigation`, `applications` (`financement`, `budget` et `patrimoine` sont exclus).
4. **Détachement complet de `F_` (`:3440`)** : `financement.partage = false`, `symetrique = false`, `jambe2Detachee = true`, `prefixeJambe2 = null`. Le schéma `"Financement"` (`31` tables, `8` vues, `45` routines, `F_VIEW_integrity = 0`, `externalViewDeps = 0`) est rattaché à la Jambe 1 et servi en Pivot Autonome hors-jambe sur `:3440` (`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`).

:::detail Clés Pivots `PF-*` (section)
`SOCLE_N0_N2_JAMBE2` (`PF-J2S-0014`) ; `users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `core` (`PF-J2N-0690`) ; `MP_tasks` (`PF-J2M-0757`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; `navigation` (`PF-J2N-0693`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Instance CHUB dédiée et point d’extension isolé

La Jambe 2 exécute **la même empreinte de code CHUB** (`m_chub_bus.mjs`) dans une instance dédiée routant vers le Moteur `#2` (`moteur: 'exploitation'`), tout en isolant l’enregistrement de tous ses middlewares et applications dans **`api/src/modules/exploitation/index.mjs`** (point d’extension ouvert hors du manifeste de gel de la Jambe 1). Ce découplage permet demain de déplacer physiquement la Jambe 2 sur un serveur PostgreSQL distinct en changeant uniquement `SOCLE_PG_URL_EXP`.

:::retenir
Sous le niveau N2, la Jambe 2 est **100 % standard** : même moteur `M_`, même `m_shell`, même CHUB, 8 modules N0–N2 filtrés (Financement détaché vers le Pivot Autonome `:3440`) et liaison Bi-CHUB vers le Pivot Autonome `2IAM` (`:3430`). Toute la richesse de Forecast d’Exploitation s’appuie sur ces fondations éprouvées sans jamais les modifier.
:::

:::detail Clés Pivots `PF-*` (section)
`m_chub_bus.mjs` (`PF-CHS-0001`) ; `api/src/modules/exploitation/index.mjs` (`PF-J2S-0002`) — Onglet(s) : `02b_CHUB_Serveur_Auth`, `04d_J2_m_shell`.
:::
