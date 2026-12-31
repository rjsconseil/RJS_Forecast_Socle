---
titre: Les quatorze demandes
chapeau: Treize lectures ou vérifications et une seule écriture. La façade les envoie toutes au moteur 2IAM.
---
## La liste

| Demande `CHUB.2IAM.…` | Effet | Ce qu'elle rend |
|---|---|---|
| `PROJECTION.LIRE` | Lecture | Tout un projet en un appel |
| `SITEMAP.LIRE` | Lecture | Le plan du site et un chemin |
| `ECRANS.LIRE` | Lecture | Un écran et ses contrôles |
| `COUVERTURE_ISO.LIRE` | Lecture | Ce qui est prouvé identique à l'écran |
| `COHERENCE.AUDITER` | Lecture | Les anomalies de la carte |
| `PROTOCOLE.EXECUTER` | Écriture | Le résultat de l'action |
| `MANUELS.LISTER` | Lecture | Les manuels disponibles |
| `MANUEL.LIRE` | Lecture | Le manuel d'une application |
| `IDS.POOL.LIRE` | Lecture | Les numéros d'une application |
| `REGISTRE.VALIDER` | Aperçu | Le verdict sur un registre proposé |
| `LOGS.LIRE` | Lecture | Le journal des actions |
| `LOGS.DETAIL` | Lecture | Une action du journal |
| `LOGS.STATS` | Lecture | Les compteurs du journal |
| `CHUBS.LISTER` | Lecture | Les CHUB dont on peut lire le journal |

## Un moteur pour tous les CHUB

Le moteur est unique et sert tous les CHUB. Il renvoie chaque action vers le CHUB de l'appelant. Lire le journal d'un autre CHUB demande un administrateur du principal, ou un CHUB dont la fiche garde ses rôles ({{DA-02 § 3}}).

Une action sur Mon projet de vie fonctionne même quand la jambe 2 est arrêtée.
