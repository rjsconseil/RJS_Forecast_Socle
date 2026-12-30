---
titre: Partie Protocole Pur — Les cinq piliers spécialisés (2M6 à 2M10)
courant: Protocole Pur · 2M6 à 2M10
chapeau: Refondue en v2.0.0 selon la loi 1 organe = 1 pilier pur, la Partie II du Moteur 2IAM (12 tables métier) sépare nettement le socle normatif (2M6), la réconciliation code (2M7), le Versant 1 complet (2M8), le Versant 2 complet (2M9) et la cohérence consolidée (2M10).
image: cinq modules spécialisés aux fonctions exactement disjointes (2M6 à 2M10) montés sur le socle général 2M1–2M5
---
## Loi d’architecture `v2.0.0` : `1 organe = 1 pilier pur`

Alors que `F6–F10` spécialisent le Moteur de Financement (`RJSF-MR-02`), les organes **`2M6` à `2M10`** (`part: 'protocole2iam'`) transforment la Partie Générale `2M1–2M5` en **protocole pur d’Interface IA Machine**, doté de exactement **12 tables métier** dans `"2IAM"` (`7 + 0 + 4 + 1 + 0`), **5 prises étage 0**, **10 pistons SQL étages `1..6`** et **2 réglages natifs** (`reconciliation.auto_allouer`, `protocole.iso_strict`).

Les **seules intrusions extérieures** de toute la Partie II sont strictement circonscrites aux **3 prises de la famille `R`** : une par frontière réelle (`2M_EXT_R_parseurAttributs` dans `2M7`, `2M_EXT_R_indexerArchitecture3d` dans `2M8`, `2M_EXT_R_capturerIhm` dans `2M9`).

## Organe `2M6` — Mapping & Indirection (`mapping`, 7 tables)

`2M6` (`requires: ['registry', 'storage', 'objects', 'calculations']`, scripts `2m_mapping.sql` & `2m_mapping_fonctions.sql`) porte le **socle normatif complet** du protocole :

| Table métier (`2M6`, `7` tables) | Rôle exact dans `"2IAM"` | Verrou PostgreSQL 17 natif |
| :--- | :--- | :--- |
| **`"2M_projets_hotes"`** | Projets hôtes multi-locataires et compteur monotone `prochain_seq` (`>= 1`) | `FOR UPDATE` par projet dans `2M_FUNC_allouer_seq` (`0` collision `23505`) |
| **`"2M_seq_mapping"`** | Bijection `0..N ↔ id_2iam` : sentinelle `0` (`SENTINELLE_0`) + séquences `1..N` non recyclables (*tombstone*) | Trigger `"2M_TRIG_BEF_proteger_seq"` : interdit `DELETE`, toute mutation d’identité et toute réactivation d’archive |
| **`"2M_types_elements"`** | **19 types neutres** agnostiques amorcés (`ecran`, `bouton_navigation`, `bouton_action_back`, `service_metier`, `entree_passerelle`, `table_stockage`, etc.) | `CHECK` format `snake_case`, 9 familles fermées, `espaces_autorises` non vide |
| **`"2M_contrats_proprietes"`** | **19 contrats de base `'GLOBAL' v0.1`** amorcés (tout contrat hôte spécialisé ou `v1.0` prend priorité par `version_contrat DESC`) | `UNIQUE (type_element, localisation_archi, version_contrat)` + index actif |
| **`"2M_pivots_registre"`** | Registre persistant des Clés Pivots 3D (`PF-<CODE>-<NUM>` ou tout préfixe hôte) | Contrainte format pivot + unicité objet par projet |
| **`"2M_elements_detail"`** | Détail typé par `id_2iam`, `localisation_archi`, `attribut_attache`, `proprietes_element` et `exceptions_acceptees` | Trigger `"2M_TRIG_BEF_valider_detail"` : grammaire auto-délimitée `2M_FUNC_valider_id_2iam`, **zéro dérive silencieuse** sur `proprietes_defacto`, motif `>= 8` car. pour toute exception sur `cles_surchargeables` |
| **`"2M_mapping_pivots"`** | Mapping d’appartenance `1:N` entre Clé Pivot 3D et `id_2iam` | Clés étrangères composites vers `2M_pivots_registre` et `2M_elements_detail` |

- **Empreinte d’invariance `Σ(seq)` (`"2M_FUNC_checksum_seq"`)** : somme arithmétique des `seq_code >= 1` actifs + `sha256` canonique en parité 100 % avec `_2m_checksumSeq` (`shared/2m_codec.mjs`).
- **Prises, pistons & RAM `O(1)`** : **4 prises étage 0** (`2M_EXT_0_seq_mapping`, `2M_EXT_0_pivots`, `2M_EXT_0_elements`, `2M_EXT_0_contrats`), **1 prise `P`** (`2M_EXT_P_projection` pour projection RAM contiguë `entries[0..N]` en `< 0,01 ms`), **2 filtres SQL** (`2M_FUNC_est_seq_vivant`, `2M_FUNC_est_element_vivant`), **étages 1..2** (`2M_EXT_1_table_transcodage`, `2M_EXT_1_contrats_resolus`, `2M_EXT_2_elements_complets` en lecture 2-RTT `elementsComplets`) et **7 leviers** (`creerProjet`, `allouerSeq`, `archiverSeq`, `resoudreElement`, `listerElementsComplets`, `checksumSeq`, `construireProjection`).

## Organe `2M7` — Réconciliation Code (`reconciliation`, 0 table SQL)

`2M7` (`requires: ['registry', 'storage', 'objects', 'calculations', 'mapping']`) n’ajoute **aucune table SQL** : il isole en un pilier unique les seules opérations touchant les fichiers source du projet hôte (`Code Hôte ↔ 2M6`) :

- **Parseur d’attributs configurable (`2M_EXT_R_parseurAttributs` + `2m_parseur_attributs.mjs`)** : lit et réécrit uniquement les attributs de séquence (`data-2iam="1..N"`, `[rjs2iam]`, `@2iam`) sans altérer le code métier hôte (Anneau 1).
- **Shadow Workspace & verrou SHA-256 (`2m_shadow_workspace.mjs`)** : hydrate un espace miroir (`1..N → id_2iam`, levier `2M_EXT_L_hydraterEspace`) avec manifeste `.2iam-shadow-manifest.json` mémorisant le SHA-256 de chaque fichier source ; lors de la réplication retour (`id_2iam → 1..N`, `2M_EXT_L_repliquerVersCode`), toute édition humaine concurrente déclenche immédiatement **`409 STALE_VERSION`** (`reconciliation.concurrentEdit`).
- **Réglage natif `reconciliation.auto_allouer` (défaut `true`)** : lorsqu’il vaut `true`, un nouvel `id_2iam` posé dans le *Shadow Workspace* reçoit automatiquement la prochaine séquence disponible dans `2M6` ; basculé à `false` (gel strict), tout identifiant inconnu est bloqué.
- **Garde preuve aller-retour bit-à-bit (`2M_EXT_G_preuveAllerRetour` + `2M_EXT_L_prouverAllerRetour`)** : prouve `dehydrater(hydrater(f)) === f` octet pour octet et l’invariance stricte de `Σ(seq)`.
- **Lockfile déterministe `2iam-mapping.lock.json` (`2m_lockfile.mjs`)** : exporté (`2M_EXT_L_exporterLockfile`) et restaurable à neuf (`2M_EXT_L_restaurerLockfile`) avec contrôle du `checksumSha256` post-restauration.

## Organe `2M8` — Cartographie (`cartographie`, Versant 1 complet, 4 tables)

`2M8` (`requires: ['registry', 'storage', 'objects', 'calculations', 'mapping']`, script `2m_cartographie.sql`) réunit **100 % du Versant 1** — tout ce dont une IA a besoin pour comprendre une application sans ouvrir d’interface graphique :

- **4 tables métier dédiées** :
  1. **`"2M_DOC_sections_ia"`** : sections et paragraphes documentaires ancrés sur `1..k` Clés Pivots (`cles_pivots[]` indexé GIN), `ids_2iam[]` et `code_ecran` ;
  2. **`"2M_sitemap_noeuds"`** : nœuds écrans/routes du Plan du Site (parent hiérarchique, `id_2iam_ecran`, `est_point_entree`, `est_accessible_direct`, `prerequis_ecrans[]`) ;
  3. **`"2M_sitemap_liens"`** : transitions dirigées entre écrans (`ecran_source → ecran_cible`, `id_2iam_declencheur`, `incidence_back`, `prerequis_ecrans[]`, `poids`) ;
  4. **`"2M_ecrans_elements"`** : contrôles positionnés (`zone`, `ligne`, `colonne`, `ordre`, `type_controle`, `est_visible`, `est_actif`, `incidence_back`, `prerequis_ecrans[]`, `ecran_arrivee`, `id_statut_retour`, `id_capture_reference`).
- **Prise `R` d’indexation 3D (`2M_EXT_R_indexerArchitecture3d`)** : personnalisable ou native (`2m_indexer_3d.mjs`) pour indexer une arborescence Markdown 3D et peupler pivots et sections (`2M_EXT_L_indexerArchitecture3d`).
- **3 pistons SQL d’étage 3** :
  - **`2M_EXT_3_graphe_360`** (VIEW) : jointure 360° Section Doc ↔ Clé Pivot ↔ `id_2iam / seq_code` ↔ contrat effectif ;
  - **`2M_EXT_3_plan_du_site`** (lecture 2-RTT `planDuSite`) : nœuds actifs enrichis de leurs `couple_ecran`, `sections_doc` et `liens_sortants` JSONB ;
  - **`2M_EXT_3_ecrans_annotes`** (lecture 2-RTT `ecransAnnotes`) : écrans complets enrichis des contrôles (`seqCode`, `coupleLisible`, `estActif`, `contratAmont` et `isoVerifie`).
- **Navigation BFS & rendus déterministes (`2m_architecture3d.mjs`, `2m_ecrans_annotes.mjs`)** : plus court chemin **`2M_EXT_L_trouverChemin`** respectant strictement les prérequis séquentiels `#2` (et l’option `eviterIncidenceBack`), exports **`corpus-3d.json`**, **`sitemap-2iam.json`** et rendus d’écrans annotés **JSON / Markdown / SVG** (`2M_EXT_L_exporterEcranAnnote`).

## Organe `2M9` — Protocole (`protocole`, Versant 2 complet, 1 table)

`2M9` (`requires: ['registry', 'storage', 'objects', 'calculations', 'services', 'mapping', 'cartographie']`, script `2m_protocole.sql`) réunit **100 % du Versant 2** — l’action machine en amont de la passerelle hôte :

- **Table unique & prises réunies** : **`"2M_ihm_captures"`** stocke les contrats d’appel amont (`methode`, `cible_amont`, `entetes_json`, `requete_json`, `reponse_json`, `statut_sortie`, `classe_interaction` `A`/`B`, `est_reference`, `iso_verifie`). L’organe réunit au même endroit la prise étage 0 **`2M_EXT_0_captures`** (alimentée nativement par `"2M_ihm_captures"`) et la prise **`2M_EXT_R_capturerIhm`** (simulateur de clic IHM pour capturer l’échange exact).
- **Preuve `100 % ISO` (`2m_capture_iso.mjs`)** : `2M_EXT_L_verifierIso` et `2M_EXT_L_executerCampagneIso` rejouent l’appel via `2IAM` en amont de la passerelle, normalisent les charges utiles en filtrant les champs volatils (`_2M_DEFAULT_VOLATILE_KEYS`) et mettent à jour `iso_verifie`.
- **Étage 4 — Hot path `O(1)` (`2M_EXT_4_surface_execution`)** : vue SQL unique interrogée en **1 requête indexée** par `(id_projet, seq_code | id_2iam)` lors de chaque `2M_EXT_L_executerInteraction`, remplaçant tout chargement `O(N)` des écrans. Mesurée sur PostgreSQL 17 à **`1,79 ms` médiane / `2,93 ms` P95** sur `40` écrans / `200` contrôles.
- **Étage 5 — Couverture ISO (`2M_EXT_5_couverture_iso`)** : lecture 2-RTT `couvertureIso` (`2M_EXT_L_mesurerCouvertureIso`) calculant `taux_couverture_contrats`, `taux_couverture_iso` et l’état de `politique_iso_strict`.
- **Exécution unitaire & parcours guidés à la volée (`2m_client_protocole.mjs`)** :
  - `2M_EXT_L_executerInteraction` applique dans l’ordre : rejet sentinelle `0` et archive *tombstone*, **refus `422` sur contrôle inactif** (visible et lisible, jamais actionnable), contrôle des prérequis `#2` (avec `autoNaviguer` paresseux via `2M8`), exécution Classe A (navigation pure) ou Classe B via `2M_EXT_T_host`, journalisation ACID (`2M_journal`) et émission `2M_EXT_E_trace` ;
  - **`2M_EXT_L_executerParcours`** enchaîne à la volée des étapes avec interpolation `$etapes.<id>.*` / `$contexte.*` et **branches de reprise conditionnelles `#8`** (`FIN`, `ECHEC` ou saut vers une étape nommée), sans stocker aucun catalogue de Modes en base ;
  - **Verrou natif `protocole.iso_strict` (défaut `false`)** : activé à `true`, toute exécution Classe B sur un contrôle non encore prouvé `100 % ISO` est bloquée immédiatement en **`422 FORBIDDEN_BY_RULE`** (`protocole.isoRequired`).

## Organe `2M10` — Cohérence (`coherence`, 0 table SQL)

Dernier organe (`requires: ['registry', 'storage', 'mapping', 'reconciliation', 'cartographie', 'protocole']`), `2M10` (`api/2m_coherence/2m_coherence.mjs`) consolide la santé structurelle et la projection serveur :

- **Intégrité SQL du schéma (`2M_EXT_L_checkIntegrity`)** : lit **`"2M_VIEW_integrite"`** (`missing` / `intruder`, portée `schema` ou `all`) ; `0` ligne = schéma `"2IAM"` 100 % conforme à `"2M_objets"`.
- **Étage 6 — Audit unifié (`2M_EXT_6_audit_coherence`, levier `2M_EXT_L_auditerCoherence`)** : vue consolidant **5 contrôles permanents** (`0` ligne = projet parfaitement sain) :
  1. `CONTRAT_NON_CONFORME` (`erreur`) : élément vivant manquant une clé obligatoire de son contrat ;
  2. `ELEMENT_SANS_SEQUENCE` (`erreur`) : élément vivant sans séquence active dans `2M_seq_mapping` ;
  3. `ECRAN_CONTROLE_ARCHIVE` (`erreur`) : contrôle d’écran visible/actif pointant une séquence archivée ou la sentinelle `0` ;
  4. **`CONTROLE_BACK_SANS_CONTRAT_AMONT`** (`erreur`) : contrôle Classe B actif (`incidence_back = true`) sans capture/contrat d’appel amont dans `2M_EXT_4_surface_execution` ;
  5. `CAPTURE_REF_NON_VERIFIEE_ISO` (`avertissement`) : capture de référence non encore prouvée `100 % ISO`.
- **Étage 6 — Projection consolidée `O(1)` (`2M_EXT_6_projection_o1`, levier `2M_EXT_L_lireProjectionO1`)** : lecture 2-RTT **`projectionO1`** regroupant en un appel unique `prochain_seq`, `checksum_seq`, `checksum_sha256`, `nb_actifs`, `nb_anomalies_structurelles`, le bloc **`couvertureIso`** complet (issu de l’étage 5) et le tableau ordonné `entries`.

:::note
**Note d’historique `v2.0.0` — Retrait définitif hors protocole** : la **Bassine** (`2M_BAS_intentions`, `2M_EXT_4_candidats_bassine`, `2M_EXT_5_epuisement`, réglage `bassine.portee`, `2m_anonymisation.mjs`) et le **catalogue de Modes stocké** (`2M_MOD_catalogue`, `mode_statut`, `modes.execution`) ont été définitivement retirés du moteur `2m_moteur/` en `v2.0.0`. Ils relèvent de processus consommateurs/IA applicatifs hors protocole ; le moteur exécute nativement tout parcours guidé à la volée (`2M9`), avec **zéro perte fonctionnelle** et une surface minimale parfaitement auditable.
:::
