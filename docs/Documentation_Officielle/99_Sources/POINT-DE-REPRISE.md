# Point de reprise du corpus officiel

Mis à jour le 31 décembre 2026, après le passage du Moteur du site aux noms anglais.

## Où en est chaque manuel

| Référence | Manuel | Version | Pages | Figures | État |
|---|---|---|--:|--:|---|
| RJSF-MR-01 | Moteur du site, Manuel de référence | 1.2 | 125 | 50 | Mis à jour, proposé à la validation |
| RJSF-MR-02 | Moteur de Financement, Manuel de référence | 1.2 | 117 | 47 | Relu, proposé à la validation |
| RJSF-DA-01 | Plateforme Forecast, Dossier d'architecture | 1.1 | 45 | 7 | Version officielle |
| RJSF-MD-01 | Développement et paramétrage, Guide pratique | 1.1 | 39 | 5 | Version officielle |

Les nombres viennent de `manifeste-corpus.json`, qui fait foi.

## Ce que la version 1.2 de RJSF-MR-02 a changé

- Les 18 encadrés « État du branchement » décrivent le montage du 30 décembre 2026 : le site garde les objets, le schéma `Financement` fait les calculs. Plusieurs étaient restés à l'état du 25 décembre et contredisaient le reste du manuel.
- Les chapitres 23 et 25 sont réécrits. Les chapitres 18, 19, 20 et 22 sont repris.
- Les nombres sont recomptés : 31 tables, 32 fonctions dont 12 pistons, 13 procédures, 28 leviers, 92 messages, 67 fichiers.
- La sixième lecture (`balances`), les leviers de calcul et le service autonome (port 3440) sont ajoutés.
- Quatorze figures sont corrigées ou redessinées.

## Ce que la mise à jour du 31 décembre a changé

- Les quatre manuels et les autres sources du corpus emploient les noms anglais du Moteur du site et les chemins `m_moteur/`. Correspondance : `docs/socle/MOTEUR-NOMS-ANGLAIS.md`.
- RJSF-MR-02, chapitres 23 et 25 : le service autonome (port 3440) contrôle maintenant les droits.
- Les inventaires de `98_Travail/` ne sont pas repris : ils décrivent le dépôt à leur date.

## Où le travail s'est arrêté

1. **RJSF-MR-02 attend la validation de Roosevelt.** Après son accord : passer `etat` à « version officielle » et compléter la ligne « Validation » dans `2-moteur-de-financement/document.mjs`, reconstruire, puis remplacer « v1.1 » par « v1.2 » dans les documents qui citent ce manuel (`grep -rnE "MR-02.{0,60}1\.1" docs scripts`).
2. **RJSF-MR-01 1.2 attend aussi la validation de Roosevelt.** Les noms du Moteur sont en anglais et ses dossiers sous `m_moteur/` ; l'encadré du chapitre 12, l'annexe B et le nombre de demandes CHUB du chapitre 19 sont à jour.
3. **La suite du corpus n'est pas commencée ici.** Elle attend une nouvelle demande.

Documents cités dans le corpus mais absents du dépôt au 30 décembre 2026 : RJSF-RP-01 à RP-04 (répertoires et classeurs), DD-01, GD-01, MX-01, MR-03, MC-01, RE-01 et RA-01.

## Pour reconstruire et vérifier

Depuis la racine du dépôt :

- un seul manuel : `node docs/Documentation_Officielle/99_Sources/outils/construire.mjs 2-moteur-de-financement` (la dernière ligne doit dire « 0 défaut(s) ») ;
- les quatre manuels et `manifeste-corpus.json` : `npm run docs:officielle:construire` ;
- le contrôle : `npm run docs:officielle:verifier`.

`manifeste-corpus.json` garde une empreinte des sources qui comprend `outils/` et `schemas/` : changer un schéma change donc l'empreinte des quatre manuels, sans qu'il soit nécessaire de reconstruire les trois autres.

Les sources et les PDF des quatre manuels sont aussi couverts par le gel de la Jambe 1. Après un changement validé, il faut mettre à jour `scripts/gel-jambe1.manifest.json` pour les fichiers concernés, puis lancer `npm run controle:gel-jambe1`.
