---
titre: Le contrat d'une demande
chapeau: Une fiche dans le catalogue suffit à décrire une demande. Tout le reste en est tiré.
---
## La fiche

Le catalogue est dans `api/src/produit/chub-catalogue.mjs`. Une application y ajoute les siennes par sa propre fiche ({{DA-01 § 5}}).

| Champ | Sens |
|---|---|
| `demande`, `domaine`, `acteur` | Son nom, son domaine et le module qui répond |
| `methode`, `route` | La route interne visée |
| `exposition` | Le groupe de droits auquel elle appartient |
| `effet` | `lecture`, `apercu`, `mutation`, `flux` ou `telechargement` |
| `idempotence`, `revision` | Clé ou révision attendue |
| `exigeUtilisateur`, `publique` | Session requise ou non |
| `projection`, `schema` | Forme de la réponse et de l'entrée |

## Ce qui en est tiré

| Commande | Résultat |
|---|---|
| `npm run chub:contrats` | Les types utilisés par le site |
| `npm run chub:schemas` | JSON Schema 2020-12 et OpenAPI 3.1 |
| `npm run chub:sdk` | Le client `@rjs/forecast-chub-sdk`, sans dépendance |
| `npm run contrat` | La photo de référence, comparée à chaque modification |

La page `/admin/chub-api` permet de chercher une demande et de télécharger le contrat, sans connexion à internet.

:::retenir L'API ne fait qu'ajouter
Une demande, une route ou un champ publié ne disparaît pas et ne change pas de nom. Le contrôle refuse la modification.
:::

Les champs envoyés et reçus par chaque demande sont dans `docs/socle/CHAMPS-DES-DEMANDES.md`, relevés en appelant réellement les 564 demandes.
