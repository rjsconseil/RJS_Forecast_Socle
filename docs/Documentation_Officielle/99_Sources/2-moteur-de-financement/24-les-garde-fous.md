---
titre: Les garde-fous
chapeau: Un moteur livré à d'autres doit pouvoir prouver qu'il est entier et qu'il ne déborde pas. Ses règles sont vérifiées par lui-même, à quatre moments.
image: le contrôle technique, et les voyants au tableau de bord
origine: le chapitre 24 de RJSF-MR-01 ; la révision de nuit, elle, appartient au site
pieces: `f_control.mjs`, `F_VIEW_integrity`, `F_EXT_L_inspect`, `F_EXT_G_transitions`
---
## Quatre moments

{{figure: garde-fous | Où chaque erreur est arrêtée. :: Plus une erreur est vue tôt, moins elle coûte.}}

## Quand on écrit du code

Le contrôle des sources, `f_control.mjs`, est livré avec le moteur. Un hôte le lance sur son propre dépôt. Il vérifie les sept règles du chapitre 4 : le préfixe n'est qu'à lui, il n'importe que lui-même, aucun mot de l'hôte n'y entre, chaque étage lit plus bas que lui, et rien ne tourne à vide.

Cette dernière règle est peu courante. Elle refuse une formule que personne n'emploie, un message jamais dit, un réglage sans effet. Un moteur garde ainsi la taille de ce qu'il fait vraiment.

Dans Forecast, ce contrôle est lancé par la commande `npm run controle:moteur`, à chaque proposition de changement. Une proposition qui l'enfreint ne peut pas être acceptée.

Vingt-neuf tests, répartis en six fichiers, font tourner le moteur seul : son assemblage, sa base, ses calculs, ses règles, un scénario complet, et le contrôle lui-même. Ils ouvrent des bases jetables et les effacent.

## Quand on assemble et quand on installe

L'assemblage relit toutes les fiches (chapitre 15). L'installation ajoute quatre contrôles de la base :

- chaque calcul est compilé tout de suite par la base, qui refuse ce qu'elle ne comprend pas ;
- un piston ne lit que des étages plus bas ;
- les garanties sont posées sur les données déjà présentes, et une ligne fautive arrête tout ;
- la vue d'intégrité doit être vide.

## Quand on démarre

À sa première connexion, le serveur compare sa version à celle de la base. Il ne démarre pas « à peu près ». Une base plus ancienne, une base plus récente, une table branchée d'un côté et pas de l'autre : l'empreinte diffère, et le moteur le dit.

## Quand il tourne

Chaque écriture passe par trois gardes, puis par les garanties de la base (chapitre 9). Et l'on peut à tout moment demander un contrôle complet avec le levier `inspect`. Il répond en deux parties : les pièces de la base sont-elles toutes là, et les données se tiennent-elles ? Pour les enveloppes, cinq vérifications passent en revue ce qu'aucune garantie ne peut exprimer sur une seule ligne.

:::branchement Le contrôle aujourd'hui
Dans Forecast, au 25 décembre 2026, la base du moteur n'étant pas installée, `inspect` ne contrôle que les données. Le module Financement ajoute un contrôle, FN-01, dans l'inspecteur du site. Et c'est le travail de nuit du Moteur du site qui vérifie, chaque nuit et sur une copie, les tables où sont rangées les enveloppes ({{MR-01 § 24}}).
:::

:::retenir
Le moteur emporte ses contrôles avec lui. Où qu'il aille, il peut dire s'il est entier.
:::

:::detail
**Les sept règles :** en tête de `f_moteur/f_control.mjs`. **Les tests :** `api/test/f-moteur-*.test.mjs`. **Les contrôles du site :** RJSF-GD-01 en donne la liste.
:::
