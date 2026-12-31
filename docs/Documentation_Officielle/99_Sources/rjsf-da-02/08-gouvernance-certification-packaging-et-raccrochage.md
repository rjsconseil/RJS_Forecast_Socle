---
titre: Cycle de vie, certification 9 critères, packaging et raccrochage Jambe 1
courant: Cycle de vie, certification et raccrochage
chapeau: Comment chaque outil d’exploitation passe de l’état conceptuel à l’exploitation réelle certifiée, comment il est empaqueté en .rjs-app.tgz, comment les neuf critères bloquants verrouillent la qualité et comment la Jambe 2 se raccroche à la Jambe 1 par simple fichier JSON.
image: une ligne de certification industrielle aboutissant à des paquets indépendants et à un interrupteur déclaratif JSON pour raccrocher la Jambe 1 à la demande
pieces: `M_transitions`, `M_states`, `M_app_groups`, `EP_OUT_tool_states`, `OUT-MNT-02`, `PRG-00`, `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`
---
## Cycle de vie verrouillé en base (`M_transitions` · `SQLSTATE 23514`)

Chaque outil d’exploitation progresse dans `EP_OUT_tool_states.lifecyclePhase` selon **8 phases** inscrites dans `M_states` et verrouillées au niveau PostgreSQL 17 par le trigger `M_TRIG_transition_lifecyclePhase` :

`non_demarre` (`L0`) → `conception` (`L1`) → `developpement` (`L1`) → `integration` (`L2`) → `qualification` (`L2`) → `operationnel` (`L3`) ↔ `maintenance` (`L3`) → `deprecie` *(réactivation contrôlée via `maintenance` uniquement)*.

Tout saut d’étape (ex. passer directement de `developpement` à `operationnel` sans `integration` ni `qualification`) est **rejeté directement par PostgreSQL (`SQLSTATE 23514`)**, même en cas de requête SQL directe hors API.

{{figure: cycle-vie-certification-livraison-jambe2 | Chaîne complète de gouvernance : cycle de vie SQL verrouillé, porte de certification en 9 critères, distribution .rjs-app.tgz et topologie déclarative JSON. :: Aucun outil ne passe en production réelle sans franchir les neuf critères vérifiables automatiquement.}}

:::detail Clés Pivots `PF-*` (section)
`M_transitions` (`PF-J2M-0668`) ; `M_states` (`PF-J2M-0649`) ; `M_TRIG_transition_lifecyclePhase` (`PF-J2M-1120`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Porte de certification obligatoire en neuf critères (`N2-C1..C8` + `N3-G1`)

Avant qu’une famille ou un outil d’exploitation ne soit promu en phase `operationnel` (`L3`) avec `dataOrigin = 'reel'`, **neuf critères bloquants** doivent être simultanément verts :

| Critère | Exigence normative bloquante | Vérification automatisée |
|---|---|---|
| **N2-C1 · Unicité transverse** | Exactement `1` module N2 `role: 'transverse'` (`<famille>-sync`) dans la famille ; `0` appel direct des N2 métier vers `EP_OUT_tool_states`. | Registre + `principles.test.mjs` |
| **N2-C2 · Isolation P1–P6** | `0` violation P1 à P6 ; `0` dépendance N2 inter-familles ; `0` couplage `metier → metier`. | `node --test api/test/principles.test.mjs` |
| **N2-C3 · Garde-fou Gel Jambe 1** | Les `1 384` fichiers SHA-256 protégés de la Jambe 1 sont intacts (`0` anomalie, verrou optionnel/rescellable ; mode nominal `bi-jambe` actif ; standard Multi-CHUB vérifié par `controle:multi-chub`). | `npm run controle:gel-jambe1 && npm run controle:multi-chub` |
| **N2-C4 · Zéro calcul JS & DDL** | `0` calcul métier en JavaScript / template Angular et `0` DDL dans `api/src/`. | `controle:calculs-js` + `controle:calculs` + `controle:procedures` |
| **N2-C5 · Nommage moteurs** | `0` préfixe `M_`/`m_` ou `F_`/`f_` hors des deux moteurs. | `npm run controle:moteur -- --verifier` |
| **N2-C6 · Complétude contrat** | `100 %` des champs `requisL3` de la famille fournis et validés (`validerMetriquesFamille`). | Test PG 17 dédié + `DETAIL_360` |
| **N2-C7 · Directives & bascule** | `DIRECTIVES.LIRE` consommé (`freezeActive` honoré) ; `bascule_reel` tracé ; protégé contre `SIMULER`. | Test PG 17 dédié |
| **N2-C8 · Bijection CHUB** | Toutes les demandes présentes dans le catalogue CHUB, contrat TS, JSON Schema, OpenAPI et SDK. | `controle:chub` + `chub:contrats -- --verifier` |
| **N3-G1 · 1 outil = 1 N3 & `M_app_groups`** | Chaque outil est un N3 signé (`sig:app:<outil>`) inscrit dans son unique groupe familial `M_app_groups` ; tout appel N3 inter-familles non autorisé est bloqué par `verifierHabilitation`. | Test PG 17 `m_app_services` |

:::detail Clés Pivots `PF-*` (section)
`validerMetriquesFamille` (`PF-J2S-1000`) ; `M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Packaging modulaire `.rjs-app.tgz` et livraison complète de la Jambe 2

Parce que **1 outil = 1 application N3 dédiée**, chaque outil d’exploitation peut être empaqueté et publié via **`OUT-MNT-02`** (`Maintenance_Distrib`) au format standard **`.rjs-app.tgz`** (manifeste + empreinte SHA-256 + migrations SQL isolées + textes `RJSF TM` + métadonnées `M_app_groups`), avec contrôle anti-collision SQL avant installation et désinstallation sécurisée en deux temps (`RESTRICT 2BP01`). À la livraison d’une **Plateforme Forecast complète** pour une DSI, la Jambe 2 embarque d’usine l’ensemble certifié des outils, tandis que la Jambe 1 arrive vierge d’applications métier.

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Topologie déclarative JSON Bi-CHUB 4/4 — **Mode nominal `bi-jambe` livré et prouvé en V2.0**

La topologie est pilotée déclarativement par **`api/data/plateforme-topologie.json`** (`schema: rjs-plateforme-topologie-v2`, validé par `npm run topologie:verifier`, démarré par `npm start`) selon **quatre modes** ; le mode nominal **`bi-jambe`** fait tourner **4/4 upstreams actifs et sains** (`CHUB #1` `:3410`, `CHUB #2` `:3420`, **Pivot Autonome `2IAM` `:3430`**, **Pivot Autonome `Financement` `:3440`**) derrière le dispatcheur `:3400` / site `:4300` avec SSO zéro-secret, `F_VIEW_integrity = 0` et `2M_VIEW_integrite = 0` :

| Mode JSON (`plateforme-topologie.json`) | Topologie active | Cas d’usage |
|---|---|---|
| **`bi-jambe`** *(nominal V2.0 actif)* | **4 upstreams actifs** : `CHUB #1` `:3410` + `CHUB #2` `:3420` + `2IAM` `:3430` + `Financement` `:3440` (`F_` détaché de J2), SSO zéro-secret. | Production DSI standard : séparation stricte des charges métier, exploitation et moteurs autonomes (extensible en cellules `1k/10k/100k`). |
| **`jambe2-seule`** | Jambe 2 autonome (`:3420`) + Pivot `2IAM` (`:3430`), sans Jambe 1 ni Financement. | Qualification isolée de la suite d’exploitation et de la Forge. |
| **`jambe1-seule`** | Jambe 1 métier (`:3410`) + Pivot `Financement` (`:3440`) + Pivot `2IAM` (`:3430`). | Déploiement métier seul sans poste d’exploitation local. |
| **`federe`** | Serveurs physiques distincts (`SOCLE_PG_URL_EXP`) communiquant via CHUB signé. | Haute volumétrie / sharding physique par suite d’applications ou par cellule. |

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2I-0001..PF-J2I-0003` (04a_J2_CHUB_Instance_SSO) — Onglet(s) : `01a_IFACE_Cadre0`, `02a_CHUB_Facade_Topo`, `04a_J2_CHUB_Instance_SSO`.
:::

## Double évaluation `GIAM Forecast` (Conformité CI vs Autorité du Réel)

Alignée sur **GIAM V6 (Part G)** et **`GIAM Forecast` (`GIAM-FC-01`)**, la gouvernance de la Jambe 2 sépare strictement deux ordres de preuve :

1. **La Conformité mécanique** : vérifiée automatiquement par les `12+` portes CI (`controle:gel-jambe1`, `controle:chub`, `controle:moteur`, `controle:procedures`, `controle:calculs-js`, `controle:etats`, `contrat`, `topologie:verifier`, future `controle:2iam`) et les 9 critères `N2-C1..C8` + `N3-G1`.
2. **L’Autorité du Réel** : mesurée en exploitation réelle (taux de succès des nuits et restaurations 3-2-1, survie réelle de `CHUB #2` lors d’une coupure `CHUB #1`, prise en main par un opérateur indépendant, intégrité live `2M_VIEW_integrite = 0` sur les `209` séquences BPM+Forge (`:3430`) et reconstruction complète d’une instance vierge par `Forge Forecast`).

:::detail Clés Pivots `PF-*` (section)
`PF-J2I-0001..PF-J2I-0003` (04a_J2_CHUB_Instance_SSO) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `04a_J2_CHUB_Instance_SSO`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Feuille de route ordonnée de réalisation (Vagues A à E)

1. **Vague A** *(socle live)* : brancher le collecteur périodique interne de `PRG-00` (`8` champs `familyMetrics`) pour basculer la Famille 0 de `simule` à `reel`.
2. **Vague B** *(priorité 1 — MCO)* : livrer `mco-sync`, `mco-sauvegardes-rituels`, `mco-incidents-runbooks` et les `3` N3 du groupe `grp_mco` (`OUT-MCO-01..03`).
3. **Vague C** *(priorité 2 — Maintenance)* : livrer `mnt-sync`, `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle` et les `3` N3 de `grp_maintenance` (`OUT-MNT-01..03`).
4. **Vague D** *(priorité 3 — Supervision)* : livrer `sup-sync`, `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite` et les `3` N3 de `grp_supervision` (`OUT-SUP-01..03`).
5. **Vague E** *(raccrochage Jambe 1)* : livrer `metier-sync`, activer `plateforme-topologie.json` (Mode B/C/D) et promouvoir le corpus d’exploitation vers la Documentation Officielle via la Porte 8/8.

:::retenir
Cette Bible (`RJSF-DA-02`) verrouille toute l’architecture de la Plateforme Forecast d’Exploitation : du socle PostgreSQL 17 jusqu’aux poupées russes Angular, des 6 sens de communication jusqu’à la certification en 9 critères et au raccrochage JSON.
:::

:::detail Clés Pivots `PF-*` (section)
`champs` (`PF-J2A-0001`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::
