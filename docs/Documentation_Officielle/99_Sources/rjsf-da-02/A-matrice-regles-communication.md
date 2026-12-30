---
titre: Table de poche normative des règles de communication
courant: Matrice des règles de communication
chapeau: Synthèse exécutoire « Qui peut communiquer avec qui, par quel canal exact et sous quel verrou » couvrant tous les sens de communication de la Plateforme Forecast d’Exploitation.
---
## Qui parle à qui ? La matrice complète autorisée / interdite

| Émetteur | Destinataire | Statut | Canal unique autorisé | Verrou exécutoire |
|---|---|---|---|---|
| **N2 `metier` d’une famille** | **Unique N2 `transverse` `*-sync` de sa famille** | **Autorisé** | `dependsOn` (`metier → transverse`) · méthodes d’ingestion | P6 (`m_registre.mjs`) |
| **N2 `metier` A** | **N2 `metier` B** *(même famille ou autre)* | **INTERDIT** | Aucun (passer par `*-sync` ou par N3) | P6 (`m_registre.mjs` lève une erreur au démarrage) |
| **Unique N2 `*-sync` de famille** | **Pivot `ops-etats-outils` (`EP_OUT_tool_states`)** | **Autorisé** | `opsPivotEchange` (P6 in-process) ou `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` / `BATTEMENT` / `BLOCAGES` / `CAPACITES` | P2 (`ops-etats-outils` seul écrivain SQL) + RBAC `communiquer` |
| **N2 `metier` de famille** | **Table `EP_OUT_tool_states` ou `ops-gouvernance` / `ops-tickets`** | **INTERDIT** | Aucun (tout passe par `*-sync` ou `CHUB.OPS.EMETTRE`) | P1 / P2 (`WRITE_OUTSIDE_DOMAIN`) + R1/R2 |
| **Pivot `ops-etats-outils`** | **Unique N2 `*-sync` de famille** *(descendant)* | **Autorisé** | `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`freezeActive`, fenêtres, capacités attendues) | RBAC `ops.lire` + signature N3/client |
| **N3 Outil A d’une famille** | **N3 Outil B de la MÊME famille** | **Autorisé** | Appel signé inter-N3 autorisé par le **groupe `M_app_groups`** de la famille (`grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`) | `verifierHabilitation` (`m_services_apps.mjs`) |
| **N3 Outil Famille A** | **N3 Outil Famille B** *(en direct)* | **INTERDIT** | Bloqué par défaut ; utiliser **Pivot `EP_OUT_tool_states`** ou **`RJSF-OPS-EVENT v1.0`** (`CHUB.OPS.EMETTRE`), ou ADR ouvrant un groupe dédié | `verifierHabilitation` (`Appel refusé : aucun groupe actif commun`) |
| **Tout Outil / Humain / Agent IA** | **Pool N2 #1 (`ops-tickets` / `ops-gouvernance`)** | **Autorisé** | Enveloppe `RJSF-OPS-EVENT v1.0` via `CHUB.OPS.EMETTRE` (`7` natures) | RBAC (`agent_ia` autorisé sur émission, `403` sur promotion) |
| **N2 du Pool #1 (`savoir`, `gouv`, `tickets`, `mco`)** | **Pivot `ops-etats-outils`** *(et réciproquement)* | **Autorisé** | `onToolStateChange` (sortant) & `enregistrerSignalN2` + hooks P6 (entrant) | 3 garde-fous anti-boucles (`cibleSavoirSeul`, `_depuisPivotOutil`, dédup.) |
| **Composant Angular `@Component`** | **Backend / Moteur `#2`** | **INTERDIT en direct** | Zone Tampon (`*.relais.ts`) → **`web/src/app/chub/`** → `/api/chub/*` | `controle:chub` + Frontière #1 |
| **N3 / N2 Jambe 2** | **Moteur de Financement `F_` (`"Financement"` `:3440`)** | **DÉTACHÉ (Option 3A)** | Accès local `j2::` supprimé (`MODULES_EXCLUS_JAMBE2_FINANCEMENT`) ; seul le Pivot Autonome `:3440` sert `CHUB.MOTEUR_FINANCEMENT.*` (rattaché à Jambe 1) | `filtrerModulesJambe2()` + `externalViewDeps = 0` |
| **Jambe 2 / Jambe 1** | **Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`)** | **Autorisé (Hors-Jambe)** | Aiguillage prioritaire Bi-CHUB (`8/13` `CHUB.2IAM.*` vers `:3430`) + pont `ops-2iam` | `2M_VIEW_integrite = 0` + `x-rjs-2iam-hop` |
| **Jambe 2 (tout composant)** | **Fichiers ou tables Jambe 1 (`public`)** | **INTERDIT en écriture** | Topologie déclarative `plateforme-topologie.json` (`bi-jambe` actif `4/4`) · lecture seule | `controle:gel-jambe1` optionnel (`1 381` fichiers SHA-256) |

:::detail Clés Pivots `PF-*` (section)
`m_registre.mjs` (`PF-J2S-0001`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` (`PF-J2S-0031`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`PF-J2S-0034`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::
