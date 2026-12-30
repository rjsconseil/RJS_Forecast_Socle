---
titre: Synthèse des trois volumes thématiques et boussole de pilotage
courant: Synthèse des 3 piliers
chapeau: Comment utiliser conjointement RJSF-ST-01, RJSF-ST-02 et RJSF-ST-03 pour conduire chaque sous-palier jusqu’à l’ouverture de la V3.
image: trois piliers qui soutiennent le passage V2 → V3 sans dette ni régression
---
## Articulation des trois volumes thématiques

| Pilier | Document | Objet exact | Sortie attendue en fin de V2 |
| :--- | :--- | :--- | :--- |
| **1. Nommage** | `RJSF-ST-01` | Espace `Forecast` → Standardisation des **Objets** → Contexte **1–2 lettres** des **Variables** · Granularité saine · Génération par mots-clés | Norme ratifiée, intégrée dans Forge Forecast et vérifiée par garde-fou CI |
| **2. Paliers** | `RJSF-ST-02` | Bascule incrémentale maîtrisée en **7 paliers (`2.1` à `2.7`)** × 3 sous-étapes `.1 / .2 / .3` (marge `2.8`–`2.9`) | 100 % structure des outils générée par Forge + V1 basiques outils/interfaces + porte V3 verte |
| **3. Boucle IA** | `RJSF-ST-03` | Concepts **GIAM** dans le code · Pré-structuration **2IAM** (V2 → V3) · **Modèle à 2 Tables** (`PF-* ↔ ID 2IAM` + `Type & Propriétés`) & **Codage par exception** | Boucle 360° `PDF ↔ PF-* ↔ Table 1 ↔ Table 2` (standard *de facto* + surcharges acceptées) prête pour le moteur 2IAM en V3 |

## Règles de gouvernance quotidienne de la fin de V2

1. **Un seul palier actif à la fois** : on ne passe jamais au palier `2.(x+1)` tant que les trois sous-étapes `2.x.1`, `2.x.2` et `2.x.3` n’ont pas franchi leurs critères de validation (tests PG 17, build Angular, CI verte, 0 régression).
2. **Sécurité avant vitesse** : si un sous-palier touche trop de surfaces simultanément, on le scinde immédiatement (les paliers de réserve `2.8` et `2.9` existent pour cela) plutôt que de risquer de fragiliser le code.
3. **Stabilité à vie des Clés Pivots** : dès le palier `2.1.1`, un registre persistant `pivots-registre.json` fige les clés `PF-*` existantes afin que les références dans les 32+ PDF, les 18 `.md`, le classeur `.xlsx` et la table de mapping `2IAM` ne subissent plus jamais de décalage.
4. **Synchronisation systématique** : chaque fin de palier `.3` met à jour le triptyque (`Excel ↔ .md ↔ PDF`) et la table de mapping `PF-* ↔ ID 2IAM`.

## Table de correspondance des Clés Pivots (`PF-*`)

| Plage / Clé Pivot | Élément d’architecture couvert par la stratégie | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille & Habitacle Cadre 0** | `01a_IFACE_Cadre0` |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV & Directives 2IAM** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB & Topologie JSON** | `02a_CHUB_Facade_Topo` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (Forge, Prog, Exp)** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Forge & Pool #1)** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J1M-0001..PF-J1M-1625` | **Jambe 1 · Moteur 1 (`M_` #1 · `public`)** | `03e_J1_Moteur1_public` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (`M_` #2 · `Program`/`Ops`)** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, CI & Livraison** | `05_Gouvernance_CI_Liv` |
