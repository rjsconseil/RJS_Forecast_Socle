---
titre: Pourquoi un troisième moteur sur le calque de M_ et F_
courant: Filiation M_ → F_ → 2M_
chapeau: Ce qui a réussi pour le Moteur du site (M_) puis pour l’extraction du Moteur de Financement (F_) est désormais livré à l’identique pour 2IAM : un troisième moteur boîte noire pur, sans dépendance externe et branchable sur n’importe quel logiciel.
image: trois blocs moteurs alignés sur le même banc — M_ administre le site, F_ arbitre le financement, 2M_ porte le protocole IA ↔ Application
---
## Une même discipline mécanique, trois vocations distinctes

L’architecture de RJS Forecast repose sur un principe éprouvé : **toute capacité structurante complexe devient un moteur boîte noire extractible**, doté d’un préfixe réservé, d’une frontière étanche *Partie Générale / Partie Spécialisée*, de dix organes ordonnés et de **pistons normalisés** (`*_EXT_{0-9}_` en SQL, `*_EXT_{A-Z}_` en JavaScript).

1. **Le Moteur du site (`M_` / `m_shell`, `RJSF-MR-01`)** a fondé le modèle : catalogue interne d’objets, transitions verrouillées, compteurs de versions `O(1)`, lectures 2-RTT à empreintes et prises `M_EXT_*`.
2. **Le Moteur de Financement (`F_` / `f_moteur/`, `RJSF-MR-02`)** a démontré l’extractibilité intégrale : même ossature en 2 parties et 10 organes (`F1–F10`), schéma PostgreSQL 17 dédié **`"Financement"`**, inversion des prises (le moteur devient invité chez l’hôte) et preuve autonome hors Forecast.
3. **Le Moteur `2IAM` (`2M_` / `2m_moteur/` `v2.0.0`, ce manuel)** complète cette trilogie sur la **Jambe 2** : paquet boîte noire **`@2iam/moteur`** (`73` fichiers, `0` dépendance externe hors `node:*`, empreinte `v2.0.0+8f16939ff3c5`), installé dans son schéma PostgreSQL 17 unique **`"2IAM"`** (exact miroir de `"Financement"`), portant la **Partie I Générale 100 % paritaire `M1–M5` / `F1–F5`** et les **cinq piliers purs du protocole `2IAM`** (`2M6` à `2M10`).

## Ce que le Moteur `2IAM` garantit qu’un simple middleware hôte ne garantit pas

Laisser `2IAM` à l’état de middleware applicatif (`ops-2iam`) l’aurait couplé à Forecast, à Angular et aux schémas d’exploitation. En l’industrialisant en **Moteur `2M_` boîte noire** :

- **Agnosticisme absolu vis-à-vis de l’hôte** : aucun mot propre à Forecast (`Forecast`, `CHUB`, `Angular`, `RJSF`, `PRG_`, `EP_`, `Operations`) n’existe dans `2m_moteur/` (vérifié à chaque exécution de `controle:moteur2iam` sur les `73` fichiers moteur et les `1 332` fichiers hôte). Un logiciel tiers en HTML/HTTP pur branche `@2iam/moteur` en quelques lignes via `2m_shell.mjs`.
- **Autonomie « zéro branchement » et SSOT `"2IAM"`** : le moteur démarre seul sur une base PostgreSQL 17 vierge avec `search_path=""` vide, déploie ses **31 tables** (`19` noyau + `12` métier), amorce ses **19 types neutres** et ses **19 contrats de base `'GLOBAL' v0.1`**, et valide sa propre intégrité via `"2M_VIEW_integrite"`. L’ancien doublon V2 `"Operations"."2M_*"` (`2iam-modele-moteur2.sql`) a été **définitivement retiré** : `"2IAM"` est l’unique SSOT `2M_*`.
- **Gouvernance en base avant le code** : la grammaire auto-délimitée (`2M_FUNC_valider_id_2iam`), l’immutabilité des *tombstones* `1..N` (`2M_TRIG_BEF_proteger_seq`), le **Codage par Exception** (`2M_TRIG_BEF_valider_detail`) et l’audit de cohérence (`2M_EXT_6_audit_coherence`) s’appliquent dans PostgreSQL 17, indépendamment de tout client.
- **Performance mesurée en production** : la surface d’exécution *hot path* **`2M_EXT_4_surface_execution`** résout en **1 seule requête indexée** la séquence, le contrôle, les prérequis, le contrat amont, l’état `100 % ISO` et la politique `protocole.iso_strict` (`1,79 ms` médiane / `2,93 ms` P95 sur `40` écrans / `200` contrôles), complétée par la projection RAM contiguë `entries[0..N]` (`< 0,01 ms`).

## Purification protocole pur `v2.0.0` : ce qui est volontairement hors moteur

Lors de la refonte **`v2.0.0`**, deux briques exploratoires des premières spécifications ont été **définitivement retirées** du moteur `2m_moteur/` pour garantir que `2M_` reste un **protocole pur** et non une application métier :

- **Retrait de la Bassine** (`2M_BAS_intentions`, `2M_EXT_4_candidats_bassine`, `2M_EXT_5_epuisement`, réglage `bassine.portee`, `2m_anonymisation.mjs`) : la collecte d’intentions non couvertes, leur anonymisation et l’analyse d’épuisement relèvent d’un processus analytique consommateur/IA hors protocole.
- **Retrait du catalogue de Modes stocké** (`2M_MOD_catalogue`, liste `mode_statut`, réglage `modes.execution`) : zéro perte fonctionnelle. Le protocole `2M9` exécute des **parcours guidés à la volée** (`2M_EXT_L_executerParcours`) avec interpolation `$etapes.*` / `$contexte.*` et branches de reprise (`#8`) ; si un hôte ou un agent souhaite persister ses propres scénarios favoris, il le fait librement dans sa propre couche applicative.
- **Zéro RBAC ni latitude métier dans `2m_moteur/`** : le protocole se branche toujours **en amont de la passerelle hôte** (`CHUB` sur Forecast), en parallèle exact de l’IHM. L’authentification, les droits et la délégation restent 100 % souverains côté hôte.

## Comparaison synthétique des trois moteurs de Forecast

| Axe architectural | Moteur du site (`M_`) | Moteur de Financement (`F_`) | Moteur `2IAM` (`2M_` `v2.0.0`) |
| :--- | :--- | :--- | :--- |
| **Paquet boîte noire** | `@rjs/moteur-site` | `@rjs/moteur-financement` | **`@2iam/moteur`** (`2m_moteur/`, 73 fichiers, 0 dép.) |
| **Schéma PG 17 (SSOT)** | `public` (J1) / `"Program"` (J2) | `"Financement"` (isolé) | **`"2IAM"`** (unique, exact miroir de `"Financement"`) |
| **Tables en schéma** | Noyau + applicatif hôte | Noyau + tables financières | **31 tables** (`19` noyau `2M1–2M5` + `12` métier `2M6–2M10`) |
| **Préfixe noyau / JS** | `M_*` / `m_*` | `F_*` / `f_*` | **`2M_*`** / **`2M_<TRIG>_*`** · fichiers `2m_*` · JS `_2m_*`/`_2M_*` |
| **Rôle vis-à-vis de l’hôte** | Hôte souverain | Invité autonome | **Invité autonome** en amont de la passerelle (`CHUB` / HTTP) |
| **Pistons SQL ordonnés** | `M_EXT_{0-9}_*` | `F_EXT_{0-9}_*` | **`2M_EXT_{0-9}_*`** (**8 prises 0** + **10 étages 1..6** + `7..9`) |
| **Pistons JS à lettre** | `M_EXT_{C,G,H,T,L}_*` (5) | `F_EXT_{C,G,H,L,T}_*` (5) | **`2M_EXT_{C,G,H,L,T,P,R,E}_*`** (**8 familles** `_2M_LETTERS`) |
| **Contrôle statique CI** | `scripts/controle-moteur.mjs` | `f_moteur/f_control.mjs` | **`2m_moteur/2m_control.mjs`** (`0` anomalie / 1 405 fichiers) |
