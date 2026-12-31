---
titre: Modèle de données — 15 tables PRG_* et tables Operations
courant: 15 tables PRG_* & Operations
chapeau: L’intégralité du modèle persistant de l’Outil Programme & Ticketing : 15 tables PRG_* dans le schéma "Program", les tables de ticketing et de support dans "Operations", les procédures SQL pures et les transitions verrouillées en base.
image: un double socle PostgreSQL 17 séparant la gouvernance durable ("Program") des faits opérationnels ("Operations")
pieces: PRG_programs, PRG_deliverables, PRG_kb_articles, PRG_role_assignments, EP_TCK_tickets, EP_TCK_events, M_transitions
---
## Partitionnement en deux schémas (`Moteur #2`)

Conformément à l’installateur `base-de-donnees/installation/programme-exploitation.mjs`, le Moteur `#2` (Jambe 2) sépare strictement deux schémas PostgreSQL 17 (isolés automatiquement en `"Program_<sch>"` et `"Operations_<sch>"` dans les tests parallèles) :

- **Le schéma `"Program"`** héberge le noyau `M_` #2, la copie greffée du socle N0–N2 historique et les **15 tables `PRG_*`** de gouvernance programme, savoir durable, pièces jointes et RBAC. Le préfixe **`PRG_*`** est volontairement exclu de `EP_<TRIG>_*` car son objet — piloter l’ensemble des programmes Forecast — transcende la seule exploitation technique.
- **Le schéma `"Operations"`** héberge toutes les tables opérationnelles normées en **`EP_<TRIG>_*`**, dont les tables de ticketing unifié **`EP_TCK_tickets`** et **`EP_TCK_events`**, les tables du Pivot 360° **`EP_OUT_*`**, les tables d’ordonnancement **`EP_MCO_*`**, les notifications **`EP_NTF_*`** et les relevés **`EP_SUP_checks`**.

## Dictionnaire des 15 tables `PRG_*` (`"Program"`)

Toutes les tables sont déclarées via `M_EXT_C_schema` (Object Management `OM`), dotées de `user_id`, `id`, `revision`, `ord`, de clés étrangères contrôlées et de contraintes `CHECK` vérifiées par `npm run base:verifier` :

| # | Table SQL (`"Program"`) | Collection JS / Kind | Propriétaire N2 | Colonnes métier structurantes |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **`PRG_programs`** | `programs` / `program` | `ops-gouvernance` | `code`, `title`, `vision`, `status` (`actif\|en_pause\|cloture\|archive`), `targetRepoDir`, `officialRepoDir`, `closedAt`, `archivedAt`, `closureSummary` |
| 2 | **`PRG_streams`** | `streams` / `stream` | `ops-gouvernance` | `programId`, `code`, `title`, `nature` (`gouvernance\|app_n3\|infra\|documentation`), `waveOrder`, `status` |
| 3 | **`PRG_projects`** | `prgProjects` / `prgProject` | `ops-gouvernance` | `programId`, `streamId`, `code`, `title`, `level`, `priority` (`P0..P3`), `ownerRole`, `status`, `dependsOn[]`, `promptRef`, `envelopeId`, `startDate`, `dueDate`, `plannedHours`, `spentHours`, `budgetCents` |
| 4 | **`PRG_project_tasks`** | `projectTasks` / `projectTask` | `ops-gouvernance` | `programId`, `projectId`, `dependsOnTaskId`, `code`, `title`, `owner`, `status`, `priority`, `startDate`, `dueDate`, `weight`, `isMilestone`, `plannedHours`, `spentHours`, `completedAt` |
| 5 | **`PRG_risks`** | `risks` / `risk` | `ops-gouvernance` | `programId`, `projectId`, `code`, `title`, `category`, `probability`, `impact`, `residualProbability`, `residualImpact`, `status`, `mitigationPlan`, `owner`, `closedAt` |
| 6 | **`PRG_deliverables`** | `deliverables` / `deliverable` | `ops-gouvernance` | `programId`, `projectId`, `code`, `title`, `deliverableType`, `maturityStage`, `validationStatus`, `sourcePath`, `pdfPath`, `sha256Source`, `sha256Pdf`, `pagesCount`, `syncStatus`, `lastSyncedAt` |
| 7 | **`PRG_sections`** | `deliverableSections` / `deliverableSection` | `ops-gouvernance` | `deliverableId`, `sectionCode`, `title`, `depthLevel` (`contour\|detaille\|exhaustif\|eprouve`), `isExtension`, `notes` |
| 8 | **`PRG_evidences`** | `evidences` / `evidence` | `ops-gouvernance` | `deliverableId`, `evidenceType` (`test_terrain\|pr_ci\|benchmark\|game_day\|audit`), `summary`, `commandOrRef`, `result` (`pass\|partial\|fail`), `recordedAt` |
| 9 | **`PRG_gaps`** | `gaps` / `gap` | `ops-gouvernance` | `programId`, `deliverableId`, `category` (`profondeur\|cas_limite\|hors_perimetre\|evolution_outil_prg`), `severity` (`bloquant\|majeur\|mineur`), `title`, `description`, `status`, `resolvedAt` |
| 10 | **`PRG_promotion_checks`** | `promotionChecks` / `promotionCheck` | `ops-gouvernance` | `deliverableId`, `criterionCode` (`C1..C8`), `label`, `passed`, `checkedAt`, `comment` |
| 11 | **`PRG_decisions`** | `decisions` / `decision` | `ops-gouvernance` | `programId`, `code`, `title`, `proposal`, `decisionStatus` (`en_attente\|valide\|a_reprendre\|remplacee`), `decidedAt`, `rationale`, `options`, `chosenOptionCode`, `supersededById` |
| 12 | **`PRG_kb_articles`** | `kbArticles` / `kbArticle` | `ops-savoir` | `programId`, `deliverableId`, `code`, `title`, `category`, `status` (`brouillon\|publie\|archive`), `summary`, `content`, `tags[]`, `sourceTicketId`, `sourceTicketCode`, `sourceToolCode`, `runbookCode`, `publishedAt` |
| 13 | **`PRG_kb_revisions`** | `kbRevisions` / `kbRevision` | `ops-savoir` | `articleId`, `revisionNumber`, `title`, `summary`, `content`, `category`, `status`, `tags[]`, `author`, `changeNote`, `capturedAt` |
| 14 | **`PRG_attachments`** | `opsAttachments` / `opsAttachment` | `ops-savoir` | `entityType`, `entityId`, `filename`, `mimeType`, `sizeBytes`, `sha256`, `storageRelPath`, `status`, `uploadedBy`, `uploadedAt`, `deletedAt`, `notes` |
| 15 | **`PRG_role_assignments`** | `opsRoleAssignments` / `opsRoleAssignment` | `ops-savoir` | `subjectId`, `subjectType`, `roleCode`, `scopeProgramId`, `active`, `grantedBy`, `grantedAt`, `notes` |

## Tables `"Operations"` portées par le Pool N2 #1

En complément des 15 tables `PRG_*`, l’Outil Programme & Ticketing opère sur **11 tables opérationnelles** dans `"Operations"` (toutes nommées selon le standard `EP_<TRIG>_*`) :

| Trigramme | Tables SQL (`"Operations"`) | Collection JS | Propriétaire N2 | Rôle exact |
| :---: | :--- | :--- | :--- | :--- |
| **`TCK`** | **`EP_TCK_tickets`** (`24` ch.), **`EP_TCK_events`** (`7` ch.) | `ep_tck_tickets`, `ep_tck_events` | `ops-tickets` | Ticketing unifié, assignation, `firstResponseAt`, lien bidirectionnel `externalIncidentId` ↔ `EP_INC_tickets`, journal d’événements |
| **`OUT`** | **`EP_OUT_tools`** (`25` ch.), **`EP_OUT_tool_states`** (`66` ch.), **`EP_OUT_tool_capabilities`** (`17` ch.), **`EP_OUT_tool_state_history`** (`15` ch.) | `ep_out_tools`, `ep_out_tool_states`, `ep_out_tool_capabilities`, `ep_out_tool_state_history` | `ops-savoir` (`tools`) & `ops-etats-outils` (Pivot) | Portail des outils autonomes et Zone d’échange Pivot 360° (48 `familyMetrics`, capacités et journal chronologique) |
| **`MCO`** | **`EP_MCO_tasks`** (`14` ch.), **`EP_MCO_runs`** (`8` ch.) | `ep_mco_tasks`, `ep_mco_runs` | `ops-mco` | Ordonnanceur Cron, tâches planifiées et journal des exécutions réelles/simulées (avec ouverture auto de ticket) |
| **`NTF`** | **`EP_NTF_channels`** (`12` ch.), **`EP_NTF_logs`** (`12` ch.) | `ep_ntf_channels`, `ep_ntf_logs` | `ops-savoir` | Canaux d’alerting externe (`webhook`, `ntfy`, `slack`, `discord`, `email_spool`) et journal d’expédition HMAC |
| **`SUP`** | **`EP_SUP_checks`** (`9` ch.) | `ep_sup_checks` | `ops-mco` | Captures de supervision multi-moteurs (disponibilité Moteur #1 & #2, RSS Mo, connexions PG 17) |

## Procédures SQL pures (`0` calcul en JS)

L’ensemble des agrégats, notes de maturité, plannings Gantt, matrices 5×5, indicateurs SLA et consolidations Pivot 360° sont calculés nativement dans PostgreSQL 17 (`programme-moteur2.sql` + `ops-n2-moteur2.sql`) avec invalidation `O(1)` multi-schémas :

| Script SQL | Fonction SQL | Table résultat / Lecture nommée | Rôle analytique |
| :--- | :--- | :--- | :--- |
| `programme-moteur2.sql` | `FUNC_PRG_livrables_scores` | `PRG_res_livrables_scores` / `prgLivrablesScores` | Maturité `/100`, sections détaillées, preuves, porte `pretPromotion` |
| `programme-moteur2.sql` | `FUNC_PRG_feuille_route` | `PRG_res_feuille_route` / `prgFeuilleRoute` | Avancement `%` et blocages par vague/chantier |
| `programme-moteur2.sql` | `FUNC_PRG_exploitation_stats` | `PRG_res_exploitation_stats` / `prgExploitationStats` | Jointure inter-schémas Tickets, MTTR, KB, MCO, Outils et Sondes |
| `programme-moteur2.sql` | `FUNC_PRG_cockpit` | `PRG_res_cockpit` / `prgCockpit` | Synthèse exécutive par programme (maturité, arbitrages, auto-évolution) |
| `programme-moteur2.sql` | `FUNC_PRG_auto_evolution` | `PRG_res_auto_evolution` / `prgAutoEvolution` | Carnet d’auto-évolution de `PRG-00` (`category = 'evolution_outil_prg'`) |
| `programme-moteur2.sql` | `FUNC_PRG_chemin_critique` | `PRG_res_chemin_critique` / `prgCheminCritique` | Avancement pondéré, jalons en retard, dépendances amont et santé projet |
| `programme-moteur2.sql` | `FUNC_PRG_risques_matrice` | `PRG_res_risques_matrice` / `prgRisquesMatrice` | Exposition 5×5, taux de mitigation et score max/moyen par programme |
| `ops-n2-moteur2.sql` | `FUNC_PRG_projets_gantt` / `charge` | `PRG_res_projets_gantt` / `prgProjetsGantt`, `prgProjetsCharge` | Planning Gantt, retards, heures prévues/consommées et surcharge (`overloaded`) |
| `ops-n2-moteur2.sql` | `FUNC_PRG_risques_analyse` / `comite` | `prgRisquesAnalyse`, `prgComiteSynthese` | Réduction brut → résiduel `%` et météo comité (`vert\|ambre\|rouge`) |
| `ops-n2-moteur2.sql` | `FUNC_EP_TCK_sla` | `EP_res_TCK_sla` / `epTckSla` | SLA `P1–P4`, conformité `%`, MTTA, MTTR et ventilations IA/Outil/Humain |
| `ops-n2-moteur2.sql` | `FUNC_EP_OUT_sante_live` / `pivot_360` / `avancement_familles` | `epOutSanteLive`, `epOutPivot`, `epOutAvancementFamilles` | Santé live Portail, consolidation 360° par outil et synthèse par famille |
| `ops-n2-moteur2.sql` | Lectures directes SQL (`5`) | `FUNC_EP_SAV_kb_rechercher`, `kb_suggerer`, `recherche_globale`, `FUNC_PRG_projet_audit`, `FUNC_EP_TCK_incidents_unifies`, `FUNC_EP_OUT_matrice_croisee_n2`, `FUNC_EP_MCO_cle_verrou` | Plein texte français `ts_headline`, `Cmd+K`, audit `M_object_meta`, union `TCK↔INC`, verrou consultatif |

## Verrouillage par `M_transitions` (`SQLSTATE 23514`)

Neuf automates d’états sont enregistrés dans `M_states` / `M_transitions` du Moteur `#2` et protégés par triggers PostgreSQL avant écriture (rejet immédiat `SQLSTATE 23514` sur toute transition illégale, même hors API) :

- **`PRG_programs.status`** : `actif ↔ en_pause → cloture → archive` (état `archive` strictement terminal, aucun retour arrière).
- **`PRG_deliverables.maturityStage`** : `brouillon_md → ebauche_pdf → en_approfondissement → eprouve_terrain → pret_promotion → promu_officiel` (retour autorisé en `en_approfondissement` avant promotion officielle).
- **`PRG_deliverables.validationStatus`** : `brouillon → soumis_validation → valide` (ou `a_reprendre → soumis_validation`).
- **`PRG_project_tasks.status`** : `a_faire`, `en_cours`, `bloque`, `termine`, `annule` (`annule` terminal).
- **`PRG_risks.status`** : `identifie`, `attenue`, `materialise`, `clos` (réouverture contrôlée vers `identifie`).
- **`PRG_decisions.decisionStatus`** : `en_attente`, `a_reprendre`, `valide`, `remplacee` (`remplacee` terminal, chaîné via `supersededById`).
- **`PRG_kb_articles.status`** : `brouillon → publie ↔ archive`.
- **`EP_TCK_tickets.status`** : `nouveau → qualifie → en_cours → resolu → clos` (retour `resolu → en_cours` autorisé ; `clos` terminal).
- **`EP_OUT_tool_states.lifecyclePhase`** : `non_demarre → conception → developpement → integration → qualification → operationnel ↔ maintenance → deprecie`.
