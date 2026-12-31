---
titre: Les deux jambes face à face — Jambe 1 vs Jambe 2
courant: Jambe 1 vs Jambe 2 face à face
chapeau: Deux cartes synoptiques haute altitude permettant de lire en un seul coup d’œil l’organisation interne de la Jambe 1 (Bible RJSF-DA-01) et celle de la Jambe 2 (Bible RJSF-DA-02).
image: la carte d’identité visuelle de chaque jambe, mettant en évidence leurs composants vivants, leurs volumes clés et la frontière de scellement SHA-256
detail: Détail complet Jambe 1 dans `RJSF-DA-01` (v1.1 officielle) ; détail complet Jambe 2 dans `RJSF-DA-02` (v1.0)
---
## Carte visuelle · Jambe 1 — Plateforme Forecast (`RJSF-DA-01`)

{{figure: carte-jambe1-synthese | Carte synthétique de la Jambe 1 : socle nu N0–N2, Moteur #1 (public), Pivot Autonome F_ (:3440) et démonstrations de référence. :: Active en mode nominal bi-jambe (:3410), la Jambe 1 dispose d’un garde-fou SHA-256 optionnel/rescellable sur 1 384 fichiers.}}

:::detail Clés Pivots `PF-*` (section)
`PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) ; `PF-J1N-0001..PF-J1N-0796` (03c_J1_Socle_N0_N2) ; `PF-J1M-0001..PF-J1M-1625` (03e_J1_Moteur1_public) — Onglet(s) : `03b_J1_Apps_N3_Demo`, `03c_J1_Socle_N0_N2`, `03e_J1_Moteur1_public`.
:::

## Carte visuelle · Jambe 2 — Forecast d’Exploitation (`RJSF-DA-02`)

{{figure: carte-jambe2-synthese | Carte synthétique de la Jambe 2 : Outil Maître PRG-00, Pool N2 #1 live, table pivot EP_OUT_tool_states, 14 middlewares N2 (6 ops-* + 8 dev-*), 3 applications N3 livrées (programme, exp, forge) et trajectoire cible *-sync. :: La Jambe 2 tourne sur M_ #2 ("Program" + "Operations"), entièrement détachée de F_.}}

| Repère synthétique | Jambe 1 (`RJSF-DA-01` · `:3410`) | Jambe 2 (`RJSF-DA-02` · `:3420`) |
|---|---|---|
| **Livraison DSI** | **Nue** (`0` app métier imposée ; `3` démos de référence) | **Complète** (`3` N3 livrées : `programme`, `exp`, `forge` ; trajectoire `5` familles) |
| **Moteur & Schémas PG 17** | `M_ #1` (`public`, **`129`** t.) → Pivot Autonome `F_` (`"Financement"`, `:3440`) ; + `chub_<id>` & `Financement_chub_<id>` par CHUB supplémentaire | `M_ #2` (`"Program"` `98` t. + `"Operations"` `37` t. = `135` t.) — **détaché de `F_`**, **0 lecture SQL CHUB** (annuaire signé HMAC) |
| **Pivots Autonomes (Hors-Jambe)** | Pivot `2IAM` (`"2IAM"`, `:3430`, **14/14** `CHUB.2IAM.*`, BPM `115` séq.) + Pivot `F_` (`:3440` / par CHUB) | Pivot `2IAM` (`"2IAM"`, `:3430`, Forge `94` séq.) · `0` lien `j2::` vers `F_` |
| **Organisation N3 / N2** | `11` N0–N2 + apps N3 filtrables par CHUB (`scripts/chub-applications.mjs` / `chub-modules.mjs`) | `8` N0–N2 filtrés (`filtrerModulesJambe2`) + `14` N2 (`6 ops-*` + `8 dev-*`) + `3` N3 |
| **État actuel vérifié** | **Active** (standard Multi-CHUB `chubStacks` + réplicas sticky · gel SHA-256 optionnel `1 384` fichiers · redémarrage isolé `5 s`) | **Active & indépendante** (tolère l’arrêt d’un ou de tous les CHUB via `identity-directory.mjs`, refus collisions `16 384` comptes) |

:::detail Clés Pivots `PF-*` (section)
`PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) ; `PF-J1N-0001..PF-J1N-0796` (03c_J1_Socle_N0_N2) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2M-0001..PF-J2M-1978` (04e_J2_Moteur2_Prg_Ops) — Onglet(s) : `03b_J1_Apps_N3_Demo`, `03c_J1_Socle_N0_N2`, `04c_J2_MW_N2_Exp_Forge`.
:::
