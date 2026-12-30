---
titre: Deux couches, deux parties, dix organes
chapeau: Le plan est celui du Moteur du site. Deux couches disent où vit une pièce, deux parties disent à quoi elle sert, dix organes disent ce qu'elle fait.
image: le second moteur posé sur l'établi, à côté du premier
origine: le chapitre 3 de RJSF-MR-01, même découpage
---
## Deux couches : la base et le JavaScript

**La base du moteur** réunit tout ce qui porte `F_` dans PostgreSQL. Elle vit dans son propre schéma, `Financement`. Un schéma est un tiroir de la base : deux tiroirs peuvent être côte à côte sans que leurs contenus se mélangent. C'est là que se font les calculs.

**La couche JavaScript** entoure la base et porte les gestes : ouvrir une enveloppe, peser une demande, accorder, facturer, abandonner. Elle a deux étages.

- Le **code `f_`** est livré avec le moteur. Il porte les règles et ne connaît aucun hôte.
- Le **module Financement**, de niveau 2, appartient au site. Il branche le code `f_` sur Forecast et relaie les demandes des autres modules. C'est lui que le site voit, et c'est lui qui tient, vis-à-vis des modules, le rôle que le m_shell tient dans le Moteur du site.

{{figure: deux-couches | Les deux couches du moteur, et les deux étages de la seconde. :: Le module N2 ne calcule rien et ne décide rien : il connaît Forecast, et il sait à quelle prise brancher chaque chose.}}

:::attention Un relais, mais pas un tuyau vide
Dire que le module N2 « ne fait que relayer » est juste pour l'essentiel : c'est le moteur qui décide. Il lui reste quelques petites règles en double, relevées au chapitre 25. Mais entre lui et la base, il y a le code `f_`, qui n'est pas un simple passage. C'est lui qui sait, par exemple, qu'une demande de 130 € demandera un dépassement de 30 €.
:::

## Deux parties : générale et orientée Forecast

**La partie générale** sait assembler des organes, ranger des objets, compiler des formules, garder des résultats et répondre à des adresses. Le mot « enveloppe » n'y apparaît pas.

**La partie orientée Forecast** sait ce qu'est une échéance, une enveloppe, une part, un dépassement, un abandon. Elle s'appuie sur la première. L'inverse est interdit, et le montage le vérifie : un organe général qui s'appuierait sur un organe de prévision arrêterait tout.

C'est la seconde partie qui a repris le travail de l'ancien module Financement.

## Dix organes

{{figure: carte-organes | Les dix organes du moteur. :: Les pastilles disent où l'organe a ses propres fichiers. Seuls F3 et F5 n'en ont aucun en SQL.}}

Contrairement au Moteur du site, l'ordre a ici un sens strict : **un organe ne s'appuie que sur ceux qui le précèdent**. F4 peut se servir de F3, jamais de F7. Quatre organes font exception entre eux. Les chiffres d'une enveloppe réunissent sa répartition, ses décisions et ses retours : F7, F8, F9 et F10 se montent donc ensemble ou pas du tout.

| Organe | Son modèle | Où le retrouver |
|---|---|---|
| F1 Registre | M1 | Chapitres 4, 5 et 15 |
| F2 Stockage | M2 | Chapitres 8 et 16 |
| F3 Objets | M3 | Chapitres 9 et 17 |
| F4 Calculs | M4 | Chapitres 6, 7 et 8 |
| F5 Services | M5 | Chapitre 18 |
| F6 Temps et flux | M6 | Chapitres 10 et 11 |
| F7 Enveloppes | M8 | Chapitre 12 |
| F8 Répartition | M8 | Chapitre 13 |
| F9 Décisions | M8 | Chapitre 20 |
| F10 Cycle de vie | M8 | Chapitre 20 |

L'organe des enveloppes du Moteur du site, M8, tenait en une synthèse. Il est devenu quatre organes, parce que c'est le sujet même de ce moteur. À l'inverse, les cycles (M7), les plafonds par poste (M9) et le simulateur (M10) n'ont pas de jumeau : ils ne concernent pas le financement.

## Le moteur en chiffres

| Dans la base, une fois installée | Nombre | Dans le dossier `f_moteur/` | Nombre |
|---|--:|---|--:|
| Tables | 29 | Fichiers JavaScript | 49 |
| Vues | 8 | Lignes de JavaScript | 4 402 |
| Fonctions, dont 11 pistons | 31 | Fichiers SQL | 16 |
| Procédures | 11 | Lignes de SQL | 918 |
| Modèles de déclencheurs | 5 | Leviers | 24 |
| Réglages d'usine | 7 | Messages, en deux langues | 90 |
| Formules d'usine | 22 | Codes d'erreur | 13 |

Avec 65 fichiers et un peu plus de cinq mille lignes, il est plus de trois fois plus petit que le Moteur du site.

:::branchement La part de chaque couche dans le site aujourd'hui
Dans Forecast, au 25 décembre 2026, la couche JavaScript travaille en entier. La base du moteur, elle, n'est pas installée : les nombres de la colonne de gauche viennent de ses scripts d'installation, assemblés sans base.
:::

:::retenir
Même plan que le premier moteur : deux couches, deux parties, dix organes. L'ordre des organes est celui du montage, et la seconde couche a deux étages.
:::

:::detail
**La liste des organes :** `f_moteur/shared/f_manifest.mjs`, où chaque organe tient en une ligne. **Leurs fiches :** `f_moteur/shared/f_organs/`. **La liste complète des pièces :** le classeur RJSF-RP-02, qui donne aussi la pièce `M_` d'origine quand il y en a une.
:::
