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

Références : [`README.md`](../README.md), [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) (§ 9) et [`docs/MON-PROJET-DE-VIE.md`](../docs/MON-PROJET-DE-VIE.md).
