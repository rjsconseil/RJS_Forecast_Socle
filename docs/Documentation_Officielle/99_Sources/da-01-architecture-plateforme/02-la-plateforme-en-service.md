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
| Jambe 2 | 3420 | Programme, Exploitation, Forge | `Program` et `Operations` |
| Moteur 2IAM | 3430 | Pilotage du site par une IA | `2IAM` |
| Moteur de Financement | 3440 | Demandes directes au moteur de Financement | `Financement` |

Une installation par défaut compte 328 tables réparties en cinq schémas : 129 dans `public`, 99 dans `Program`, 37 dans `Operations`, 31 dans `Financement` et 32 dans `2IAM`. Chaque CHUB ajouté en apporte deux de plus.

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

Elle ne monte ni le budget, ni le patrimoine, ni le financement : ces services n'ont pas de sens pour elle.

## Une seule base, des schémas séparés

PostgreSQL 17 est le seul moteur de base de données. Le site n'exécute aucune création ni modification de structure : tout ce qui met la base en place vit dans `base-de-donnees/` et dans le dossier `base-de-donnees/` de chaque moteur. Au démarrage, chaque serveur compare l'empreinte de sa base à celle du code et refuse de partir si elles diffèrent.

:::retenir
Le navigateur ne voit qu'une adresse. Derrière elle, chaque programme peut être arrêté, déplacé ou multiplié en changeant la topologie, sans toucher au code.
:::
