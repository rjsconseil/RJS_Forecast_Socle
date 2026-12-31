---
titre: Contrats CHUB, calculs SQL, ordonnanceur PG 17 et interface MPV
chapeau: Les contrats `CHUB.EXP.MCO.*` et `CHUB.OPS.MCO.*`, la formule `FUNC_EP_MCO_etat`, le verrou `pg_try_advisory_lock`, la liste blanche `execFile` et le cockpit `/exploitation/mco`.
pieces: FUNC_EP_MCO_etat, PROC_EP_MCO_etat, EP_res_MCO_etat, FUNC_EP_MCO_cle_verrou, EP_TCK_tickets
---
## Contrats CHUB : `CHUB.EXP.MCO.*` (9) et `CHUB.OPS.MCO.*` (8 + 2)

| Espace CHUB | Demandes clés | Méthode & Route | Rôle principal |
| :--- | :--- | :--- | :--- |
| **`exp-mco` (N3)** | `CHUB.EXP.MCO.ETAT.LIRE` | `GET /mco/etat` | Lit la synthèse SQL `epMcoEtat` + les 60 dernières nuits |
| **`exp-mco` (N3)** | `CHUB.EXP.MCO.NUITS.SYNCHRONISER` | `POST /mco/nuits/synchroniser` | Importe `api/data/nuit.json` avec déduplication |
| **`exp-mco` (N3)** | `SAUVEGARDES.LISTER` / `ENREGISTRER` | `GET/POST /mco/sauvegardes` | Gère le journal 3-2-1 (`local`, `external_disk`, `s3`) |
| **`exp-mco` (N3)** | `RITUELS.LISTER` / `ACQUITTER` | `GET /mco/rituels` · `POST /:id/acquitter` | Acquitte un rituel (`expectedRevision`) et recalcule `nextDueAt` |
| **`exp-mco` (N3)** | `SECRETS.LISTER` / `NOTER_ROTATION` / `CLORE_ROTATION` | `GET/POST /mco/secrets*` · `POST /:id/clore` | Trace les rotations zéro-secret et clôt le double-secret 14 j |
| **`ops-mco` (N2)** | `TACHES.LISTER` / `CREER` / `MODIFIER` | `GET/POST/PUT /api/ops/mco/taches*` | Pilote `EP_MCO_tasks` (permissions RBAC `mco.ecrire`) |
| **`ops-mco` (N2)** | `EXECUTER` / `EXECUTER_REEL` | `POST /api/ops/mco/taches/:id/executer*` | Enregistre un run ou exécute une commande liste blanche (`admin`) |
| **`ops-mco` (N2)** | `ORDONNANCEUR.STATUT` / `TICK` / `PILOTER` | `GET/POST /api/ops/mco/ordonnanceur/*` | Supervise, déclenche un cycle ou démarre/arrête le démon Cron |

## Calcul 100 % SQL `FUNC_EP_MCO_etat` (`epMcoEtat`)

Déclarée dans `base-de-donnees/installation/exp-moteur2.sql` (`M_PROC_declarer_procedure('EP', 'MCO_etat', 2, 'exp-moteur2.sql', 'epMcoEtat')`), la fonction **`FUNC_EP_MCO_etat(profil text, jour date)`** alimente `"Program"."EP_res_MCO_etat"` avec 12 indicateurs déterministes par instance :

- **`rpoEffectifHeures`** : écart en heures entières entre `((jour + 1) AT TIME ZONE 'UTC')` et le point sain le plus récent `GREATEST(max(EP_MCO_nights.ranAt WHERE restoreOk), max(EP_MCO_backups.capturedAt WHERE verifiedRestore))`.
- **`tauxReussiteNuits30jPct`** : `round(nuitsOk30j / nuitsTotal30j * 100)` sur la fenêtre glissante `[jour - 30, jour + 1]` (vaut `100` si aucune nuit n’est encore enregistrée).
- **`regle321Conforme`** : vrai si et seulement si l’instance cumule trois `EXISTS` dans `EP_MCO_backups` : au moins une copie `location = 'local'`, une copie externe chiffrée (`location IN ('external_disk', 's3') AND encrypted`), et une copie `verifiedRestore = true`.
- **Retards et vigilance sécurité** : `rituelsEnRetard` (`status = 'actif' AND nextDueAt < jour`), `rotationsDues` (`nextDueAt <= jour`) et `secretsEnAttenteRetrait` (`previousRemovedAt IS NULL`).

## Ordonnanceur verrouillé PG 17, liste blanche et escalade ticket

{{figure: ordonnanceurVerrouEtEscalade | Cycle sécurisé de l’ordonnanceur ops-mco :: Chaque tâche échue est protégée par verrou consultatif PG 17, exécutée sur liste blanche fermée et escaladée vers EP_TCK_tickets en cas d’échec.}}

1. **Verrou consultatif distribué PostgreSQL 17** : avant toute exécution réelle ou Cron, `ops-mco` appelle **`FUNC_EP_MCO_cle_verrou(task_id)`** (`ops-n2-moteur2.sql`, `PF-J2M-0487`/`0904`) qui renvoie `'ops-mco:' || current_schema() || ':' || task_id`. La fonction `avecVerrouConsultatifPg` ouvre une session dédiée, exécute `SELECT pg_try_advisory_lock(hashtext($1))`, refuse (`CONFLICT` ou `skipped_locked`) si le verrou est déjà détenu ailleurs, puis garantit `pg_advisory_unlock` dans un bloc `finally`.
2. **Liste blanche fermée (`COMMANDES_MCO_AUTORISEES`, `corpus-sync.mjs`)** : exactement **7 commandes `npm`** sont autorisées via `execFile` (`shell: false`, durée maximale propre à chaque commande, de 5 minutes à 16 heures pour la nuit ; au-delà de 20 s la réponse part et le résultat est noté à la fin ; sortie plafonnée à `1 500` car. et purgée par `masquerSecretsSortie`) : `base:verifier`, `base:sauvegarder`, `base:preparer`, `base:nettoyer`, `nuit`, `docs:officielle:verifier` et `sbom:generer` (`--verifier`), extensibles proprement via le hook P6 `extensions.opsCommandesMco`.
3. **Escalade automatique sur échec (`autoOpenTicketOnFail`)** : dès qu’un run renvoie `outcome = 'fail'` avec `task.autoOpenTicketOnFail` ou `opsMco.autoEscaladerEchec`, `executerTacheMco` retourne `shouldOpenTicket: true`, notifie en gravité **`P1`** via `ops-savoir.notifierAlerte` (`eventCategory: 'mco_echec'`) et permet le rattachement d’un ticket `EP_TCK_tickets` (`linkedTicketId` via `attacherTicketRun`).

## Interface Cadre 1 MPV (`/exploitation/mco`)

La vue **`exp-mco.page.ts`** présente en Phase 1 le bandeau KPI issu d’`epMcoEtat` (RPO, taux nuits 30 j, conformité 3-2-1, rituels en retard, doubles-secrets en attente). En Phase 2, une bannière d’incident apparaît automatiquement pour toute nuit en `anomalies` ou `echec` avec lien direct vers le **runbook `I-11`** (`/exploitation/incidents?runbook=I-11`), accompagnée de la bascule **Liste / Calendrier** des rituels, des tiroirs d’enregistrement Sauvegarde 3-2-1 / Rotation zéro-secret (et bouton de clôture 14 j), et des accès directs vers `/programme/exploitation` et `/programme/tickets`.
