---
titre: Développer un écran Angular 22 conforme
chapeau: Construire un composant de présentation pur, son relais Zone Tampon, ses textes RJSF TM, ses styles sans dette et son intégration à la carte des réglages et aux budgets de bundle.
---
## Architecture d'un écran conforme (Frontière #1)

Tout nouvel écran Angular 22 suit une découpe systématique en trois fichiers distincts :

- **Le relais (`*.relais.ts`, Zone Tampon)** : injectable `providers: [MonRelais]` au niveau de la page, appelle `ChubClient` (via le contrat typé `chub-contrats.gen.ts`), gère les `signal()` d'état (`chargement`, `erreur`, `donnees`), l'idempotence et le rafraîchissement temps réel SSE (`DataChanges`).
- **Le composant de présentation (`*.page.ts`, Présentation pure)** : `changeDetection: ChangeDetectionStrategy.OnPush`, n'injecte que son relais, lit ses propriétés d'entrée avec `input()`, déclare ses événements avec `output()`, n'utilise que `@if`, `@for`, `@switch`, et n'effectue **aucun calcul arithmétique** sur des montants ou pourcentages (pipes `cents`, `texte`, `chiffre` uniquement).
- **La feuille de style (`*.page.scss`)** : consomme exclusivement les jetons CSS (`var(--surface)`, `var(--ink)`, `var(--border)`, `var(--space-*)`, `var(--radius-*)`), **zéro couleur hexadécimale en dur**, **zéro classe morte**, et conteneur `.xxx-scroll { overflow-x: auto; max-width: 100%; }` autour de tout tableau large pour garantir `0 px` de débordement sur mobile `390 px`.

:::detail Clés Pivots `PF-*` (section)
`ChubClient` (`PF-CHC-0068`) ; `chub-contrats.gen.ts` (`PF-CHC-0021`) ; `DataChanges` (`PF-IFS-0128`) ; `cents` (`PF-J1A-0242`) ; `texte` (`PF-GOU-0093`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `01c_IFACE_Socle_Front`, `03b_J1_Apps_N3_Demo`.
:::

## Textes RJSF TM et accessibilité dès la première ligne

Chaque libellé visible passe par `{{ 'libelle.<domaine>.<cle>' | texte }}` après déclaration dans `api/src/produit/textes/contenus/<domaine>/textes-du-site.json` puis compilation :

```bash
npm run textes:site -- --maj
npm run controle:textes -- --verifier
```

Pour passer l'audit automatisé `e2e/a11y.e2e.mjs` du premier coup, respecter cinq réflexes simples :

1. Un **unique `<h1>`** visible par écran, non vide, dans un landmark `<main>`.
2. Chaque `<nav>` visible porte un `[attr.aria-label]` traduit par RJSF TM.
3. 100 % des `<input>`, `<select>`, `<textarea>` ont un `<label>` associé (le `placeholder` seul ne suffit pas) ; 100 % des boutons icônes ont un `aria-label`.
4. Toute modale se ferme par la touche `Escape` et utilise `max-height: 85dvh` (ou `--dim-100dvh`) pour rester utilisable lorsque le clavier mobile s'ouvre.
5. Sur mobile (`<= 768 px`), toute cible interactive tactile principale mesure au moins `44 × 44 px`.

## Déclaration paresseuse et carte des réglages

Charger la route en lazy loading (`loadComponent: () => import('./...').then(m => m.MaPage)`) pour ne jamais alourdir `main-*.js` (`npm run build:budgets`). Si la page vit hors dossier `parcours/`, l'inscrire dans `api/src/produit/carte.mjs` (`pagesSupplementaires`) afin de maintenir **`0` composant orphelin** dans `npm run controle:carte -- --verifier`.

:::retenir
Un écran Angular bien conçu se teste sans navigateur grâce aux `*.spec.ts` Vitest/Angular (`npm run test:web`, plancher `84 %` lignes) puis se prouve en conditions réelles par `npm run e2e:a11y`.
:::

:::detail
Exemples de référence : `web/src/app/financement/financer.page.ts`, `web/src/app/financement/financer.relais.ts`, `web/src/app/core/pwa.ts`, `scripts/build-budgets.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`api/src/produit/carte.mjs` (`PF-J1S-0675`) ; `web/src/app/financement/financer.page.ts` (`PF-J1A-2267`) ; `web/src/app/financement/financer.relais.ts` (`PF-J1A-2294`) ; `web/src/app/core/pwa.ts` (`PF-IFS-0486`) ; `scripts/build-budgets.mjs` (`PF-GOU-0338`) — Onglet(s) : `03d_J1_m_shell`, `03b_J1_Apps_N3_Demo`, `01c_IFACE_Socle_Front`.
:::
