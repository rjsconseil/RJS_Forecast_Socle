---
titre: Paliers 2.4 à 2.7 — Bootstrap des 3 Familles d’Outils et Porte d’Ouverture V3
courant: Paliers 2.4 à 2.7 & Porte V3
chapeau: Les trois familles d’outils d’exploitation sont structurées à 100 % par Forge Forecast en V1 basique, ce qui valide la Forge et ouvre proprement la V3.
image: trois familles d’outils alignées sortant du même moule Forge, suivies du portique de passage V3
---
## Palier `2.4` — Bootstrap Famille 1 (`Maintenance` : `OUT-MNT-01..03`)

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.4.1`** | **Structure 100 % générée par Forge (`MNT`)** — Génération par Forge des N3 Maintenance, de leurs lignes N2 et du transverse unique `mnt-sync` relié à `EP_OUT_tool_states` | 100 % structure conforme norme `ST-01` & groupe `grp_maintenance` |
| **`2.4.2`** | **Fonctionnalités V1 basiques Maintenance** — Fonctions essentielles : inventaire/manifeste (`MNT-01`), catalogue N3 (`MNT-02`), état base/moteurs (`MNT-03`) + tags `2IAM` | Tests PG 17 `"Operations"` verts · synchro `mnt-sync` prouvée |
| **`2.4.3`** | **Interfaces V1 basiques MPV (`MNT`)** — Écrans V1 basiques des 3 outils Maintenance sur Cadre 1 MPV + mise à jour `PF-* ↔ ID 2IAM` | Parcours UI V1 vert + visibilité live dans Pilotage Programme |

## Palier `2.5` — Bootstrap Famille 2 (`MCO` : `OUT-MCO-01..03`)

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.5.1`** | **Structure 100 % générée par Forge (`MCO`)** — Génération par Forge des N3 MCO, de leurs lignes N2 et du transverse unique `mco-sync` | 100 % structure conforme norme `ST-01` & groupe `grp_mco` |
| **`2.5.2`** | **Fonctionnalités V1 basiques MCO** — Fonctions essentielles : nuits/3-2-1 (`MCO-01`), incidents/runbooks (`MCO-02`), ordonnanceur/tickets/KB (`MCO-03`) + tags `2IAM` | Tests PG 17 verts · escalade basique vers `programme` prouvée |
| **`2.5.3`** | **Interfaces V1 basiques MPV (`MCO`)** — Écrans V1 basiques des 3 outils MCO sur Cadre 1 MPV + mise à jour `PF-* ↔ ID 2IAM` | Parcours UI V1 vert + état MCO remonté dans `EP_OUT_tool_states` |

## Palier `2.6` — Bootstrap Famille 3 (`Supervision` : `OUT-SUP-01..03`) & Validation Forge

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.6.1`** | **Structure 100 % générée par Forge (`SUP`)** — Génération par Forge des N3 Supervision, de leurs lignes N2 et du transverse unique `sup-sync` | 100 % structure conforme norme `ST-01` & groupe `grp_supervision` |
| **`2.6.2`** | **Fonctionnalités V1 basiques Supervision** — Fonctions essentielles : métriques/alertes (`SUP-01`), sondes/SLO (`SUP-02`), baselines PG 17 (`SUP-03`) + tags `2IAM` | Tests PG 17 verts · 4 transverses `*-sync` opérationnels |
| **`2.6.3`** | **Interfaces V1 basiques MPV & Validation Officielle Forge** — Écrans V1 basiques des 3 outils Supervision ; **preuve atteinte : Forge Forecast a généré 100 % de la structure de tous les outils d’exploitation** | **FORGE FORECAST VALIDÉE À 100 %** · Suite complète V1 en ligne |

## Palier `2.7` — Alignement Rétroactif, Synchro 3-Voies & Porte d’Ouverture V3

**Objectif** : clore la V2 proprement par une passe récursive d’alignement et franchir la porte officielle vers la V3.

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.7.1`** | **Ré-harmonisation récursive du code plateforme** — Application contrôlée des arbitrages de nommage et des noms technologiques GIAM sur le code plateforme (sans régression sur la Jambe 1) | `npm run check` + 100 % tests unitaires & E2E PG 17 verts |
| **`2.7.2`** | **Synchronisation intégrale `Excel ↔ .md ↔ PDF ↔ SSOT "2IAM"`** — Régénération complète des 18 `.md`, du `.xlsx`, des PDF officiels et du SSOT `"2IAM"` (`2M_pivots_registre`, `2M_seq_mapping`, `2M_mapping_pivots`, `2M_elements_detail`) | Audit 3-voies + `2M_EXT_6_audit_coherence = 0` · `0` orphelin `PF-*` ou `2IAM` |
| **`2.7.3`** | **Porte de Validation V2 Finale → Ouverture de la V3** — Attestation de clôture V2 (Forge validée + 100 % outils/interfaces en V1 basique + moteur `2IAM` `:3430` et Financement `:3440` live) ; lancement de la **V3** (**maturité complète de tous les outils** au niveau de la plateforme + **généralisation du pilotage `2IAM` v2.0.0** à 100 % des outils matures) | Feu vert Roosevelt · Tag officiel **Fin V2 / Ouverture V3** |

:::retenir
**En 7 paliers (21 sous-étapes atomiques)**, on arrive en V3 sans aucun saut risqué — tout en conservant **`2.8` et `2.9` en réserve** si un chantier demande une étape intermédiaire supplémentaire.
:::

## Table de correspondance des Clés Pivots (`PF-*`)

| Plage / Clé Pivot | Élément piloté par les paliers `2.1` à `2.7` | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-J2A-0001..PF-J2A-0907` | **Applications N3 (`forge`, `programme`, `exp`)** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Middlewares N2 (Forge, Pool #1 & `*-sync`)** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1977` | **Moteur 2 (`Program` + `Operations` + Mapping)** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-IF1-0001..PF-IF1-0051` | **Cadre 1 MPV & Directives 2IAM Front** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-CHF-0001..PF-CHF-0037` | **Façade Bi-CHUB & Topologie JSON** | `02a_CHUB_Facade_Topo` |
| `PF-GOU-0001..PF-GOU-0343` | **Gouvernance CI, Garde-fous & Livraison** | `05_Gouvernance_CI_Liv` |
