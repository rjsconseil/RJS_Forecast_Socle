---
titre: Choisir sa méthode
chapeau: Six méthodes existent. Deux servent tous les jours, les autres sont prêtes et contrôlées dans leur forme, mais n'ont pas encore été jouées sur une vraie machine.
---
| Méthode | Pour | Superviseur | État |
|---|---|---|---|
| **Poste de développement** | Coder et tester | Le terminal | En service |
| **Mac** | Un usage personnel ou familial | `launchd` | En service |
| **Serveur Linux** | Plusieurs personnes, en ligne | `systemd`, Caddy ou nginx | Modèles fournis, à éprouver |
| **Docker** | Un hébergement rapide à refaire | Docker Compose, Caddy | Modèle fourni, à éprouver |
| **Boîte noire** | Livrer sans accès à GitHub | Celui de la cible | Essayée à chaque PR |
| **Moteurs seuls** | Réutiliser un moteur dans un autre produit | Celui de l'hôte | Paquets fabriqués et contrôlés |

L'installation d'un poste de développement est décrite dans {{MD-01 § 1}}.

## Deux façons de lancer les programmes

| Forme | Commande | Ce qui tourne |
|---|---|---|
| **Séparée** (de référence) | `npm start` ou `npm run start:production` | Un programme par CHUB, la jambe 2, 2IAM, Financement, la façade |
| **Regroupée** | `node api/src/server.mjs` et `node scripts/site-server.mjs` | Un seul serveur porte le CHUB principal et la jambe 2 |

La forme séparée suit la topologie et permet plusieurs CHUB ({{DA-02 § 2}}). C'est celle du Mac.

:::limite Les modèles Linux et Docker sont en forme regroupée
Les unités `systemd` et le fichier Docker fournis lancent `server.mjs` et le site. Ils ne lancent ni 2IAM, ni le service de Financement, ni un CHUB ajouté. Pour ces cas, une unité qui exécute `npm run start:production` est la voie à éprouver.
:::
