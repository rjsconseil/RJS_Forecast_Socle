---
titre: Aide-mémoire des commandes npm
chapeau: Les commandes essentielles du dépôt, regroupées par usage quotidien.
---
| Catégorie | Commande | Effet |
|---|---|---|
| **Génération** | `npm run app:creer -- --id <id> --libelle "<nom>" --prefix <XX>` | Crée le squelette complet d'une nouvelle application N3. |
| **Contrats** | `npm run contrat` / `-- --maj` | Vérifie ou met à jour la photo additive du socle (`310` demandes). |
| **Contrats** | `npm run chub:contrats -- --verifier` / `-- --maj` | Synchronise les types TypeScript front (`chub-contrats.gen.ts`). |
| **Contrats** | `npm run chub:schemas -- --verifier` / `-- --maj` | Publie JSON Schema 2020-12 et OpenAPI 3.1.0 (`310` demandes). |
| **Textes & Bible** | `npm run textes:site -- --verifier` / `-- --maj` | Compile les catalogues RJSF TM vers le front. |
| **Textes & Bible** | `npm run bible:chiffres -- --verifier` / `-- --maj` | Vérifie ou met à jour les 58 chiffres de la Bible. |
| **Tests & Build** | `npm test` | Lance les `187` suites API PostgreSQL (`SOCLE_PG_URL_ESSAIS` requis). |
| **Tests & Build** | `npm run lint && npm run test:web` | Lint Angular + `947` tests unitaires avec seuils de couverture. |
| **Tests & Build** | `npm run build && npm run build:budgets` | Compile le site, le manifeste et vérifie les budgets & l'isolation lazy. |
| **E2E Chromium** | `npm run e2e:ecrans` / `npm run e2e:a11y` / `npm run e2e:auth` | Contrôle visuel 20×2, audit `a11y` 13×2 + PWA, et parcours auth `required`. |
| **Base & Ops** | `npm run base:verifier` / `npm run nuit` | Vérifie intégrité + schéma `"Financement"`, ou exécute le travail de nuit. |
| **Livraison** | `npm run mode -- --base origin/main` | Vérifie le mode PR (socle vs application). |
| **Livraison** | `npm run livrer:deployer -- --source github --cible mac --ref main` | Déploie atomiquement `main` sur le Mac avec backup préalable. |
