# RJS Forecast 3.0

La version 3.0 réunit ce qui a été construit et éprouvé depuis la 1.3, et une documentation officielle qui le décrit tel qu'il est.

## Ce que contient la plateforme

- **Une façade, un CHUB principal, une jambe 2.** La façade reçoit tout ; le CHUB principal porte Mon projet de vie, Budget Famille et Financement ; la jambe 2 porte Pilotage Programme, la suite d'exploitation et la Forge.
- **Plusieurs CHUB possibles.** Chacun a ses applications, ses comptes, ses données et sa copie du moteur de Financement. Aucun CHUB supplémentaire n'est déclaré d'origine.
- **Trois moteurs séparés.** Le moteur du site (`M_`), le moteur de Financement (`F_`) et le moteur 2IAM (`2M_`), chacun avec son dossier et son schéma.
- **Un seul passage.** 564 demandes CHUB contrôlées dans les deux sens.
- **Une charge mesurée.** 3 250 020 profils, 1 990 040 demandes sans erreur, sur un seul CHUB en quatre exemplaires.

## Ce qui change dans la documentation

Onze documents et deux classeurs remplacent 75 PDF et 11 classeurs. Commencer par [`LISEZ-MOI.md`](Documentation_Officielle/LISEZ-MOI.md).

## Ce que la 3.0 ne fait pas encore

- La charge de plusieurs CHUB différents en même temps n'a jamais été mesurée.
- La façade ne bascule pas d'elle-même d'un exemplaire en panne à un autre.
- La jambe 2 tourne en un seul exemplaire.
- Les niveaux de liberté d'une IA (moteur 2IAM) sont enregistrés mais ne bloquent rien.
- Annoncés par les anciens documents de stratégie et absents du code : les modules de synchronisation par famille d'outils, le découpage en cellules, et sept des douze fabriques de la Forge.

La liste complète, l'ordre des travaux et les décisions à prendre sont dans [`RJSF-ST-01`](Documentation_Officielle/7_Trajectoire/RJSF-ST-01_Methode-limites-et-trajectoire.pdf).

## Pour passer à la 3.0

La base ne change pas : il suffit de mettre le code à jour et de relancer le site.

[Journal des changements](../CHANGELOG.md) · [version 1.3](archives/versions/VERSION-1.3.md)
