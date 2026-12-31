---
titre: Installer un environnement de développement propre
chapeau: Mettre en route Node, PostgreSQL 17, les dépendances, la base d'essai socle_test et le serveur local de développement en cinq minutes.
---
## Prérequis logiciels

| Composant | Version cible | Vérification rapide |
|---|---|---|
| **Node.js** | 22.22 ou supérieure | `node -v` |
| **PostgreSQL** | **17** (identique en CI et en exploitation) | `psql --version` |
| **Angular CLI** | `22.2.x` (installé dans `web/`) | `npx --prefix web ng version` |
| **Playwright Chromium** | Installé via `playwright-core` (pour E2E `a11y` et `ecrans`) | `npx playwright-core --version` |

## Installation initiale pas à pas

```bash
# 1. Cloner le dépôt et installer les dépendances racine et front
git clone https://github.com/rjsconseil/RJS_Forecast_Socle.git
cd RJS_Forecast_Socle
npm ci && npm ci --prefix web

# 2. Créer la base d'essai PostgreSQL 17 dédiée aux tests
createdb socle_test
export SOCLE_PG_URL_ESSAIS=postgres://$(whoami)@localhost:5432/socle_test

# 3. Vérifier l'installation complète sur une passe rapide
npm run api:check && npm run contrat && npm run lint && npm run test:web

# 4. Installer une base pour ouvrir le site (jamais celle d'un site en service)
npm run base:installer && npm run base:installer:jambe2
npm run base:installer:2iam && npm run base:installer:financement
```

## Démarrer le site en local pour développer

Deux modes d'exécution existent selon le besoin :

- **Mode développement avec rechargement à chaud** : `npm start` lance tous les programmes de la topologie ({{DA-01 § 2}}) et le site sur `http://localhost:4300`.
- **Mode production local (exactement comme sur le Mac exploité)** : `npm run build && npm run start:production` sert le bundle compilé via `scripts/site-server.mjs` avec la CSP à nonce renouvelé par requête, `/manifest.webmanifest` et `/sw.js`.

## Séparation entre dépôt de travail et site exploité

La certification de sécurité (`npm run livrer:certifier -- --securite`) interdit de lancer la certification dans un répertoire contenant un fichier secret `api/data/site.env`. Utiliser un worktree dédié (`git worktree add`) pour les gros chantiers garantit une isolation parfaite avec l'instance de production locale.

:::retenir
Ne jamais exécuter de tests ni de scripts de recette contre la base `rjs_forecast` : `socle_test` crée et détruit ses schémas jetables automatiquement.
:::
