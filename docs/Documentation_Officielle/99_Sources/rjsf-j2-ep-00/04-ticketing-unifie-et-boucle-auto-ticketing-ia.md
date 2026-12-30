---
titre: Ticketing unifié et boucle Auto-Ticketing IA / 2IAM
courant: Ticketing Unifié & Boucle IA
chapeau: Comment l’Outil Programme assume la vocation de centre de ticketing unifié de la Jambe 2 (EP_TCK_*) : bus RJSF-OPS-EVENT v1.0, piston 2M_EXT_E_opsEvent pour l’IA et 2IAM, SLA P1–P4 en SQL, unification EP_TCK_tickets ↔ EP_INC_tickets et capitalisation 1-clic en KB.
image: un bus d’événements normalisés reliant outils, humains et moteur 2IAM au cycle complet de résolution et de capitalisation
pieces: EP_TCK_tickets, EP_TCK_events, EP_INC_tickets, EP_res_TCK_sla, FUNC_EP_TCK_sla, FUNC_EP_TCK_incidents_unifies, 2M_EXT_E_opsEvent, RJSF-OPS-EVENT
---
## Centre de Ticketing unifié de la Jambe 2 (`EP_TCK_*`)

Au-delà de la conduite de programme, **`RJSF-J2-EP-00`** est conçu pour devenir l’**unique guichet de ticketing opérationnel et évolutif de la Jambe 2**. Toute anomalie technique, alerte de supervision, échec d’exécution MCO, dérive de configuration ou demande d’amélioration fonctionnelle converge vers le middleware **`ops-tickets`** (`12` demandes `CHUB.OPS.TICKETS.*` + `CHUB.OPS.EMETTRE`) et ses deux tables `"Operations"` :

- **`EP_TCK_tickets`** (`24` champs) : ticket canonique `TCK-NNN` (`ticketType` : `incident`, `maintenance`, `demande`, `exercice` ; sévérité `P1..P4` ; statut verrouillé `nouveau → qualifie → en_cours → resolu → clos` ; assignation `assignee`, observateurs, étiquettes `tags[]`, horodatages `openedAt`, `firstResponseAt`, `resolvedAt`, `closedAt`, lien `externalIncidentId` / `externalIncidentCode` vers `EP_INC_tickets`, lien `kbArticleId` vers `PRG_kb_articles`).
- **`EP_TCK_events`** (`7` champs) : fil d’audit immuable de chaque ticket (`creation`, `commentaire`, `statut`, `diagnostic`, `capitalisation_kb`), incluant les traces d’événements dédupliqués `[dedup:...]`.

## Protocole `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`)

Défini dans le module pur partagé `shared/produit/protocole-ops-event.mjs` (`schema: 'rjsf-ops-event/v1'`), le protocole **`RJSF-OPS-EVENT`** normalise toute émission vers le centre de ticketing, quel que soit l’émetteur (`acteur.type` : `humain`, `outil`, `agent_ia`, `cron`, `ci`) et quelle que soit sa famille (`pilotage`, `maintenance`, `mco`, `supervision`, `plateforme`).

| Nature canonique | Alias acceptés | Routage automatique par `ops-tickets` & extensions P6 (`onOpsEvent`) |
| :--- | :--- | :--- |
| **`bug`** | `incident` | Ouvre ou déduplique un ticket `EP_TCK_tickets` (`ticketType: 'incident'`), joint les suggestions KB (`ts_rank`) et alerte sur `EP_NTF_*` si `P1` |
| **`evolution`** | `demande` | Ouvre un ticket `ticketType: 'demande'` et crée automatiquement une lacune/évolution dans `PRG_gaps` (dont `category = 'evolution_outil_prg'` si cible = `PRG-00`) |
| **`alerte`** | `alerte_mco` | Ouvre ou enrichit un ticket incident avec déduplication déterministe par `cleDeduplication` et lien éventuel vers un runbook `I-01..I-12` |
| **`rapport_execution`** | — | Trace un résultat de tâche MCO, de CI ou de test de nuit (`ticketType: 'maintenance'`) et déclenche un ticket si `outcome = 'fail'` |
| **`statut_sante`** | — | Route directement vers `ops-savoir` (`onOpsEvent`) pour actualiser la météo du Portail sans polluer `EP_TCK_tickets` (sauf `forcerTicket: true`) |
| **`preuve_terrain`** | — | Route directement vers `ops-gouvernance` pour enregistrer une preuve horodatée dans `PRG_evidences` (critère `C3`) |
| **`connaissance`** | — | Route directement vers `ops-savoir` pour créer un brouillon structuré dans `PRG_kb_articles` (jamais publié sans validation humaine) |

### Déduplication déterministe et anti-bruit

Lorsque `opsTickets.deduplicationActive` est activé (défaut `true`), tout événement portant une `cleDeduplication` (2 à 128 caractères) reçoit la balise déterministe `[dedup:<cle>]`. Si un ticket ouvert (`nouveau`, `qualifie`, `en_cours`) contient déjà cette balise, `ops-tickets` ne crée **aucun doublon** : il ajoute un événement `diagnostic` daté dans `EP_TCK_events` et conserve intact le chronomètre SLA d’origine.

{{figure: boucleAutoTicketingIa | Boucle complète Auto-Ticketing IA / 2IAM, Unification INC↔TCK et Capitalisation KB :: Tout outil d’exploitation, agent IA (via 2M_EXT_E_opsEvent) ou humain émet une enveloppe RJSF-OPS-EVENT v1.0 traitée jusqu’au SLA SQL, à la capitalisation KB et à l’auto-évolution de PRG-00.}}

## Boucle Auto-Ticketing IA & `2IAM` (`2M_EXT_E_opsEvent`)

L’une des forces majeures de la Jambe 2 réside dans l’intégration native entre la **Technologie `2IAM` (Moteur `2M_`)** et l’Outil de Ticketing unifié :

- **Le piston émetteur `2M_EXT_E_opsEvent`** : dans la famille `E` (*Émetteur / Trace*) des pistons JavaScript du Moteur `2IAM` (`RJSF-J2-2M-01`), `2M_EXT_E_opsEvent` formate et transmet automatiquement une enveloppe `RJSF-OPS-EVENT v1.0` (`acteur.type: 'agent_ia'`) sur `CHUB.OPS.EMETTRE` dès qu’une anomalie structurelle, une dérive de contrat `2M_contrats_proprietes`, un échec de parcours piloté ou un besoin d’amélioration est constaté.
- **Couverture intégrale des outils ET du Programme lui-même** : un agent IA ou un outil d’exploitation peut ouvrir aussi bien un **bug** sur un outil des Familles 1 à 3 (`OUT-MNT-*`, `OUT-MCO-*`, `OUT-SUP-*`) ou sur Forge Forecast qu’une **demande d’évolution sur l’Outil Programme lui-même (`sourceOutil: 'pilotage-programme'` / `outilCible: 'PRG-00'`)**.
- **Carnet dédié d’auto-évolution (`FUNC_PRG_auto_evolution`)** : les lacunes et demandes d’évolution ciblant `PRG-00` sont étiquetées `category = 'evolution_outil_prg'` dans `PRG_gaps`, suivies par un compteur dédié dans le cockpit (`gapsAutoEvolutionOuverts`, `tauxResolutionPct`) et arbitrées par le responsable de programme avant développement.
- **Garde-fous RBAC et paramétrage** : l’émission IA est contrôlée par le réglage `opsTickets.autoriserEmetteurIA` et le rôle `agent_ia` (`tickets.emettre_ops` autorisé, clôture ou arbitrage interdits).

## SLA `P1–P4` (`EP_res_TCK_sla`) et unification `TCK ↔ INC`

### Calcul 100 % SQL des SLA, MTTA et MTTR (`FUNC_EP_TCK_sla`)

La procédure SQL **`FUNC_EP_TCK_sla`** (`ops-n2-moteur2.sql`) alimente la table résultat **`EP_res_TCK_sla`** (lecture nommée `epTckSla`) avec un jeu de 5 lignes (`global` + `P1`, `P2`, `P3`, `P4`) :

| Sévérité | Délai cible SLA par défaut | Indicateurs calculés en SQL (`EP_res_TCK_sla`) |
| :---: | :---: | :--- |
| **`P1`** | `4 h` *(param. `opsTickets.delaiSlaP1Heures`)* | Total, ouverts, résolus, `horsSlaOuverts`, `conformiteSlaPct`, alerte externe `EP_NTF_*` auto |
| **`P2`** | `24 h` *(param. `opsTickets.delaiSlaP2Heures`)* | `mttaMinutes` (moyenne `firstResponseAt − openedAt`), `mttrMinutes` (`resolvedAt − openedAt`) |
| **`P3`** | `72 h` (`3` jours) | Ventilation des événements reçus par nature d’acteur : `evenementsIa`, `evenementsOutil`, `evenementsHumain` |
| **`P4`** | `168 h` (`7` jours) | Conformité globale consolidée sur la ligne `id = 'global'` (`severity = 'ALL'`) |

### Vue unifiée bidirectionnelle `EP_TCK_tickets ↔ EP_INC_tickets`

Afin d’éviter toute double saisie entre le poste de commandement Programme/Ticketing (`ops-tickets`, `EP_TCK_tickets`) et l’outil spécialisé Incidents & Runbooks de la Famille 2 (`EP_INC_tickets`), la fonction SQL **`FUNC_EP_TCK_incidents_unifies`** (`CHUB.OPS.TICKETS.UNIFIES.LIRE`) réalise l’union temps réel des deux tables et marque l’état de synchronisation (`isSynced`, `linkedTicketId`, `linkedIncidentId`).

Les demandes **`CHUB.OPS.TICKETS.SYNCHRONISER_INCIDENTS`** et **`CHUB.OPS.TICKETS.LIER_INCIDENT`** propagent bidirectionnellement les états (`ouvert ↔ nouveau`, `diagnostic ↔ qualifie`, `remediation ↔ en_cours`, `resolu ↔ resolu`, `clos ↔ clos`), garantissant une vérité unique entre l’exploitant MCO sur le terrain et le chef de programme au cockpit.

### Capitalisation 1-clic en Base de Connaissance

Une fois un ticket passé à l’état `resolu` ou `clos` avec sa cause racine (`rootCause`) et sa résolution (`resolution`), **`CHUB.OPS.TICKETS.CAPITALISER_KB`** (relayé par `CHUB.PRG.TICKETS.CAPITALISER_KB`) crée automatiquement un article structuré dans `PRG_kb_articles` (délégué en P2 à `ops-savoir`), renseigne `kbArticleId` sur le ticket, journalise l’événement `capitalisation_kb` dans `EP_TCK_events` et incrémente le taux `tauxCapitalisationKbPct` dans `FUNC_PRG_exploitation_stats`.
