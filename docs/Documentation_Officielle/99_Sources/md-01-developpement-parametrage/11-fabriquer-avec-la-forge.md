---
titre: Fabriquer avec la Forge
chapeau: La Forge est l'application qui fabrique les autres. Elle montre toujours ce qu'elle va écrire avant de l'écrire.
---
## Ce que la Forge sait faire aujourd'hui

| Écran | Usage |
|---|---|
| `/forge` | Le catalogue des applications et des services |
| `/forge/creer` | Créer ou modifier une application, simuler puis écrire |
| `/forge/chub` | Lire et préparer la topologie |
| `/forge/manuel` | Le manuel 2IAM et ses numéros |
| `/forge/journal-2iam` | Le journal des actions |

Vingt-quatre demandes `CHUB.DEV.*` portent ces écrans. Cinq lignes de fabrication sont en service : applications, services N2, numéros 2IAM, report des numéros dans le code, réglages de CHUB. Trois modules communs les aident : lecture du dépôt, écriture des fichiers, contrôle des numéros.

## Trois temps obligatoires

1. **Simuler.** La Forge liste les fichiers et les objets touchés et signale les collisions de nom, de table ou de port.
2. **Écrire.** Tout est écrit d'un bloc, ou rien.
3. **Vérifier.** Les contrôles habituels passent sur le résultat, comme pour du code écrit à la main.

Un fichier scellé du CHUB principal ne peut pas être modifié par la Forge.

:::attention Réglages sans effet
L'écran `/forge/chub` accepte un nombre d'instances pour la jambe 2 et des cellules. La plateforme ne les applique pas encore. La simulation le signale.
:::

## La règle du moule

Ce que la Forge fabrique **se réfère** au socle, il ne le recopie pas. Ainsi, une amélioration du socle profite à toutes les applications déjà fabriquées. Une copie de code du socle est refusée.

La suite prévue, douze fabriques jusqu'à la reconstruction complète de la plateforme, est décrite dans RJSF-ST-01. Elle n'existe pas encore.
