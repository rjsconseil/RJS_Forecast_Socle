---
titre: Portail météo live, recherche Cmd+K et notifications EP_NTF
chapeau: Comment ops-savoir expose le Portail des Outils (PortalCardContract), fédère la recherche globale SQL et sécurise les 5 types de canaux d’alerting externe.
pieces: EP_OUT_tools, EP_NTF_channels, EP_NTF_logs, FUNC_EP_OUT_sante_live, FUNC_EP_SAV_recherche_globale
---

## Portail unifié et météo live (`EP_OUT_tools` & `FUNC_EP_OUT_sante_live`)

La table `"Operations"."EP_OUT_tools"` (nature `ep_out_tool`, préfixe **`tol`**) tient le registre des outils visibles dans le Portail (`/programme/portail`), incluant leur route UI, leur préfixe CHUB, leur chemin de spécification PDF/source et leur statut de synchronisation SHA-256 disque (`specShaStatus`: `synchronise | derive | pdf_manquant | absent_local`).

La procédure SQL **`FUNC_EP_OUT_sante_live(profil, jour)`** (lecture nommée **`epOutSanteLive`**) construit le contrat de carte **`PortalCardContract`** de chaque outil en fusionnant :

1. La santé déclarée sur `EP_OUT_tools` (`healthStatus`, `openAlertsCount`) ;
2. Les tickets ouverts et critiques `P1`/`P2` dans `EP_TCK_tickets` ;
3. Les tâches MCO en retard ou en échec dans `EP_MCO_tasks` ;
4. Les enrichissements temps réel remontés via le hook P6 **`opsSanteFournisseurs`** — en particulier celui d’`ops-etats-outils`, qui injecte `dataOrigin`, `lifecyclePhase`, `availabilityPct`, `latencyP95Ms`, `hasDiscrepancy` et `familyMetrics`.

De plus, le hook **`onToolStateChange`** met immédiatement à jour `EP_OUT_tools` dès que le Pivot 360° reçoit une mutation, et déclenche une alerte externe `P1` (`eventCategory: 'outil_critique'`) si un outil réel bascule en `crit` ou `bloque`.

{{figure: portailRechercheNotifications | Portail météo live, recherche Cmd+K et chaîne EP_NTF :: Synchronisation temps réel des cartes portail, recherche fédérée multi-schémas et routage sécurisé des notifications externes.}}

## Recherche fédérée `Cmd+K` (`FUNC_EP_SAV_recherche_globale`)

La demande **`CHUB.OPS.RECHERCHE.LIRE`** (`GET /api/ops/savoir/recherche?q=...`) offre une recherche instantanée à travers tout le Moteur `#2` en combinant deux étages :

1. **Recherche SQL multi-schémas (`FUNC_EP_SAV_recherche_globale`)** : interroge en une seule requête `UNION ALL` **7 tables** réparties sur `"Program"` (`PRG_projects`, `PRG_project_tasks`, `PRG_deliverables`, `PRG_risks`, `PRG_kb_articles` avec `ts_rank_cd` français) et `"Operations"` (`EP_TCK_tickets`, `EP_OUT_tools`), renvoyant `entityType`, `code`, `title`, `subtitle`, `route` et `rank`.
2. **Fédération ouverte P6 (`opsRechercheFournisseurs`)** : chaque module enregistré (notamment `ops-etats-outils` pour les états/capacités et `exp` pour les instances et incidents `EP_INC`) injecte ses propres résultats, qui sont fusionnés et triés par score décroissant (plafonné par `opsSavoir.limiteResultatsCmdK`, défaut `20`, max `50`).

## Moteur de notifications externes (`EP_NTF_channels` & `EP_NTF_logs`)

L’alerting externe proactif repose sur deux tables (`EP_NTF_channels` préfixe **`ntc`**, `EP_NTF_logs` préfixe **`ntl`**) et sur le module pur durci `api/src/modules/exploitation/commun/notifications-dispatch.mjs` :

| Type de canal (`channelType`) | Format d’expédition | Particularités de transport |
| --- | --- | --- |
| **`webhook`** | JSON `rjsf-ops-alert/v1` | `POST` HTTP(S) avec métadonnées complètes et `details` |
| **`ntfy`** | `text/plain; charset=utf-8` | En-têtes `Title` et `Priority` (`urgent` pour `P1`, `high` pour `P2`) |
| **`slack`** | JSON `{ text, metadata }` | Format compatible Incoming Webhooks Slack |
| **`discord`** | JSON `{ content }` | Format compatible Webhooks Discord |
| **`email_spool`** | Fichier JSON local (`202 spooled`) | Dépôt atomique dans `SOCLE_OPS_SPOOL_DIR` ou `api/data/ops-mail-spool/` |

Le dispatcher impose **quatre garde-fous de sécurité non contournables** :

- **Validation anti-SSRF (`validerCibleCanal`)** : refuse les protocoles hors `http:`/`https:`, bloque les hôtes de métadonnées cloud (`169.254.169.254`, `metadata.google.internal`, `metadata.goog`) et interdit `http://` non chiffré pour tout hôte autre que `localhost` / `127.0.0.1` / `::1`.
- **Zéro secret en base** : `secretRef` ne stocke que le nom d’une variable d’environnement (`^[A-Z][A-Z0-9_]{1,63}$`). Si définie, le payload est signé par **`X-RJS-Signature-256: sha256=<hmac>`**.
- **Filtrage fin** : chaque canal filtre par gravité minimale (`minSeverity`: `P1..INFO`), liste blanche `eventCategories` et timeout borné (`500..15 000 ms`, défaut `5 000 ms`).
- **Audit systématique & `dryRun`** : chaque test (`CHUB.OPS.NOTIFICATIONS.TESTER`, `dryRun = true` par défaut) ou envoi réel crée une ligne horodatée dans `EP_NTF_logs` (`deliveryMode: live|dry_run|spool`, `outcome: sent|spooled|skipped|fail`, `httpStatus`).
