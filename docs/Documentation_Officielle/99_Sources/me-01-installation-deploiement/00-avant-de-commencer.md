---
titre: Avant de commencer
chapeau: Une installation suit toujours le même parcours, quelle que soit la machine. Six règles valent partout.
---
{{figure: parcours | Le parcours d'une installation :: Les étapes sont les mêmes sur un Mac, un serveur Linux ou dans Docker.}}

## Les six règles

1. **Le site ne crée aucune table.** La base s'installe par commande. Un serveur refuse de démarrer si la base ne correspond pas au code : erreur `BASE_NON_INSTALLEE`.
2. **Le site et le serveur ont la même adresse.** Le cookie de connexion et le contrôle d'origine fonctionnent sans autre réglage.
3. **CHUB est la seule entrée.** Trois adresses de CHUB, la santé et les mesures répondent. Toute autre adresse de l'API rend 404.
4. **En production, le site est construit.** Le serveur lit un manifeste, jamais les sources d'écran.
5. **La page d'accueil n'est jamais mise en cache.** Elle porte un code de sécurité neuf à chaque envoi.
6. **La base réelle et la base d'essai sont deux bases différentes.** Les tests ne visent que `SOCLE_PG_URL_ESSAIS`.

## Ce qu'il faut

| Élément | Version |
|---|---|
| Node.js | 22.22 ou plus récent |
| PostgreSQL | 17 conseillée, 16 au minimum, avec `psql`, `pg_dump` et `pg_restore` |
| Git | Pour les méthodes qui partent de GitHub |

:::retenir Le Mac de Roosevelt
C'est aujourd'hui la seule installation réelle de la plateforme. Ses règles particulières (aucune sauvegarde automatique, base jamais recopiée) sont rappelées aux chapitres 4 et 7.
:::
