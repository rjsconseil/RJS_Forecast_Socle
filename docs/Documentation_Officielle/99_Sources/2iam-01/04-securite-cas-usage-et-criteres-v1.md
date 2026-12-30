---
titre: Gouvernance 3 crans, sécurité, cas d’usage et critères v1.0
courant: Gouvernance 3 Crans & Maturité
chapeau: Modèle de latitude à 3 crans côté hôte, double garde anti-boucle 422, sept exigences de sécurité, illustration multi-métiers et critères de promotion v1.0.
---
## Gouvernance à **3 crans de latitude** (Anneau 3 côté hôte)

Toute délégation accordée à une IA par un utilisateur humain s’encadre côté **application hôte** (Anneau 3) par exactement **trois crans explicites et révocables**, plafonnés par les droits RBAC serveur de l’utilisateur (`min(cranDemande, cranUtilisateur, cranSession)`) avec repli sécurisé (*Fail-Closed*) sur **`lecture_seule`** :

| Cran | Code canonique | Capacités autorisées à l’IA | Usage recommandé |
| :---: | :--- | :--- | :--- |
| **`0`** | **`lecture_seule`** | Auto-instruction 3D, lecture de la surface `O(1)`, du Plan du Site, des Écrans Annotés, de la couverture ISO et des audits ; zéro mutation. | Découverte, diagnostic, contrôle de cohérence. |
| **`1`** | **`simulation_proposition`** *(défaut)* | Lecture + exécution d’appels en *dry-run* / simulation + préparation de payloads et de **parcours guidés à la volée** soumis à validation humaine. | Étude d’impact, préparation assistée d’opérations complexes. |
| **`2`** | **`execution_validee`** | Exécution réelle d’actions Classe B **explicitement validées** par l’utilisateur mandant, sous RBAC serveur, idempotence, verrou `protocole.iso_strict` et journalisation ACID. | Opérations métier validées et lots contrôlés. |

## Exigences non négociables de sécurité et d’ingénierie

Pour qu’une implémentation hôte soit déclarée conforme à **`2IAM-01` v0.2**, elle doit prouver sept garanties vérifiables :

1. **Authentification & RBAC côté serveur** : l’identité et les autorisations sont établies et propagées côté serveur (session propagée de bout en bout), jamais sur simple déclaration du client IA.
2. **Latitude explicite en 3 crans** : `lecture_seule`, `simulation_proposition`, `execution_validee`, révocable à tout instant avec comportement *Fail-Closed*.
3. **Double garde anti-boucle en `422`** : lorsque la passerelle hôte expose elle-même le point d’entrée protocole tout en étant rappelée en amont, deux gardes indépendantes doivent bloquer toute récursion en **`422 FORBIDDEN_BY_RULE`** : (a) un **compteur de saut HTTP `>= 1`** transmis sur chaque appel sortant, et (b) l’**interdiction formelle d’auto-appel** vers toute commande d’exécution protocole.
4. **Concurrence optimiste & idempotence** : les écritures Classe B exigent une clé idempotente (`requestKey`) et un contrôle de révision afin d’empêcher toute double exécution ou écrasement silencieux.
5. **Erreurs machine déterministes** : chaque refus (`422` case inactive, `422` prérequis manquants avec `cheminSuggere`, `422` `protocole.iso_strict`, `422` anti-boucle, `409` conflit de révision) retourne un code stable exploitable par l’IA.
6. **Journalisation ACID corrélée & purge des secrets** : toute action trace distinctement son acteur (`humain`, `ia` ou `systeme`), l’élément déclencheur, l’action serveur, les horodatages et la durée, après masquage récursif des jetons, cookies et mots de passe.
7. **Étanchéité des 4 Anneaux & confidentialité** : le moteur `2M_` ne stocke ni droits hôtes ni intentions privées d’utilisateurs ; toute capitalisation personnelle demeure chez le consommateur IA hors protocole.

## Illustration générique du potentiel multi-métiers

Un **musicien** demande à son IA de garder une date ouverte jusqu’à vendredi alors que son équipe et certains frais restent incertains. Grâce au **Versant 1**, son IA (guidée par son `SKILL` externe) s’auto-instruit dans la documentation 3D de l’application de gestion hôte, vérifie la différence exacte entre *option temporaire* et *engagement ferme* jusque dans le code certifié, puis clarifie par maïeutique les plafonds et échéances attendus.

Par le **Versant 2**, l’IA inspecte les Écrans Annotés et la surface `O(1)`, constate qu’une option de validation définitive est grisée (`est_actif_controle = false`, lisible mais refusée en `422`), puis exécute en cran **`simulation_proposition`** un **parcours guidé à la volée** (`$etapes.*`) en amont de la passerelle pour simuler l’option temporaire. Une fois le musicien satisfait — il voit le même aperçu directement dans son interface humaine — il confirme le passage en **`execution_validee`**. Si son agent IA souhaite réutiliser ce schéma demain pour un **restaurateur** ou un **particulier**, cette mémorisation s’opère librement côté consommateur IA sans alourdir ni exposer le protocole `2M_`.

## Critères de promotion `v0.2` → `v1.0` (`98_Travail` → `01_Methodes_et_Technologies/2_2IAM/`)

| # | Critère de promotion `v0.2 → v1.0` (`Autorité du Réel · GIAM V6`) | État (`v0.2`) |
| :---: | :--- | :--- |
| **C1** | Spécification neutre `2IAM-01` alignée moteur `2M_` v2.0.0 (`31` tables, `0` couplage hôte, `0` Bassine, `0` Mode stocké) et contrôle statique CI à `0` anomalie. | **Acquis** |
| **C2** | Première implémentation de référence complète prouvée sur une application réelle (Anneau 1 pur `1..N`, positionnement amont passerelle, `4/4` classes `100 % ISO` et anti-boucle `422`). | **Acquis** *(pilote de référence)* |
| **C3** | Preuve de portabilité multi-hôtes & multi-IA : même moteur `2M_` déployé sur plusieurs hôtes indépendants et piloté via guide `SKILL` externe sans couplage fournisseur. | **Acquis** *(banc multi-montages)* |
| **C4** | Généralisation à une seconde application métier grand public sous verrou production **`protocole.iso_strict = true`** et **`reconciliation.auto_allouer = false`**. | Planifié *(étape v1.0)* |
