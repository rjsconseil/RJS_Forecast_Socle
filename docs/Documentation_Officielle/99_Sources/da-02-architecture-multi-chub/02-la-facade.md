---
titre: La façade
chapeau: Elle décide en deux temps, quel CHUB puis quel service, et ne garde aucune donnée.
---
## Choisir le CHUB

Le premier signe trouvé l'emporte :

1. l'adresse `/api/c/<id>/…` ;
2. l'en-tête `x-rjs-chub` ;
3. la porte déjà franchie, retenue par le cookie `rjs_chub` ;
4. à défaut, le CHUB principal.

La porte est l'adresse `/api/c/<id>/enter?to=/…` : elle fait entrer le navigateur dans un CHUB et l'y garde. Une porte dont le CHUB a été supprimé ou suspendu est ignorée ; le navigateur revient au principal, où il faut se connecter.

{{figure: aiguillage | L'aiguillage d'une demande. :: Le CHUB d'abord, le service ensuite, la réplique enfin.}}

## Choisir le service

Une fois le CHUB connu, la façade regarde l'adresse, puis le nom de la demande. `CHUB.2IAM.*` part vers le moteur 2IAM, `CHUB.MOTEUR_FINANCEMENT.*` vers le Financement **de ce CHUB**, `CHUB.PRG.*`, `CHUB.EXP.*`, `CHUB.OPS.*` et `CHUB.DEV.*` vers la jambe 2. Tout le reste va au CHUB.

## Choisir la réplique

Une connexion revient toujours à la même réplique, grâce à une empreinte de sa session : son profil y est déjà en mémoire. Les demandes sans session sont réparties à tour de rôle.

## Répondre quand il manque quelqu'un

| Situation | Réponse |
|---|---|
| CHUB inconnu | 404 `CHUB_INCONNU` |
| CHUB déclaré mais suspendu | 503 `JAMBE_INACTIVE` |
| CHUB ou jambe injoignable | 502 `JAMBE_UNAVAILABLE` |
| Moteur absent pour ce CHUB | 503 `MOTEUR_INACTIF`, jamais le moteur d'un autre |
| Réponse trop longue | 504 `API_TIMEOUT` après 30 secondes |

:::limite Réplique arrêtée
Quand une réplique tombe, les connexions qui lui étaient attachées reçoivent une erreur jusqu'à son redémarrage. La façade ne bascule pas encore vers une autre réplique.
:::
