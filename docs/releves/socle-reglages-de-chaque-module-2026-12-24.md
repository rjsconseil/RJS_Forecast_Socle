# Relevés — un réglage pour chaque module (24 décembre 2026)

Mode socle. Comparaison avec le lot précédent (réglages par application), valeurs livrées, sur des bases d'essai jetables.

## Réponses comparées

| Jeu | Réponses | Écarts |
|---|---|---|
| Budget Famille, parcours complet sur une base neuve | 6 294 | 0 sur les chiffres |
| BPM, lectures et écritures sur une base reprise | 1 212 | 0 sur les chiffres |

Ce qui s'ajoute, sans rien remplacer : `cleProposee` quand un compte n'a pas encore de foyer (20 lectures), et les nouveaux
réglages dans la liste des paramètres.

## Base

Aucune table, aucune fonction ne change : 124 tables avant et après. `M_app_module_params` passe de 12 à 14 lignes, avec le
réglage du cycle pour BPM et pour Budget Famille ; il se lit dans la même requête qu'avant.

## Effet de chaque réglage

| Module | Réglage | Valeur livrée | Vérifié en le changeant |
|---|---|---|---|
| Object Management | `om.limiteJournalAdministration` | 200 | Le journal ne rend pas plus de lignes |
| Noyau | `core.statutInitialTache` | À faire | Une tâche sans statut prend le nouveau ; un statut choisi reste |
| Cycle | `cycle.gestionCycleActive` | Oui | Aucun cycle à clore, clôture refusée ; l'autre application ne change pas |
| Patrimoine | `patrimoine.cadenceApportParDefaut` | Chaque mois | Nouveau rythme proposé tant que la personne n'a rien choisi |
| Applications autonomes | `applications.activerEspacesAutonomes` | Oui | Bande et adresses fermées, données refusées |
| Budget Famille | `famille.cleRepartitionParDefaut` | Parts égales | Un foyer créé sans choisir prend la nouvelle clé |

Les autres modules avaient déjà au moins un réglage. Essais : `api/test/admin-modules-config.test.mjs`.
