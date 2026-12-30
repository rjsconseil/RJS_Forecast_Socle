---
titre: Contrats figés, JSON Schema 2020-12 et OpenAPI 3.1
chapeau: Comment la plateforme garantit que ses 320 demandes restent strictement additives, les valide à l'exécution en JSON Schema 2020-12 et publie son SDK ainsi qu'un explorateur OpenAPI hors ligne.
pieces: `chub-contrats`, `chub-schemas`, `chub-openapi`, `m_chub_schemas`
---
## La règle « l'API ne fait qu'ajouter »

Plusieurs interfaces et applications consomment le même back-office. Pour éliminer toute rupture silencieuse, le dépôt fige quatre photos de référence sous `api/test/contrat/` :

1. **Interface du grand noyau côté site** (`interface-site.json`, **184 exports** vérifiés par le compilateur TypeScript).
2. **Routes déclarées de l'API** (`routes-api.json`, **321 routes** au contrat).
3. **Contrats d'écriture POST/PUT** (`ecritures-api.json`, avec champs requis et renvoyés).
4. **Champs envoyés et reçus de chaque demande CHUB** (`champs-chub.json`, **320 demandes** exercées sur une base d'essai jetable à date fixe, plus leur version lisible `docs/socle/CHAMPS-DES-DEMANDES.md`).

Lors de `npm run contrat -- --maj`, le contrôle additif (`api/scripts/contrat-additif.mjs`) **refuse toute suppression ou renommage** d'une route, d'une demande ou d'un champ existant.

:::detail Clés Pivots `PF-*` (section)
`PF-CHC-0001..PF-CHC-0099` (02c_CHUB_Catalogue_Client) — Onglet(s) : `02c_CHUB_Catalogue_Client`.
:::

## Auto-publication, validation exécutoire et explorateur `/admin/chub-api`

À partir du catalogue exécutable et de la photo `champs-chub.json`, trois générateurs maintiennent automatiquement la synchronisation entre serveur, front et clients externes :

| Générateur | Commande | Artefacts produits |
|---|---|---|
| **Contrats TypeScript front** | `npm run chub:contrats` | `web/src/app/chub/chub-contrats.gen.ts`, `interfaces.gen.ts`, `natures.gen.ts` |
| **JSON Schema & OpenAPI** | `npm run chub:schemas` | `api/generated/chub-schemas.json` (JSON Schema 2020-12) et `chub-openapi.json` (OpenAPI 3.1.0, 320 demandes) |
| **SDK client autonome** | `npm run chub:sdk` | `@rjs/forecast-chub-sdk` (`index.mjs` + `index.d.ts`, zéro dépendance, 320 demandes typées) |

Au démarrage du serveur, `m_chub_schemas.mjs` compile ces schémas en mémoire et valide **100 % des mutations CHUB** avant même d'atteindre les modules métier. Dans l'interface d'administration, la page **`/admin/chub-api`** (`AdminChubApiPage`) permet de filtrer, inspecter et télécharger le contrat OpenAPI 3.1.0 **totalement hors ligne** (zéro CDN).

:::detail Clés Pivots `PF-*` (section)
`web/src/app/chub/chub-contrats.gen.ts` (`PF-CHC-0021`) ; `interfaces.gen.ts` (`PF-IFS-0018`) ; `natures.gen.ts` (`PF-IFS-0019`) ; `m_chub_schemas.mjs` (`PF-CHS-0003`) ; `AdminChubApiPage` (`PF-IFS-0637`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `01c_IFACE_Socle_Front`, `02b_CHUB_Serveur_Auth`.
:::

## 41 codes d'erreur normalisés en 11 familles

Toutes les erreurs remontées par le back-office utilisent l'un des **41 codes d'erreur** définis dans `api/src/moteur/m_erreurs.mjs` (incluant `RATE_LIMITED` en HTTP `429` avec `Retry-After` et `SCHEMA_VALIDATION` sur rejet structurel). La Zone Tampon front traduit ces codes en 11 familles lisibles sans jamais perdre le brouillon en cours de saisie lors d'une panne réseau ou d'un statut `503`.

:::retenir
Le contrat CHUB est à la fois documentation vivante et garde-fou d'exécution : la photo relevée contre PostgreSQL 17 alimente TypeScript, OpenAPI 3.1.0, le SDK `@rjs/forecast-chub-sdk`, l'explorateur `/admin/chub-api` et la validation runtime des 320 demandes.
:::

:::detail
Scripts et contrats : `scripts/contrat-socle.mjs`, `api/scripts/champs-chub.mjs`, `api/src/moteur/m_services/m_chub_schemas.mjs`, `scripts/generer-contrats-chub.mjs`, `scripts/generer-schemas-chub.mjs`, `scripts/generer-sdk-chub.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`api/src/moteur/m_erreurs.mjs` (`PF-J1S-0035`) ; `scripts/contrat-socle.mjs` (`PF-GOU-0299`) ; `m_chub_schemas.mjs` (`PF-CHS-0003`) ; `scripts/generer-contrats-chub.mjs` (`PF-CHC-0082`) ; `scripts/generer-schemas-chub.mjs` (`PF-CHC-0081`) ; `scripts/generer-sdk-chub.mjs` (`PF-CHC-0078`) — Onglet(s) : `03d_J1_m_shell`, `05_Gouvernance_CI_Liv`, `02b_CHUB_Serveur_Auth`.
:::
