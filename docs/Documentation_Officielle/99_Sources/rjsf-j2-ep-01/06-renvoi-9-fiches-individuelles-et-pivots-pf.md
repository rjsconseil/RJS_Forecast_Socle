---
titre: Table de renvoi aux 9 fiches individuelles et Clés Pivots PF-*
courant: 9 Fiches EP-02..10 & Clés PF-*
chapeau: L’index normatif reliant cette architecture d’ensemble aux 9 fiches individuelles RJSF-J2-EP-02 à RJSF-J2-EP-10 (plus RJSF-J2-EP-00), la feuille de route V2 → V3 par paliers et les Clés Pivots PF-*.
image: un tableau d’aiguillage exhaustif pointant chaque outil, ses trigrammes SQL, sa lecture nommée et sa fiche dédiée
pieces: `RJSF-J2-EP-00`, `RJSF-J2-EP-02`, `RJSF-J2-EP-10`, `EP_EXP_*`, `EP_MCO_*`, `EP_SUP_*`, `PF-J2A-*`, `PF-J2N-*`, `PF-J2M-*`
---
## Table officielle de renvoi vers les 9 fiches individuelles (`RJSF-J2-EP-02` à `EP-10`)

Le tableau maître ci-dessous fait correspondre chaque fiche individuelle **`RJSF-J2-EP-02` à `RJSF-J2-EP-10`** (ainsi que l’outil maître **`RJSF-J2-EP-00`**) à son trigramme, sa famille, ses tables SQL exactes, ses lectures matérialisées `ep<Trig>*`, son N2 fournisseur, sa route UI réelle et son préfixe CHUB canonique :

| Réf. v0.1 | Outil / Famille | Intitulé exact de la fiche individuelle | Tables SQL (`"Operations"` / `"Program"`) | Lecture(s) `ep<Trig>*` | N2 fournisseur & `*-sync` | Route UI & Préfixe CHUB |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RJSF-J2-EP-00`** | `PRG-00` · Fam. 0 | Gestion Programme (`PRG_*`) & Ticketing Unifié (`EP_TCK_*`) | `15 PRG_*`, `EP_TCK_*`, `EP_OUT_*`, `EP_NTF_*` | `prg*` (`11`), `epTckSla`, `epOut*` (`3`) | Pool N2 #1 (`5` MW) · `ops-etats-outils` | `/programme` · `CHUB.PRG.*`, `CHUB.OPS.*` |
| **`RJSF-J2-EP-02`** | `EP_EXP` · Fam. 1 | Socle d’Exploitation, Parc Multi-Instances & Manifestes | `EP_EXP_instances`, `EP_EXP_manifests` | `epExpSynthese` | `mnt-deploiement` · `mnt-sync` | `/exploitation/installation` · `CHUB.EXP.CORE.*` |
| **`RJSF-J2-EP-03`** | `EP_INS` · Fam. 1 | Installation, Déploiement Automatisé & Réception | `EP_INS_deployments`, `EP_INS_checks` | `epExpSynthese` | `mnt-deploiement` · `mnt-sync` | `/exploitation/installation` · `CHUB.EXP.INSTALL.*` |
| **`RJSF-J2-EP-04`** | `EP_DST` · Fam. 1 | Catalogue & Distribution Applications N3 (`.rjs-app.tgz`) | `EP_DST_packages`, `EP_DST_releases`, `EP_DST_installations`, `EP_DST_compat_checks` | `epDstCompatibilite`, `epDstMatriceFlotte` | `mnt-distribution-n3` · `mnt-sync` | `/exploitation/catalogue-n3` · `CHUB.EXP.DISTRIB.*` |
| **`RJSF-J2-EP-05`** | `EP_MCO` · Fam. 2 | Travaux de Nuit, Sauvegardes 3-2-1, Rituels & Ordonnanceur | `EP_MCO_nights`, `EP_MCO_backups`, `EP_MCO_rituals`, `EP_MCO_secret_rotations`, `EP_MCO_tasks`, `EP_MCO_runs` | `epMcoEtat`, `prgExploitationStats` | `mco-sauvegardes-rituels`, `ops-mco` · `mco-sync` | `/exploitation/mco`, `/programme/exploitation` · `CHUB.EXP.MCO.*`, `CHUB.OPS.MCO.*` |
| **`RJSF-J2-EP-06`** | `EP_INC` · Fam. 2 | Incidents, 12 Runbooks `I-01..I-12` & Game Day PRA | `EP_INC_runbooks`, `EP_INC_tickets` *(synchro `EP_TCK_tickets`)* | `epIncStatistiques` | `mco-incidents-runbooks` · `mco-sync` | `/exploitation/incidents` · `CHUB.EXP.INCIDENTS.*` |
| **`RJSF-J2-EP-07`** | `EP_SUP` · Fam. 3 | Supervision, 29 Métriques, 12 Alertes, 5 Sondes & SLO | `EP_SUP_metric_catalog`, `EP_SUP_snapshots`, `EP_SUP_alerts`, `EP_SUP_probes`, `EP_SUP_slo_targets`, `EP_SUP_checks` | `epSupAlertesEval`, `epSupSlo` | `sup-metriques-prometheus`, `sup-sondes-slo` · `sup-sync` | `/exploitation/supervision`, `/exploitation/disponibilite` · `CHUB.EXP.SUPERVISION.*` |
| **`RJSF-J2-EP-08`** | `EP_PRF` · Fam. 3 | Performances, Baselines PG 17 & Dimensionnement T1–T4 | `EP_PRF_baselines`, `EP_PRF_benchmarks`, `EP_PRF_sql_health` | `epPrfBaselinesComp` *(+ `FUNC_EP_PRF_dimensionner`)* | `sup-perf-capacite` · `sup-sync` | `/exploitation/performances` · `CHUB.EXP.PERF.*` |
| **`RJSF-J2-EP-09`** | `EP_OUT` / `EP_NTF` · Transv. | Portail Pivot 360°, Sync Familles & Notifications HMAC | `EP_OUT_tools`, `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history`, `EP_NTF_channels`, `EP_NTF_logs` | `epOutSanteLive`, `epOutPivot`, `epOutAvancementFamilles` | `ops-etats-outils`, `ops-savoir` *(Pool N2 #1)* | `/programme/portail` · `CHUB.OPS.ETATS_OUTILS.*`, `CHUB.OPS.NOTIF.*` |
| **`RJSF-J2-EP-10`** | `EP_FRG` · Atelier | Forge Forecast — Atelier N2/N3, Console CHUB & 2IAM | `EP_FID_ids` (`94`), `EP_FID_seq_n3`/`n2`, `EP_IAM_action_logs` *(+ `"2IAM"` `:3430`)* | `FUNC_EP_FID_*`, `FUNC_EP_IAM_*`, `2M_EXT_*` | `5 dev-fab-*`, `3 dev-*`, `ops-2iam` | `/forge`, `/forge/chub` · `CHUB.DEV.*` (`24`), `CHUB.2IAM.*` (`13`) |

## Articulation avec la feuille de route V2 → V3 (`RJSF-ST-02`)

La montée en maturité de la Suite d’Outils d’Exploitation suit exactement les paliers progressifs de la stratégie `RJSF-ST-02` :

- **Déjà acquis en base live (30 décembre 2026)** : topologie Bi-CHUB **`4/4` upstreams** (`:3410` Jambe 1, `:3420` Jambe 2, `:3430` Pivot Autonome `2IAM`, `:3440` Pivot Autonome Financement Option 3A détaché de la Jambe 2), **5 schémas PG 17**, Pool N2 #1 complet (`85 CHUB.OPS.*`), application `programme` (`63 CHUB.PRG.*`), conteneur `exp` (**`58 CHUB.EXP.*`**), renommage intégral **`EP_<TRIG>_*`** déployé sur les **37 tables `"Operations"`** (`0` table `2M_*`) et les **12 tables résultats `EP_res_<TRIG>_*`**, Pivot Autonome **`2IAM` v2.0.0** live sur `:3430` (`"2IAM"`, `31` tables `2M_*`, `13 CHUB.2IAM.*`) et Forge Forecast opérationnel (`24 CHUB.DEV.*`, `/forge/chub` livrée).
- **Fin de V2 (Paliers `2.4` à `2.7`)** : Forge Forecast génère **100 % de la structure cible `1` N3 par outil** (`EP-02` à `EP-10`), branche les synchroniseurs réels **`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`** (`dataOrigin: 'simule' → 'reel'`) et livre les premières versions basiques homogènes de chaque écran `Cadre 1` MPV avec leurs IDs `2IAM` vérifiés (`VCI-MAP = 0`).
- **Ambition V3** : porter les 9 outils spécialisés et l’Outil Programme/Ticketing au niveau de maturité `L4_eprouve_officiel` (niveau de *Mon projet de vie*), faire converger les trigrammes transitoires `EP_FID_*`/`EP_IAM_*` vers le schéma autonome `"2IAM"`, et activer l’exécution autonome supervisée par `2IAM`.

## Référentiel global des Clés Pivots `PF-*` de la Suite d’Outils

| Couche / Onglet `.xlsx` | Plage Clés Pivots `PF-*` | Périmètre couvert dans la Suite d’Outils |
| :--- | :--- | :--- |
| **`01a_IFACE_Cadre0` & `01b_IFACE_Cadre1_MPV_2IAM`** | `PF-IF0-0001..0135`, `PF-IF1-0001..0055` | Coquille Forecast, habitacle `suite-cadre` MPV et directives Front `2IAM` |
| **`02a..02c` (Façade, Serveur & Catalogue CHUB)** | `PF-CHF-0001..0037`, `PF-CHS-0001..0070`, `PF-CHC-0001..0099` | Topologie Bi-CHUB 4/4, bus HTTP/SSE, auth/2FA et catalogue `563` demandes |
| **`04a_J2_CHUB_Instance_SSO`** | `PF-J2I-0001` | Instance dédiée `CHUB #2` (`serveur-jambe2.mjs`, SSO zéro-secret) |
| **`04b_J2_Apps_N3_Exp_Forge`** | `PF-J2A-0001..PF-J2A-0908` | Applications N3 `programme`, `exp` (Familles 1–3) et `forge` (`N3FRG`) |
| **`04c_J2_MW_N2_Exp_Forge`** | `PF-J2N-0001..PF-J2N-1055` | Pool N2 #1 (`ops-*`), `ops-2iam`, lignes `dev-fab-*`, transverses `dev-*` |
| **`04d_J2_m_shell`** | `PF-J2S-0001..PF-J2S-1093` | Enveloppe `m_shell` Jambe 2, contrats `contrat-echange-outils.mjs`, `protocole-ops-event.mjs` |
| **`04e_J2_Moteur2_Prg_Ops`** | `PF-J2M-0001..PF-J2M-1978` | Moteur `#2` : `"Program"` (`98` tables dont `15 PRG_*`) + `"Operations"` (`37` tables `EP_*`), `12 EP_res_*` |
| **`05_Gouvernance_CI_Liv`** | `PF-GOU-0001..PF-GOU-0358` | Garde-fous CI (`controle:moteur`, `controle:moteur2iam`, `topologie:verifier`, `controle:gel-jambe1`, `base:verifier`) |

:::retenir
**Une seule boussole pour toute la Suite** : **`RJSF-J2-EP-00`** fixe le poste de commandement souverain (Programme `PRG_*` + Ticketing `EP_TCK_*`), **`RJSF-J2-EP-01`** fixe les lois communes de l’architecture d’ensemble (`EP_<TRIG>_*`, 1 N3/outil, 1 N2/ligne, 1 `*-sync`/famille), et les **9 fiches `RJSF-J2-EP-02` à `EP-10`** détaillent chaque outil spécialisé dans ce cadre strict.
:::
