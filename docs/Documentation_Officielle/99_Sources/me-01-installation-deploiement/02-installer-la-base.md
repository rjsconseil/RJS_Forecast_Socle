---
titre: Installer la base
chapeau: Une base vide, une commande par ensemble, puis une vérification. Rien d'autre ne crée d'objet.
---
## Une base neuve

```bash
createdb rjs_forecast
export SOCLE_PG_URL=postgres://…/rjs_forecast

npm run base:installer               # public : CHUB principal et moteur du site
npm run base:installer:jambe2        # "Program" et "Operations"
npm run base:installer:2iam          # "2IAM"
npm run base:installer:financement   # "Financement"
npm run base:installer:chub          # chaque CHUB ajouté, déclaré dans la topologie
```

Puis on vérifie, et on prépare les premiers calculs :

```bash
npm run topologie:verifier
npm run base:verifier
npm run base:verifier:jambe2
npm run base:preparer
```

`base:verifier` doit afficher `"aJour": true` et zéro anomalie.

## Une base ou plusieurs

| Réglage | Effet |
|---|---|
| `SOCLE_PG_URL` | La base du site. Tout y tient par défaut |
| `SOCLE_PG_URL_EXP` | Une base à part pour la jambe 2 |
| `SOCLE_PG_URL_CHUB_<ID>` | Une base à part pour un CHUB ajouté |

:::retenir Une installation ne remplace jamais une base existante
Pour une base déjà remplie, on met à jour : chapitre 7.
:::
