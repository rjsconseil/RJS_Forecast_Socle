---
titre: Automatiser une installation
chapeau: Un fichier décrit l'instance voulue, un outil en tire les réglages. Les modèles sont prêts, les épreuves réelles restent à faire.
---
```bash
npm run instance:setup -- --valider mon-instance.yaml
npm run instance:setup -- --plan mon-instance.yaml
npm run instance:setup -- --generer mon-instance.yaml --sortie ./instance
```

Trois exemples sont dans `deploy/examples/`. L'outil n'écrit aucun secret : il laisse leur nom, à remplir sur place. Le relancer donne toujours le même résultat.

| Modèle | Dossier | Contrôlé | Joué en réel |
|---|---|---|---|
| Installation d'un serveur (Ansible) | `deploy/ansible/` | Oui | Non |
| Création d'une machine (OpenTofu) | `deploy/iac/` | Oui | Non |
| Kubernetes (Helm) | `deploy/helm/rjs-forecast/` | Oui | Non |
| Surveillance | `deploy/monitoring/` | Oui | Non |

`npm run install:matrix -- --verifier` contrôle ces modèles à chaque PR.

:::limite Le fichier d'instance ne connaît qu'une forme
Il décrit un serveur et un site. Il ne décrit encore ni la jambe 2, ni 2IAM, ni le service de Financement, ni les CHUB ajoutés. Pour eux, la topologie reste la référence.
:::

## Installer un moteur seul

`npm run moteurs:empaqueter -- --tarballs` fabrique `@rjs/moteur-site` et `@rjs/moteur-financement`. `npm run chub:sdk` fabrique le client `@rjs/forecast-chub-sdk`. Chacun s'installe dans un autre produit, avec PostgreSQL pour seule dépendance des moteurs et aucune pour le client.
