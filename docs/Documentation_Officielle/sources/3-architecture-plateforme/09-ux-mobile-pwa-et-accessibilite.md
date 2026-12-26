---
titre: Expérience mobile, PWA, RJSF TM et accessibilité
chapeau: Comment la plateforme garantit une expérience installable, fluide sur smartphone, 100 % paramétrable en textes et conforme WCAG AA en continu.
pieces: `REG_parameters`
---
## Zéro texte, couleur ou style mort

La qualité visuelle et éditoriale de l'habitacle repose sur quatre règles verrouillées en CI :

- **RJSF Text Management (`RJSF TM`)** : 100 % des textes affichés proviennent des catalogues JSON (`api/src/produit/textes/contenus/`), compilés par `npm run textes:site`. Le contrôle `controle:textes` exige `0` libellé écrit en dur.
- **Carte des réglages 100 % couverte** : `84` pages répertoriées, **`0` composant orphelin** (`npm run controle:carte -- --verifier`), chaque réglage renvoyant vers les écrans exacts qu'il pilote.
- **Jetons de couleurs et thèmes** : `0` couleur hexadécimale écrite en dur hors fondations (`controle:couleurs`) ; adaptation automatique aux thèmes clair, sombre et personnalisés, y compris pour la balise `meta[name="theme-color"]` synchronisée dynamiquement sur `--app-canvas`.
- **Zéro CSS mort** : `npm run styles:audit` contrôle `200` feuilles SCSS (`30 850` lignes) et exige `0` classe morte et `0` déclaration écrasée dans le CSS global.

## PWA installable et Service Worker statique sûr

RJS Forecast expose un manifeste PWA (`web/public/manifest.webmanifest`, mode `standalone`, entrée neutre `/forecast`, icônes standard + maskable, 3 raccourcis directs vers dépense rapide MPV, votes Famille et Financement) et un Service Worker statique (`web/public/sw.js`) conçu pour la sécurité maximale :

- mise en cache *cache-first* **uniquement** sur les actifs statiques hashés (`main/chunk/styles-*.{js,css}`) et `/icons/*` ;
- **interdiction absolue** de cacher `/api/*`, `/healthz`, `/sw.js` ou les documents HTML (qui portent un nonce CSP unique par requête) ;
- en-tête `cache-control: no-cache` sur `/sw.js` et bandeau hors ligne réactif piloté par `PwaService` (`web/src/app/core/pwa.ts`).

## Ergonomie mobile (2 gestes) et audit E2E `a11y`

Sur smartphone (`<= 768 px`), une barre d'accès rapide fixe (`safe-area-inset-bottom`, cibles tactiles `>= 44 × 44 px`) permet :

- dans **Mon projet de vie**, d'ouvrir la saisie d'une dépense ou d'une entrée en deux gestes (et directement par le lien profond `?action=depense`) ;
- dans **Budget Famille**, d'accéder au foyer, de voir en direct le badge des votes en attente et de saisir une dépense rapide.

La suite automatisée `e2e/a11y.e2e.mjs` (`npm run e2e:a11y`) parcourt en CI **13 écrans clés** (MPV, Famille, Financement, Administration) sur **deux formats** (`1440×900` et `390×844`) et vérifie : `h1` unique, landmarks ARIA, 100 % des labels de formulaires et noms accessibles de boutons/liens, navigation clavier (`Tab` + fermeture modales par `Escape`), contrastes WCAG AA (`>= 4,5:1`) sur les jetons clair et sombre, zéro débordement horizontal, cibles tactiles `>= 44 px`, saisie mobile en 2 gestes et conformité PWA.

:::retenir
L'accessibilité, l'ergonomie mobile et la discipline CSS/textes ne sont pas des audits ponctuels : elles sont rejouées dans Chromium sur chaque pull request.
:::

:::detail
Implémentation : `web/public/manifest.webmanifest`, `web/public/sw.js`, `web/src/app/core/pwa.ts`, `e2e/a11y.e2e.mjs`, `e2e/ecrans.visuel.mjs`, `api/src/produit/carte.mjs`.
:::
