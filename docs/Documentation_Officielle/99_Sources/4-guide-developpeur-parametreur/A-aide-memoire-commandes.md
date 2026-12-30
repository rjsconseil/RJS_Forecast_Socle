---
titre: Aide-mémoire des commandes npm
chapeau: Les commandes essentielles du dépôt, regroupées par usage quotidien.
---
| Catégorie | Commande | Effet |
|---|---|---|
| **Génération** | `npm run app:creer -- --id <id> --libelle "<nom>" --prefix <XX>` | Crée le squelette complet d'une nouvelle application N3. |
| **Contrats** | `npm run contrat` / `-- --maj` | Vérifie ou met à jour la photo additive du socle (`320` demandes). |
| **Contrats** | `npm run chub:contrats -- --verifier` / `-- --maj` | Synchronise les types TypeScript front (`chub-contrats.gen.ts`). |
| **Contrats** | `npm run chub:schemas -- --verifier` / `-- --maj` | Publie JSON Schema 2020-12 et OpenAPI 3.1.0 (`320` demandes). |
| **Paquets & SDK** | `npm run chub:sdk` / `npm run moteurs:empaqueter` | Génère `@rjs/forecast-chub-sdk` et empaquette `@rjs/moteur-site` + `@rjs/moteur-financement`. |
| **SBOM & Docs** | `npm run sbom:generer` / `docs:officielle:verifier` | Génère/valide le SBOM CycloneDX 1.5 et vérifie la synchro `sources/` ↔ 4 PDF officiels. |
| **Textes & Bible** | `npm run textes:site -- --verifier` / `-- --maj` | Compile les catalogues RJSF TM vers le front (dont packs EN paresseux). |
| **Textes & Bible** | `npm run bible:chiffres -- --verifier` / `-- --maj` | Vérifie ou met à jour les 58 chiffres de la Bible. |
| **Tests & Build** | `npm test` | Lance les `180` suites API PostgreSQL (`SOCLE_PG_URL_ESSAIS` requis). |
| **Tests & Build** | `npm run lint && npm run test:web` | Lint Angular + `954` tests unitaires (`85 / 81 / 75,5 / 73 %`). |
| **Tests & Build** | `npm run build && npm run build:budgets` | Compile le site, le manifeste et vérifie les budgets & l'isolation lazy. |
| **Perf & Charge** | `npm run bench:volumetrie -- --echelle 50k` | Éprouve écritures/lectures sur 10 ans (`10 800` ou `50 400` opérations PG 17). |
| **E2E Chromium** | `npm run e2e:visuel` / `npm run e2e:a11y` / `e2e:auth` | Visuel 24×2 + 2 thèmes, audit `a11y` 13×2 + PWA, et parcours auth `required`. |
| **Base & Ops** | `npm run base:verifier` / `npm run nuit` | Vérifie intégrité + schéma `"Financement"`, ou exécute le travail de nuit. |
| **Livraison** | `npm run mode -- --base origin/main` | Vérifie le mode PR (socle vs application). |
| **Livraison** | `npm run livrer:deployer -- --source github --cible mac --ref main` | Déploie atomiquement `main` sur le Mac avec backup préalable. |

:::detail Clés Pivots `PF-*` (section)
`chub-contrats.gen.ts` (`PF-CHC-0021`) — Onglet(s) : `02c_CHUB_Catalogue_Client`.
:::
