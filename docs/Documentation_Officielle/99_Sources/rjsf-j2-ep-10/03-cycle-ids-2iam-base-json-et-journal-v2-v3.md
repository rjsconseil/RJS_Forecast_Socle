---
titre: Chaîne IDs 2IAM (0 → 1), journal et bascule V3 vers 2M_*
chapeau: Comment PostgreSQL 17 forge les identifiants continus N3/N2 par triggers, synchronise le Pool JSON RAM, trace les actions et prépare le Moteur 2IAM (2M_*).
pieces: EP_FID_ids, EP_FID_seq_n3, EP_FID_seq_n2, EP_IAM_action_logs
---

## Grammaire `2IAM`, séquences continues N3/N2 et triggers SQL

En **V2**, la génération et le cycle de vie des identifiants `2IAM` reposent sur la ligne de service **`dev-fab-2iam-ids`** (`FID`) et sur les objets PostgreSQL 17 de `base-de-donnees/installation/forge-moteur2.sql` :

- **Grammaire officielle** : `<N3|N2><TRIGRAMME><SEQ_CODE><END|AND[ATTRIBUT]>` (ex. `N3FRG252END`, `N2FCH402ANDBACK_SIMULER_PARAMS_CHUB`).
- **Encodage auto-délimitant SQL pur (`FUNC_EP_FID_encoder_sequence`)** : concatène le numéro et son nombre de chiffres (`0 → 01`, `9 → 91`, `10 → 102`, `99 → 992`, `100 → 1003`), permettant un décodage sans séparateur ambigu.
- **Deux tables de séquences dédiées par espace seul (sans colonne trigramme)** : `"Operations"."EP_FID_seq_n3"` (compteur continu unique `0, 1, 2…` pour tous les objets `N3`) et `"Operations"."EP_FID_seq_n2"` (compteur continu unique pour tous les objets `N2`). Ne jamais repartir à zéro entre trigrammes permet de retracer chronologiquement la vie de chaque identifiant dans son espace.
- **Trigger post-INSERT `"TRIG_AFT_EP_FID_forger_id"` sur `EP_FID_ids` (`i2i`)** : lorsqu’un nouvel enregistrement est inséré avec un jeton `__PENDING__:*` et **`synchroniseJson = false` (`0`)**, le trigger alloue atomiquement la séquence dans `EP_FID_seq_n3` ou `EP_FID_seq_n2`, calcule `sequenceCode`, `terminaison` (`END` ou `AND`) et met à jour l’`id2iam` définitif directement en base. Lors d’un catalogage explicite (`CHUB.DEV.IDS.CATALOGUER_FORGE`), il aligne le compteur par `GREATEST`.
- **Trigger post-UPDATE `"TRIG_AFT_EP_FID_reinit_seq"`** et **`FUNC_EP_FID_reinitialiser_sequences`** : permettent de remettre à zéro et renuméroter continûment tous les IDs d’un espace, de mettre à jour les références croisées (`ecranUiId`, `targetUiId`, `backendActionId`) et de repasser `synchroniseJson = false` (`0`).

{{figure: cycle2iamEtValidationV3 | Chaîne IDs 2IAM (0 → 1), validation ultime de Forge et bascule V3 2M_* :: De l’allocation atomique PG 17 au Pool JSON RAM, puis à la preuve de génération intégrale et au Moteur 2IAM V3.}}

## Chaîne de synchronisation `0 → 1`, MAJ code (`FMI`) et audit (`VCI`)

Pour offrir des lectures `< 1 ms` côté agents IA et Front-Office tout en gardant PostgreSQL 17 comme source de vérité ACID, Forge applique le protocole **`0 → 1`** :

1. **État `0` (`synchroniseJson = false`)** : tout ID généré, catalogué, réinitialisé ou changé de statut (`actif | deprecie | desactive`) naît à `0` dans `EP_FID_ids`.
2. **Extraction & bascule `0 → 1` (`CHUB.DEV.IDS.SYNCHRONISER_JSON`)** : `dev-fab-2iam-ids` écrit les fichiers serveur `api/data/2iam/ids/<app>.ids-2iam.json`, `registre-global.ids-2iam.json` et `api/data/2iam/<app>.manuel-2iam.json` (cachés en RAM par `ops-2iam`), et ne bascule `synchroniseJson` à **`true` (`1`)** en base qu’après confirmation de toutes les écritures disque.
3. **Réalignement code & certification 0 orphelin** : la ligne **`dev-fab-maj-code-ids` (`FMI`)** applique les remplacements d’IDs en mono-passe sans collision de préfixe (Dry-Run → Appliquer), puis le transverse **`dev-val-coherence-ids` (`VCI`)** certifie l’alignement à `100 %` entre Base, Code source et Pool JSON.

## Anneau 1 Front (`FORGE_SEQ`) et verrouillage `2iam-mapping.lock.json`

En complément de la chaîne Back-Office `EP_FID_ids` (`94` identifiants actifs), le Front Angular de Forge applique strictement l’**Anneau 1 pur** du protocole `2IAM` v2.0 (aucun ID long en clair dans les gabarits HTML, uniquement des numéros de séquence compacts `seqCode`) :

- **Tampon Front Anneau 1** : `web/src/app/forge/tampon/forge.seq-2iam.ts` expose la table typée `FORGE_SEQ` (`1..94`, somme de contrôle `Σ(seq) = 4 465`), consommée par les directives `[rjs2iam]`.
- **Fichier de verrouillage disque** : `api/data/2iam/2iam-mapping.lock.json` (`94` séquences actives, `95` entrées) scelle la correspondance exacte entre `seqCode`, `id2iam` et empreinte de synchronisation, alignée par `scripts/synchroniser-ids-2iam-forge.mjs`.
- **Table SSOT en base `"2IAM"`** : `"2IAM"."2M_seq_mapping"` agrège en live les **209 séquences actives** des 2 projets hôtes de la plateforme (**115** pour `forecast-bpm` sur Jambe 1, `Σ = 6 670` + **94** pour `forecast-forge` sur Jambe 2, `Σ = 4 465`), sans aucune dépendance SQL externe (`0` vue vers `"Operations"`).

## Journal Back-Office `EP_IAM_action_logs` et Pivot Autonome `2IAM` (`:3430`)

Chaque action Back-Office (Classe B) exécutée par Forge est enveloppée par `ops-2iam.executerActionTracee`, qui enregistre dans `"Operations"."EP_IAM_action_logs"` (`i2l`) les champs `runId`, `triggerUiId`, `backendActionId`, `chubDemande`, `targetUiId`, `actorType`, `status`, `startedAt`, `finishedAt`, `durationMs` et `stepsJson`. Les fonctions SQL `FUNC_EP_IAM_logs_par_action` et `FUNC_EP_IAM_logs_stats` (incluant le **`p95Ms`** par action) exposent cet historique dans `/forge/journal-2iam`.

Le **Moteur Autonome `2IAM` v2.0.0 (`2m_moteur/`, fiche `RJSF-J2-2M-01`)** est **déjà déployé et opérationnel hors-jambe sur le port dédié `:3430`** (`scripts/serveur-2iam.mjs`, Option B, relié depuis CHUB `#2` via `api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`). Son schéma PostgreSQL 17 dédié **`"2IAM"`** (`31` tables `2M_*`, `14` vues, `27` fonctions, `12` procédures, `0` anomalie `2M_VIEW_integrite`) est installé par `base-de-donnees/installation/moteur-2iam.mjs` et `2m_moteur/base-de-donnees/` :

| Socle Forge (`"Operations"`) | Pivot Autonome `2IAM` live (`:3430` · `"2IAM"`) | Apport architectural live (`v2.0.0` → V3) |
| --- | --- | --- |
| `EP_FID_ids` (`94`) + `EP_FID_seq_n3/n2` | `2M_types_elements` + `2M_contrats_proprietes` + `2M_elements_detail` + `2M_seq_mapping` | Contrats stricts *de facto* (`19` types, `28` contrats), indirection Anneau 1 (`209` séq.) et **Codage par Exception** verrouillé par `2M_FUNC_trig_valider_detail` |
| Cartographie Excel/PDF externe | `2M_pivots_registre` + `2M_mapping_pivots` | Appartenance persistante `1:N` `PF-* ↔ id_2iam` et vue **`2M_EXT_3_graphe_360`** |
| Export Pool JSON `dev-fab-2iam-ids` | **`2M_EXT_6_projection_o1`** / **`2M_PROC_projectionO1`** (`2M_res_projectionO1`) + **`2M_EXT_6_audit_coherence`** / **`2M_VIEW_integrite`** | Projection JSON `O(1)` 100 % SQL et invariant d’intégrité `0` ligne d’anomalie |
| `EP_IAM_action_logs` | `2M_journal`, `2M_ihm_captures`, `2M_DOC_sections_ia`, `2M_EXT_5_couverture_iso` | Protocole Pur Deux Versants, preuve 100 % ISO et 3 crans de latitude IA *(retrait définitif de la Bassine et de `2M_modes_stockes` en 2IAM v2.0)* |
