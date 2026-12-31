---
titre: Cartographie complète des modules N0 à N3 (Plateforme nue)
chapeau: Inventaire consolidé des modules de la « Plateforme nue » RJS Forecast : Jambe 1 châssis nu (11 modules N0–N2, 0 app métier imposée), Moteur de Financement UNIQUE F_ partagé symétriquement, et Jambe 2 d’exploitation (11 modules N0–N2 greffés + 6 ops-* N2 + 4 familles de maintenance N3).
---
## Jambe 1 · Châssis applicatif nu pour la DSI (Moteur `#1` `public` → unique `F_`)

Dans la **livraison nue**, la Jambe 1 fournit les **11 modules `N0`–`N2` standards** prêts à propulser les applications métier souveraines de la DSI, **sans aucune application N3 métier pré-installée** (les trois applications historiques du dépôt de référence restent hors livraison nue) :

| Niveau | Rôle / Type | Module (`id`) | Périmètre principal |
|---|---|---|---|
| `N0` | Socle transverse | `users` | Comptes, auth `scrypt`, 2FA TOTP, sessions HMAC (SSO unique de toute la plateforme). |
| `N0` | Socle transverse | `administration` | Paramètres `REG_*`, `/admin/<Module>`, interfaces, signatures, groupes et état nuit. |
| `N0` | Socle transverse | `object-management` | Guichet unique d’écriture, reçus d’idempotence, audit `M_journal` et inspecteur. |
| `N1` | Noyau générique | `core` | Projets (`MP_core_projects`) et tâches (`MP_tasks`) neutres, sans logique financière. |
| `N2` | Middleware | `cycle`, `calendar`, `navigation` | Cadences & clôtures (`CL_*`), calendrier transverse et navigation dynamique. |
| `N2` | Relais moteur `F_` | `financement` | Relais N2 mince vers l’**unique** Moteur de Financement `F_` (schéma `"Financement"`, sans préfixe). |
| `N2` | Middleware métier | `budget`, `patrimoine`, `applications` | Budget (`MB_*`, `MQ_*`), patrimoine/actifs (`PT_*`) et 5 espaces autonomes `AA_*`. |
| `N3` | **Emplacement vierge DSI** | *(applications N3 propres à la DSI)* | Créées par la DSI via `npm run app:creer` et déployées sur `M_ #1` via `Maintenance_Distrib` (étanchéité Jambe 1). |

:::detail Clés Pivots `PF-*` (section)
`users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `M_journal` (`PF-J2M-0652`) ; `core` (`PF-J2N-0690`) ; `MP_tasks` (`PF-J2M-0757`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; `navigation` (`PF-J2N-0693`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Jambe 2 · Suite d’Exploitation et de Maintenance (Moteur `#2` `"Program"` + `"Operations"` · détachée de `F_`)

La Jambe 2 tourne **exclusivement sur le Moteur `#2`** (`:3420`). Elle embarque le **socle filtré de `8` modules `N0`–`N2`** (`filtrerModulesJambe2()`, excluant `MODULES_EXCLUS_JAMBE2_FINANCEMENT = {financement, budget, patrimoine}` ; Financement est détaché en Pivot Autonome `:3440` Option 3A), le **Pool N2 #1 live (`5` middlewares dont `ops-etats-outils`)**, le **Bassin Forge (`4` transverses dont `ops-2iam` → `:3430` + `5` lignes `dev-fab-*`)**, et les applications N3 (`programme`, `exp`, `forge`) :

| Niveau | Rôle / Famille | Module (`id` / nom) | Tables / Schéma | Statut V2.0 |
|---|---|---|---|---|
| `N0` | Greffé *(SSO)* | `users`, `administration`, `object-management` | `"Program"` + SSO paresseux `public` | **Live PG 17** (`filtrerModulesJambe2`) |
| `N1` | Greffé | `core` | `"Program"` (`MP_core_projects`, `MP_tasks`) | **Live PG 17** |
| `N2` | **Détaché de J2** *(Option 3A)* | `financement`, `budget`, `patrimoine` | Exclus par `MODULES_EXCLUS_JAMBE2_FINANCEMENT` (`filtrerModulesJambe2`) | **Pivot Autonome `:3440`** (rattaché Jambe 1) |
| `N2` | Greffé *(Socle hors Financement)* | `cycle`, `calendar`, `navigation`, `applications` | `"Program"` (`CL_*`, `MQ_*`, `AA_*`) | **Live PG 17** (`8` N0–N2 totaux sur J2) |
| `N2` | **Transverse Pivot (Pool #1)** | `ops-etats-outils` | `"Operations"` (`EP_OUT_tool_states`, `_capabilities`, `_history`) | **Live PG 17** (`47/47` tests PASS) |
| `N2` | **Transverse (Pool #1)** | `ops-savoir`, `ops-2iam` (pont `:3430`) | `"Program"` (`PRG_kb_*`, `PRG_role_*`), `"Operations"` (`EP_OUT_tools`, `EP_NTF_*`) & Pivot `"2IAM"` (`:3430`) | **Live PG 17** (`31` + `13` demandes) |
| `N2` | **Métier (Pool #1)** | `ops-gouvernance`, `ops-tickets`, `ops-mco` | `"Program"` (`PRG_*`) & `"Operations"` (`EP_TCK_tickets*`, `EP_MCO_*`) | **Live PG 17** (`38` demandes) |
| `N2` | **Transverses Familles (4)** | `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync` | 1 transverse obligatoire par famille → `EP_OUT_tool_states` | Spécifié (`RJSF-DE-03 v1.1`) |
| `N2` | **Métier Familles (11)** | `mnt-*` (`3`), `mco-*` (`2` + `ops-mco`), `sup-*` (`3`), greffés métier (`3`) | `"Operations"` (`EP_<TRIG>_*`) | Spécifié (`RJSF-DA-02` & `DE-03`) |
| `N3` | **0 · `grp_pilotage`** | `Pilotage_Programme_Core` (`PRG-00`) | Consomme Pool N2 #1 + Pivot `EP_OUT_tool_states` | **Live Pré-V1** (`/programme`) |
| `N3` | **1 · `grp_maintenance`** | `Maintenance_Ope` (`OUT-MNT-01`), `Maintenance_Distrib` (`02`), `Maintenance_Admin` (`03`) | 1 N3 / outil reliés via `grp_maintenance` + `mnt-sync` | Pré-V1 → Vague C |
| `N3` | **2 · `grp_mco`** | `MCO_Continuite` (`OUT-MCO-01`), `MCO_Incidents` (`02`), `MCO_Ordonnanceur` (`03`) | 1 N3 / outil reliés via `grp_mco` + `mco-sync` | Pré-V1 → Vague B |
| `N3` | **3 · `grp_supervision`** | `Supervision_TempsReel` (`OUT-SUP-01`), `_Disponibilite` (`02`), `_Performances` (`03`) | 1 N3 / outil reliés via `grp_supervision` + `sup-sync` | Pré-V1 → Vague D |

:::detail Clés Pivots `PF-*` (section)
`users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `SOCLE_N0_N2_JAMBE2` (`PF-J2S-0014`) ; `core` (`PF-J2N-0690`) ; `MP_tasks` (`PF-J2M-0757`) ; `financement` (`PF-J2N-0692`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; *+10 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::
