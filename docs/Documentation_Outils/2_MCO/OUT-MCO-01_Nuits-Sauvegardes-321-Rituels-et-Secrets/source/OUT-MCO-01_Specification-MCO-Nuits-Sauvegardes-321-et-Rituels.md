# `OUT-MCO-01` — Outil MCO : Nuits, Sauvegardes 3-2-1, Rituels et Rotations de Secrets (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `2_MCO` — Maintien en Condition Opérationnelle (MCO) |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #352`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation/mco` (Phases MPV `01/02`, Liste/Calendrier MCO, Clôture rotation secrets, Escalade `?runbook=I-11`) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `2_MCO` `cycles`, `.astra-closing-banner`, `+ Nouveau` `<kbd>+</kbd>`, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Schéma isolé `"Operations"` |
| **Préfixes SQL / OM** | `EXP_M_*` (`emn`, `emb`, `emr`, `ems`) |
| **Domaine CHUB** | `CHUB.EXP.MCO.*` (**9 demandes** dont `+CHUB.EXP.MCO.SECRETS.CLORE_ROTATION` V2) |
| **Scripts & Automates** | `scripts/exploitation/nuit.mjs`, `scripts/exploitation/automatismes-mac.mjs`, `deploy/backup-pg.sh`, `deploy/restore-pg.sh`, `deploy/preparer-nuit.sh`, `deploy/rjs-forecast-preparer-nuit.{service,timer}` |
| **Manuels liés** | `RJSF-ME-02` (§2 Calendrier MCO, §3 Travail de nuit, §5 PRA & 3-2-1, §6 Secrets) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2N-0001..PF-J2N-1006` · `PF-J2S-0001..PF-J2S-1087` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-MCO-01` assure le **pilotage quotidien, hebdomadaire, mensuel et trimestriel** du Maintien en Condition Opérationnelle de chaque instance Forecast :

1. **Suivi du travail de nuit automatisé (`scripts/exploitation/nuit.mjs`)** :
   - Ingestion idempotente du fichier de bilan local `api/data/nuit.json` (ou variable `SOCLE_ETAT_NUIT`) dans `"Operations"."EXP_M_nights"` sans doublon lors des rejeux.
   - Calcul SQL du taux de réussite sur 30 jours (`tauxReussiteNuits30jPct`), de l'âge de la dernière nuit et du **RPO effectif en heures** (`rpoEffectifHeures`).
2. **Preuve SQL de la règle de sauvegarde 3-2-1 (`EXP_M_backups`)** :
   - Inventaire des sauvegardes sur disque local (`local`), disque externe chiffré (`external_disk`) et stockage objet S3 (`s3`), avec empreinte SHA-256, taille, chiffrement (`encrypted`) et preuve de restauration témoin (`verifiedRestore`).
   - Calcul 100 % PostgreSQL du drapeau `regle321Conforme` (au moins une copie locale + au moins une copie externe chiffrée et restaurée).
3. **Calendrier des 6 rituels MCO acquittables (`EXP_M_rituals`)** :
   - Pré-chargés à l'initialisation (`RIT-01` à `RIT-06`, cadences quotidienne, hebdomadaire, mensuelle et trimestrielle) avec calcul automatique de la prochaine échéance (`nextDueAt`) à chaque acquittement opérateur.
4. **Registre sécurisé des rotations de secrets (`EXP_M_secret_rotations`)** :
   - Suit les 4 familles critiques (`SOCLE_AUTH_SECRET`, `SOCLE_METRICS_TOKEN`, `TLS_CERT`, `PG_PASSWORD`), leurs dates de rotation, de retrait de l'ancien secret (période de grâce 14 jours sans déconnexion) et prochaine échéance trimestrielle.
   - **Invariant de sécurité absolu** : toute requête contenant une valeur de secret en clair (`secretValue`, `token`, `password`, etc.) est **rejetée en HTTP 400** ; seules les métadonnées de cycle de vie sont persistées.

---

> **Clés Pivots `PF-*` (section)** : `scripts/exploitation/nuit.mjs` (`PF-J2S-1035`) ; `EXP_M_backups` (`PF-J2M-0692`) ; `EXP_M_rituals` (`PF-J2M-0694`) ; `EXP_M_secret_rotations` (`PF-J2M-0695`) — Onglet(s) : `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.

## 2. Modèle de données et procédure SQL (`exp-moteur2.sql`)

### 2.1 Tables dans `"Operations"`

| Table SQL | Préfixe OM | Rôle | Colonnes clés |
|---|---|---|---|
| `"Operations"."EXP_M_nights"` | `emn` | Historique des travaux de nuit | `instanceId` (FK), `ranAt`, `durationMs`, `nightState` (`ok\|anomalies\|echec`), `backupFile`, `backupBytes`, `restoreOk`, `checksCount`, `anomaliesCount`, `details` (`jsonb`) |
| `"Operations"."EXP_M_backups"` | `emb` | Inventaire sauvegardes 3-2-1 | `instanceId` (FK), `location` (`local\|external_disk\|s3`), `encrypted`, `fileName`, `sizeBytes`, `sha256`, `verifiedRestore`, `capturedAt`, `notes` |
| `"Operations"."EXP_M_rituals"` | `emr` | Rituels MCO planifiés | `instanceId` (FK), `code`, `cadence` (`quotidien\|hebdomadaire\|mensuel\|trimestriel`), `title`, `commandHint`, `owner`, `status`, `lastDoneAt`, `nextDueAt`, `lastNote` |
| `"Operations"."EXP_M_secret_rotations"` | `ems` | Métadonnées rotations secrets | `instanceId` (FK), `secretCategory`, `rotatedAt`, `previousRemovedAt`, `nextDueAt`, `owner`, `notes` (**aucune valeur de secret**) |

### 2.2 Procédure SQL dédiée
- **`FUNC_EXP_M_etat_mco(profil text, jour date)` + `PROC_EXP_M_etat_mco`** (lecture nommée `expEtatMco`) :
  - Calcule pour chaque instance : `rpoEffectifHeures`, `nuitsTotal30j`, `nuitsOk30j`, `tauxReussiteNuits30jPct`, `sauvegardesTotal`, `sauvegardesRestaurationVerifiee`, `regle321Conforme`, `rituelsTotal`, `rituelsEnRetard`, `rotationsTotal`, `rotationsDues`, `secretsEnAttenteRetrait`.

---

> **Clés Pivots `PF-*` (section)** : `exp-moteur2.sql` (`PF-J2A-0891`) ; `PROC_EXP_M_etat_mco` (`PF-J2A-0904`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 3. Contrat CHUB (`9` demandes `CHUB.EXP.MCO.*`)

| Demande CHUB | Méthode | Route API interne | Mode | Effet |
|---|---|---|---|---|
| `CHUB.EXP.MCO.ETAT.LIRE` | `GET` | `/api/exp/mco/etat` | Lecture | Retourne l'agrégat SQL `expEtatMco` + la liste chronologique des nuits |
| `CHUB.EXP.MCO.NUITS.SYNCHRONISER` | `POST` | `/api/exp/mco/nuits/synchroniser` | Idempotent | Importe sans doublon les entrées de `api/data/nuit.json` |
| `CHUB.EXP.MCO.SAUVEGARDES.LISTER` | `GET` | `/api/exp/mco/sauvegardes` | Lecture | Liste l'inventaire 3-2-1 d'une instance |
| `CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER` | `POST` | `/api/exp/mco/sauvegardes` | Idempotent | Enregistre une sauvegarde et recalcule `regle321Conforme` en SQL |
| `CHUB.EXP.MCO.RITUELS.LISTER` | `GET` | `/api/exp/mco/rituels` | Lecture | Liste les rituels MCO d'une instance |
| `CHUB.EXP.MCO.RITUELS.ACQUITTER` | `POST` | `/api/exp/mco/rituels/:id/acquitter` | Révision | Horodate l'exécution et avance `nextDueAt` selon la cadence |
| `CHUB.EXP.MCO.SECRETS.LISTER` | `GET` | `/api/exp/mco/secrets` | Lecture | Liste le registre des rotations (métadonnées uniquement) |
| `CHUB.EXP.MCO.SECRETS.NOTER_ROTATION` | `POST` | `/api/exp/mco/secrets/rotations` | Idempotent | Enregistre une rotation (HTTP 400 immédiat si valeur secrète fournie) |
| `CHUB.EXP.MCO.SECRETS.CLORE_ROTATION` *(V2)* | `POST` | `/api/exp/mco/secrets/rotations/:id/clore` | Révision | Clôt la fenêtre double-secret 14 j (`previousRemovedAt = now`, 0 secret accepté) |

---

> **Clés Pivots `PF-*` (section)** : `CHUB.EXP.MCO.ETAT.LIRE` (`PF-J2A-0595`) ; `CHUB.EXP.MCO.NUITS.SYNCHRONISER` (`PF-J2A-0596`) ; `CHUB.EXP.MCO.SAUVEGARDES.LISTER` (`PF-J2A-0600`) ; `CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER` (`PF-J2A-0599`) ; `CHUB.EXP.MCO.RITUELS.LISTER` (`PF-J2A-0598`) ; `CHUB.EXP.MCO.RITUELS.ACQUITTER` (`PF-J2A-0597`) ; `CHUB.EXP.MCO.SECRETS.LISTER` (`PF-J2A-0602`) ; `CHUB.EXP.MCO.SECRETS.NOTER_ROTATION` (`PF-J2A-0603`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 4. Interface Angular, automates système et paramètres

- **Vue Angular** : `web/src/app/exp/vues/exp-mco.page.ts` — 4 KPIs SQL (RPO effectif, Réussite nuits 30 j, Règle 3-2-1, Rotations dues), bouton `Synchroniser nuit.json`, historique des travaux de nuit, inventaire sauvegardes + tiroir, tableau rituels + bouton `Acquitter` en 1 clic, registre rotations + tiroir avec avertissement sécurité.
- **Paramètre modulaire déclaré** : `exp.delaiAlerteNuitHeures` (entier `12..168`, défaut `36 h`) administrable depuis `/admin/exp`.
- **Automates OS** :
  - macOS : `npm run mac:automatismes` (`scripts/exploitation/automatismes-mac.mjs`) installe les agents `launchd` de démarrage du site et du travail de nuit à `03h30`.
  - Linux : `deploy/rjs-forecast-preparer-nuit.service` + `.timer`, `deploy/backup-pg.sh`, `deploy/restore-pg.sh`, `deploy/preparer-nuit.sh`.

---

> **Clés Pivots `PF-*` (section)** : `web/src/app/exp/vues/exp-mco.page.ts` (`PF-J2A-0733`) ; `exp.delaiAlerteNuitHeures` (`PF-J2A-0667`) ; `scripts/exploitation/automatismes-mac.mjs` (`PF-J2S-1042`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04d_J2_m_shell`.

## 5. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`socle/v2-outils-mpv`, Thread `T2B`, `api/src/modules/exp/demandes-mco-v2.mjs`) apporte les évolutions suivantes sur `/exploitation/mco` :

1. **Grammaire Cockpit MPV `01 / 02` & Bandeau d'alerte `.astra-closing-banner`** :
   - Intégré dans la rubrique teintée `2_MCO` (`data-part="cycles"`) de `rjs-suite-shell`, avec déclenchement automatique du bandeau `.astra-closing-banner` si la dernière nuit est en échec ou si la règle 3-2-1 n'est pas conforme.
   - Filtres par cadence/statut centralisés dans `.astra-rail` (`Affiner`) et créations rapides (`Enregistrer sauvegarde`, `Noter rotation`) dans `+ Nouveau` (`<kbd>+</kbd>`) et `Créer`.
2. **Bascule Vue Liste / Calendrier MCO** :
   - Permet de basculer d'un clic entre la liste opérationnelle et un **Calendrier MCO groupé par cadence** (quotidien, hebdomadaire, mensuel, trimestriel) intégrant simultanément les échéances des rituels et les dates limites de retrait des secrets.
3. **Clôture de la fenêtre double-secret 14 jours (`CHUB.EXP.MCO.SECRETS.CLORE_ROTATION`)** :
   - Permet de clore proprement une rotation en attente sur `EXP_M_secret_rotations` (`previousRemovedAt = now` avec verrou optimiste `expectedRevision`) en maintenant le rejet strict `HTTP 400 VALIDATION` si toute valeur secrète en clair est transmise.
4. **Escalade 1-clic nuit en échec & Passerelles `EXP ↔ PRG`** :
   - Toute nuit en échec propose un bouton d'escalade immédiate vers le runbook dédié **`/exploitation/incidents?runbook=I-11`** (`OUT-MCO-02`).
   - Le module `Aller vers` du rail droit offre des ponts chiffrés directs vers `/programme/exploitation` (ordonnanceur whitelist `OUT-MCO-03`) et `/programme/tickets`.

---

> **Clés Pivots `PF-*` (section)** : `api/src/modules/exp/demandes-mco-v2.mjs` (`PF-J2A-0547`) ; `CHUB.EXP.MCO.SECRETS.CLORE_ROTATION` (`PF-J2A-0601`) ; `EXP_M_secret_rotations` (`PF-J2M-0695`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 6. Preuves vérifiées en v2.0

- `api/test/exp-p1-socle-mco.test.mjs` + tests V2 MCO (`demandes-mco-v2.mjs` : synchro idempotente `nuit.json`, conformité `regle321Conforme`, refus HTTP 400 secret en clair sur notation et clôture, acquittement rituel, clôture double-secret).
- Vitest (`exp.spec.ts`) et E2E Chromium `--exp` vérifiant les modes Clair/Sombre et les ponts inter-outils.

> **Clés Pivots `PF-*` (section)** : `demandes-mco-v2.mjs` (`PF-J2A-0547`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1087` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-J2S-1035` | `scripts/exploitation/nuit.mjs` | `04d_J2_m_shell` |
| `PF-J2M-0692` | `EXP_M_backups` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0694` | `EXP_M_rituals` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0695` | `EXP_M_secret_rotations` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0891` | `exp-moteur2.sql` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0904` | `PROC_EXP_M_etat_mco` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0595` | `CHUB.EXP.MCO.ETAT.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0596` | `CHUB.EXP.MCO.NUITS.SYNCHRONISER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0600` | `CHUB.EXP.MCO.SAUVEGARDES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0599` | `CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0598` | `CHUB.EXP.MCO.RITUELS.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0597` | `CHUB.EXP.MCO.RITUELS.ACQUITTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0602` | `CHUB.EXP.MCO.SECRETS.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0603` | `CHUB.EXP.MCO.SECRETS.NOTER_ROTATION` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0601` | `CHUB.EXP.MCO.SECRETS.CLORE_ROTATION` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0733` | `web/src/app/exp/vues/exp-mco.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0667` | `exp.delaiAlerteNuitHeures` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2S-1042` | `scripts/exploitation/automatismes-m…` | `04d_J2_m_shell` |
| `PF-J2A-0547` | `api/src/modules/exp/demandes-mco-v2…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0547` | `demandes-mco-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
