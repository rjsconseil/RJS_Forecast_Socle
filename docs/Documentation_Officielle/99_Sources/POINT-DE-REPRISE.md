# Point de reprise du corpus officiel

Mis à jour le 30 décembre 2026, à la fin de la relecture du manuel RJSF-MR-02.

## Où en est chaque manuel

| Référence | Manuel | Version | Pages | Figures | État |
|---|---|---|--:|--:|---|
| RJSF-MR-01 | Moteur du site, Manuel de référence | 1.1 | 128 | 50 | Version officielle |
| RJSF-MR-02 | Moteur de Financement, Manuel de référence | 1.2 | 118 | 47 | Relu, proposé à la validation |
| RJSF-DA-01 | Plateforme Forecast, Dossier d'architecture | 1.1 | 46 | 7 | Version officielle |
| RJSF-MD-01 | Développement et paramétrage, Guide pratique | 1.1 | 39 | 5 | Version officielle |

Les nombres viennent de `manifeste-corpus.json`, qui fait foi.

## Ce que la version 1.2 de RJSF-MR-02 a changé

- Les 18 encadrés « État du branchement » décrivent le montage du 30 décembre 2026 : le site garde les objets, le schéma `Financement` fait les calculs. Plusieurs étaient restés à l'état du 25 décembre et contredisaient le reste du manuel.
- Les chapitres 23 et 25 sont réécrits. Les chapitres 18, 19, 20 et 22 sont repris.
- Les nombres sont recomptés : 31 tables, 32 fonctions dont 12 pistons, 13 procédures, 28 leviers, 92 messages, 67 fichiers.
- La sixième lecture (`balances`), les leviers de calcul et le service autonome (port 3440) sont ajoutés.
- Quatorze figures sont corrigées ou redessinées.

## Où le travail s'est arrêté

1. **RJSF-MR-02 attend la validation de Roosevelt.** Après son accord : passer `etat` à « version officielle » et compléter la ligne « Validation » dans `2-moteur-de-financement/document.mjs`, reconstruire, puis remplacer « v1.1 » par « v1.2 » dans les documents qui citent ce manuel (`grep -rnE "MR-02.{0,60}1\.1" docs scripts`).
2. **RJSF-MR-01 a le même genre de passages dépassés.** L'encadré du chapitre 12 et l'annexe B disent que les calculs des enveloppes restent dans la base du site. Le nombre de demandes CHUB du chapitre 19 est à recompter. Cette correction n'est pas commencée : elle attend l'accord de Roosevelt.
3. **La suite du corpus n'est pas commencée ici.** Elle attend une nouvelle demande.

Documents cités dans le corpus mais absents du dépôt au 30 décembre 2026 : RJSF-RP-01 à RP-04 (répertoires et classeurs), DD-01, GD-01, MX-01, MR-03, MC-01, RE-01 et RA-01.

## Pour reconstruire et vérifier

Depuis la racine du dépôt :

- un seul manuel : `node docs/Documentation_Officielle/99_Sources/outils/construire.mjs 2-moteur-de-financement` (la dernière ligne doit dire « 0 défaut(s) ») ;
- les quatre manuels et `manifeste-corpus.json` : `npm run docs:officielle:construire` ;
- le contrôle : `npm run docs:officielle:verifier`.

`manifeste-corpus.json` garde une empreinte des sources qui comprend `outils/` et `schemas/` : changer un schéma change donc l'empreinte des quatre manuels, sans qu'il soit nécessaire de reconstruire les trois autres.

Les sources et les PDF des quatre manuels sont aussi couverts par le gel de la Jambe 1. Après un changement validé, il faut mettre à jour `scripts/gel-jambe1.manifest.json` pour les fichiers concernés, puis lancer `npm run controle:gel-jambe1`.
