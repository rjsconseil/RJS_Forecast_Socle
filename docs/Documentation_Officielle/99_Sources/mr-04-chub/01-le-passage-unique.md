---
titre: Le passage unique
chapeau: Trois adresses pour tout le site. Toute autre route applicative répond 404, même à un administrateur.
---
## Trois transports

| Adresse | Usage |
|---|---|
| `POST /api/chub/demande` | Lire, prévisualiser, écrire |
| `GET /api/chub/flux` | Être prévenu des changements en direct |
| `POST /api/chub/telecharger` | Recevoir un fichier CSV ou ZIP |

`/api/health` et `/metrics` restent ouvertes pour la surveillance. Une ancienne adresse directe rend `404` avec `horsChub: true`.

## Du geste à la base

{{figure: trajet | Le trajet d'une demande. :: Les contrôles ont toujours lieu dans cet ordre. Le premier refus arrête tout.}}

1. **Débit.** Quand la connexion est exigée, au-delà de 600 demandes par minute et par compte, `429 RATE_LIMITED` avec le délai à attendre. Réglable par `SOCLE_CHUB_RATE_LIMIT`.
2. **Catalogue.** Une demande inconnue est refusée.
3. **Session et droits.** Six demandes seulement sont publiques.
4. **Forme.** Les champs d'une écriture sont validés avant d'atteindre un module.
5. **Clé et révision.** Une écriture déjà faite rend son premier résultat ; une version dépassée est refusée.
6. **Module.** Il applique ses règles et le moteur écrit en une seule transaction.

La réponse dit si elle a vraiment écrit : `x-chub-effect` donne la nature de la demande, `x-chub-written: 1` confirme l'écriture.

## Pourquoi c'est un point fort

Chaque protection est écrite une seule fois et vaut pour toutes les applications. Ajouter une application n'ouvre aucune porte. Le contrôle `npm run controle:chub` prouve à chaque modification qu'aucune route n'échappe à CHUB et qu'aucune demande ne mène nulle part.
