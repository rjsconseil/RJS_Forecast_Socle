---
titre: Trouver une cause
chapeau: Remonter de l'écran vers la base, une étape à la fois, sans rien modifier.
---
## Six questions, dans l'ordre

| Étape | Question | Premier indice |
|---|---|---|
| Page | Bonne colonne, bon filtre, bonne période ? | Zéro, absent, prévu, réalisé et arrêté sont différents |
| Relais | Le formulaire et la réponse parlent-ils du même objet ? | Identité, révision, réponse tardive |
| CHUB | Quelle demande, quel statut ? | `x-chub-effect`, `x-chub-written`, `x-request-id` |
| Module | Bon périmètre, bon propriétaire ? | L'opération est-elle sur le bon projet ? |
| Moteur, serveur | Quelle révision a servi ? | Comparer avec une seconde session |
| Base | Les faits et le calcul disent-ils la même chose ? | Sur une copie, jamais sur la base réelle |

## Trois pièges

- **Le mouvement est visible mais le total ne bouge pas.** Vérifier le sens, l'état, la date comptable et la période.
- **Deux onglets diffèrent.** Si relire corrige, chercher du côté du flux ; sinon comparer les révisions.
- **Le chiffre est bon, le texte est faux.** Vérifier l'interface active et la clé du texte.

Chaque demande porte un `x-request-id`, visible jusque dans PostgreSQL. C'est le fil à suivre dans les journaux.
