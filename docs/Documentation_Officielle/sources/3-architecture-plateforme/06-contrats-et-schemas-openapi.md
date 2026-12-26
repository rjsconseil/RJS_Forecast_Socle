---
titre: Contrats figés, JSON Schema 2020-12 et OpenAPI 3.1
chapeau: Comment la plateforme garantit que ses 310 demandes restent strictement additives et publie automatiquement ses contrats TypeScript, JSON Schema et OpenAPI.
pieces: `chub-contrats`, `chub-schemas`, `chub-openapi`
---
## La règle « l'API ne fait qu'ajouter »

Plusieurs interfaces et applications consomment le même back-office. Pour éliminer toute rupture silencieuse, le dépôt fige quatre photos de référence sous `api/test/contrat/` :

1. **Interface du grand noyau côté site** (`interface-site.json`, **182 exports** vérifiés par le compilateur TypeScript).
2. **Routes déclarées de l'API** (`routes-api.json`, **311 routes** au contrat).
3. **Contrats d'écriture POST/PUT** (`ecritures-api.json`, **52 écritures** avec leurs champs requis et renvoyés).
4. **Champs envoyés et reçus de chaque demande CHUB** (`champs-chub.json`, **310 demandes** exercées sur une base d'essai jetable à date fixe, plus leur version lisible `docs/socle/CHAMPS-DES-DEMANDES.md`).

Lors de `npm run contrat -- --maj`, le contrôle additif (`api/scripts/contrat-additif.mjs`) **refuse toute suppression ou renommage** d'une route, d'une demande ou d'un champ existant.

## Auto-publication des contrats TypeScript et OpenAPI 3.1.0

À partir du catalogue exécutable et de la photo `champs-chub.json`, deux générateurs maintiennent automatiquement la synchronisation entre serveur, front et écosystème externe :

| Générateur | Commande | Artefacts produits |
|---|---|---|
| **Contrats TypeScript front** | `npm run chub:contrats` | `web/src/app/chub/chub-contrats.gen.ts`, `interfaces.gen.ts`, `natures.gen.ts` |
| **JSON Schema & OpenAPI** | `npm run chub:schemas` | `api/generated/chub-schemas.json` (JSON Schema 2020-12) et `api/generated/chub-openapi.json` (OpenAPI 3.1.0, 310 demandes) |

En mode `--verifier`, ces deux commandes échouent en CI au moindre décalage entre le code et les contrats publiés.

## 39 codes d'erreur normalisés en 11 familles

Toutes les erreurs remontées par le back-office utilisent l'un des **39 codes d'erreur** définis dans `api/src/moteur/m_erreurs.mjs` (conflit de révision, contrainte d'état, dépassement non autorisé, accès refusé, champ invalide, panne de transport, etc.). La Zone Tampon front traduit ces codes en 11 familles lisibles sans jamais perdre le brouillon en cours de saisie lors d'une panne réseau ou d'un statut `503`.

:::retenir
Aucune documentation d'API ne peut diverger du code : la photo des champs est relevée en exécutant réellement les 310 demandes contre PostgreSQL 17, puis déclinée en TypeScript, Markdown, JSON Schema 2020-12 et OpenAPI 3.1.0.
:::

:::detail
Scripts et contrats : `scripts/contrat-socle.mjs`, `api/scripts/champs-chub.mjs`, `api/scripts/contrat-additif.mjs`, `scripts/generer-contrats-chub.mjs`, `scripts/generer-schemas-chub.mjs`.
:::
