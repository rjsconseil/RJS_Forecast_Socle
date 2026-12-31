---
titre: Comptes, connexions et secrets
chapeau: Une connexion ouverte dans un CHUB ne vaut que dans ce CHUB. La même personne dans deux CHUB y a deux comptes.
---
## Chaque CHUB a ses comptes

Décision de Roosevelt, le 31 décembre 2026 : chaque CHUB a ses propres comptes et ses propres données, même pour une même adresse e-mail.

- **Un cookie par CHUB** : `rjs_session` pour le principal, `rjs_session_<id>` pour les autres. La façade ne transmet à un CHUB que le sien.
- **Un secret par CHUB** : le principal garde `SOCLE_AUTH_SECRET` ; chaque autre reçoit un secret dérivé, ou le sien propre (`sessionSecretEnv`). Le secret précédent reste accepté pendant un changement.
- **Un navigateur, plusieurs CHUB** : ce que le navigateur garde est rangé par CHUB.

## Aucun passage entre CHUB

- Chaque demande nomme son CHUB. Ouvrir un autre CHUB dans un second onglet n'en détourne aucune, et une saisie gardée hors connexion repart vers son CHUB d'origine.
- Le journal 2IAM d'un autre CHUB est réservé aux administrateurs du principal, ou d'un CHUB dont la fiche dit `keepRoles`.
- La jambe 2 refuse une connexion dont le CHUB ne connaît pas le compte.

**Essayé** : une connexion d'un CHUB présentée sous le nom d'un autre est refusée par cet autre CHUB, par son Financement et par la jambe 2, même quand les deux comptes portent le même identifiant.

## Comment la jambe 2 reconnaît quelqu'un

{{figure: annuaire | L'annuaire signé. :: La jambe 2 pose une question signée ; elle ne lit jamais une table du CHUB.}}

Le CHUB répond avec le nom, l'identifiant de connexion, le type de compte, le rôle et les sessions fermées. Ni mot de passe ni empreinte de mot de passe ne circule. La jambe 2 crée ou met à jour son profil local et garde la réponse 30 secondes. Une question signée est valable 60 secondes.

Un compte venu d'un CHUB ajouté porte le préfixe de ce CHUB et devient simple membre en jambe 2, sauf si la fiche dit `keepRoles`. Les administrateurs du principal le restent.

:::attention Le pare-feu
Dès que la connexion est exigée, chaque CHUB et la jambe 2 écoutent sur toutes les adresses de la machine. En production, seule la façade doit être joignable de l'extérieur. L'annuaire n'est jamais joignable par la façade.
:::

:::limite Annuaire
Une déconnexion faite pendant que son CHUB est arrêté reste inconnue de la jambe 2. Deux CHUB qui produiraient le même identifiant de compte se gêneraient en jambe 2 : cas théorique, à fermer.
:::
