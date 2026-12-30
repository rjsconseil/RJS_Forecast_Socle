---
titre: Expérience mobile, PWA, RJSF TM et accessibilité
chapeau: Comment la plateforme garantit une expérience installable, fluide sur smartphone, 100 % paramétrable en textes et conforme WCAG AA en continu.
pieces: `REG_parameters`
---
## Zéro texte, couleur ou style mort

La qualité visuelle et éditoriale de l'habitacle repose sur quatre règles verrouillées en CI :

- **RJSF Text Management (`RJSF TM`) & i18n EN paresseuse** : 100 % des **4 408 textes** proviennent des catalogues JSON (`api/src/produit/textes/contenus/`), compilés par `npm run textes:site`. Le contrôle `controle:textes` exige `0` libellé en dur et `vocabulaire` est à `0/0`. Les packs anglais par interface (`mon-projet-de-vie.en.json`, `famille.en.json`) sont chargés à la volée (**0 octet** dans `main-*.js`) et les formats de dates/montants s'adaptent dynamiquement à la locale (`fr-FR` / `en-US`).
- **Carte des réglages 100 % couverte** : `85` pages répertoriées (incluant `/admin/chub-api`), **`0` composant orphelin** (`npm run controle:carte -- --verifier`), chaque réglage renvoyant vers les écrans exacts qu'il pilote.
- **Jetons de couleurs et thèmes** : `0` couleur hexadécimale écrite en dur hors fondations (`controle:couleurs`) ; adaptation automatique aux thèmes clair, sombre (`editorial`) et haut contraste (`contraste`), y compris `meta[name="theme-color"]` synchronisée sur `--app-canvas`.
- **Zéro CSS mort & 100 % calculs nommés** : `npm run styles:audit` contrôle `199` feuilles SCSS (`30 461` lignes) avec `0` classe morte et `0` déclaration écrasée ; `controle:calculs` certifie **`514/514` chiffres (100 %)** sans aucune exception.

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) — Onglet(s) : `01a_IFACE_Cadre0`, `03b_J1_Apps_N3_Demo`.
:::

## PWA installable, Service Worker sûr et file hors-ligne CHUB

RJS Forecast expose un manifeste PWA (`web/public/manifest.webmanifest`, mode `standalone`, entrée neutre `/forecast`, icônes standard + maskable, 3 raccourcis directs) et un Service Worker statique (`web/public/sw.js`) conçu pour la sécurité maximale :

- mise en cache *cache-first* **uniquement** sur les actifs statiques hashés (`main/chunk/styles-*.{js,css}`) et `/icons/*` ;
- **interdiction absolue** de cacher `/api/*`, `/healthz`, `/sw.js` ou les documents HTML (qui portent un nonce CSP unique par requête) ;
- **file de résilience hors-ligne CHUB (`ChubFileHorsLigneService`, IndexedDB)** : en cas de coupure réseau, les mutations éligibles sont empilées localement avec leur clé d'idempotence `requestKey`, affichées dans le bandeau supérieur avec compteur et bouton « Synchroniser maintenant », puis rejouées en FIFO au retour en ligne (les rejets métier `4xx` permanents sont écartés sans bloquer la file).

:::detail Clés Pivots `PF-*` (section)
`ChubFileHorsLigneService` (`PF-CHC-0069`) — Onglet(s) : `02c_CHUB_Catalogue_Client`.
:::

## Ergonomie mobile (2 gestes) et audits E2E visuel & `a11y`

Sur smartphone (`<= 768 px`), une barre d'accès rapide fixe (`safe-area-inset-bottom`, cibles tactiles `>= 44 × 44 px`) permet :

- dans **Mon projet de vie**, d'ouvrir la saisie d'une dépense ou d'une entrée en deux gestes (et directement par le lien profond `?action=depense`) ;
- dans **Budget Famille**, d'accéder au foyer, de voir en direct le badge des votes en attente et de saisir une dépense rapide.

Deux suites Chromium automatisées protègent la qualité visuelle et l'accessibilité en CI :

- **`e2e/ecrans.visuel.mjs` (`npm run e2e:visuel`)** : contrôle **24 écrans clés** (MPV, `/financement`, `/famille`, `/compte`, `/admin/chub-api`, Réglages) en desktop (`1440×1000`) et mobile (`390×844`) ainsi que **2 thèmes additionnels** (sombre `editorial` et haut contraste `contraste`), avec zéro débordement horizontal ni hauteur anormale.
- **`e2e/a11y.e2e.mjs` (`npm run e2e:a11y`)** : parcourt **13 écrans** sur **deux formats** (`1440×900` et `390×844`) et vérifie `h1` unique, landmarks ARIA, 100 % des labels et noms accessibles, navigation clavier, contrastes WCAG AA (`>= 4,5:1`), cibles tactiles `>= 44 px`, saisie mobile en 2 gestes et conformité PWA.

:::retenir
L'accessibilité, le rendu multi-thèmes, la résilience hors-ligne IndexedDB et la discipline CSS/textes sont rejoués dans Chromium et en tests unitaires sur chaque pull request.
:::

:::detail
Implémentation : `web/public/manifest.webmanifest`, `web/public/sw.js`, `web/src/app/core/pwa.ts`, `web/src/app/chub/chub-file-hors-ligne.service.ts`, `web/src/app/core/rjsf-texte/langues/*.en.json`, `e2e/a11y.e2e.mjs`, `e2e/ecrans.visuel.mjs`, `api/src/produit/carte.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`web/src/app/core/pwa.ts` (`PF-IFS-0486`) ; `chub-file-hors-ligne.service.ts` (`PF-CHC-0051`) ; `api/src/produit/carte.mjs` (`PF-J1S-0675`) — Onglet(s) : `01c_IFACE_Socle_Front`, `02c_CHUB_Catalogue_Client`, `03d_J1_m_shell`.
:::
