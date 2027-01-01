# L'arbre de la suite

_1er janvier 2027. Les applications d'exploitation forment une famille. Cette notice dit où l'arbre est écrit, comment y ajouter
une application, et ce qui empêche deux tables de se contredire._

## Le modèle

| Objet | Ce qu'il porte |
| --- | --- |
| Une **note de version** | Qui naît à cette livraison, et de qui. Seule source de l'arbre. |
| Une **table par personne**, `GEN_<niveau>_<parenté>_<prénom>` | Une ligne par relation : son id, toujours le même ; l'id de l'autre ; le lien. Le niveau est dans le nom et en colonne. |
| `GEN_res_famille` | Toutes les relations réunies. C'est la seule table que lit le site. |
| `GEN_liens`, `GEN_liens_retours` | Les liens possibles, et ce que l'autre côté peut dire en retour. |

Tout est dans le schéma `Genealogie`, côté jambe 2. Dans `GEN_2_soeur_ticketing`, la ligne `installation` porte le lien `niece` :
**le lien dit ce que l'autre est pour la personne de la table.**

La famille : l'interface Programme (niveau 1) ; Programme, l'aîné, ses sœurs Ticketing, Connaissance et Forge, et ses trois unions
Maintenance, MCO et Supervision (niveau 2) ; leurs neuf enfants (niveau 3).

## Ajouter une application

Une livraison qui fait naître une application ajoute un fichier à `base-de-donnees/installation/ops-genealogie/notes/`. Son nom
commence par la date, et son titre est aussi celui du paragraphe du `CHANGELOG.md` :

```js
export default {
  titre: 'Ticketing fonde sa famille',
  date: '2027-02-01',
  naissances: [
    { id: 'support', prenom: 'Support', nom: 'Forecast-Support', genre: 'm', conjoint: 'ticketing' },
    { id: 'demandes', prenom: 'Demandes', nom: 'Forecast-Support', genre: 'f', mere: 'ticketing', pere: 'support', application: 'demandes', ecran: 'demandes-accueil' },
  ],
  changements: [{ id: 'ticketing', application: 'ticketing', ecran: 'ticketing-accueil' }],
};
```

La note ne dit que les liens directs. Tantes, cousins, demi-sœurs et belles-sœurs sont calculés par `parente.mjs`, des deux côtés
à la fois. N'importe qui peut fonder une famille, sœurs comprises : aucun nombre de familles ni d'enfants n'est écrit dans le code.

| Champ | Ce qu'il dit |
| --- | --- |
| `id` | Son nom stable. Il ne change plus, comme sa parenté et le nom de sa table. |
| `mere`, `pere` | Ses parents. Ils doivent être unis si les deux sont donnés. |
| `conjoint` | Pour une union : avec qui. |
| `aine` | L'aîné de sa fratrie. Un seul par fratrie. |
| `application`, `ecran`, `codeOutil` | La fiche `shared/applications/<app>.json` où elle habite, l'outil qui l'ouvre, son code officiel. |
| `changements` | Nom, application, écran ou code d'une personne déjà née. Rien d'autre ne change. |

Puis `npm run base:mettre-a-jour`. L'installation réécrit tout l'arbre en une transaction : il n'y a ni donnée à recharger, ni
sauvegarde à prévoir. Une note fausse est refusée avec sa raison, et l'arbre précédent reste en place.

## Ce qui empêche une contradiction

- **À l'écriture** : une table refuse un autre id, un autre niveau ou une autre parenté que les siens. `GEN_res_famille` refuse un
  lien sans retour, et un retour qui ne répond pas (« tante » appelle « neveu » ou « nièce »).
- **À la vérification** : `npm run base:verifier:jambe2` compare la note, la table de la personne et la table de résultat. Un
  écart compte comme une anomalie et nomme les deux personnes.
- **À chaque PR** : `api/test/genealogie.test.mjs` vérifie que chaque application et chaque écran cités existent.

## Le lire

`CHUB.OPS.GENEALOGIE.LIRE` (`GET /api/ops/genealogie`, service `ops-genealogie`) rend toute la famille. Pour chaque personne :
`herite` (de l'interface mère jusqu'à elle, chaque cadre à poser dans l'ordre), `fratrie`, `unions`, `enfants` et toutes ses
`relations`. Le serveur lit la base une fois, puis répond de mémoire.
