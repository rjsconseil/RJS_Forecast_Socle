---
titre: La plateforme en service
chapeau: Une façade, un ou plusieurs CHUB, une jambe d'exploitation indépendante, deux moteurs qui tournent à part et une base PostgreSQL. Tout est déclaré dans un seul fichier.
---
## Qui fait quoi

{{figure: plateforme-en-service | La plateforme en marche, telle que la lance `npm start`. :: Le navigateur ne connaît que la façade. Chaque programme a son port et ses schémas dans PostgreSQL.}}

| Programme | Port | Rôle | Schéma PostgreSQL |
|---|---|---|---|
| Façade | 4300 (production), 3400 (développement) | Sert le site, choisit le CHUB et le service, réunit les flux en direct | Aucun |
| CHUB principal | 3410 | Mon projet de vie, Budget Famille, Financement et leurs services | `public` |
| CHUB ajouté | Au choix, par exemple 3510 | Son propre lot d'applications | `chub_<id>` et `Financement_chub_<id>` |
| Jambe 2 | 3420 | Programme, Ticketing, Connaissance, Exploitation, Forge | `Program`, `Operations`, `Ticketing`, `Knowledge`, `Financement_Program` et `Genealogie` |
| Moteur 2IAM | 3430 | Pilotage du site par une IA | `2IAM` |
| Moteur de Financement | 3440 | Demandes directes au moteur de Financement | `Financement` |

Une installation par défaut compte 448 tables réparties en neuf schémas : 129 dans `public`, 165 dans `Program`, 35 dans `Operations`, 2 dans `Ticketing`, 3 dans `Knowledge`, 31 dans `Financement`, 31 dans `Financement_Program`, 32 dans `2IAM` et 20 dans `Genealogie` (une par application de l'arbre et trois tables communes). Chaque CHUB ajouté en apporte deux de plus.

## La topologie, seule déclaration

Le fichier `api/data/plateforme-topologie.json` dit quels programmes existent, sur quels ports et avec quelles applications. La façade, le lanceur et les serveurs lisent tous ce même fichier ; `npm run topologie:verifier` le contrôle.

- **Le mode** nominal est `bi-jambe` : le CHUB principal et la jambe 2 marchent côte à côte. `jambe1-seule`, `jambe2-seule` et `federe` existent pour des montages réduits ou répartis.
- **La livraison** d'un CHUB est `demo` (avec ses applications) ou `nue` (services communs seuls, prêts à recevoir des applications).
- **Les CHUB** supplémentaires sont dans le bloc `chubs` ; sans ce bloc, il n'y a que le principal.

:::limite Deux réglages sans effet
`jambe2NbInstances` et `cellules` sont enregistrés dans la topologie, et l'écran `/forge/chub` permet de les saisir, mais aucun programme ne les applique : la jambe 2 tourne toujours en un seul exemplaire. L'écran le signale à la simulation.
:::

## La jambe 2 ne dépend d'aucun CHUB

La jambe 2 pilote et surveille la plateforme. Elle doit donc continuer à répondre quand un CHUB est arrêté. Elle ne lit jamais les tables d'un CHUB : pour reconnaître une personne, elle interroge l'annuaire signé que chaque CHUB expose (`shared/exploitation/identity-directory.mjs`), puis garde la réponse un court moment.

Elle monte les mêmes services que le CHUB, budget, patrimoine et financement compris, sur ses propres tables et sa propre copie du moteur de Financement. Un projet de Programme reçoit ainsi une vraie enveloppe, sans rien lire de la jambe 1.

## Une équipe, un espace

En jambe 2, le travail se fait à plusieurs. La première personne ouvre l'espace, puis invite les autres avec un code, comme dans Budget Famille. Chacun garde son compte ; tous voient les mêmes projets, budgets, tickets et livrables. Le rôle décide des gestes permis :

| Rôle | Ce qu'il permet |
|---|---|
| Pilote, co-pilote | Tout, y compris accorder un budget, clore un cycle, abandonner un projet |
| Contributeur | Le quotidien : tâches, mouvements, tickets, livrables |
| Observateur | La lecture seule |

Sans équipe, un compte travaille seul dans son espace. La Forge et 2IAM restent personnels. Le code est dans `api/src/modules/exploitation/equipe.mjs`.

## Une seule base, des schémas séparés

PostgreSQL 17 est le seul moteur de base de données. Le site n'exécute aucune création ni modification de structure : tout ce qui met la base en place vit dans `base-de-donnees/` et dans le dossier `base-de-donnees/` de chaque moteur. Au démarrage, chaque serveur compare l'empreinte de sa base à celle du code et refuse de partir si elles diffèrent.

:::retenir
Le navigateur ne voit qu'une adresse. Derrière elle, chaque programme peut être arrêté, déplacé ou multiplié en changeant la topologie, sans toucher au code.
:::
