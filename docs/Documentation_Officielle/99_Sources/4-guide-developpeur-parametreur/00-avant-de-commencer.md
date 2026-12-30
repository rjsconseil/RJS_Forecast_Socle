---
titre: Avant de commencer
chapeau: À qui s'adresse ce guide pratique, comment utiliser ses deux parcours (développeur et paramétreur) et quelles conventions suivent ses exemples.
---
## Deux parcours dans un même guide

Ce guide pratique traduit l'architecture de référence ({{DA-01 § 1}}) en gestes concrets, commande par commande :

- **Parcours Développeur (Parties I, II et IV)** : mettre en place un poste PostgreSQL 17, créer une nouvelle application N3 avec `npm run app:creer`, ajouter une procédure SQL, déclarer une demande CHUB, écrire un composant Angular 22 conforme à la Frontière #1 et livrer une PR 100 % verte.
- **Parcours Paramétreur & Administrateur (Partie III et chapitre 10)** : adapter le comportement d'un module N2 par application depuis `/admin/<Module>`, modifier les textes RJSF TM, les seuils de jauges et les formats sans toucher au code, basculer l'interface active de `/forecast` et administrer les groupes d'applications N3.

## Prérequis et règle d'or d'isolation

Toute commande de test ou de contrat nécessite une base PostgreSQL 17 d'essai **strictement distincte** de la base de production (`rjs_forecast`) :

```bash
export SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test
```

Les scripts d'essai créent automatiquement un schéma jetable (`essai_<uuid>`) par test et le suppriment à la fin. Ils refusent explicitement de s'exécuter si l'adresse pointe sur `postgres`, `template0`, `template1` ou `rjs_forecast`.

:::retenir
Avant toute intervention, garder un seul réflexe : vérifier l'état de la branche `main`, fixer `SOCLE_PG_URL_ESSAIS` sur `socle_test` et ne jamais modifier un fichier de production sans lancer la boucle de vérification locale.
:::

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00 · RJSF-MR-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-CHC-0001..PF-CHC-0099` (02c_CHUB_Catalogue_Client) ; `PF-J1N-0001..PF-J1N-0796` (03c_J1_Socle_N0_N2) ; `PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) ; `PF-J1M-0001..PF-J1M-1625` (03e_J1_Moteur1_public) (+1 onglets dans `00_INDEX`).
:::
