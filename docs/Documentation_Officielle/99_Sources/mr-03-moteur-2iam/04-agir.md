---
titre: Agir
chapeau: Une seule demande, `CHUB.2IAM.PROTOCOLE.EXECUTER`, pour une action simple comme pour un parcours entier.
---
## Le trajet d'une action

{{figure: trajet | Le trajet d'une action. :: Le moteur retrouve le numéro, contrôle, puis repasse par la façade avec la session de l'appelant.}}

Retrouver un numéro coûte une seule ligne lue, quelle que soit la taille du projet : 1,79 ms en médiane et 2,93 ms pour 95 % des appels, sur un projet d'essai de 200 contrôles.

## Une action

```json
{
  "demande": "CHUB.2IAM.PROTOCOLE.EXECUTER",
  "entree": {
    "requestKey": "ia-objectif-001",
    "idProjet": "forecast-bpm",
    "cible": 37,
    "depart": "mpv-quotidien",
    "autoNaviguer": true,
    "payload": {
      "requestKey": "objectif-reserve-001",
      "type": "securite", "label": "Réserve",
      "targetToday": 12000, "date": "2027-12-31"
    }
  }
}
```

Il y a deux clés. Celle du dehors repère l'action dans le journal 2IAM. Celle de `payload` empêche le serveur d'écrire deux fois : la même demande renvoyée rend le même objectif. `autoNaviguer` fait suivre au moteur le chemin légal jusqu'à l'écran du contrôle.

La demande répond `200` dès qu'elle a été menée au bout. Le résultat de l'action est dans `resultat.statutSortie` : `201` pour un objectif créé, `200` pour une demande rejouée, `4xx` pour un refus.

:::attention Remplir tous les champs, clé comprise
Le moteur part de l'exemple enregistré avec le contrôle, puis le complète avec `payload`. Un champ oublié ou mal nommé garde donc la valeur de l'exemple. Sans sa propre `requestKey`, l'action peut être refusée (`409`). `CHUB.2IAM.ECRANS.LIRE` donne les champs attendus.
:::

## Un parcours

On remplace `cible` par une liste `etapes`. Une étape peut reprendre une réponse précédente (`$etapes.<id>.<champ>`) et se brancher ailleurs en cas de refus (`branches`). Le parcours est envoyé en entier à chaque fois : le moteur n'en garde aucun en mémoire. Une IA qui veut retenir ses recettes les garde de son côté.

## Ce que le moteur refuse

| Cas | Réponse |
|---|---|
| Contrôle inactif | `422 FORBIDDEN_BY_RULE` |
| Demande 2IAM qui en appelle une autre | `422 FORBIDDEN_BY_RULE`, par l'en-tête `x-rjs-2iam-hop` |
| Contrôle non prouvé identique, si le verrou strict est actif | `422 FORBIDDEN_BY_RULE` |
| Refus du serveur | Transmis tel quel dans `resultat`, avec son code dans `statutSortie` |
