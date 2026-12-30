---
titre: Le Pool N2 #1 de l’Orchestrateur Pilotage Programme
chapeau: Anatomie détaillée des cinq middlewares N2 qui composent l’outil maître Pilotage_Programme_Core, leur maillage bidirectionnel 360° autour de la table EP_OUT_tool_states et les garde-fous anti-boucles qui garantissent la stabilité du système.
image: une étoile à cinq branches centrée sur ops-etats-outils où chaque changement d’état d’un outil déclenche exactement les bons réflexes dans la gouvernance, les tickets, le MCO et le savoir
pieces: `ops-etats-outils`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `EP_OUT_tool_states`, `EP_OUT_tools`, `EP_TCK_tickets`, `EP_MCO_tasks`, `PRG_gaps`, `PRG_evidences`, `CHUB.OPS.POOL.CAPACITES.LIRE`
---
## Composition du Pool N2 #1 (`v1.1.0`) : 2 transverses + 3 métier

L’application N3 maîtresse **`Pilotage_Programme_Core`** (`api/src/modules/programme/index.mjs`) ne porte aucune table propre ni aucun calcul métier en JavaScript. Elle orchestre les **5 middlewares N2** du Pool N2 #1, enregistrés dans l’ordre P6 strict au sein du point d’extension isolé `api/src/modules/exploitation/index.mjs` (hors fichiers gelés de la Jambe 1) :

| Ordre | Module N2 | Rôle P6 | Tables propriétaires (`26` tables) | Demandes `CHUB.OPS.*` | Responsabilité maîtresse |
|---|---|---|---|---:|---|
| `1` | **`ops-savoir`** | `transverse` | `PRG_kb_articles`, `PRG_kb_revisions`, `PRG_attachments`, `PRG_role_assignments`, `EP_OUT_tools`, `EP_NTF_*` (`7`) | `31` | RBAC 5 rôles, Base KB (`tsvector` + diff), pièces jointes SHA-256, Portail outils, alerting externe, `Cmd+K` et introspection du Pool. |
| `2` | **`ops-etats-outils`** | `transverse` | **`EP_OUT_tool_states`**, **`EP_OUT_tool_capabilities`**, **`EP_OUT_tool_state_history`** (`3`) | `16` | **Pivot 360°** : zone d’échange centrale, contrat 5 familles, simulation/bascule réel, directives descendantes et 3 calculs SQL 360°. |
| `3` | **`ops-gouvernance`** | `metier` | `PRG_programs`, `PRG_streams`, `PRG_projects`, `PRG_project_tasks`, `PRG_risks`, `PRG_deliverables`, `PRG_sections`, `PRG_evidences`, `PRG_gaps`, `PRG_promotion_checks`, `PRG_decisions` (`11`) | `16` | Pilotage programmes/projets, Gantt SQL, charge, risques 5×5 brut/résiduel, livrables L0–L4, porte 8/8, ADR, exports comité et pont `F_`. |
| `4` | **`ops-tickets`** | `metier` | `EP_TCK_tickets`, `EP_TCK_events` (`2`) | `12` | Cycle de vie tickets verrouillé `M_transitions`, SLA MTTA/MTTR SQL, unification `EP_INC_tickets` et bus `RJSF-OPS-EVENT v1.0`. |
| `5` | **`ops-mco`** | `metier` | `EP_MCO_tasks`, `EP_MCO_runs`, `EP_SUP_checks` (`3`) | `10` | Ordonnanceur cron autonome (`pg_try_advisory_lock`), whitelist `execFile` (`shell:false`) et supervision live. |

Le Pool N2 #1 expose **`85` demandes `CHUB.OPS.*`** (et **`14` middlewares N2** au total avec `ops-2iam` et les `8` modules `dev-*` Forge = **`98` demandes** `85 CHUB.OPS.*` + `13 CHUB.2IAM.*`, sur **`563` demandes `CHUB_CATALOGUE`** live incluant `6 CHUB.MOTEUR_FINANCEMENT.*` sur `:3440` et `8/13 CHUB.2IAM.*` routées vers `:3430`), découvrables dynamiquement par tout client ou futur module via `CHUB.OPS.POOL.CAPACITES.LIRE`.

:::detail Clés Pivots `PF-*` (section)
`api/src/modules/programme/index.mjs` (`PF-J2A-0243`) ; `api/src/modules/exploitation/index.mjs` (`PF-J2S-0002`) ; `CHUB.OPS.POOL.CAPACITES.LIRE` (`PF-J2S-0093`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04d_J2_m_shell`.
:::

## Maillage bidirectionnel 360° autour de la table de communication

La valeur centrale du pivot `ops-etats-outils` tient au fait qu’il n’est pas une table morte consultée occasionnellement : il est **connecté activement dans les deux sens** avec chacun des quatre autres modules N2 du Pilotage.

{{figure: maillage-360-pool-pilotage | Maillage bidirectionnel 360° des cinq middlewares N2 du Pool #1 autour du pivot ops-etats-outils. :: Toute mutation d’état d’un outil réel se propage via onToolStateChange vers ops-savoir, ops-gouvernance, ops-tickets et ops-mco ; inversement, chaque acte métier de ces quatre modules enrichit la table de communication.}}

### Réactions sortantes du Pivot vers les 4 N2 (`onToolStateChange`)

Dès qu’un outil réel (via son module N2 transverse de famille) publie un état, un battement en dégradation ou un blocage dans `EP_OUT_tool_states`, `ops-etats-outils` notifie les écouteurs P6 `onToolStateChange` (si le levier `opsEtatsOutils.autoPropagerVersN2` est actif) :

| Module récepteur | Déclencheur exact | Action automatique exécutée | Garde-fou & paramétrage |
|---|---|---|---|
| **`ops-savoir`** | Tout changement d’état ; passage en `crit` ou `bloque` | Synchronise la météo live de `EP_OUT_tools` (`healthStatus`, `liveMetrics`) et expédie une alerte externe P1 via `notifierAlerte`. | Ne déclenche l’alerte externe qu’en mode `reel` (jamais sur données simulées) et sur transition vers `crit`. |
| **`ops-gouvernance`** | `operationalStatus = 'bloque'`, `blockers.length > 0`, ou non-conformité critique (`ciPipelineStatus = 'rouge'`, `securityAuditStatus = 'non_conforme'`, `isolationStatus = 'non_conforme'`) | Ouvre une lacune bloquante dans `PRG_gaps`, rattachée automatiquement au programme et au livrable de l’outil. | Paramètre `opsGouv.autoCreerLacuneSurBlocageOutil` (`true` par défaut) ; déduplication par titre ouvert ; ignoré sur simulation. |
| **`ops-tickets`** | `healthStatus = 'crit'`, `operationalStatus = 'bloque'`, ou `errorBudgetRemainingPct <= 0` | Ouvre ou déduplique un ticket incident `P1`/`P2` lié à l’outil (`sourceToolCode`, `component`, balise `pivot:<toolCode>:<statut>`). | Paramètre `opsTickets.autoOuvrirTicketSurOutilCritique` (`true` par défaut) ; déduplication déterministe (`ticket_deduplicated`) ; ignoré sur simulation. |
| **`ops-mco`** | Tout changement d’état d’un outil | Évalue instantanément la couverture MCO (`mco_coverage_evaluated` : nombre de tâches actives et en échec pour cet outil). | Lecture pure OM O(1) ; remonte immédiatement un défaut de couverture MCO dans le compte-rendu de propagation. |

### Signaux entrants des 4 N2 vers le Pivot (`enregistrerSignalN2` & extensions)

Symétriquement, les quatre autres middlewares N2 enrichissent continuellement le pivot et consomment ses vues :

- **`ops-gouvernance`** : chaque ajout de preuve terrain (`ajouterPreuve`) sur un livrable lié à un outil enregistre un événement `n2_gouvernance` dans `EP_OUT_tool_state_history` ; les vues `syntheseCockpit` et `exporterComitePilotage` (JSON & Markdown) intègrent le bloc consolidé `avancementOutilsFamilles`.
- **`ops-tickets`** : `detailTicket` joint le contexte live `toolState` de l’outil ; toute création de ticket ciblant un outil suivi ou tout événement `RJSF-OPS-EVENT v1.0` (`onOpsEvent`) met à jour `lastEventNature`, `lastEventAt` et journalise `n2_tickets` dans le pivot.
- **`ops-mco`** : chaque exécution `executerTacheMco` sur un outil enregistre un signal `mco_run` (`n2_mco`) qui actualise la santé consolidée ; `listerTachesMco` renvoie la synthèse `etatsOutils` du pivot.
- **`ops-savoir`** : fournit `opsRbacVerifier` (matrice 5 rôles) et `opsCatalogueOutilsSource` (`EP_OUT_tools` + manifeste disque) au pivot ; reçoit en retour les résultats `tool_state` et `tool_capability` dans `Cmd+K` (`opsRechercheFournisseurs`) et les métriques enrichies dans `PortalCardContract` (`opsSanteFournisseurs`).

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `opsEtatsOutils.autoPropagerVersN2` (`PF-J2N-0141`) ; `ops-savoir` (`PF-J2N-0163`) ; `EP_OUT_tools` (`PF-J2M-0714`) ; `notifierAlerte` (`PF-J2N-0231`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `PRG_gaps` (`PF-J2M-0719`) ; *+11 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Garantie mathématique contre les boucles infinies

Un maillage bidirectionnel 360° mal conçu risquerait une récursion infinie (*Outil → Pivot → Ticket → Pivot → Ticket…*). Le Pool N2 #1 verrouille ce risque par **trois invariants mécaniques** :

1. **Séparation des portes d’entrée.** Seules les actions initiées côté Outil ou Programme (`communiquerEtatOutil`, `battementOutil`, `declarerBlocageOutil`, `piloterEtatOutil`, `transitionnerPhaseOutil`) déclenchent `onToolStateChange`. La porte interne **`enregistrerSignalN2`** (appelée par `ops-gouvernance`, `ops-tickets`, `ops-mco`) passe `cibleSavoirSeul: true` et ne ré-invoque jamais les N2 métier.
2. **Marqueurs d’origine transactionnels.** Tout ticket ouvert par réaction pivot porte `_depuisPivotOutil: true`, empêchant `creerTicket` de renvoyer un signal `ticket_sync` vers le pivot.
3. **Idempotence et déduplication déterministes.** Chaque réaction automatique (`PRG_gaps`, `EP_TCK_tickets`) vérifie d’abord l’existence d’une entrée ouverte portant la même balise de déduplication avant toute création.

:::retenir
Les 5 middlewares du Pool N2 #1 constituent un écosystème 360° **déjà implémenté et vérifié sur PostgreSQL 17** (`47/47` tests PASS). Aucune modification du Pool N2 #1 n’est nécessaire lorsqu’un nouveau module N2 de famille vient se brancher sur la table pivot.
:::

:::detail Clés Pivots `PF-*` (section)
`ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `creerTicket` (`PF-J2A-0331`) ; `PRG_gaps` (`PF-J2M-0719`) ; `EP_TCK_tickets` (`PF-J2M-0710`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::
