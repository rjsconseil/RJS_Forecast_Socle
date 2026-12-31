---
titre: Contrôler avant d'ouvrir
chapeau: Une commande fait tous les contrôles. Une installation n'est finie qu'après son feu vert.
---
```bash
npm run deploy:check                                   # réglages
npm run deploy:check -- https://forecast.exemple.fr    # réglages et site ouvert
```

| Ce qui est vérifié | Attendu |
|---|---|
| Santé du site et du serveur (`/healthz`, `/api/health`) | 200 |
| Une demande CHUB sans connexion | 401 |
| Une ancienne adresse directe, comme `/api/changes` | 404, avec `horsChub` |
| Une écriture venue d'un autre site | 403 |
| Les en-têtes de sécurité et le code de la page | Présents, différents à chaque envoi |
| Les réglages d'essai | Absents |

## Certifier une version

| Commande | Ce qu'elle prouve |
|---|---|
| `npm run livrer:certifier` | Sécurité, contrôles, base vierge, tests, construction et parcours d'écran |
| `npm run livrer:certifier -- --securite` | La partie sécurité seule, sans base |
| `npm run livrer:certifier-installation` | L'installation complète depuis une archive neuve, sur une base vierge |

La dernière produit dans `.livraison/` une archive et son attestation. L'empreinte prouve que l'archive n'a pas été modifiée. Elle ne prouve pas qui l'a produite. GitHub la rejoue à chaque PR.
