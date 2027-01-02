---
titre: Installer la base
chapeau: Une base vide, une seule commande, puis une vérification. Rien d'autre ne crée d'objet.
---
## Une base neuve

```bash
createdb rjs_forecast
export SOCLE_PG_URL=postgres://…/rjs_forecast

# Les neuf schémas : public, "Program", "Operations", "Ticketing", "Knowledge", "Financement", "Financement_Program", "2IAM", "Genealogie"
npm run base:installer

# Chaque CHUB ajouté, déclaré dans la topologie
npm run base:installer:chub
```

Les numéros 2IAM se chargent ensuite : {{MR-03 § 6}}.

Puis on vérifie, et on prépare les premiers calculs :

```bash
npm run topologie:verifier
npm run base:verifier
npm run base:verifier:jambe2
npm run base:preparer
```

`base:verifier` doit afficher `"aJour": true` et zéro anomalie.

## Installer un ensemble à part

Ces commandes servent quand un ensemble a sa propre base :

| Commande | Installe |
|---|---|
| `npm run base:installer:jambe2` | `Program`, `Operations`, `Ticketing`, `Knowledge`, `2IAM` et `Genealogie`, sur une base vide seulement |
| `npm run base:installer:2iam` | `2IAM` |
| `npm run base:installer:financement` | `Financement` |

Après `base:installer`, la première échoue, car ses tables existent déjà. Les deux autres ne changent rien.

## Une base ou plusieurs

| Réglage | Effet |
|---|---|
| `SOCLE_PG_URL` | La base du site. Tout y tient par défaut |
| `SOCLE_PG_URL_EXP` | Une base à part pour la jambe 2 |
| `SOCLE_PG_URL_CHUB_<ID>` | Une base à part pour un CHUB ajouté |

:::retenir Une installation ne remplace jamais une base existante
Pour une base déjà remplie, on met à jour : chapitre 7.
:::
