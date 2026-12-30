---
titre: Contrats CHUB, calculs SQL, désinstallation 2 temps et interface MPV
chapeau: Les 8 contrats CHUB.EXP.DISTRIB.*, les deux procédures PostgreSQL 17 de compatibilité et de matrice flotte, la garde SQLSTATE 2BP01 et la vue catalogue N3.
pieces: FUNC_EP_DST_compatibilite, FUNC_EP_DST_matrice_flotte, PROC_EP_DST_compatibilite, PROC_EP_DST_matrice_flotte, EP_res_DST_compatibilite, EP_res_DST_matrice_flotte
---
## Catalogue des 8 contrats CHUB (`CHUB.EXP.DISTRIB.*`)

Déclarées dans `api/src/modules/exp/demandes-p3.mjs` (`EP_DST_DEMANDES`), les huit demandes CHUB couvrent la totalité du cycle de vie d’un paquet N3 :

| Demande CHUB | Méthode & Route | Effet / Protection | Comportement clé |
| :--- | :--- | :--- | :--- |
| `CHUB.EXP.DISTRIB.CATALOGUE.LIRE` | `GET /distrib/catalogue` | Filtres `categorie`, `q`, `instanceId` | Retourne paquets + releases triées + `latestRelease` + installations + checks |
| `CHUB.EXP.DISTRIB.PAQUET.PUBLIER` | `POST /distrib/paquets` | `idempotence` · unicité `appId` | Inscrit une nouvelle application N3 (`edp`) |
| `CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER` | `POST /distrib/releases` | `idempotence` · MAJ `latestVersion` | Enregistre archive `.tgz`, `sha256` et `manifest` (`edr`) |
| `CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER` | `POST /distrib/compatibilite` | Lecture SQL `epDstCompatibilite` | Vérifie et archive le verdict horodaté dans `EP_DST_compat_checks` (`edc`) |
| `CHUB.EXP.DISTRIB.MATRICE.LIRE` | `GET /distrib/matrice` | Lecture SQL `epDstMatriceFlotte` | Restitue la matrice complète Instances × Paquets N3 |
| `CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER` | `POST /distrib/installations/planifier` | `effet: 'apercu'` (zéro écriture) | Génère `dryRunReport`, commandes CLI et `etapesApres` |
| `CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER` | `POST /distrib/installations` | `idempotence` · contrôle `packageId` | Enregistre l’installation `edi` avec son `backupRef` et son `dryRunReport` |
| `CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER` | `POST /distrib/desinstallations/planifier` | `effet: 'apercu'` · refus `mon-projet-de-vie` | Produit le plan symétrique Temps 1 (code) et Temps 2 (`RESTRICT` / `2BP01`) |

## Vérification 100 % SQL : `FUNC_EP_DST_compatibilite` et `FUNC_EP_DST_matrice_flotte`

Déclarées dans `base-de-donnees/installation/exp-p3-moteur2.sql` (procédures `EP` d’ordres `20` et `21`, caches `"Program"."EP_res_DST_compatibilite"` et `"Program"."EP_res_DST_matrice_flotte"`), les deux routines SQL garantissent une invalidation `O(1)` multi-schémas.

{{figure: controleCompatibiliteSql | Moteur 100 % SQL de vérification de compatibilité N3 (FUNC_EP_DST_compatibilite) :: Confronte les préfixes effectifs aux applications actives de l’instance et valide six catégories de prérequis.}}

### Détail des contrôles exécutés par `FUNC_EP_DST_compatibilite`

La fonction résout d’abord la cible (`EP_EXP_instances`, `EP_DST_releases`, `EP_DST_packages`) ainsi que les applications actives sur l’instance (`DISTINCT ON (packageId) ORDER BY installedAt DESC, ord DESC`, filtrées sur `status = 'installe'`), puis évalue deux volets indépendants :

- **Collisions actives (`conflicts`)** contre toute autre application installée (`other_pkg_id <> pkg_id`) : comparaison insensible à la casse de `sqlPrefix` (`upper`), comparaison de `chubPrefix` (`upper`), et comparaison du chemin frontal `basePath` normalisé (`rtrim(lower(trim(...)), '/')`).
- **Prérequis de versions (`missingDeps`)** : vérification sémantique `(maj, min, patch)` de `requires.socle` contre `EP_EXP_instances.appVersion` (`>=`, `<`, `=`), de `requires.moteurSite` contre `3.0.0`, de `requires.moteurFinancement` contre `1.0.0`, et de la majeure `'1'` pour `requires.chubProtocol`.
- **Prérequis `servicesN2` (20 services certifiés)** : confrontation à la liste fermée de `6` services socle métier (`budget`, `patrimoine`, `financement`, `cycle`, `core`, `calendar`), `6` middlewares du **Pool N2 `#1`** (`ops-savoir`, `ops-etats-outils`, `ops-2iam`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) et `8` middlewares du **Bassin Forge** (`dev-introspection`, `dev-generateur`, `dev-val-coherence-ids`, `dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`).
- **Dépendances applicatives N3 (`requires.dependsOnApps`)** : vérifie que chaque `appId` requis est déjà présent dans l’ensemble `actives` de l’instance.

### Matrice Flotte SQL (`FUNC_EP_DST_matrice_flotte`)

En croisant `EP_EXP_instances CROSS JOIN EP_DST_packages` avec la dernière release (`latest_rel`) et la dernière installation (`dern_inst`), `FUNC_EP_DST_matrice_flotte` produit une ligne par couple `(instanceId, packageId)` et bascule automatiquement `status` à **`maj_dispo`** (avec `aMettreAJour = true`) dès que `installedVersion IS DISTINCT FROM latestVersion`.

## Installation et désinstallation symétrique en 2 temps (anti-CASCADE `2BP01`)

{{figure: cycleDistribution2Temps | Cycle d’empaquetage, distribution et désinstallation symétrique en 2 temps :: Le retrait applicatif est séparé de la purge PostgreSQL, strictement exécutée en DROP TABLE RESTRICT sans CASCADE.}}

Le script CLI `scripts/installer-application.mjs` (`npm run app:desinstaller`), piloté par le plan généré par `CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER`, applique une discipline en deux temps irréversiblement séparés :

- **Temps 1 — Retrait du code applicatif seul** : simulation par défaut (`npm run app:desinstaller -- --id <app>`), puis retrait effectif des fichiers avec `--confirmer`. Toutes les tables PostgreSQL de l’application demeurent intactes (`donneesPreservees: true`).
- **Temps 2 — Purge explicite des données en mode `RESTRICT`** : nécessite `--purger-donnees --schema <schema> --tables <t1,t2> --confirmer`. Exécute strictement `DROP TABLE "<schema>"."<table>" RESTRICT` (**jamais `CASCADE`**) : si une vue, une clé étrangère ou une procédure d’un autre module dépend encore d’une table, PostgreSQL interrompt l’opération avec **`SQLSTATE 2BP01`**.

## Interface Cadre 1 MPV (`/exploitation/catalogue-n3`)

Implémentée dans `web/src/app/exp/vues/exp-catalogue-n3.page.ts`, la vue **Catalogue N3** structure l’écran en deux phases : **Phase 1 (État)** affiche quatre KPI (paquets, instances, installations actives, mises à jour disponibles) et la **matrice croisée Instances × Applications N3** munie d’un bouton 1-clic de simulation de désinstallation 2 temps (automatiquement masqué pour `mon-projet-de-vie`) ; **Phase 2 (Agir)** offre trois onglets (`Catalogue`, `Matrice`, `Assistant & Import guidé de manifeste-app.json`).
