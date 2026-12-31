---
titre: Régler
chapeau: Deux fichiers suffisent. L'un porte les secrets et les adresses, l'autre décrit les programmes.
---
## `api/data/site.env`

Il n'est jamais dans git, et n'est lisible que par son propriétaire (`chmod 600`). Le modèle est `deploy/site.env.example`.

| Réglage | Valeur en ligne |
|---|---|
| `NODE_ENV` | `production` |
| `SOCLE_PG_URL` | L'adresse de la base |
| `SOCLE_AUTH` | `required` |
| `SOCLE_AUTH_SECRET` | 32 caractères au moins : `openssl rand -base64 32` |
| `SOCLE_COOKIE_SECURE` | `1` avec HTTPS |
| `SOCLE_ALLOWED_HOSTS` | Le nom du site, par exemple `forecast.exemple.fr` |
| `SOCLE_TRUST_PROXY`, `SOCLE_TRUSTED_HOPS` | `1` et `2` derrière un proxy |
| `SOCLE_USE_MANIFEST` | `1` |
| `SOCLE_LOG_JSON` | `1` |

Trois réglages d'essai ne doivent **jamais** être en ligne : `J1_ENABLE_RECETTE_RESET`, `J1_ENABLE_FAULT_INJECTION` et `SOCLE_TODAY`. Le contrôle de déploiement les refuse. Les autres variables sont en annexe A.

## `api/data/plateforme-topologie.json`

Il décrit la façade, le CHUB principal et ses répliques, les CHUB ajoutés, la jambe 2 et les moteurs. `npm run topologie:verifier` le contrôle. La fiche d’un CHUB ajouté est décrite dans {{DA-02 § 5}}.

## Changer le secret sans déconnecter personne

1. Mettre l'ancien dans `SOCLE_AUTH_SECRET_PREVIOUS`, le nouveau dans `SOCLE_AUTH_SECRET`, sur tous les serveurs.
2. Redémarrer.
3. Retirer l'ancien après 14 jours, la durée de vie d'une connexion.
