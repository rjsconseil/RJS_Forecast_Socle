---
titre: Sécurité et intégrité
chapeau: Quatre barrières indépendantes protègent les comptes et les données. Si l'une faiblit, la suivante arrête l'anomalie.
pieces: `M_transitions`, `M_journal`, `SY_creation_requests`, `REG_settings_rights`
---
## Quatre barrières

{{figure: quatre-barrieres | De la page à la base, quatre barrières qui ne se remplacent pas. :: Chacune a ses propres essais.}}

1. **Dans le navigateur.** Chaque page porte un jeton à usage unique : un script étranger ne s'exécute pas. Une écriture venue d'un autre site est refusée.
2. **À la connexion.** Mots de passe hachés, second facteur (code à six chiffres et codes de secours), cookie inaccessible aux scripts et signé, fermeture d'un appareil ou de tous, limite de débit.
3. **Dans le serveur.** Chaque donnée appartient à un compte, et un compte ne lit que la sienne. Un foyer partagé ouvre sa partition à ses seuls membres. Les réglages demandent un droit précis.
4. **Dans la base.** 93 clés étrangères, 203 contraintes et 16 déclencheurs d'états refusent une donnée incohérente, même écrite en SQL à la main.

## Entre les programmes

- **Un secret par CHUB.** Une session ouverte dans un CHUB ne vaut que dans celui-ci.
- **Un annuaire signé.** La jambe 2 reconnaît un compte par une demande signée et datée, valable 60 secondes. Aucun mot de passe ne circule.
- **Des moteurs gardés.** Les services 2IAM et Financement exigent une connexion. Changer un réglage ou une formule qui vaut pour tous demande en plus d'être administrateur.
- **Une seule porte vers l'extérieur.** Quand la connexion est exigée, les serveurs écoutent sur toutes les adresses de la machine : le pare-feu ne doit laisser passer que la façade.

## Des données qui se tiennent

Chaque écriture est une transaction : tout passe ou rien ne passe. Elle laisse une trace (`M_journal`) et un reçu (`SY_creation_requests`) qui permet de répondre à l'identique si la même demande revient. Une clôture fige ses chiffres : un changement de formule ne réécrit jamais le passé. Voir {{MR-01 § 9}} et {{MR-01 § 11}}.

:::limite Pilotage par une IA
Une IA branchée sur 2IAM agit avec les droits du compte connecté. Le réglage qui devait limiter sa liberté (`ops2iam.latitudeDefaut`) est déclaré mais n'est lu par aucun programme. En attendant une décision, ne donner à une IA qu'un compte dédié aux droits réduits. Voir `RJSF-MR-03`.
:::

:::retenir
Le serveur ne fait pas confiance à l'écran, et la base ne fait pas confiance au serveur.
:::
