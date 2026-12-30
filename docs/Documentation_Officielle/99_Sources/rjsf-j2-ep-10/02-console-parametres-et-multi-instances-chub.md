---
titre: Console Paramètres et Multi-Instances CHUB (/forge/chub)
chapeau: Comment la ligne de service dev-fab-chub (FCH) expose 100 % des paramètres CHUB en 4 colonnes, pilote les cellules 1k/10k/100k et sécurise chaque modification en Dry-Run → Appliquer.
pieces: EP_IAM_action_logs
---

## Table canonique 4 colonnes (`Amont | Aval | Nom | Valeur`)

La cinquième ligne de service de Forge (**`dev-fab-chub`**, trigramme **`FCH`**, `N2FCH382END`) alimente l’écran **`/forge/chub`** (`N3FRG392END`). Sa mission est d’offrir une visibilité intégrale et filtrable sur **100 % des paramètres techniques de CHUB et des paramètres routés vers les étages du dessous**, structurés en quatre colonnes obligatoires :

1. **`Amont`** : origine de la directive (`plateforme-topologie.json`, `UI Forge (/forge/chub)`, `Env serveur`, `CHUB.DEV.CHUB.PARAMETRES.*`, `Annuaire utilisateurs`).
2. **`Aval`** : composant ou étage piloté (`Dispatcheur Bi-CHUB`, `CHUB #1 / #2`, `m_http.mjs`, `PostgreSQL 17`, `ops-mco`, `REG_parameters`).
3. **`Nom du paramètre`** : clé exacte (`topologie.mode`, `multiInstances.cellules`, `SOCLE_CHUB_RATE_LIMIT`, `SOCLE_PG_URL`, clé `REG_parameters`, etc.).
4. **`Valeur`** : valeur effective en cours, avec filtrage temps réel par **Catégorie** (5 catégories), **Origine** (`json | env | bdd`), **Amont**, **Aval** ou recherche plein texte.

| Catégorie inventoriée par `dev-fab-chub` | Origine | Exemples de paramètres consolidés |
| --- | --- | --- |
| **Multi-Instances & Topologie** | `json` / `env` | `topologie.mode`, `multiInstances.actif`, `jambe1NbInstances`, `jambe2NbInstances`, `cellules`, `modeLivraison`, ports façade/jambes, `SOCLE_INSTANCE_ID` |
| **Routage CHUB** | `json` | `routageChub.enteteCible`, `prefixesDemandesJambe2`, `prefixesRoutesJambe2`, `jambeParDefaut` |
| **Réseau, SSE & Débit** | `env` | `SOCLE_CHUB_RATE_LIMIT` (`600`), `RATE_WINDOW_MS`, `MAX_SSE` (`1000 / 10`), `BODY_LIMIT` (`1 Mo`), `KEEP_ALIVE_MS` |
| **Sécurité & SSO** | `env` / `json` | `SOCLE_AUTH`, `SOCLE_AUTH_SECRET` (`***` masqué), `SOCLE_SESSION_HOURS` (`336 h`), `sso.projectionZeroSecret` |
| **Routés en dessous (Base & `REG`)** | `json`/`env`/`bdd` | `financement.schema`, `SOCLE_PG_URL` (mot de passe masqué), `jambe2.pgUrlEnv`, `ordonnanceurMcoActif`, paramètres dynamiques `REG_parameters` |

:::attention Masquage systématique des secrets
La fonction `masquerUrlPg` neutralise tout mot de passe dans les chaînes PostgreSQL (`user:***@host:port/db`), `SOCLE_AUTH_SECRET` renvoie uniquement `*** (défini · masqué)` et toute clé `REG_parameters` contenant `secret`, `password`, `token` ou `clePrivee` est automatiquement masquée avant tout transit sur CHUB.
:::

## Protocole strict Dry-Run → Appliquer et topologie atomique

Toute modification de la configuration CHUB (mode topologique `bi-jambe | jambe2-seule | jambe1-seule | federe`, mode de livraison Jambe 1 `demo | nue`, en-tête cible, ordonnanceur MCO, nombre d’instances par jambe `1..32` ou liste de cellules) suit impérativement deux temps tracés par `ops-2iam` :

1. **Simulation Dry-Run (`CHUB.DEV.CHUB.PARAMETRES.SIMULER`, `N2FCH402ANDBACK_SIMULER_PARAMS_CHUB`)** : zéro écriture disque. Exécute `validerTopologie` (schéma v2, détection de toute collision de ports consécutifs), produit le **diff champ par champ** (`avant` → `apres`) et liste les avertissements d’exploitation (ex. désactivation de CHUB #1 en mode `jambe2-seule`, ouverture de ports reverse-proxy).
2. **Application atomique (`CHUB.DEV.CHUB.PARAMETRES.APPLIQUER`, `N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB`)** : revalide la topologie, écrit un fichier temporaire `.tmp-<pid>-<ts>` puis effectue un `renameSync` atomique sur `api/data/plateforme-topologie.json` (ou cible sandbox isolée en test).

## Architecture cellulaire `1 000 / 10 000 / 100 000` utilisateurs

Au-delà de la multiplication d’instances par jambe (`jambe1NbInstances` et `jambe2NbInstances` sur plages de ports contiguës), la Console CHUB pilote la montée en charge **cellulaire** (`multiInstances.cellules`). Chaque cellule isolée (`cellId`) associe un palier de capacité (**`1 000`**, **`10 000`** ou **`100 000` utilisateurs**), une stratégie d’affectation, un port CHUB dédié vérifié sans collision et une variable d’environnement `pgUrlEnv` pointant vers sa base PostgreSQL 17 dédiée — assurant une scalabilité horizontale sans goulot unique.
