---
titre: Avant de commencer
chapeau: Pourquoi cette spécification est la porte d’entrée obligatoire avant toute formalisation ou implémentation des modules N2 de chaque famille d’outils d’exploitation, et comment elle s’articule avec RJSF-DE-01 et RJSF-DE-02.
---
## Tenir la complexité d’un bassin N2 multi-familles

La Plateforme Forecast d’exploitation — la **Jambe 2** spécifiée dans {{DE-01 § 1}} et rendue pleinement autonome dans {{DE-02 § 1}} — n’est pas une simple application isolée. Elle héberge une **suite complète d’outils d’exploitation** répartis en **cinq familles** (`pilotage_programme`, `maintenance`, `mco`, `supervision`, `metier`), destinée à être livrée en standard avec chaque plateforme nue Forecast.

À mesure que les outils spécialisés se multiplient, le principal risque architectural n’est ni PostgreSQL ni l’interface Angular : c’est **l’explosion combinatoire de la couche N2**. Si douze ou quinze modules N2 métier spécialisés écrivaient chacun librement dans les tables de pilotage, ouvraient leurs propres tickets et appelaient les modules de gouvernance en ordre dispersé, le bassin N2 deviendrait rapidement illisible, couplé et impossible à maintenir.

La présente spécification **`RJSF-DE-03`** tranche cette complexité **a priori** par une règle d’architecture claire, stricte et non négociable :

1. **Un orchestre à deux versants hermétiques.** D’un côté, les **5 middlewares N2 du Pilotage Programme** (**Pool N2 #1**) constituent l’application N3 maîtresse `Pilotage_Programme_Core`, véritable **orchestrateur et maître de tous les fournisseurs**. De l’autre, **chaque famille d’outils d’exploitation** rassemble ses propres modules N2 spécialisés.
0. **Paysage N2 & Multi-CHUB 4/4 (V2.0).** En live V2.0, `MIDDLEWARES_EXPLOITATION_N2` réunit **`14` middlewares N2** (`6 ops-*` dont le pivot `ops-etats-outils` et le pont `ops-2iam` + `8 dev-*` du Bassin Forge, soit `99` demandes = `85 CHUB.OPS.*` + `14 CHUB.2IAM.*` sur `564` demandes `CHUB_CATALOGUE` + `6 CHUB.MOTEUR_FINANCEMENT.*`), articulés avec les **2 Pivots Autonomes hors-jambe** (`2IAM` `:3430`, `Financement` `:3440` détaché de la Jambe 2) et la vue commune `chubStacks` (`docs/socle/MULTI-CHUB.md`). Les `4` transverses `*-sync` (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`) et les `9` N2 métier de famille décrits aux chapitres 5 à 8 constituent la **spécification cible** (seul `ops-etats-outils` est implémenté en V2.0).
2. **Une unique table de communication pivot.** Tous les états, niveaux de maturité, conformités, indicateurs SLO, capacités et métriques spécialisées transitent par la zone d’échange centrale `"Operations"."EP_OUT_tool_states"` (épaulée par `EP_OUT_tool_capabilities` et `EP_OUT_tool_state_history`), détenue en propriété exclusive P2 par le middleware N2 transverse **`ops-etats-outils`**.
3. **Un seul et unique module N2 `transverse` obligatoire par famille.** Dans chaque famille d’outils d’exploitation, **un unique module N2 transverse** (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`) concentre la synchronisation de tous les modules N2 métier de sa famille, valide les données contre le contrat canonique **`RJSF-TOOL-EXCHANGE-1.0`**, porte l’ensemble des écritures vers la table de communication pivot et redescend les directives du Programme vers sa famille.

## Position de `RJSF-DE-03` dans le corpus d’exploitation

| Référence | Rôle dans le corpus | Ce qu’il fixe |
|---|---|---|
| `RJSF-DE-01` *(v0.6)* | Architecture cible bi-jambe | La Plateforme nue DSI (`M_ #1` + `F_` unique + `M_ #2`), les 5 familles N3 et la trajectoire produit. |
| `RJSF-DE-02` *(v0.1)* | Architecture de phase Jambe 2 autonome | La coupure temporaire de la Jambe 1 (`SOCLE_MODE=jambe2-seule`), le gel Jambe 1 et le raccrochage JSON. |
| **`RJSF-DE-03`** *(v1.0, ce document)* | **Spécification normative des échanges & du bassin N2** | **La hiérarchie complète des modules N2 de la Jambe 2**, la règle de l’unique N2 transverse par famille, le contrat `RJSF-TOOL-EXCHANGE-1.0` (`48` champs `familyMetrics`), la simulation et la bascule vers le réel. |

## Comment utiliser ce document pour la suite des chantiers

Ce document a été conçu comme **porte d’entrée opérationnelle** pour les chantiers à venir :

- **Avant de spécifier ou coder un module N2 transverse de famille** (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`), appliquer le gabarit obligatoire du chapitre 5 et le contrat de famille des chapitres 6 et 7.
- **Avant de coder un module N2 métier d’outil** (`mnt-deploiement`, `mco-sauvegardes-rituels`, `sup-sondes-slo`…), consulter les chapitres 6, 7 et l’Annexe A pour connaître les champs exacts qu’il doit produire pour le synchroniseur de sa famille.
- **Pendant la phase de conception**, exploiter le simulateur intégré (`CHUB.OPS.ETATS_OUTILS.SIMULER`) qui alimente le pivot en `dataOrigin = 'simule'` ; chaque futur module N2 fera basculer automatiquement ses outils en `dataOrigin = 'reel'` dès son premier branchement, sans jamais modifier le Pilotage Programme.

:::image
Dans un port industriel moderne, aucun cargo ne décharge directement ses conteneurs dans les bureaux de la capitainerie. Chaque terminal spécialisé (hydrocarbures, conteneurs, vrac, passagers) dispose d’**un unique chef de quai** qui contrôle les manifestes, pèse chaque lot selon le bordereau normalisé et transmet un état consolidé unique au tableau de bord central de la capitainerie — puis redescend les consignes d’accostage à ses grues. Ici, la capitainerie est `Pilotage_Programme_Core`, le tableau de bord central est `EP_OUT_tool_states` (`ops-etats-outils`), et chaque chef de quai est l’**unique module N2 transverse de sa famille**.
:::

:::retenir
`RJSF-DE-03` fixe le socle contractuel qui rend gouvernable un bassin de plus de vingt modules N2 : **5 N2 côté Pilotage Maître**, **1 table pivot centrale**, **1 unique N2 transverse obligatoire par famille** et **48 indicateurs métier normalisés**.
:::

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-02 · RJSF-DE-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2S-0001..PF-J2S-1093` (04d_J2_m_shell) ; `PF-J2M-0001..PF-J2M-1978` (04e_J2_Moteur2_Prg_Ops).
:::
