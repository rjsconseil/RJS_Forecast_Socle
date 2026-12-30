---
titre: Exécution O(1), Parcours à la Volée, Preuve 100 % ISO et Pureté v2.0
courant: Exécution O(1) & Preuve ISO
chapeau: L’organe 2M9 exécute chaque action IA en une seule requête SQL indexée O(1) (médiane 1,79 ms · P95 2,93 ms), enchaîne des parcours guidés à la volée sans stocker de Modes, certifie le 100 % ISO sur 4 classes et verrouille la production par protocole.iso_strict.
image: un pipeline pur à trois blocs reliant Versant 1 (2M8), Surface O(1) (2M9) et Preuve 100 % ISO avec couverture 2-RTT et audit étage 6
---
## Vue d’ensemble de la chaîne pure `2IAM` v2.0.0

En version `2.0.0`, le Versant 2 (`2M9` Protocole) repose entièrement sur une chaîne déterministe et mesurable reliant la Cartographie `2M8`, la **Surface d’exécution `O(1)`**, la **Preuve `100 % ISO`** et le contrôle d’audit étage 6 (`2M10`) — sans aucune brique de Bassine ni de Catalogue de Modes :

{{figure: surfaceO1EtPreuveIso | Chaîne opérationnelle pure de 2IAM v2.0.0 : la Cartographie 2M8 nourrit la Surface d’exécution O(1) (2M_EXT_4_surface_execution · médiane 1,79 ms), encadrée par la symétrie case inactive (422), la Preuve 100 % ISO sur 4 classes #19, la lecture 2-RTT 2M_EXT_5_couverture_iso et l’audit étage 6 (2M10). :: Aucune Bassine ni Catalogue de Modes n’est stocké dans le moteur 2M_.}}

## 1. Exécution hot path `O(1)` (`2M_EXT_4_surface_execution`) et symétrie de la case inactive

Dans les premières versions, résoudre une interaction nécessitait de recharger en `O(N_écrans)` l’ensemble des écrans annotés du projet. En v2.0.0, le piston SQL étage 4 **`"2IAM"."2M_EXT_4_surface_execution"`** (`VIEW` dédiée au hot path) ramène toute exécution unitaire (`2M_EXT_L_executerInteraction` dans `2m_client_protocole.mjs`) à **une seule requête SQL indexée `O(1)`** filtrée sur `(id_projet, seq_code | id_2iam)` :

- **Ce que résout la requête unique `O(1)`** : transcodage `seq_code ↔ id_2iam` et statut (`sentinelle`/`actif`/`archive`), rattachement écran (`code_ecran`, `route_ecran`, `prerequis_ecran`), contrôle annoté (`type_controle`, `est_visible`, `est_actif_controle`, `etat_initial`, `prerequis_controle`, `incidence_back`), contrat amont prioritaire (`id_capture`, `methode`, `cible_amont`, `entetes_json`, `requete_json`, `classe_interaction`, `iso_verifie`) et politique live **`politique_iso_strict`** ;
- **Benchmark mesuré sur PostgreSQL 17 (`api/test/2m-moteur-l09.test.mjs`)** : sur un banc de **`40` écrans × `5` contrôles = `200` contrôles** (`40` exécutions directes successives par `seqCode`), le hot path `2M_EXT_4_surface_execution` atteint une latence **médiane de `1,79 ms`** et un **P95 de `2,93 ms`** ;
- **Gardes immédiates avant tout appel passerelle** :
  - **Sentinelle `0`** → refus `422 FORBIDDEN_BY_RULE` (`protocole.sentinelNotActionable`) ;
  - **Séquence archivée (tombstone)** → refus `422 FORBIDDEN_BY_RULE` (`protocole.archivedNotActionable`) ;
  - **Case inactive (`est_actif_controle = false`)** → **visible et lisible** en lecture (`est_visible`, `etat_initial`), mais **strictement refusée en écriture/action en `422 FORBIDDEN_BY_RULE`** (`protocole.controlInactive`), en symétrie absolue avec l’interface humaine.

## 2. Parcours guidés à la volée (`2M9` `executerParcours`)

Pour enchaîner des opérations complexes tout en économisant les tokens de raisonnement de l’IA, **`2M_EXT_L_executerParcours`** (`_2m_executeGuidedFlow`) exécute **à la volée** toute séquence d’étapes fournie par l’appelant (ou traduite à la volée depuis la documentation hôte) — **sans aucun catalogue de Modes stocké côté moteur** :

| Capacité (`executerParcours`) | Mécanique exacte dans `2m_client_protocole.mjs` | Garantie |
| :--- | :--- | :--- |
| **Interpolation dynamique** | Résout `$etapes.<idEtape>.<chemin>` et `$contexte.<chemin>` dans le `payload` de chaque étape suivante | Enchaîne les identifiants ou résultats produits à l’étape `k` vers l’étape `k+1` |
| **Branches de reprise conditionnelles (`#8`)** | Chaque étape peut déclarer `branches: [{ quand: { statutSortie, ok, champReponse, egal, different, defini }, allerA }]` (`<idEtape>`, `'FIN'` ou `'ECHEC'`) | Gère les refus fonctionnels documentés (ex. collision de port, plafond) sans relancer le raisonnement IA ; cible inconnue refusée (`protocole.unknownBranch`) |
| **Prérequis séquentiels BFS (`#2`)** | Avant chaque étape, compare `prerequis_ecran ∪ prerequis_controle` à `ecransVisites` ; si `autoNaviguer: true`, appelle `2M8` `trouverChemin` (BFS) et injecte la `navigationPrealable` | Interdit de « téléporter » une écriture en sautant un écran préalable obligatoire (`422 protocole.prerequisitesMissing` avec `cheminSuggere` si `autoNaviguer` est inactif) |
| **Garde anti-boucle infinie** | Compteur strict plafonné par `maxEtapes` (défaut `50`, borne maximale `200`) | Stoppe proprement avec `statutFinal = 'limite_etapes_atteinte'` si une branche boucle indéfiniment |

## 3. Campagne & Preuve `100 % ISO`, Couverture 2-RTT et verrou `protocole.iso_strict`

La garantie qu’une action `2IAM` en amont de `CHUB` est **strictement indiscernable d’un clic humain** repose sur trois leviers de `2M9`, une lecture 2-RTT d’étage 5 et un verrou production natif :

### Cycle de preuve `100 % ISO` sur les 4 classes d’interaction (`#19`)

1. **Capture IHM amont (`2M_EXT_L_capturerInteraction`)** : via le plug ponctuel `2M_EXT_R_capturerIhm` (simulation de clic IHM → passerelle), enregistre dans `"2M_ihm_captures"` l’échange exact (`methode`, `cible_amont`, `entetes_json`, `requete_json`, `reponse_json`, `statut_sortie`, `classe_interaction`).
2. **Rejeu `2IAM` & comparaison canonique (`2M_EXT_L_verifierIso`)** : rejoue la demande via le transport amont `2M_EXT_T_host`, puis applique **`_2m_compareIsoExchange`** (`2m_capture_iso.mjs`) :
   - normalisation canonique récursive triant les clés et excluant les champs volatils déclarés (`_2M_DEFAULT_VOLATILE_KEYS` : `horodate`, `timestamp`, `traceId`, `requestId`, `dureeMs`, `durationMs`, `date`, `etag`) ;
   - diff structuré chemin par chemin sur requête, réponse et en-têtes (`_2m_diffCanonical`), produisant le **`rapportEpuration`** (`champsSuperflus2iam`, `champsManquants2iam`, `entetesDivergents`) ;
   - mise à jour atomique en base de **`iso_verifie = true`** uniquement si `estIso === true` (`0` écart).
3. **Campagne complète 4 classes (`2M_EXT_L_executerCampagneIso`)** : enchaîne capture + vérification sur les **4 classes canoniques `#19`** : (1) navigation pure Classe A (`NAV`), (2) lecture serveur Classe B, (3) simulation / *dry-run* Classe B et (4) écriture / validation Classe B — attestant `conforme100Iso === true` (`4/4` sur Forge Forecast).

### Lecture 2-RTT `2M_EXT_5_couverture_iso` (`couvertureIso`) et verrou `protocole.iso_strict`

- **Piston étage 5 `2M_EXT_5_couverture_iso`** (`mesurerCouvertureIso` / `CHUB.2IAM.COUVERTURE_ISO.LIRE`) : lit `2M_EXT_4_surface_execution` et expose en lecture 2-RTT à empreinte : `politique_iso_strict`, `nb_ecrans`, `nb_controles`, `nb_controles_actifs`, `nb_controles_inactifs`, `nb_controles_contrats`, `nb_controles_iso`, **`taux_couverture_contrats`** et **`taux_couverture_iso`** (en `%`).
- **Verrou production natif `protocole.iso_strict`** (réglage `2M4` scoped par `id_projet`) :
  - **`false` (défaut — phase de découverte / intégration)** : autorise l’exécution des contrôles Classe B possédant un contrat amont même avant campagne ISO complète ;
  - **`true` (verrou production)** : **bloque immédiatement en `422 FORBIDDEN_BY_RULE`** (`protocole.isoRequired`) toute exécution Classe B dont `iso_verifie` vaut `false`. Seuls les contrôles prouvés `100 % ISO` passent.

## 4. Décision d’architecture v2.0 : retrait définitif de la Bassine et du Catalogue de Modes

En v2.0.0, une décision structurante de simplification et de pureté a conduit à **retirer définitivement** du protocole `2IAM` et du moteur `2M_` :
- la **Bassine d’intentions** (`2M_BAS_intentions`), la rationalisation automatique et les métriques d’épuisement `95–99 %` ;
- le **Catalogue de Modes stockés** (`2M_MOD_catalogue`).

**Justification architecturale** :
1. **Séparation stricte Protocole vs Processus consommateur** : capitaliser ses demandes récurrentes, mémoriser des recettes personnelles ou compresser ses propres prompts sont des **processus naturels extérieurs** gérés par le consommateur ou l’utilisateur IA de son côté (dans son agent, ses Skills ou sa mémoire personnelle), et **non** une responsabilité du protocole bas niveau exposé par l’application hôte.
2. **Zéro stockage d’intentions privées dans le moteur** : en ne stockant aucune intention utilisateur brute ou normalisée dans `"2IAM"`, le moteur élimine par construction toute surface de fuite de confidentialité inter-utilisateurs et toute logique d’anonymisation heuristique.
3. **Minimalisme & universalité** : `2IAM` demeure un **protocole 100 % pur, agnostique et universel** (`31` tables SSOT, `10` pistons SQL, `0` biais produit), concentré sur ses deux versants essentiels : **Cartographie 3D (`2M8`)** et **Exécution amont `O(1)` certifiée `100 % ISO` (`2M9`)**.
