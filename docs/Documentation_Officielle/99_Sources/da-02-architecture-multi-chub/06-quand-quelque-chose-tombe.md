---
titre: Quand quelque chose tombe
chapeau: Un CHUB ajouté qui s'arrête ne gêne personne et redémarre seul. Le principal et les services communs n'ont pas encore cette indépendance.
---
## Panne par panne

| Ce qui tombe | Aujourd'hui | Cible |
|---|---|---|
| Une réplique d'un CHUB ajouté | Relancée après 5 secondes ; ses connexions attendent | Bascule immédiate |
| Un CHUB ajouté | Erreur pour lui seul, relancé seul | Inchangé |
| Le CHUB principal, première instance | Arrêt de toute la plateforme lancée par `npm start` | Relancé seul |
| La jambe 2, 2IAM ou le Financement principal | Même arrêt général | Relancé seul |
| Le Financement d'un CHUB ajouté | Erreur pour ce service seulement | Inchangé |
| La base d'un CHUB à part | Ce CHUB seulement | Inchangé |
| Une base commune | Tous ses CHUB ; ils reprennent à son retour | Une base par CHUB chargé |

**Essayé** : l'arrêt d'un CHUB ajouté, puis celui du principal seul, pendant que la jambe 2 continue de répondre. Les autres lignes sont déduites du code.

## Lire la santé

`/healthz` interroge chaque CHUB, chaque réplique et chaque moteur. Il répond 503 dès qu'un seul manque, même si tout le reste marche : lire le détail de la réponse avant de conclure à une panne générale.
