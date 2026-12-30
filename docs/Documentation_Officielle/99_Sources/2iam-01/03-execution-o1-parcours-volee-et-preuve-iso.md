---
titre: Exécution O(1), Parcours à la Volée, Preuve 100 % ISO et Pureté v2.0
courant: Exécution O(1) & Preuve ISO
chapeau: Surface d’exécution indexée O(1), parcours guidés à la volée avec interpolation et branches conditionnelles, preuve 100 % ISO sur 4 classes, verrous natifs et retrait définitif hors protocole de la Bassine et des Modes stockés.
image: pipeline pur reliant Cartographie 3D, Surface O(1), Preuve 100 % ISO, Couverture 2-RTT et verrous natifs sans Bassine ni Modes
---
## Chaîne opérationnelle pure du protocole `2IAM` v2.0.0

En version `2.0.0`, le moteur protocole **`2M_`** condense l’exécution du Versant 2 en une chaîne entièrement déterministe, mesurable et auditable, reposant sur **`31` tables** (`19` socle général + `12` protocole `2IAM`) et **`18` pistons SQL** (`8` prises d’admission à l’étage 0 et `10` pistons natifs aux étages 1 à 6) :

{{figure: chaineO1EtIso | Chaîne opérationnelle pure de 2IAM v2.0.0 :: La Cartographie 3D alimente la surface indexée O(1) (2M_EXT_4_surface_execution), encadrée par la symétrie de la case inactive (422), la preuve 100 % ISO sur 4 classes, la lecture 2-RTT 2M_EXT_5_couverture_iso et les verrous production natifs.}}

## Surface d’exécution `O(1)` (`2M_EXT_4_surface_execution`) et gardes `422`

Toute exécution unitaire passe par le piston SQL étage 4 **`2M_EXT_4_surface_execution`**, qui résout en **une seule requête SQL indexée `O(1)`** sur `(id_projet, seq_code | id_2iam)` l’ensemble du contexte d’exécution sans recharger tous les écrans du projet :

- **Résolution consolidée en une lecture** : statut de séquence (`sentinelle`, `actif`, `archive`), écran porteur et prérequis d’écran, contrôle annoté (`est_visible`, `est_actif_controle`, `etat_initial`, `prerequis_controle`, `incidence_back`), contrat amont prioritaire (`methode`, `cible_amont`, en-têtes, corps de requête, `classe_interaction`, `iso_verifie`) et politique active **`politique_iso_strict`**.
- **Performance de référence** : sur un banc de **`40` écrans × `5` contrôles = `200` contrôles**, le chemin chaud `2M_EXT_4_surface_execution` s’exécute à une latence **médiane de `1,79 ms`** et un **P95 de `2,93 ms`**.
- **Trois gardes déterministes avant tout appel passerelle** :
  1. **Sentinelle `0`** → refus immédiat **`422 FORBIDDEN_BY_RULE`** (`protocole.sentinelNotActionable`) ;
  2. **Séquence archivée (tombstone)** → refus immédiat **`422 FORBIDDEN_BY_RULE`** (`protocole.archivedNotActionable`) ;
  3. **Case inactive (`est_actif_controle = false`)** → visible et lisible en lecture, **refusée en écriture/action en `422 FORBIDDEN_BY_RULE`** (`protocole.controlInactive`).

## Parcours guidés à la volée (`executerParcours`)

Pour enchaîner des opérations complexes sans multiplier les allers-retours de raisonnement IA, le protocole offre une primitive d’exécution de **parcours guidés à la volée** (`executerParcours`). La séquence d’étapes est construite dynamiquement par l’appelant (ou issue de la documentation hôte) et **jamais stockée dans un catalogue moteur** :

| Capacité du parcours à la volée | Mécanique normalisée | Garantie opérationnelle |
| :--- | :--- | :--- |
| **Interpolation `$etapes.*` & `$contexte.*`** | Résout les références `$etapes.<idEtape>.<chemin>` et `$contexte.<chemin>` dans le payload de chaque étape suivante. | Transmet directement un identifiant ou un résultat produit à l’étape `k` vers l’étape `k+1`. |
| **Branches conditionnelles de reprise** | Chaque étape peut déclarer `branches` évaluées sur `statutSortie`, `ok`, `champReponse`, `egal`, `different` ou `defini`, routant vers `<idEtape>`, `FIN` ou `ECHEC`. | Traite les refus métier prévus (ex. conflit de ressource, plafond) sans relancer le modèle IA ; toute cible inconnue est rejetée (`protocole.unknownBranch`). |
| **Prérequis séquentiels BFS** | Vérifie `prerequis_ecran ∪ prerequis_controle` face à `ecransVisites` ; si `autoNaviguer = true`, injecte le plus court chemin BFS légal. | Empêche de sauter une étape préalable obligatoire (`422 protocole.prerequisitesMissing` avec `cheminSuggere` si `autoNaviguer` est inactif). |
| **Garde anti-boucle infinie** | Compteur strict plafonné par `maxEtapes` (défaut `50`, borne maximale `200`). | Interrompt proprement avec `statutFinal = 'limite_etapes_atteinte'` en cas de cycle dans les branches. |

## Preuve `100 % ISO` sur 4 classes, couverture 2-RTT et verrous production

La promesse centrale du Versant 2 est qu’un appel émis par `2IAM` en amont de la passerelle hôte soit **rigoureusement indiscernable** de l’appel émis par l’interface humaine. Cette preuve repose sur quatre briques normatives :

1. **Capture IHM & rejeu amont (`2M_ihm_captures`)** : une capture enregistre l’échange exact produit par l’interface humaine (`methode`, `cible_amont`, en-têtes, requête, réponse, statut, classe). Le moteur rejoue ensuite la demande via le transport amont de l’hôte et applique une **comparaison canonique récursive** après exclusion des seuls champs volatils déclarés (horodatages, identifiants de trace, durées, `etag`). Le drapeau **`iso_verifie`** passe à **`true`** uniquement si l’écart est nul (`0` champ superflu, `0` champ manquant, `0` en-tête divergent).
2. **Campagne sur les 4 classes canoniques (`#19`)** : la certification `100 % ISO` couvre obligatoirement quatre classes d’interaction : **(1) Classe A** navigation pure (`NAV`), **(2) Classe B** lecture serveur, **(3) Classe B** simulation / *dry-run*, et **(4) Classe B** écriture / validation.
3. **Couverture 2-RTT (`2M_EXT_5_couverture_iso`)** : expose en lecture à empreinte le nombre d’écrans, le nombre de contrôles totaux, actifs et inactifs, le nombre de contrôles dotés d’un contrat amont, le nombre prouvé ISO, **`taux_couverture_contrats`** et **`taux_couverture_iso`**.
4. **Deux verrous production natifs du moteur `2M_`** :

| Verrou natif (`2M_reglages`) | Valeur par défaut | Effet en mode production verrouillé |
| :--- | :---: | :--- |
| **`protocole.iso_strict`** | `false` | Basculé à **`true`** : **bloque en `422 FORBIDDEN_BY_RULE`** (`protocole.isoRequired`) toute exécution Classe B dont `iso_verifie` vaut `false`. |
| **`reconciliation.auto_allouer`** | `true` | Basculé à **`false`** : gèle toute allocation implicite de nouvelle séquence lors d’une réconciliation de code (`404`), interdisant toute dérive hors cycle validé. |

## Note d’architecture — Retrait définitif hors protocole de la Bassine, de l’Épuisement et des Modes stockés

:::note Décision d’architecture v0.2 / moteur 2M_ v2.0.0
Les mécanismes explorés en v0.1 — **Bassine d’intentions**, **Rationalisation / Épuisement** et **Catalogue de Modes stockés** — ont été **définitivement retirés du protocole `2IAM` et du moteur `2M_`**.
:::

Cette clarification renforce à la fois la sécurité, la portabilité et la simplicité de la norme :

- **Frontière nette Protocole vs Consommateur IA** : capitaliser des recettes personnelles, retenir des préférences d’usage ou réutiliser des enchaînements fréquents relève naturellement du **consommateur IA** (agent de l’utilisateur, mémoire externe, bibliothèque de prompts ou `SKILL` personnel) — et **non** du protocole bas niveau exposé par l’application hôte.
- **Zéro stockage d’intentions privées côté moteur** : en supprimant toute persistance d’intentions utilisateur dans `2M_`, le protocole élimine par construction toute surface de fuite inter-utilisateurs et toute heuristique d’anonymisation.
- **Minimalisme universel** : le moteur `2M_` demeure un noyau pur (`31` tables, `18` pistons SQL, `0` biais métier) dédié exclusivement aux **Deux Versants** : Cartographie 3D et Exécution amont `O(1)` prouvée `100 % ISO`.
