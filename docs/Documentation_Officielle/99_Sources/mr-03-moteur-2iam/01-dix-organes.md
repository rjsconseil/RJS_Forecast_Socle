---
titre: Dix organes en deux parties
chapeau: Une partie générale qui sait ranger, calculer et servir ; une partie 2IAM qui sait nommer, cartographier et exécuter.
---
## La vue d'ensemble

{{figure: organes | Les dix organes du moteur 2IAM. :: La partie générale ne s'appuie jamais sur la partie 2IAM.}}

| Organe | Rôle | Partie |
|---|---|---|
| 2M1 Registre | Réglages, listes, états et diagnostics | Générale |
| 2M2 Stockage | Tables, journal, reçus et versions | Générale |
| 2M3 Objets | Écrire tout ou rien, refuser avant d'écrire | Générale |
| 2M4 Calculs | Formules et lectures rangées | Générale |
| 2M5 Services | Entrées HTTP, flux et santé | Générale |
| 2M6 Correspondance | Relier numéro, identifiant et code source | 2IAM |
| 2M7 Réconciliation | Comparer le code et la base, dans les deux sens | 2IAM |
| 2M8 Cartographie | Plan du site, écrans annotés, documentation | 2IAM |
| 2M9 Protocole | Exécuter une action ou un parcours | 2IAM |
| 2M10 Cohérence | Prouver que tout s'accorde | 2IAM |

## Les étages de lecture

La base lit par étages. Un étage ne lit que ceux d'en dessous.

| Étage | Ce qu'il produit |
|---|---|
| 0 | Les faits bruts : contrôles, contrats, numéros, réglages |
| 1 | La table de correspondance et les contrats complétés |
| 2 | Chaque contrôle complet |
| 3 | Le plan du site et les écrans annotés |
| 4 | La surface d'exécution : une ligne par numéro |
| 5 | La couverture, c'est-à-dire ce qui est prouvé identique à l'écran |
| 6 | La projection complète et le contrôle de cohérence |

Les étages 7 à 9 sont réservés à un hôte qui voudrait ajouter les siens.

## Les prises

Un hôte se branche par huit familles de prises, nommées `2M_EXT_<lettre>_…` : contrat (C), garde (G), suite (H), levier (L), traducteur (T), projection (P), réconciliation (R) et émetteur (E). La liste est fermée. Le moteur n'importe que lui-même et Node, et `npm run controle:moteur2iam` le vérifie.
