# Site Angular — RJS Forecast (`web/`)

Interface Angular 22 (composants autonomes, signaux, zoneless, TypeScript strict, Vitest). Les commandes de développement, de test et de build s’exécutent depuis la **racine du dépôt** :

```bash
# Depuis la racine du dépôt
npm start               # lance ensemble l’API (http://localhost:3410) et le site (http://localhost:4300)
npm run lint            # ESLint TypeScript + gabarits Angular
npm run test:web        # suite Vitest + planchers de couverture v8 (74 / 71 / 65 / 64 %)
npm run build           # build de production Angular + manifeste api/generated/socle-manifest.json
npm run styles:audit    # audit SCSS (0 classe morte, 0 écrasement global)
```

Commandes locales dans `web/` :

```bash
npm start               # ng serve (proxy /api vers http://localhost:3410)
npm run lint            # eslint src
npm run test:coverage   # ng test --watch=false --coverage + contrôle planchers
npm run build           # ng build
```

## Règle de projection Angular (`ngProjectAs`)

Les cadres partagés (`<rjs-page-toolbar>`, `<rjs-page-banner>`, `<bpm-page>`) projettent leurs actions et outils dans des emplacements nommés (`[primary]`, `[actions]`, `[tools]`, `[toolbarPrimary]`, `[toolbarActions]`, `[toolbarFilters]`).

- **Règle impérative** : tout élément direct projeté dans un emplacement conditionnel (`@if`) ou encapsulé dans un composant enfant doit porter explicitement l'attribut de projection attendu, ou `ngProjectAs="[primary]"` / `ngProjectAs="[actions]"` / `ngProjectAs="[toolbarActions]"` sur un `<ng-container>` ou composant wrapper.
- **Piège à éviter** : ne jamais placer un `<ng-container>` ou un sous-composant sans `ngProjectAs` entre le cadre hôte et le sélecteur d'emplacement — Angular ne correspond alors à aucun `<ng-content select="...">` et le bloc disparaît silencieusement (sans erreur de compilation).
- **Sous-composants transparents** : les sous-vues extraites d'une page monolithique qui doivent préserver exactement le flux de mise en page parent (grille, flex, encapsulation SCSS) déclarent `host: { style: 'display: contents' }`.

Références : [`README.md`](../README.md), [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) (§ 9) et [`docs/MON-PROJET-DE-VIE.md`](../docs/MON-PROJET-DE-VIE.md).
