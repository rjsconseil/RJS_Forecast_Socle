---
titre: Gouvernance, porte de promotion 8/8, KB et RBAC
courant: Gouvernance, Porte 8/8 & RBAC
chapeau: Les mécanismes de conduite de programme de PRG-00 : planification Gantt et charge SQL, risques brut et résiduel, porte de promotion bloquante C1..C8, arbitrages ADR, Base de Connaissance vivante et sécurité RBAC 5 rôles.
image: une chaîne de qualité verrouillée où aucun livrable ne passe officiel sans ses 8 critères C1..C8 ni preuve terrain
pieces: PRG_promotion_checks, PRG_decisions, PRG_kb_articles, PRG_kb_revisions, PRG_attachments, PRG_role_assignments
---
## Programmes, Gantt, Charge et Budget `j2::`

Le middleware métier **`ops-gouvernance`** (`16` demandes `CHUB.OPS.GOUVERNANCE.*`) assure la rigueur d’un outil de pilotage industriel tout en restant 100 % motorisé par SQL :

- **Cycle formel des programmes** : chaque programme (`PRG_programs`) porte ses répertoires cibles (`targetRepoDir`, `officialRepoDir`) et traverse un cycle audité jusqu’à `cloture` (avec synthèse de clôture `closureSummary` et horodatage `closedAt`) puis `archive`.
- **Planification Gantt & Chemin critique (`FUNC_PRG_projets_gantt`, `FUNC_PRG_chemin_critique`)** : chaque projet (`PRG_projects`) déclare ses dépendances inter-projets (`dependsOn[]`), ses dates et son budget ; chaque tâche (`PRG_project_tasks`) porte un poids (`weight >= 1`), un statut de jalon (`isMilestone`), une dépendance amont (`dependsOnTaskId`), des heures prévues et consommées. Le chemin critique SQL calcule l’avancement pondéré, compte les jalons en retard et attribue automatiquement la santé projet (`sain`, `vigilance`, `critique`).
- **Suivi de charge & surconsommation (`FUNC_PRG_projets_charge`)** : consolide les heures planifiées et consommées des tâches (avec repli sur le niveau projet), calcule le taux de consommation (`burnRatioPct`), la variance horaire et le drapeau `overloaded`.
- **Enveloppes financières `j2::`** : via `CHUB.PRG.PROJETS.ENVELOPPE.CREER` et `CHUB.PRG.PROJETS.BUDGET.LIRE`, un projet programme peut ouvrir une enveloppe budgétaire dans l’**unique Moteur de Financement `F_`** sous l’espace de noms isolé `j2::`, exactement comme une application métier de la Jambe 1.
- **Synthèse Comité & Audit projet (`FUNC_PRG_comite_synthese`, `FUNC_PRG_projet_audit`)** : exporte instantanément la météo comité (`vert`, `ambre`, `rouge`) et retrace l’historique chronologique de toutes les créations/modifications depuis `M_object_meta`.

## Risques 5×5 brut vs résiduel et Arbitrages ADR

### Matrice des risques brut / résiduel (`PRG_risks`)

Chaque risque est coté deux fois sur une grille `5×5` (`probability × impact` de `1` à `25`) :
- **Exposition brute** (`probability × impact`) avant mesures ;
- **Exposition résiduelle** (`residualProbability × residualImpact`) après exécution du plan de mitigation (`mitigationPlan`).

La fonction SQL **`FUNC_PRG_risques_analyse`** mesure par programme le nombre de risques critiques (`>= 15`) bruts et résiduels, le gain moyen en points et le taux global de réduction d’exposition (`reductionExpositionPct`). En cas de matérialisation, `CHUB.PRG.RISQUES.ESCALADER` transforme immédiatement le risque en ticket d’exploitation tracé dans `EP_TCK_tickets`.

### Registre des arbitrages ADR (`PRG_decisions`)

Chaque décision d’architecture enregistre la proposition (`proposal`), les options comparées (`options`), l’option retenue (`chosenOptionCode`), le motif (`rationale`) et peut être exportée en Markdown normé (`CHUB.PRG.DECISIONS.MARKDOWN`). Lorsque l’architecture évolue, on n’efface jamais l’historique : `CHUB.OPS.GOUVERNANCE.DECISIONS.REMPLACER` crée le nouvel ADR, lie `supersededById` et verrouille l’ancien ADR à l’état terminal **`remplacee`**.

## Porte de Promotion bloquante 8/8 (`C1..C8`)

Aucun livrable (`PRG_deliverables`) ne peut basculer de `98_Travail` (ou `04_Forecast_Exploitation_v0.1`) vers la Documentation Officielle scellée sans franchir la **Porte de Promotion 8/8** (`PRG_promotion_checks`), calculée en SQL par `FUNC_PRG_livrables_scores` :

| Critère | Intitulé bloquant | Vérification associée |
| :---: | :--- | :--- |
| **`C1`** | Périmètre complet couvert | Toutes les sections requises présentes dans `PRG_sections` |
| **`C2`** | Profondeur technique validée | Sections au niveau `detaille`, `exhaustif` ou `eprouve` |
| **`C3`** | Preuve terrain horodatée | Au moins 1 entrée `result = 'pass'` dans `PRG_evidences` |
| **`C4`** | Zéro lacune bloquante | `0` entrée ouverte de sévérité `bloquant` dans `PRG_gaps` |
| **`C5`** | Synchronisation SHA-256 disque | Empreintes `sha256Source` et `sha256Pdf` alignées (`corpus-sync`) |
| **`C6`** | Qualité éditoriale PDF | Compilation `construire.mjs` à **`0 défaut(s)`** et `0 sommaire décalé` |
| **`C7`** | Cohérence croisée corpus | Alignement vérifié avec la cartographie et les documents officiels |
| **`C8`** | Validation responsable programme | Acte souverain humain (`admin_programme` ou `chef_projet`, interdit aux agents IA) |

La formule SQL de **`scoreDixieme`** (notée de `0` à `100`, soit `/10` au dixième) combine de façon transparente le stade de maturité (jusqu’à `40` pts), le ratio de critères `C1..C8` validés (`32` pts), les preuves terrain réussies (`16` pts), la synchronisation SHA-256 (`6` pts) et la profondeur des sections (`6` pts), pénalisés de `-10` pts par lacune bloquante ouverte (plafond `-25` pts). Le booléen `pretPromotion` ne passe à `true` que lorsque **`criteresValides = 8` et `gapsBloquants = 0`**.

## Base de Connaissance, Pièces jointes et RBAC

### Base de Connaissance (`PRG_kb_articles` & `PRG_kb_revisions`)

Gérée par le middleware transverse **`ops-savoir`**, la Base de Connaissance constitue la mémoire technique partagée de toute la Jambe 2 :
- **Recherche plein texte française PostgreSQL 17** (`FUNC_EP_SAV_kb_rechercher`) : indexation `to_tsvector('french', ...)`, classement `ts_rank_cd` et surlignage natif `ts_headline` ;
- **Suggestion automatique à l’ouverture d’un ticket** (`FUNC_EP_SAV_kb_suggerer`) : remonte immédiatement les runbooks et post-mortems pertinents dès la saisie ou la réception d’un `RJSF-OPS-EVENT` ;
- **Historique de révisions, diff LCS et restauration** (`PRG_kb_revisions`) : chaque édition fige une révision complète consultable ligne à ligne (`CHUB.OPS.KB.REVISIONS.DIFF`) et restaurable en un clic (`RESTAURER`) ;
- **Recherche globale fédérée `Cmd+K`** (`FUNC_EP_SAV_recherche_globale`) : interroge d’une seule requête SQL les projets, tâches, livrables, risques, tickets, articles KB, outils du portail ainsi que les fournisseurs branchés par extension P6 (`opsRechercheFournisseurs`, tels les instances et incidents de `exp`).

### Pièces jointes SHA-256 (`PRG_attachments`) et lecture documentaire contrôlée

Tout ticket ou preuve terrain peut recevoir des pièces jointes (captures, rapports JSON, journaux, extraits PDF) stockées hors base avec empreinte SHA-256, plafond paramétrable (`opsSavoir.tailleMaxPieceJointeKo`, défaut `5 120 Ko`) et suppression logique tracée. La consultation des documents du dépôt (`CHUB.OPS.DOCUMENTS.LIRE`) est strictement cantonnée à la liste blanche `docs/`.

### Matrice RBAC granulaire à 5 rôles (`PRG_role_assignments`)

Définie dans `shared/produit/rbac-ops.mjs` (`24` permissions nommées), la matrice RBAC est évaluée côté serveur par `ops-savoir.exigerPermissionOps` avant toute mutation sensible :

| Rôle RBAC | Gouvernance & ADR | Porte `C1..C8` & Clôture | Tickets & OPS-EVENT | KB (Brouillon / Publier) | MCO réel (`execFile`) | Pivot 360° (Comm. / Piloter) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`admin_programme`** | Oui | Oui | Oui | Oui / Oui | Oui | Oui / Oui |
| **`chef_projet`** | Oui | Oui | Oui | Oui / Oui | Non | Oui / Oui |
| **`exploitant_mco`** | Preuves | Non | Oui | Oui / Oui | Oui | Oui / Non |
| **`observateur`** | Lecture | Non | Lecture | Lecture | Non | Lecture |
| **`agent_ia`** | Preuves | **Interdit** | **Émettre OPS** | **Brouillon seul** | **Interdit** | **Comm. seule** |

Chaque compte travaille dans ses propres données : sans attribution restrictive, il y a le rôle `admin_programme`. L'exécution réelle d'une commande MCO demande en plus d'être administrateur du site, quel que soit le rôle RBAC. Une attribution vaut dans les données du compte où elle est enregistrée.

:::attention Souveraineté humaine garantie
Un acteur portant le rôle **`agent_ia`** peut observer, déposer une preuve terrain, rédiger un brouillon KB, publier la santé d’un outil ou ouvrir un ticket/évolution via `CHUB.OPS.EMETTRE`. Il lui est **strictement interdit côté serveur** d’arbitrer un ADR, de valider la porte `C8`, de clôturer un programme, d’exécuter une commande MCO réelle ou de modifier la matrice RBAC.
:::
