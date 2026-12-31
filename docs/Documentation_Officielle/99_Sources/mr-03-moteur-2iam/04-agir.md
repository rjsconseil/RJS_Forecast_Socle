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
    "payload": { "label": "Réserve", "targetAmount": 12000, "targetDate": "2027-12-31" }
  }
}
```

La clé `requestKey` empêche une double exécution. `autoNaviguer` fait suivre au moteur le chemin légal jusqu'à l'écran du contrôle.

## Un parcours

On remplace `cible` par une liste `etapes`. Une étape peut reprendre une réponse précédente (`$etapes.<id>.<champ>`) et se brancher ailleurs en cas de refus (`branches`). Le parcours est envoyé en entier à chaque fois : le moteur n'en garde aucun en mémoire. Une IA qui veut retenir ses recettes les garde de son côté.

## Ce que le moteur refuse

| Cas | Réponse |
|---|---|
| Contrôle inactif | `422 FORBIDDEN_BY_RULE` |
| Demande 2IAM qui en appelle une autre | `422 FORBIDDEN_BY_RULE`, par l'en-tête `x-rjs-2iam-hop` |
| Contrôle non prouvé identique, si le verrou strict est actif | `422 FORBIDDEN_BY_RULE` |
| Refus du serveur | Transmis tel quel |
