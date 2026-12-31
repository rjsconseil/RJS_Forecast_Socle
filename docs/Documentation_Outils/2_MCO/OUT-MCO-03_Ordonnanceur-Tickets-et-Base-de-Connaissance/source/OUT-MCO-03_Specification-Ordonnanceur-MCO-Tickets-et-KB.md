# `OUT-MCO-03` — Outil Ordonnanceur MCO, Tickets/Incidents & Base de Connaissance Vivante (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `2_MCO` — Maintien en Condition Opérationnelle (MCO) |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #346`, `#347`, `#349`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interfaces Web** | `/programme/exploitation` (Ordonnanceur Liste/Calendrier MCO + Pause/Reprise), `/programme/tickets`, `/programme/connaissance` (KB Markdown + édition inline) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `Opérations & Savoir` teinte `cycles`, `+ Nouveau` `<kbd>+</kbd>`, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Tables dans `"Operations"` (`EXP_*`) et `"Program"` (`PRG_kb_articles`) |
| **Préfixes SQL / OM** | `EXP_tickets` (`tck`), `EXP_ticket_events` (`tev`), `EXP_mco_tasks` (`mco`), `EXP_mco_runs` (`run`), `EXP_supervision_checks` (`sup`), `PRG_kb_articles` (`kba`) |
| **Domaine CHUB** | `CHUB.PRG.TICKETS.*` (6) · `CHUB.PRG.KB.*` (5) · `CHUB.PRG.MCO.*` (**5**, +`TACHES.MODIFIER` V2) · `CHUB.PRG.SUPERVISION.*` (2) |
| **Protocole inter-outils** | `rjs-forecast-tool/1.0` & `rjs-forecast-kb/1.0` (`shared/produit/protocole-outils.mjs`) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2N-0001..PF-J2N-1006` · `PF-J2M-0001..PF-J2M-1977` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-MCO-03` est le **moteur opérationnel intégré au poste de commandement `/programme`** reliant dans une boucle fermée :
1. **L'ordonnanceur MCO à exécution réelle sécurisée** (`EXP_mco_tasks` + `EXP_mco_runs`) :
   - Pré-peuplé avec **9 tâches MCO (`MCO-01` à `MCO-09`)** couvrant intégrité 4 schémas, sauvegardes 3-2-1, synchro nuit, préchauffage caches SQL, épreuve restauration, nettoyage MVCC, audit SBOM, contrôle corpus officiel et revue rotation secrets.
   - Exécution réelle sur le poste via **`execFile` sans shell** (`api/src/modules/exploitation/commun/corpus-sync.mjs`) restreinte à une **liste blanche fermée de 7 commandes** (`base:verifier`, `base:sauvegarder`, `base:preparer`, `base:nettoyer`, `nuit`, `docs:officielle:verifier`, `sbom:generer`), avec masquage automatique des URLs PostgreSQL et jetons dans les sorties.
   - En cas d'échec d'une tâche marquée `autoOpenTicketOnFail: true`, ouvre **automatiquement** un ticket incident `P1` lié à l'exécution (`linkedTicketId`).
2. **La gestion complète des Tickets & Incidents** (`EXP_tickets` + `EXP_ticket_events`) :
   - Workflow à 5 états verrouillés en SQL par `M_transitions` (`nouveau → qualifie → en_cours → resolu → clos`, réouverture contrôlée `resolu → en_cours`).
   - Fil chronologique complet d'événements (`creation`, `commentaire`, `statut`, `diagnostic`, `capitalisation_kb`), saisie de la cause racine et de la résolution.
3. **La Base de Connaissance vivante** (`PRG_kb_articles`) :
   - **Capitalisation en 1 clic** depuis tout ticket `resolu` ou `clos` (`CHUB.PRG.TICKETS.CAPITALISER_KB`), établissant un lien bidirectionnel `EXP_tickets.kbArticleId ↔ PRG_kb_articles.sourceTicketId`.
   - Recherche plein-texte, filtrage par catégorie (`procedure`, `runbook`, `incident_resolu`, `architecture`, `postmortem`), publication/archivage et export normalisé JSON **`rjs-forecast-kb/1.0`**.

---

> **Clés Pivots `PF-*` (section)** : `EXP_mco_tasks` (`PF-J2M-0697`) ; `EXP_mco_runs` (`PF-J2M-0696`) ; `api/src/modules/exploitation/commun/corpus-sync.mjs` (`PF-J2A-0158`) ; `EXP_tickets` (`PF-J2M-0710`) ; `EXP_ticket_events` (`PF-J2M-0709`) ; `M_transitions` (`PF-J2M-0668`) ; `PRG_kb_articles` (`PF-J2M-0720`) ; `CHUB.PRG.TICKETS.CAPITALISER_KB` (`PF-J2A-0225`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`.

## 2. Modèle de données et procédure SQL (`programme-moteur2.sql`)

| Table SQL | Schéma | Préfixe OM | Rôle |
|---|---|---|---|
| `"Operations"."EXP_mco_tasks"` | `"Operations"` | `mco` | Tâches MCO planifiées (`code`, `cadence`, `commandHint`, `runbookCode`, `autoOpenTicketOnFail`, `lastOutcome`, `nextDueAt`) |
| `"Operations"."EXP_mco_runs"` | `"Operations"` | `run` | Historique des exécutions manuelles, nuit ou réelles whitelist (`durationMs`, `outcome`, `summary`, `linkedTicketId`) |
| `"Operations"."EXP_tickets"` | `"Operations"` | `tck` | Tickets incidents/maintenance/demandes/exercices (`severity P1–P4`, `status`, `rootCause`, `resolution`, `kbArticleId`) |
| `"Operations"."EXP_ticket_events"` | `"Operations"` | `tev` | Journal chronologique immuable des événements d'un ticket |
| `"Operations"."EXP_supervision_checks"` | `"Operations"` | `sup` | Sondes rapides multi-moteurs (`moteurPrincipalOk`, `moteurExploitationOk`, `rssMb`, `pgConnections`) |
| `"Program"."PRG_kb_articles"` | `"Program"` | `kba` | Articles de Base de Connaissance (`category`, `status`, `summary`, `content`, `tags[]`, `sourceTicketId`) |

**Procédure SQL** : `FUNC_PRG_exploitation_stats` / `PROC_PRG_exploitation_stats` calcule en PostgreSQL `ticketsOuverts`, `ticketsP1Ouverts`, `ticketsResolus`, `mttrMinutes`, `kbPublies`, `tauxCapitalisationKbPct`, `mcoTachesActives`, `mcoTachesEnRetard`, `mcoTauxReussitePct`, `disponibilitePct`, `outilsTotal` et `outilsOperationnels`.

---

> **Clés Pivots `PF-*` (section)** : `programme-moteur2.sql` (`PF-J2A-0527`) ; `run` (`PF-CHF-0035`) ; `FUNC_PRG_exploitation_stats` (`PF-J2A-0530`) ; `PROC_PRG_exploitation_stats` (`PF-J2A-0537`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `02a_CHUB_Facade_Topo`.

## 3. Contrat CHUB (`18` demandes)

| Sous-domaine | Demandes CHUB exposées |
|---|---|
| **Tickets (6)** | `CHUB.PRG.TICKETS.{LISTER, DETAIL.LIRE, CREER, TRANSITIONNER, COMMENTER, CAPITALISER_KB}` |
| **Base KB (5)** | `CHUB.PRG.KB.{LISTER, DETAIL.LIRE, CREER, MODIFIER, EXPORTER}` |
| **Ordonnanceur MCO (5)** | `CHUB.PRG.MCO.{TACHES.LISTER, TACHES.CREER, TACHES.MODIFIER [V2], EXECUTER, EXECUTER_REEL}` |
| **Supervision poste (2)** | `CHUB.PRG.SUPERVISION.{LIRE, CAPTURER}` |

---

> **Clés Pivots `PF-*` (section)** : `PF-CHC-0001..PF-CHC-0099` (02c_CHUB_Catalogue_Client) — Onglet(s) : `02c_CHUB_Catalogue_Client`.

## 4. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`PR #355` @ `0a33e29e` + Vague 2 `socle/v2-outils-mpv`) dote les 3 écrans `/programme/{exploitation,tickets,connaissance}` de l'expérience *Mon projet de vie* complète :

1. **Habillage MPV `cycles` (`rjs-suite-shell` + `.astra-rail` 5 modules)** :
   - Les 3 vues partagent la rubrique `Opérations & Savoir` (`data-part="cycles"`), le menu `+ Nouveau` (`<kbd>+</kbd>`), le bandeau `.astra-closing-banner` en cas de ticket P1 ou de tâche MCO en retard, les filtres dans `Affiner` et les ponts chiffrés dans `Aller vers`.
2. **Bascule Liste / Calendrier MCO + Pause / Reprise (`CHUB.PRG.MCO.TACHES.MODIFIER`)** :
   - Sur `/programme/exploitation`, l'opérateur bascule entre vue Liste et vue **Calendrier MCO**, et peut désormais mettre en pause / reprendre une tâche ou ajuster sa cadence et son option `autoOpenTicketOnFail` grâce à la nouvelle demande révisionnée `CHUB.PRG.MCO.TACHES.MODIFIER` (`PUT /api/programme/mco/taches/:id`).
3. **Base de Connaissance riche `<rjs-suite-markdown-view>` & Édition inline** :
   - Sur `/programme/connaissance`, le `<pre>` brut v1.0 laisse place au composant partagé XSS-safe **`rjs-suite-markdown-view`** (titres, tableaux, listes, blocs code avec copie 1-clic) complété par un **éditeur inline** branché sur `CHUB.PRG.KB.MODIFIER` (titre, résumé, contenu Markdown, catégorie, tags, statut).
4. **Ponts croisés bidirectionnels `EXP ↔ PRG`** :
   - Réception directe des articles KB capitalisés depuis `/exploitation/incidents` (`OUT-MCO-02`, `CHUB.EXP.INCIDENTS.CAPITALISER_KB`), déclenchement de la remédiation MVCC `base:nettoyer` depuis `/exploitation/performances` (`OUT-SUP-03`) et ponts chiffrés dans `Aller vers` reliant `/programme/{exploitation,tickets,connaissance}` à `/exploitation/{mco,incidents}`.

---

> **Clés Pivots `PF-*` (section)** : `CHUB.PRG.MCO.TACHES.MODIFIER` (`PF-J2A-0194`) ; `PUT /api/programme/mco/taches/:id` (`PF-J2A-0304`) ; `CHUB.PRG.KB.MODIFIER` (`PF-J2A-0182`) ; `CHUB.EXP.INCIDENTS.CAPITALISER_KB` (`PF-J2A-0582`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 5. Preuves vérifiées en v2.0

- `api/test/programme-moteur2.test.mjs`, Vitest `programme.spec.ts` + `programme.tampon.spec.ts` + `suite-cadre.spec.ts` et recette E2E Chromium `--programme` (`0` appel hors CHUB, `0` erreur console, conformité Clair/Sombre/Mobile).

> **Clés Pivots `PF-*` (section)** : `PF-IF1-0001..PF-IF1-0051` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2M-0001..PF-J2M-1977` (04e_J2_Moteur2_Prg_Ops) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J2M-0697` | `EXP_mco_tasks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0696` | `EXP_mco_runs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0158` | `api/src/modules/programme/corpus-sy…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0710` | `EXP_tickets` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0709` | `EXP_ticket_events` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0668` | `M_transitions` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0720` | `PRG_kb_articles` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0225` | `CHUB.PRG.TICKETS.CAPITALISER_KB` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0527` | `programme-moteur2.sql` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-CHF-0035` | `run` | `02a_CHUB_Facade_Topo` |
| `PF-J2A-0530` | `FUNC_PRG_exploitation_stats` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0537` | `PROC_PRG_exploitation_stats` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0194` | `CHUB.PRG.MCO.TACHES.MODIFIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0304` | `PUT /api/programme/mco/taches/:id` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0182` | `CHUB.PRG.KB.MODIFIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0582` | `CHUB.EXP.INCIDENTS.CAPITALISER_KB` | `04b_J2_Apps_N3_Exp_Forge` |
