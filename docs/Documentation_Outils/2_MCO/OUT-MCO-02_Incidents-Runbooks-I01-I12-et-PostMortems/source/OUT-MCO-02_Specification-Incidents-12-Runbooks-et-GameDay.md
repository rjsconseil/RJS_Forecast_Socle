# `OUT-MCO-02` — Outil Incidents, 12 Runbooks Guidés (`I-01`–`I-12`), Game Day & Post-mortems (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `2_MCO` — Maintien en Condition Opérationnelle (MCO) |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #352`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation/incidents` (Phases MPV `01/02`, `?runbook=I-xx`, rendu `rjs-suite-markdown-view`, téléch. `.md`, ponts KB & Preuve) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `2_MCO` `cycles`, `.astra-closing-banner` P1, `+ Nouveau` `<kbd>+</kbd>`, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Schéma isolé `"Operations"` (+ ponts vers `"Program"`) |
| **Préfixes SQL / OM** | `EXP_INC_*` (`eir`, `eit`) |
| **Domaine CHUB** | `CHUB.EXP.INCIDENTS.*` (**8 demandes** dont `+CAPITALISER_KB` et `+PREUVE_PROGRAMME` V2) |
| **Verrouillage SQL** | Triggers `M_transitions` (`SQLSTATE 23514`) sur `EXP_INC_tickets.status` |
| **Manuels liés** | `RJSF-ME-02` (§7 Runbook complet de gestion des 12 incidents) · Extension `EXT-DOC-04` (Game Days) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2N-0001..PF-J2N-1006` · `PF-J2M-0001..PF-J2M-1977` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-MCO-02` est le **centre d'intervention guidée en cas d'incident** et la **plateforme d'exercices PRA (Game Day)** de RJS Forecast. Il embarque nativement les **12 fiches runbook complètes (`I-01` à `I-12`)** issues de `RJSF-ME-02 §7`, chacune dotée de sa gravité (`P1`/`P2`/`P3`), sa catégorie, son symptôme, sa cause probable, sa commande de diagnostic et au minimum 4 étapes de remédiation ordonnées.

Fonctionnalités actuellement livrées :
- **Arbre de triage rapide (< 2 min)** : 6 filtres thématiques (`Tous les 12 runbooks`, `Refus démarrage / CSP I-01/I-07`, `/api/health 503 I-02/I-03`, `HTTP 403/404/429 I-04/I-05/I-08`, `409/SSE/Perf PG I-06/I-09/I-10`, `Nuit/Intégrité PRA I-11/I-12`) + recherche plein-texte par symptôme, code ou commande.
- **Lancement d'un incident réel ou d'un exercice Game Day (`isDrill: true`)** directement depuis une fiche runbook, pré-remplissant gravité, code runbook et liste d'étapes.
- **Checklist interactive horodatée** : chaque validation d'étape enregistre l'horodatage, l'opérateur et la note d'exécution dans `completedSteps` (`jsonb`) et fait progresser le statut selon le graphe légal (`ouvert → diagnostic → remediation → resolu → clos`).
- **Verrouillage SQL inaltérable** : toute transition illégale (ex. `ouvert → clos` direct sans résolution) est rejetée par PostgreSQL (`SQLSTATE 23514` via `M_transitions`).
- **Export Post-mortem structuré** : génère un document Markdown normalisé (`schema: rjs-forecast-postmortem/1.0`) incluant contexte d'instance, runbook suivi, chronologie complète des étapes et bilan préventif.

---

> **Clés Pivots `PF-*` (section)** : `M_transitions` (`PF-J2M-0668`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.

## 2. Catalogue des 12 Runbooks embarqués (`seed-exp.mjs`)

| Code | Gravité | Domaine | Symptôme de référence |
|---|---|---|---|
| `I-01` | `P1` | Base & Démarrage | Refus démarrage API (`BASE_NON_INSTALLEE` / version SQL divergente) |
| `I-02` | `P1` | PostgreSQL | `/api/health` en `503` — indisponibilité PostgreSQL ou disque saturé |
| `I-03` | `P1` | Intégrité 4 schémas | Anomalie `base:verifier` (`M_VIEW_garanties` ou `M_VIEW_orphelins`) |
| `I-04` | `P2` | Sécurité / Auth | Vague `HTTP 403` / échec CSRF / `SOCLE_ALLOWED_ORIGINS` |
| `I-05` | `P2` | Étanchéité CHUB | Appels `HTTP 404` hors-CHUB ou régression Frontière #1 |
| `I-06` | `P2` | Concurrence | Rafales `HTTP 409 CONFLICT` (conflits de révision optimiste) |
| `I-07` | `P1` | Sécurité HTTP | Blocage CSP / nonces styles / rupture proxy TLS |
| `I-08` | `P2` | Protection Débit | Déclenchement `HTTP 429` (`chub_rate_limit` / saturation client) |
| `I-09` | `P2` | Temps réel & Perf | Perte flux SSE (`/api/chub/flux`) ou `LISTEN/NOTIFY` déconnecté |
| `I-10` | `P2` | Mémoire & PG 17 | Latence p95 dégradée, pression cache LRU ou bloat MVCC PG 17 |
| `I-11` | `P2` | Travail de nuit | Échec ou retard du travail de nuit (`nuit.json` / sauvegarde) |
| `I-12` | `P1` | PRA / Restauration | Corruption logique ou perte de données nécessitant restauration complète |

---

> **Clés Pivots `PF-*` (section)** : `seed-exp.mjs` (`PF-J2A-0551`) ; `M_VIEW_garanties` (`PF-J2M-0470`) ; `M_VIEW_orphelins` (`PF-J2M-0471`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 3. Modèle de données, procédure SQL et contrat CHUB

### 3.1 Tables & procédure (`exp-moteur2.sql`)
- `"Operations"."EXP_INC_runbooks"` (`eir`) : `code` (unique), `severity`, `category`, `symptom`, `probableCause`, `diagnosticCmd`, `remediationSteps` (`jsonb`).
- `"Operations"."EXP_INC_tickets"` (`eit`) : `instanceId` (FK), `runbookCode`, `isDrill`, `code` (`INC-001`, ...), `severity`, `title`, `symptom`, `status`, `openedAt`, `resolvedAt`, `closedAt`, `completedSteps` (`jsonb`), `postmortem`.
- **`FUNC_EXP_INC_statistiques` / `PROC_EXP_INC_statistiques`** (`expIncStats`) : calcule `ticketsTotal`, `incidentsOuverts`, répartition `P1`/`P2`/`P3`, `incidentsResolus`, `incidentsClos`, `exercicesTotal`, **`mttrMinutes`** (MTTR moyen), `runbooksTotal` (12), `runbooksEprouves` et **`couvertureRunbooksPct`**.

### 3.2 Demandes CHUB (`8`)
- `CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER` (`GET /api/exp/incidents/runbooks`)
- `CHUB.EXP.INCIDENTS.TICKETS.LISTER` (`GET /api/exp/incidents/tickets`)
- `CHUB.EXP.INCIDENTS.TICKETS.CREER` (`POST /api/exp/incidents/tickets`, idempotent)
- `CHUB.EXP.INCIDENTS.TICKETS.AVANCER_ETAPE` (`POST /api/exp/incidents/tickets/:id/etapes`, révision)
- `CHUB.EXP.INCIDENTS.TICKETS.CLOTURER` (`POST /api/exp/incidents/tickets/:id/cloturer`, révision)
- `CHUB.EXP.INCIDENTS.TICKETS.EXPORTER_POSTMORTEM` (`GET /api/exp/incidents/tickets/:id/postmortem`)
- `CHUB.EXP.INCIDENTS.CAPITALISER_KB` *(V2)* (`POST /api/exp/incidents/tickets/:id/capitaliser-kb`, idempotent — publie un article `PRG_kb_articles` depuis un incident résolu ou clos)
- `CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME` *(V2)* (`POST /api/exp/incidents/tickets/:id/preuve-programme`, idempotent — consigne une preuve `game_day` ou `test_terrain` sur `RJSF-ME-02`)

---

> **Clés Pivots `PF-*` (section)** : `exp-moteur2.sql` (`PF-J2A-0891`) ; `FUNC_EXP_INC_statistiques` (`PF-J2A-0894`) ; `PROC_EXP_INC_statistiques` (`PF-J2A-0903`) ; `CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER` (`PF-J2A-0584`) ; `GET /api/exp/incidents/runbooks` (`PF-J2A-0674`) ; `CHUB.EXP.INCIDENTS.TICKETS.LISTER` (`PF-J2A-0589`) ; `GET /api/exp/incidents/tickets` (`PF-J2A-0675`) ; `CHUB.EXP.INCIDENTS.TICKETS.CREER` (`PF-J2A-0587`) ; *+12 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 4. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`socle/v2-outils-mpv`, Thread `T2B`, `api/src/modules/exp/demandes-mco-v2.mjs`) connecte directement le centre d'incidents à la Supervision (`OUT-SUP-01`), au MCO (`OUT-MCO-01`) et au poste Pilotage Programme (`OUT-MCO-03`) :

1. **Grammaire Cockpit MPV `01 / 02` & Rail droit `.astra-rail`** :
   - Rubrique `2_MCO` (`data-part="cycles"`), alerte `.astra-closing-banner` dès qu'un incident `P1` est ouvert, filtres de triage dans le module `Affiner`, créations Incident / Game Day dans `+ Nouveau` (`<kbd>+</kbd>`) et `Créer`.
2. **Ouverture directe par paramètre d'URL `?runbook=I-xx`** :
   - Les liens d'escalade depuis `OUT-SUP-01` (Alertes actives) ou `OUT-MCO-01` (Nuit en échec `?runbook=I-11`) ouvrent automatiquement le tiroir de la fiche runbook ciblée avec bouton immédiat « Déclarer incident / Game Day avec ce runbook ».
3. **Rendu éditorial `<rjs-suite-markdown-view>` & Téléchargement `.md` du post-mortem** :
   - Le post-mortem généré (`rjs-forecast-postmortem/1.0`) s'affiche désormais avec un rendu Markdown structuré XSS-safe (titres, listes, blocs code copiables) via le composant partagé `rjs-suite-markdown-view` et propose un bouton de **téléchargement direct du fichier `.md`** en plus de la copie presse-papiers.
4. **Deux demandes passerelles `EXP ↔ PRG` en 1 clic** :
   - **`CHUB.EXP.INCIDENTS.CAPITALISER_KB`** : transforme en 1 clic tout incident résolu ou clos (`status ∈ {resolu, clos}`) en article publié dans `"Program"."PRG_kb_articles"` (catégorie `postmortem` pour un Game Day, `incident_resolu` sinon), consultable immédiatement dans `/programme/connaissance`.
   - **`CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME`** : enregistre en 1 clic une preuve terrain (`game_day` si `isDrill`, sinon `test_terrain`) rattachée au livrable **`RJSF-ME-02`** dans Pilotage Programme, alimentant ainsi directement la Porte de Promotion 8/8.

---

> **Clés Pivots `PF-*` (section)** : `api/src/modules/exp/demandes-mco-v2.mjs` (`PF-J2A-0547`) ; `CHUB.EXP.INCIDENTS.CAPITALISER_KB` (`PF-J2A-0582`) ; `CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME` (`PF-J2A-0583`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 5. Preuves vérifiées en v2.0

- `api/test/exp-p1-socle-mco.test.mjs` + tests V2 MCO (`demandes-mco-v2.mjs`) prouvant : rejet SQL `23514` sur `ouvert → clos`, déroulement complet des étapes, export Markdown `# Post-mortem INC-001`, calcul `couvertureRunbooksPct`, refus de capitalisation KB avant résolution, création article `PRG_kb_articles` et création preuve `RJSF-ME-02`.
- Vitest `exp.spec.ts` + E2E Chromium `--exp` vérifiant `?runbook=I-xx`, rendu `rjs-suite-markdown-view` et conformité MPV Clair/Sombre.

> **Clés Pivots `PF-*` (section)** : `demandes-mco-v2.mjs` (`PF-J2A-0547`) ; `PRG_kb_articles` (`PF-J2M-0720`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J2M-0668` | `M_transitions` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0551` | `seed-exp.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0470` | `M_VIEW_garanties` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0471` | `M_VIEW_orphelins` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0891` | `exp-moteur2.sql` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0894` | `FUNC_EXP_INC_statistiques` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0903` | `PROC_EXP_INC_statistiques` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0584` | `CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0674` | `GET /api/exp/incidents/runbooks` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0589` | `CHUB.EXP.INCIDENTS.TICKETS.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0675` | `GET /api/exp/incidents/tickets` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0587` | `CHUB.EXP.INCIDENTS.TICKETS.CREER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0703` | `POST /api/exp/incidents/tickets` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0585` | `CHUB.EXP.INCIDENTS.TICKETS.AVANCER_…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0706` | `POST /api/exp/incidents/tickets/:id…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0586` | `CHUB.EXP.INCIDENTS.TICKETS.CLOTURER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0705` | `cloturer` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0588` | `CHUB.EXP.INCIDENTS.TICKETS.EXPORTER…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0676` | `postmortem` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0582` | `CHUB.EXP.INCIDENTS.CAPITALISER_KB` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0704` | `capitaliser-kb` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0720` | `PRG_kb_articles` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0583` | `CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0707` | `preuve-programme` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0547` | `api/src/modules/exp/demandes-mco-v2…` | `04b_J2_Apps_N3_Exp_Forge` |
| *+1 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
