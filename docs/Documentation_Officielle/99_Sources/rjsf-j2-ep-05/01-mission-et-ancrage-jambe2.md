---
titre: Mission et architecture duale N3 / Pool N2 #1 de l’outil EP-MCO
chapeau: Comment EP-MCO couvre à la fois l’hygiène quotidienne des sauvegardes 3-2-1 / secrets (N3 exp) et l’automatisation industrielle distribuée (N2 ops-mco).
image: Deux étages complémentaires partageant le schéma Operations — les 4 tables de faits MCO côté exp et les 2 tables d’ordonnancement côté ops-mco.
pieces: EP_MCO_nights, EP_MCO_backups, EP_MCO_rituals, EP_MCO_secret_rotations, EP_MCO_tasks, EP_MCO_runs
---
## Une double mission sur la Famille 2 (`MCO`)

La **Famille 2 (`mco`)** de la Jambe 2 garantit que toute instance RJS Forecast reste restaurable, à jour de ses rituels et protégée contre les dérives silencieuses. L’outil **EP-MCO** déploie cette garantie sur deux niveaux complémentaires :

### Volet applicatif N3 `exp/mco/` (`api/src/modules/exp/mco/index.mjs` + `demandes-mco-v2.mjs` · `OUT-MCO-01`)

- Synchronise en lecture seule le journal local `api/data/nuit.json` (ou `SOCLE_ETAT_NUIT`) dans `EP_MCO_nights`.
- Enregistre les sauvegardes locales, sur disque externe chiffré ou stockage objet S3 (`EP_MCO_backups`) afin de prouver la **règle 3-2-1** et mesurer le **RPO effectif** en heures.
- Suit les **6 rituels MCO standard** (`RIT-01` à `RIT-06`) et les **rotations de secrets zéro-stockage** (avec clôture de la période double-secret de 14 jours).

### Volet middleware Pool N2 `#1` `ops-mco` (`api/src/modules/exploitation/ops-mco/` · `OUT-MCO-03`)

- Planifie des tâches MCO récurrentes (`EP_MCO_tasks`) rattachables à un programme, une instance et un outil émetteur (`sourceToolCode`).
- Exécute les commandes sur une **liste blanche fermée** (`7` scripts `npm` + extensions P6 `opsCommandesMco`) sous **verrou consultatif PostgreSQL 17** (`pg_try_advisory_lock`).
- Déclenche une **alerte P1** via `ops-savoir` et signale l’**ouverture automatique d’un ticket `EP_TCK_tickets`** en cas d’échec (`autoOpenTicketOnFail`), tout en publiant un signal `mco_run` dans `EP_OUT_tool_states`.

{{figure: pipelineMco321EtSecrets | Chaîne applicative MCO 3-2-1, rituels, zéro-secret et calcul SQL FUNC_EP_MCO_etat :: Quatre tables Operations alimentent en SQL pur les indicateurs RPO, nuits 30 j et conformité 3-2-1.}}

## Répartition propre des responsabilités (respect strict de `P6`)

Conformément aux lois d’architecture `P6` du Pool N2 `#1`, `ops-mco` (rôle `metier`) dépend exclusivement des modules N0 (`users`, `administration`, `object-management`) et des deux middlewares transverses (`ops-savoir`, `ops-etats-outils`). Il n’écrit jamais directement dans `EP_TCK_tickets` (`ops-tickets`) : il retourne `shouldOpenTicket: true` et expose `attacherTicketRun(ctx, runId, ticketId)` pour l’orchestrateur.

Cinq paramètres **`REG_parameters`** gouvernent finement le comportement d’`ops-mco` (modulables par application) :

| Paramètre `REG_parameters` (`PF-J2N-0368..0372`) | Type & Défaut | Effet d’exploitation |
| :--- | :--- | :--- |
| `opsMco.autoriserExecutionLocale` | `boolean` (`true`) | Autorise l’exécution des 7 commandes MCO de la liste blanche par un administrateur |
| `opsMco.verrouAntiChevauchementActif` | `boolean` (`true`) | Active le verrou consultatif PG 17 (`pg_try_advisory_lock`) avant chaque exécution |
| `opsMco.autoEscaladerEchec` | `boolean` (`true`) | Force le signal d’ouverture ticket P1 et l’alerte `ops-savoir` sur tout échec MCO |
| `opsMco.ordonnanceurAutonomeActif` | `boolean` (`false`) | Autorise le démarrage du démon Cron serveur périodique |
| `opsMco.intervalleCycleMinutes` | `integer` (`1..1440`, défaut `15`) | Périodicité entre deux scans automatiques des tâches échues |
