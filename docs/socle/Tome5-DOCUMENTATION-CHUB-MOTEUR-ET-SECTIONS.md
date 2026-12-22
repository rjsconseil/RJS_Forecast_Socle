# Bible `CHUB` — Tome 5 : Les Deux Moteurs (`M_`), la Transmission Générale (`M_EXT_`) & l'Intégration des Sections

> **Statut** : Pivot central de la Bible Forecast (Série B · Tome 5/9) — Complément du socle [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) et de la spécification technique [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md).
> **Strates couvertes** : **`S1` Cœur SQL `M_` · `S2` Enveloppe JS `N-1` · Transmission Générale `M_EXT_` · `S3` Modules `N0`–`N3` · Zones techniques & Sections métier**.
> **Convention de vocabulaire officielle de ce tome** :
> - **« Moteur Général »** désigne exclusivement les **5 premiers organes (`M1` à `M5`)**, 100 % génériques et réutilisables dans n'importe quel projet sans lien avec Forecast.
> - **« Moteur Orienté Forecast »** désigne exclusivement les **5 derniers organes (`M6` à `M10`)**, spécialisés dans la prévision financière et temporelle, capables de porter toute une gamme de produits Forecast.
> - **« Le Moteur »** (sans autre précision) désigne la **réunion des deux moteurs (`M1` à `M10`)**.
> - **« Transmission Générale (`M_EXT_`) »** désigne la technologie transverse et neutre qui relie le Moteur aux étages supérieurs et aux sections métier.

## Suivi des versions du Tome 5

| Version | Date | Nature de l'évolution |
| :-: | :-: | --- |
| **1.0** | 2026-12-21 | Création initiale du tome dans la Bible `1 + 9` (frontière `M_` vs métier, organes `M1`–`M10`, pistons `M_EXT_`, 5 sections et 9 flux). |
| **1.1** | 2026-12-21 | Refonte éditoriale : corps intégralement rédigé en sections/sous-sections, déplacement de toutes les matrices techniques en Annexes, préfixage `Tome5-`. |
| **2.0** | 2026-12-22 | **Refonte conceptuelle et didactique majeure** : séparation explicite en **Deux Moteurs** (*Moteur Général* `M1`–`M5` + *Moteur Orienté Forecast* `M6`–`M10`), définition de la **Transmission Générale (`M_EXT_`)** comme technologie autonome à frontière hermétique, distinction entre principes génériques et implémentation Forecast, standardisation des principes d'intégration des sections (nombre accessoire), éclairage stratégique sur les **4 zones techniques** et la trajectoire d'extraction de **`FN_`** (financement → futur moteur de facturation), ajout de **7 schémas didactiques**. |

---

## Sommaire du Tome 5

- [1. Genèse et anatomie des Deux Moteurs : du tout applicatif au socle réutilisable](#1-genèse-et-anatomie-des-deux-moteurs--du-tout-applicatif-au-socle-réutilisable)
- [2. La Transmission Générale (`M_EXT_`) : une technologie autonome et neutre](#2-la-transmission-générale-m_ext_--une-technologie-autonome-et-neutre)
- [3. Sections métier et 4 Zones techniques : comment la puissance irrigue l'application](#3-sections-métier-et-4-zones-techniques--comment-la-puissance-irrigue-lapplication)
- [4. Chaîne complète de puissance, localisation d'une règle & Principes d'isolation (`P1`–`P6`)](#4-chaîne-complète-de-puissance-localisation-dune-règle--principes-disolation-p1p6)
- [Annexes](#annexes)

---

# 1. Genèse et anatomie des Deux Moteurs : du tout applicatif au socle réutilisable

## 1.1 Comment le Moteur est né — et ce qui qualifie une pièce moteur

RJS Forecast n'a pas été bâti en partant d'un moteur abstrait conçu sur papier. La démarche a suivi le chemin inverse, beaucoup plus pragmatique et robuste : **nous avons d'abord construit une application réelle qui fonctionne**, puis nous avons analysé tout ce qui tournait sous le capot pour **extraire, nettoyer et rassembler en une seule pièce autonome** tous les mécanismes fondamentaux que nous avons nommés **le Moteur**.

Pour éviter que ce Moteur ne redevienne un fourre-tout au fil des évolutions, une pièce (table SQL, fonction, procédure, fichier ou service) n'est qualifiée pour appartenir au Moteur que si elle obéit simultanément à **trois règles de qualification** :

1. **Règle de marquage absolu (`M_` / `m_`)** : tout ce qui appartient au Moteur porte le préfixe `M_` en SQL (qui surpasse même les préfixes de sorte `FUNC_`, `PROC_`, `VIEW_`, `TRIG_`) et `m_` en JavaScript. Dans PostgreSQL, tous les objets cohabitent dans le schéma courant unique (`current_schema()`) : un simple tri alphabétique regroupe immédiatement 100 % du Moteur en un seul bloc visuel. Réciproquement, il est formellement interdit à tout objet produit ou métier de commencer par `M_` ou `m_`.
2. **Règle d'indépendance descendante totale** : le Moteur ne sait jamais quelle application ni quelle interface tourne au-dessus de lui. Il n'importe aucun module métier (`api/src/modules/`), aucun fichier produit (`api/src/produit/`), aucune table métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `FN_`) et aucun nom d'interface (`bpm-astra`, `mon-projet-de-vie`).
3. **Règle d'extractibilité prouvée en boîte noire** : le Moteur n'est pas « théoriquement » isolé — il est **physiquement extractible**. Les tests automatisés copient les trois seuls dossiers moteur (`base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`) hors du dépôt, sans aucun fichier produit, et prouvent qu'ils démarrent et font tourner une application tierce autonome (`M_ENGINE_VERSION = '3.0.0'`).

## 1.2 La coupure fondamentale : Deux Moteurs complémentaires

En classant les **10 organes** qui composent aujourd'hui le Moteur en deux familles de cinq, une évidence architecturale saute aux yeux : **nous n'avons pas un seul moteur monolithique, mais bien Deux Moteurs empilés** qui servent deux ambitions stratégiques distinctes :

- En bas, le **Moteur Général (`M1` à `M5`)** rassemble tout ce dont **n'importe quelle application moderne** a besoin (stockage multi-utilisateur ACID, cache O(1), gestion d'objets fiables, moteur de formules et de réglages, serveur HTTP/temps réel/textes). Il ne connaît rien à la finance ni au forecast : tu peux reprendre **100 % de ce travail** demain pour construire un logiciel qui n'a strictement rien à voir avec RJS Forecast (gestion médicale, logistique, CRM, plateforme collaborative…).
- Juste au-dessus, posé sur le Moteur Général, le **Moteur Orienté Forecast (`M6` à `M10`)** apporte les cinq briques génériques de la **prévision temporelle et financière** (temps civil et récurrences, cycles et clôtures figées, enveloppes de financement génériques, taxonomie et plafonds, hiérarchie et simulateur de trajectoire). Il ne connaît pas encore l'application spécifique « Mon projet de vie » : il est suffisamment large pour soutenir **plusieurs produits Forecast différents**, chacun avec sa propre vision métier et ses propres écrans.

```mermaid
flowchart TB
  subgraph APP["COUCHE APPLICATIVE (Au-dessus du Moteur)"]
    PROD["Applications et Sections métier\n(RJS Forecast / BPM, autres produits Forecast,\nou tout autre projet métier sans lien avec la finance)"]
  end

  subgraph TRANS["TRANSMISSION GÉNÉRALE (M_EXT_ — Transverse et neutre)"]
    TG["Interface hermétique (Étage 0) + Pipeline DAG (Étages 1..2) + 5 familles JS (C, G, H, T, L)"]
  end

  subgraph MOTEUR["LE MOTEUR (M1 à M10 — Réunion des Deux Moteurs)"]
    subgraph MF["MOTEUR ORIENTÉ FORECAST (M6 à M10) — Prévision financière & temporelle"]
      M6_10["M6 Temps & Récurrences · M7 Cycles, Clôtures & Instantanés\nM8 Enveloppes génériques · M9 Taxonomie & Plafonds · M10 Hiérarchie & Simulateur"]
    end
    subgraph MG["MOTEUR GÉNÉRAL (M1 à M5) — Infrastructure 100 % universelle"]
      M1_5["M1 Registre & Isolation · M2 Stockage PG & Cache O(1) · M3 Object Management & Flux\nM4 Calculs @formule & Réglages · M5 HTTP, SSE, CHUB & Textes"]
    end
    MF --> MG
  end

  PROD <--> TRANS
  TRANS <--> MOTEUR
```

> **Convention de lecture** : dans toute la suite de la Bible, lorsque nous disons **« le Moteur »** sans autre précision, nous parlons du bloc complet réunissant le **Moteur Général (`M1`–`M5`)** et le **Moteur Orienté Forecast (`M6`–`M10`)**. Lorsque nous voulons isoler l'un des deux étages, nous le nommons explicitement.

## 1.3 Le Moteur Général (`M1` à `M5`) : le socle universel pour tout projet

Le **Moteur Général** est le châssis industriel qui rend une application rapide, sûre, gouvernable et impossible à corrompre, **quel que soit son domaine métier**. Chaque organe y joue un rôle simple et irremplaçable :

### 1.3.1 `M1` — Le chef d'orchestre et le garde-frontière (Noyau, Registre & Isolation)
Avant qu'une application ne s'exécute, `M1` enregistre tous ses modules dans l'ordre strict des niveaux (`N0 → N3`), vérifie qu'aucun module ne dépend d'un niveau supérieur et met en place la **portée d'isolation (`m_portee`)** qui interdit en direct toute lecture non déclarée ou toute écriture hors domaine. Il centralise aussi l'horloge système, les validations élémentaires et le catalogue normalisé des **37 codes d'erreur (`DomainError`)**.

### 1.3.2 `M2` — La salle des machines PostgreSQL (Stockage partitionné & Performance O(1))
`M2` transforme PostgreSQL en moteur multi-utilisateur ultra-rapide. Il cloisonne chaque profil par `user_id`, exécute chaque transaction en isolation `REPEATABLE READ`, prépare les mutations sur un brouillon isolé avant validation, et maintient le **compteur de versions O(1) (`M_versions`)** : chaque table porte un déclencheur qui incrémente un simple entier dès qu'elle bouge, ce qui permet de savoir en une fraction de milliseconde si un calcul déjà en cache est encore frais sans jamais rescanner les données. Il porte aussi l'installation automatique et le **rechargement sans perte** des bases vivantes lors des mises à jour.

### 1.3.3 `M3` — Le garant d'intégrité des écritures (Object Management & Flux)
`M3` interdit toute modification sauvage des données. Chaque création ou modification passe par une **commande contrôlée** : une création exige une clé d'idempotence (`requestKey`) pour qu'un double-clic ou une coupure réseau ne crée jamais de doublon ; une modification exige le numéro de version connu (`expectedRevision`) pour qu'un onglet n'écrase jamais silencieusement le travail d'un autre. `M3` vérifie aussi que chaque objet suit uniquement les **transitions d'état autorisées** (`M_etats`, `M_transitions`), contrôle en permanence l'absence d'orphelins (`M_VIEW_orphelins`, `M_VIEW_garanties`), et fournit la grammaire universelle des **4 classes de flux** (`m_flux`) et des **cibles neutres** (`m_cibles`) qui séparent ce que l'utilisateur voit de la plomberie technique.

### 1.3.4 `M4` — L'usine de calculs pré-compilés et de réglages
`M4` évite le piège classique des applications où les formules sont codées en dur un peu partout. Il pré-compile les formules métier (`@formule`) directement en fonctions PostgreSQL ultra-rapides (`STABLE`, plans génériques en cache), génère automatiquement les procédures et tables de cache résultat (`M_PROC_declarer_procedure`) et relie dynamiquement les dépendances entre tables (`M_procedures`). C'est aussi lui qui gouverne les paramètres du site, les listes administrables et les **droits RBAC** (qui peut voir ou régler quelle famille).

### 1.3.5 `M5` — La façade extérieure sécurisée (HTTP, Temps réel, `CHUB` générique & Textes)
`M5` assure tout le dialogue avec le monde extérieur : sécurité HTTP (CSRF, hôtes autorisés, limitation de requêtes `M_limites`), sessions authentifiées, diffusion temps réel **SSE** relayée entre serveurs par PostgreSQL `LISTEN/NOTIFY`, moteur pur de gestion de textes à trous (sans texte codé en dur), chargeur générique d'applications autonomes, table statique **`M_interfaces`** et bus générique **`m_chub_bus`**, ainsi que l'outillage d'introspection dédié aux applications Angular.

## 1.4 Le Moteur Orienté Forecast (`M6` à `M10`) : la mécanique de prévision financière

Posé sur le Moteur Général, le **Moteur Orienté Forecast** assemble cinq organes dédiés à la maîtrise du temps, de l'argent engagé et des trajectoires. Aucun de ces cinq organes ne connaît l'interface « Mon projet de vie » : ils offrent des primitives universelles que n'importe quel produit Forecast (budget personnel, trésorerie d'entreprise, gestion associative, suivi de chantiers…) peut activer.

### 1.4.1 `M6` — Le temps civil et les répétitions (Récurrences O(1) & Calendrier)
`M6` manipule le temps calendaire de manière exacte (UTC, fins de mois de 28/29/30/31 jours), déplie en O(1) n'importe quelle série récurrente (`M_FUNC_occurrences`), fusionne flux passés et échéances futures sans jamais compter deux fois une échéance déjà réglée (`M_EXT_1_flux`), et projette l'ensemble dans une vue calendrier paramétrable (`M_VIEW_calendrier`, `M_calendar_preferences`).

### 1.4.2 `M7` — Les cycles bornés et la mémoire figée (Clôtures & Live-or-Frozen)
`M7` découpe le temps en périodes ancrées (`M_cycle_links`, `M_cycles`), rassemble tous les points en suspens avant fermeture (`M_EXT_2_points`), enregistre les reports vers les périodes futures (`M_closing_decisions`), puis scelle définitivement une période close (`M_closures`). Sa pièce maîtresse est le mécanisme **Live-or-Frozen** : au moment de clôturer, `M7` fige une photographie complète dans `M_snapshots` et `M_snapshot_items`. Conséquence capitale : **une période ouverte se calcule en direct ; une période close relit sa photographie figée** — ainsi, modifier une règle ou un plafond aujourd'hui ne réécrit jamais l'histoire passée.

### 1.4.3 `M8` — Les enveloppes de moyens génériques
`M8` fournit une mécanique générique complète d'allocation de moyens (`M_envelopes`) : demandes de financement (`M_envelope_requests`), autorisations et facturations de dépassement (`M_envelope_overruns`), retours programmés (`M_envelope_returns`) et abandons tracés (`M_envelope_abandonments`). À ce niveau moteur, une enveloppe est purement abstraite : elle ne sait pas s'il s'agit d'un projet personnel, d'une ligne de crédit ou d'un chantier — ce sont les couches supérieures qui lui donnent son sens métier.

### 1.4.4 `M9` — La taxonomie hybride et les plafonds non bloquants
`M9` permet de combiner des catégories standard fournies par le produit et des catégories créées par l'utilisateur (`M_EXT_1_taxonomie`), d'y attacher des plafonds à trois états (`active`, `pending`, `removed` dans `M_budget_caps`) qui passent automatiquement en mode Live-or-Frozen sur les cycles clos (`M_EXT_2_plafonds`), et d'évaluer des tendances glissantes (`M_FUNC_tendance_glissante`) et des jauges de grand livre.

### 1.4.5 `M10` — Hiérarchies, simulateur de trajectoire et signaux
`M10` regroupe trois briques d'intelligence transverse : la gestion d'arbres parent ← enfants (`m_hierarchie`), le **simulateur pluriannuel composé (`M10b`, `m_simulateur`)** capable de projeter un stock sur plusieurs décennies en tenant compte d'inflation, de rendement, d'objectifs qui consomment le capital et d'objectifs qui réservent du capital (avec vérification arrière LIFO), et le moteur générique d'évaluation de signaux et de parcours (`m_signaux`).

## 1.5 Deux scénarios concrets de réutilisation boîte noire

Cette séparation en Deux Moteurs ouvre immédiatement deux niveaux de réutilisation industrielle sans rien réécrire :

```mermaid
flowchart LR
  subgraph S_A["Scénario A · Projet hors finance (CRM, santé, logistique)"]
    MG_A["Moteur Général\n(M1 à M5)"] --> TG_A["Transmission Générale\n(M_EXT_ · principes génériques)"] --> APP_A["Nouvelle application\n100 % hors Forecast"]
  end

  subgraph S_B["Scénario B · Autre produit Forecast (Pro, Association, Immobilier)"]
    M_B["Moteur complet\n(M1..M5 + M6..M10)"] --> TG_B["Transmission Générale\n(M_EXT_ + pistons Forecast)"] --> APP_B["Nouveau produit Forecast\navec sa propre vision et ses écrans"]
  end
```

- **Scénario A (extraire le Moteur Général `M1`–`M5` seul)** : tu emportes tout le socle technique (PostgreSQL partitionné, cache O(1), OM, formules `@formule`, HTTP/SSE/RBAC/RJSF Texte/CHUB) et tu construis par-dessus un autre moteur métier avec la même Transmission Générale `M_EXT_`.
- **Scénario B (extraire le Moteur complet `M1`–`M10`)** : tu emportes en plus toute la mécanique temporelle et financière (cycles, clôtures figées, enveloppes, plafonds, simulateur `M10b`) pour lancer un nouveau produit Forecast en quelques briques métier seulement.

---

# 2. La Transmission Générale (`M_EXT_`) : une technologie autonome et neutre

## 2.1 Pourquoi la Transmission Générale est une technologie à part entière

Un moteur isolé, si puissant soit-il, ne sert à rien s'il ne peut pas transmettre son couple aux roues. Mais à l'inverse, si l'on soude directement les roues au vilebrequin, on détruit le moteur au premier virage et on ne peut plus le sortir du capot.

C'est exactement la raison d'être de la **Transmission Générale (`M_EXT_`)**. Elle n'appartient ni à une section métier, ni à l'application `BPM`, ni même exclusivement au Moteur Orienté Forecast : c'est une **technologie d'interface et d'assemblage neutre**, conçue pour raccorder **n'importe quel moteur** (`M1`–`M5` seul, `M1`–`M10`, ou demain un tout autre moteur construit sur le Moteur Général) aux modules et sections qui consomment sa puissance.

## 2.2 La frontière hermétique : « Bloc Moteur + Premier étage de transmission »

Pour qu'un moteur reste réellement transportable en un bloc sans arracher de fils dans le reste du site, l'architecture pose une **frontière hermétique très précise** entre le Moteur et le monde applicatif :

```mermaid
flowchart TB
  subgraph EXT["MONDE APPLICATIF (Sections & Modules N0..N3)"]
    MOD["Modules métier : alimentent l'étage 0 et consomment les étages supérieurs"]
  end

  subgraph HAUT["ÉTAGES SUPÉRIEURS DE LA TRANSMISSION GÉNÉRALE (M_EXT_*)"]
    E12["Pipeline SQL dérivé : M_EXT_1_* → M_EXT_2_* (DAG j < k)"]
    JS["Extensions JS typées : M_EXT_C / G / H / T / L"]
  end

  subgraph BLOC["ENTITÉ HERMÉTIQUE DÉPLAÇABLE EN BLOC"]
    FRONT["PREMIER ÉTAGE DE TRANSMISSION : Frontière pure M_EXT_\n(Contrats d'admission M_EXT_0_* + vues vides typées WHERE false si moteur nu)"]
    MOT["LE MOTEUR (Moteur Général M1..M5 + Moteur Orienté Forecast M6..M10)"]
    FRONT <--> MOT
  end

  MOD <-->|"Seul point de branchement autorisé"| FRONT
  FRONT --> E12
  FRONT --> JS
  E12 --> MOD
  JS --> MOD
```

Cette frontière obéit à trois propriétés fondamentales :
1. **Le Moteur + son premier étage de transmission forment un bloc hermétique** : le premier étage (`M_EXT_C_contratsEtage0` et les contrats d'admission `M_EXT_0_*`) définit la **prise standard** du Moteur — exactement comme les cosses d'un faisceau automobile. Le Moteur ne regarde jamais au-delà de cette prise ; le monde applicatif ne plonge jamais la main en dessous.
2. **Tout le reste de la transmission descend mécaniquement de cette racine `M_EXT_`** : chaque étage supérieur (`M_EXT_1_*`, `M_EXT_2_*`) et chaque extension typée (`M_EXT_C_*`, `M_EXT_G_*`, `M_EXT_H_*`, `M_EXT_T_*`, `M_EXT_L_*`) est une **déclinaison de la Transmission Générale `M_EXT_`**. Si l'on déplace en bloc « le Moteur + son premier étage de transmission », l'architecture complète des étages supérieurs suit naturellement sans perdre de pièce.
3. **Démarrage garanti à vide (le « moteur au point mort »)** : si l'on déplace ce bloc hermétique dans un projet neuf où aucun module métier n'est encore branché sur les bus `M_EXT_0_*`, le compilateur de transmission (`m_compilerExtensionsSql`) génère automatiquement pour chaque bus une **vue SQL vide mais exactement typée** (`SELECT NULL::<type> ... WHERE false`). Résultat : tous les étages supérieurs (`M_EXT_1_*`, `M_EXT_2_*`) compilent et répondent proprement zéro ligne, sans jamais planter.

## 2.3 Les quatre principes génériques de la Transmission Générale (réutilisables partout)

Avant de regarder comment RJS Forecast l'utilise, voici les **4 principes universels** qui font de la Transmission Générale `M_EXT_` une technologie réutilisable pour n'importe quel futur moteur :

### 2.3.1 Principe 1 — Une racine unique `M_EXT_` pour toute la chaîne
Tout élément qui relie un moteur au monde extérieur porte le préfixe racine **`M_EXT_`**. Les **chiffres (`M_EXT_0_*`, `M_EXT_1_*`, `M_EXT_2_*`…)** désignent les étages ordonnés côté base de données SQL ; les **lettres (`C`, `G`, `H`, `T`, `L`)** désignent les cinq familles de pièces mécaniques côté code JavaScript. À la seule lecture du nom, n'importe quel humain — ou un simple contrôle automatique — sait immédiatement où la pièce se situe et ce qu'elle a le droit de faire.

### 2.3.2 Principe 2 — Pipeline SQL orienté sans boucle (DAG strict `j < k`)
Côté base de données, la transmission circule **toujours dans un seul sens**, d'un étage inférieur `j` vers un étage strictement supérieur `k` (`j < k`) :
- **Étage 0 (`M_EXT_0_*` — Admission)** : la porte d'entrée où les modules métier déposent leurs faits bruts dans un format neutre convenu d'avance.
- **Étage 1 (`M_EXT_1_*` — Normalisation et projection)** : transforme et unifie ces faits bruts (par exemple fusionner réel et prévisionnel, ou normaliser un référentiel) sans connaître le métier final.
- **Étage 2 (`M_EXT_2_*` — Agrégation et état exploitable)** : assemble des vues directement prêtes à être consommées par les procédures de calcul (soldes d'enveloppes, état de plafonds figés ou vivants, liste consolidée de points à arbitrer).

Cette règle `j < k` rend mathématiquement impossible toute dépendance circulaire en base de données.

### 2.3.3 Principe 3 — Cinq familles de pièces mécaniques côté code (`C`, `G`, `H`, `T`, `L`)
Côté code serveur, toute interaction entre le Moteur et un module métier appartient exactement à l'une de ces **5 familles fermées** :
- **`C` — Contrats (`M_EXT_C_*`)** : décrivent la structure attendue (schéma de tables d'un module, colonnes attendues sur un bus d'admission). Ils ne font pas d'action ; ils posent les règles du jeu.
- **`G` — Gardes (`M_EXT_G_*`)** : disent *« oui »* ou *« non »* avant une écriture pour protéger une règle d'intégrité transverse (ex. refuser de modifier une donnée figée). Ils bloquent proprement avant tout dégât.
- **`H` — Hooks (`M_EXT_H_*`)** : réagissent automatiquement et dans la même transaction lorsqu'un événement survient ailleurs (ex. une tâche passe terminée → déclencher son revenu promis).
- **`T` — Traducteurs (`M_EXT_T_*`)** : enrichissent un objet abstrait du moteur avec le contexte métier du module consommateur avant de le livrer aux écrans.
- **`L` — Leviers (`M_EXT_L_*`)** : offrent des gestes d'écriture atomiques clés en main (muter avec verrou de version, figer un instantané au `COMMIT`, enregistrer un report, clôturer, régler un plafond) pour éviter que chaque module ne réécrive sa propre plomberie transactionnelle.

### 2.3.4 Principe 4 — Zéro piston mort
Un moteur ne doit jamais traîner des pièces débranchées qui alourdissent la maintenance. Le contrôle automatique `controle:moteur` vérifie en permanence que **chaque bus Étage 0 est à la fois alimenté par au moins un module et lu par le moteur**, et que **chaque étage supérieur est réellement consommé**. Si un piston devient inutile, le contrôle oblige à le retirer proprement.

## 2.4 Implémentation concrète de la Transmission Générale dans RJS Forecast

Dans RJS Forecast aujourd'hui, ces quatre principes génériques prennent vie à travers exactement **27 identifiants `M_EXT_` actifs (`0` piston mort**, vérifiés en continu par `controle:moteur`) : **1 bus racine (`M_EXT_sql`, utilisé par 11 branches de 4 modules)**, **12 pistons SQL** répartis sur les étages 0, 1 et 2, et **14 extensions JS** réparties sur les cinq familles `C`, `G`, `H`, `T`, `L` (inventaire exhaustif en **Annexes B et C**).

```mermaid
flowchart LR
  subgraph MODS["Modules métier RJS Forecast (S3 · 11 branches M_EXT_sql)"]
    CR["core (N1)\n(MP_tasks · dueDate)"]
    MB["budget (N2)\n(MQ_operations, MB_recurrences,\nMB_cost_centers, MB_budgets, MP_tasks)"]
    PT["patrimoine (N2)\n(PT_life_goals)"]
    BPM["bpm (N3)\n(Points de clôture)"]
  end

  subgraph E0["Étage 0 · 7 Bus d'admission (Frontière pure)"]
    B_BUD["mouvements · series · elements\nliens_enveloppes · taxonomie"]
    B_EVT["evenements\n(3 branches : core + budget + patrimoine)"]
    B_BPM["points\n(3 branches UNION ALL)"]
  end

  subgraph E1["Étage 1 · 2 Projections + Vue M6"]
    P_FLUX["M_EXT_1_flux\n(Réel + Récurrences sans doublon)"]
    P_TAX["M_EXT_1_taxonomie\n(Postes standard + perso)"]
    V_CAL["M_VIEW_calendrier (M6)\n(Agenda unifié)"]
  end

  subgraph E2["Étage 2 · 3 Agrégations prêtes"]
    A_ENV["M_EXT_2_enveloppes"]
    A_PLA["M_EXT_2_plafonds\n(Live-or-Frozen SQL)"]
    A_PTS["M_EXT_2_points"]
  end

  MB --> B_BUD
  MB --> B_EVT
  CR --> B_EVT
  PT --> B_EVT
  BPM --> B_BPM
  B_BUD --> P_FLUX
  B_BUD --> P_TAX
  B_EVT --> V_CAL
  B_BUD --> A_ENV
  P_FLUX --> A_ENV
  P_TAX --> A_PLA
  B_BPM --> A_PTS
```

Concrètement, voici comment le mouvement s'opère dans RJS Forecast :
- **Côté SQL (`1` racine `M_EXT_sql` + `12` pistons SQL)** : `budget` déverse ses faits dans 5 bus dédiés (`mouvements`, `series`, `elements`, `liens_enveloppes`, `taxonomie`) ainsi que ses opérations dans `evenements` ; `core` (échéances de tâches `MP_tasks`) et `patrimoine` (jalons `PT_life_goals` — *avec une note technique d'audit sur un ancien décalage de noms de colonnes signalé au Tome 0 §11.2*) alimentent également `evenements` qui irrigue directement la vue calendrier `M_VIEW_calendrier` (`M6`) ; enfin `bpm` réunit les 3 sources de points ouverts dans `points` (opérations non réglées/écartées, dépassements ouverts et demandes de tâches non déjà liées à un dépassement). À l'Étage 1, `M_EXT_1_flux` produit une chronologie unifiée sans double comptage et `M_EXT_1_taxonomie` normalise tous les postes. À l'Étage 2, `M_EXT_2_enveloppes` calcule plafonds et consommés d'enveloppes, `M_EXT_2_points` croise les points de clôture avec les décisions de report, et `M_EXT_2_plafonds` bascule nativement entre plafonds vivants (`M_budget_caps`) et plafonds figés (`M_snapshot_items`) selon que le cycle est ouvert ou clos.
- **Côté JS** : **2 contrats** (`schema`, `contratsEtage0`) cadrent l'installation, **3 gardes** protègent le déplacement des tâches financées, le point de départ patrimonial figé et les catégories de charge, **2 hooks** synchronisent le nom des budgets avec les projets et déclenchent le revenu promis quand une tâche passe à `done`, **2 traducteurs** habillent les enveloppes génériques en enveloppes projet enrichies, et **5 leviers** (`muter`, `figer`, `reporter`, `cloturer`, `plafond`) exécutent de façon atomique les écritures majeures du système.

---

# 3. Sections métier et 4 Zones techniques : comment la puissance irrigue l'application

## 3.1 Principes standards d'intégration d'une section au Moteur (le nombre de sections est accessoire)

Le fait que RJS Forecast soit aujourd'hui découpé en **5 sections métier** (`shared/sections.json`) est une **proposition d'organisation propre à cette application** — ce n'est pas une loi universelle du Moteur. Demain, une autre application construite sur le Moteur Général ou le Moteur Orienté Forecast pourra compter 3, 7 ou 12 sections sans rien changer au Moteur.

Ce que la Bible standardise, ce sont **les 5 règles universelles d'intégration** que *n'importe quelle section* doit respecter pour recevoir la puissance du Moteur via la Transmission Générale :

1. **Identité et préfixe SQL exclusifs** : chaque section reçoit un préfixe court unique (ex. `MQ_`, `MP_`, `MB_`) qui marque toutes ses tables et ses caches résultats (`<SEC>_res_*`), garantissant une lisibilité immédiate en base sans jamais toucher au préfixe `M_`.
2. **Souveraineté stricte sur un périmètre de décision** : chaque section possède ses propres faits et reste **la seule autorisée à les écrire** (principe `P2`). Une autre section peut lire un résultat, jamais modifier directement la table d'une voisine.
3. **Branchement déclaratif par la Transmission Générale** : la section déclare son schéma via `M_EXT_C_schema`, verse ses faits utiles dans les bus d'admission `M_EXT_0_*`, protège ses invariants par des gardes `M_EXT_G_*` et délègue ses écritures lourdes aux leviers `M_EXT_L_*`.
4. **Communication inter-sections exclusivement par flux déclarés** : au lieu de liens cachés dans tous les sens, toute dépendance entre deux sections est formalisée comme un flux orienté clair (*qui fournit quoi à qui, et dans quel but*).
5. **Respect permanent de `P1`–`P6` et zéro calcul dupliqué** : la section s'appuie sur `M4` (procédures SQL pré-compilées et formules `@formule`) et `M2` (`M_versions` O(1)) pour que la base reste la seule source de vérité chiffrée.

## 3.2 Illustration concrète dans RJS Forecast : la boucle des 5 sections et des 9 flux

Appliqués au projet de vie personnel dans RJS Forecast, ces cinq principes standards donnent une **boucle fermée de 5 sections souveraines reliées par 9 flux officiels** (`shared/sections.json`, table complète en **Annexes D et E**). Chaque section reçoit sa puissance du Moteur via la Transmission Générale et passe le relais à la suivante selon un mouvement circulaire parfaitement lisible :

```mermaid
flowchart TB
  BUD["3 · MON BUDGET (MB_)\nPrévoir : récurrences, postes,\nplafonds (M9), épargne visée"]
  QUO["1 · MON QUOTIDIEN (MQ_)\nVivre le cycle : règlements réels,\nimpacts du jour (M6)"]
  PRJ["2 · MES PROJETS (MP_)\nRéaliser : projets, tâches,\nenveloppes (M8 + FN_)"]
  CYC["5 · CYCLES (CL_)\nValider & clôturer : checklist,\nreports, bilans figés (M7)"]
  PAT["4 · PATRIMOINE (PT_)\nAccumuler & fixer le cap :\nstock figé, objectifs, projection (M10b)"]

  BUD -->|"1 · Échéances prévues (M_EXT_1_flux)"| QUO
  BUD -->|"2 · Enveloppes & parts (M_EXT_2_enveloppes)"| PRJ
  PRJ -->|"3 · Flux des projets (accountingDate)"| QUO
  QUO -->|"4 · Réel du cycle (M_EXT_0_points)"| CYC
  BUD -->|"5 · Prévisions & plafonds (M_EXT_2_plafonds)"| CYC
  PRJ -->|"6 · Décisions & dépassements (M_EXT_0_points)"| CYC
  CYC -->|"7 · Résultat capitalisé (M_EXT_L_figer)"| PAT
  PAT -->|"8 · Épargne visée"| BUD
  PAT -->|"9 · Financement hors cycle"| PRJ
```

On lit immédiatement la cohérence de toute la chaîne :
1. **Mon budget (`MB_` — *« prévoir »*)** pose le cadre structurel (récurrences, budgets, postes, plafonds délégués à `M9`) : il alimente **Mon quotidien** en échéances attendues (`Flux 1`) via `M_EXT_1_flux` et dote **Mes projets** en enveloppes (`Flux 2`) via `M_EXT_2_enveloppes`.
2. **Mes projets (`MP_` — *« réaliser »*)** pilote les projets noyau et leurs tâches, puis injecte les dépenses et revenus validés des tâches dans **Mon quotidien** à leur date comptable (`Flux 3`).
3. **Mon quotidien (`MQ_` — *« vivre le cycle »*)** enregistre la réalité effective (ce qui a vraiment été payé ou reçu, à quelle date et pour quel montant).
4. En fin de période, **Mon quotidien**, **Mon budget** et **Mes projets** convergent tous trois vers **Cycles (`CL_` — *« valider et clôturer »*)** (`Flux 4, 5 et 6`) : `M_EXT_0_points` et `M_EXT_2_plafonds` permettent à `M7` de vérifier la cohérence, d'exécuter les reports et de figer un bilan immuable dans `M_snapshots`.
5. **Cycles** verse alors le résultat réel signé dans **Patrimoine (`PT_` — *« accumuler et fixer le cap »*)** (`Flux 7`), qui capitalise l'épargne, projette l'avenir via le simulateur `M10b`, et referme la boucle en fixant l'épargne visée de **Mon budget** (`Flux 8`) et en finançant hors cycle les grands **Projets** prélevés directement sur le patrimoine (`Flux 9`).

> **Croisement avec le [Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)** : sur chacune de ces 5 sections peut aussi venir se greffer une **Application Autonome hors-socle** (`AA_<SEC>_*`, comme *Mes projets PRINCE2* sur `/mes-projets`). Ces applications autonomes sont **hors du socle** : elles consomment le socle en entrée comme rampe de démarrage et lui restituent des sorties encadrées sans jamais contraindre ni polluer le Moteur.

## 3.3 Les 4 zones techniques du socle (`M_`, `REG_`, `SY_`, `FN_`)

En plus des sections métier, le socle s'appuie sur **4 zones techniques** clairement délimitées :
- **`M_` (Le Moteur)** : regroupe le Moteur Général (`M1`–`M5`) et le Moteur Orienté Forecast (`M6`–`M10`) dans `current_schema()`. C'est le cœur technique pur.
- **`SY_` (Système — niveau `N0`)** : porte les fondations d'identité communes à tout le site — comptes utilisateurs (`SY_users`), identifiants d'authentification (`SY_credentials`) et reçus d'idempotence (`SY_creation_requests`).
- **`REG_` (Réglages — niveau `N0`)** : constitue le poste de commande transverse — paramètres du site (`REG_parameters`), préférences par profil (`REG_profile_parameters`), journal d'audit (`REG_settings_journal`), instantanés de réglages et droits RBAC (`REG_settings_rights`). Toute modification dans `REG_` se propage globalement via `M4` et SSE (`userId: null`).
- **`FN_` (Financement — middleware transverse `N2`)** : mérite un éclairage stratégique dédié ci-dessous, car son rôle est appelé à évoluer profondément.

## 3.4 Focus stratégique sur la zone `FN_` : d'un middleware de financement vers un futur moteur autonome (financement → facturation)

Aujourd'hui, le financement des projets est déjà proprement scindé en **deux étages complémentaires**, qui expliquent exactement comment `FN_` s'articule avec le Moteur sans le contaminer :
- **Dans le Moteur Orienté Forecast (`M8`, préfixe `M_`)** vivent les structures génériques réutilisables : `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns` et `M_envelope_abandonments`.
- **Dans la zone `FN_` (Middleware `N2 financement`)** vivent la spécialisation métier « tâches et coûts horaires » — la table relationnelle 1-à-1 **`FN_envelope_rules`** (`taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`, liée en `ON DELETE CASCADE` à `M_envelopes`) — ainsi que les **4 procédures et caches de calcul spécialisés** (`FN_res_enveloppes`, `FN_res_ventilations`, `FN_res_abandon`, `FN_res_reglements`).

```mermaid
flowchart LR
  subgraph AUJ["AUJOURD'HUI (Dans le socle RJS Forecast)"]
    M8_1["M8 · Enveloppes génériques\n(M_envelopes*)"] <-->|"M_EXT_2_enveloppes\n& M_EXT_T_enveloppe"| FN_1["Zone FN_ (Middleware N2)\nFN_envelope_rules + PROC_FN_*\n(Financement projets & tâches)"]
  end

  subgraph DEMAIN["DEMAIN (Extraction possible si montée en puissance)"]
    M8_2["Moteur Forecast\n(M1..M10)"] <-->|"Contrat d'interface\n(Transmission M_EXT_ / API)"| FN_EXT["MOTEUR AUTONOME FN_\n(Environnement dédié :\nMoteur de Financement → Moteur de Facturation)"]
  end

  AUJ -.->|"Déclenché si franchissement\ndes 4 seuils d'extraction"| DEMAIN
```

### 3.4.1 Pourquoi `FN_` est déjà un « moteur de financement » en devenir
Contrairement à une simple table métier, `FN_` porte déjà une vraie mécanique comptable autonome : plafonds effectifs, demandes d'accord, workflow croisé demandes ↔ dépassements (`awaiting-life`), valorisation horaire, échéances de facturation (`billingDate`), consolidation des dépassements facturés et plan d'abandon atomique en 8 étapes. Avec le temps, cette mécanique est naturellement appelée à s'enrichir (échéanciers, devis, pièces comptables, TVA, imputations multi-entités…) au point de devenir un véritable **moteur de financement**, puis potentiellement un **moteur de facturation**.

### 3.4.2 Les 4 seuils objectifs pour décider quand extraire `FN_` dans son propre environnement
Tant que `FN_` reste au service direct de Forecast et de ses enveloppes `M8`, sa cohabitation en middleware `N2` offre un énorme avantage : **zéro latence réseau et atomicité PostgreSQL complète** (une dépense de tâche, son contrôle `SAVEPOINT` et sa mise à jour de jauge tiennent dans la même transaction `REPEATABLE READ`). En revanche, **il faudra extraire `FN_` dans son propre environnement indépendant** dès que l'un ou plusieurs des 4 seuils suivants seront franchis :
1. **Autonomie métier forte** : `FN_` commence à porter des concepts lourds totalement étrangers à la prévision personnelle (facturation légale, numérotation fiscale séquentielle, TVA, multi-devises, tiers/clients externes).
2. **Consommateurs multiples indépendants** : plusieurs produits ou services externes distincts de RJS Forecast ont besoin d'appeler `FN_` comme un service de financement/facturation à part entière.
3. **Cycle de vie et de déploiement autonome** : les évolutions réglementaires ou comptables de `FN_` exigent de déployer `FN_` à son propre rythme sans redéployer tout le socle Forecast.
4. **Maturation suffisante des contrats d'interface** : toutes les interactions entre `FN_` et le Moteur passent déjà par des pistons `M_EXT_` clairement typés — ce qui rendra son extraction propre et progressive, sans avoir à réécrire le reste du socle.

---

# 4. Chaîne complète de puissance, localisation d'une règle & Principes d'isolation (`P1`–`P6`)

## 4.1 Le voyage complet de la puissance : du Moteur jusqu'à l'écran

Pour relier ce Tome 5 aux autres tomes de la Bible (notamment le **[Tome 0](./Tome0-DOCUMENTATION-CHUB.md)** qui détaille le goulet `CHUB` et les 85 appels, et le **[Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md)** qui décrit les 8 archétypes de propagation de bout en bout), voici la vue synthétique complète du chemin que parcourt la puissance du Moteur jusqu'à l'utilisateur :

```mermaid
flowchart TB
  MG["1 · MOTEUR GÉNÉRAL (M1..M5)\nStockage PG partitionné, M_versions O(1), OM, @formule, HTTP/SSE"]
  MF["2 · MOTEUR ORIENTÉ FORECAST (M6..M10)\nTemps/Récurrences, Cycles/M_snapshots, Enveloppes, Plafonds, Simulateur M10b"]
  F0["3 · FRONTIÈRE HERMÉTIQUE (Premier étage M_EXT_0_*)\nPrise standard du Moteur · Vues vides typées si moteur nu"]
  TG["4 · TRANSMISSION GÉNÉRALE (M_EXT_1..2 & C/G/H/T/L)\nPipeline DAG SQL j < k + Contrats, Gardes, Hooks, Traducteurs, Leviers"]
  SEC["5 · ZONES TECHNIQUES (SY_, REG_, FN_) & 5 SECTIONS (MQ_, MP_, MB_, PT_, CL_)\nLogique métier N0 → N1 Core → N2 Middlewares → N3 BPM"]
  CHUB["6 · GOULET CHUB (S4 · Tome 0)\n85 demandes uniques · 4 classes de flux (1/2/3/4a..4f) · M_interfaces"]
  UI["7 · COQUILLE /forecast (S5) & INTERFACE ACTIVE (S6)\nMon projet de vie (id=2) ou BPM-Astra (id=1) — 0 logique métier en dur"]

  MG --> MF --> F0 --> TG --> SEC --> CHUB --> UI
```

En résumé, **la puissance monte** du bas vers le haut (PostgreSQL `M_` exécute en 2-RTT avec cache O(1), la Transmission `M_EXT_` achemine les données et les leviers, les sections et `BPM` composent le sens métier, `CHUB` filtre et projette les 4 classes de flux vers l'unique interface active), et **les intentions utilisateur descendent** en sens inverse selon les **8 archétypes finis** détaillés au [Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md).

## 4.2 Comment savoir en 10 secondes dans quelle couche ranger une règle

Face à n'importe quelle règle ou nouvelle idée fonctionnelle (voir aussi le guide complet du [Tome 7](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md)), une suite de questions simples tranche immédiatement son emplacement :
- **Est-ce purement visuel ou propre à un habitacle** (emplacement d'un bouton, fusion de pages en volets, présentation d'une jauge) ? → **`S6` Interface**.
- **Est-ce de la gestion de session navigateur, de confirmation UX, de révision ou d'idempotence côté client** ? → **`S5` Zone Tampon**.
- **Est-ce le routage d'une demande normalisée, la séparation des 4 classes ou le choix de l'interface active** ? → **`S4` `CHUB`**.
- **Est-ce une composition qui croise plusieurs domaines métier** (parcours guidé 5 étapes, santé globale, météo, 36 métriques `bpm.*`, contrôles de clôture) ? → **`N3` Application (`BPM`)**.
- **Est-ce une règle métier propre à un domaine réutilisable** (règle de valorisation horaire `FN_envelope_rules`, règle d'accord unique par tâche, verrou de source de financement) ? → **`N2` Middleware**.
- **Est-ce l'identité partagée d'un projet ou d'une tâche utilisée dans tout le site** ? → **`N1` Noyau (`core`)**.
- **Est-ce un compte utilisateur, un droit RBAC, un paramètre global ou un texte RJSF TM** ? → **`N0` Socle système (`SY_` / `REG_`)**.
- **Est-ce un mécanisme générique de prévision financière ou temporelle** (cycle, instantané, enveloppe abstraite, plafond, simulateur) ? → **Moteur Orienté Forecast (`M6`–`M10`)**.
- **Est-ce un mécanisme technique valable pour n'importe quel logiciel hors finance** (transaction ACID, cache O(1), OM, pré-compilateur `@formule`, HTTP/SSE) ? → **Moteur Général (`M1`–`M5`)**.

## 4.3 Les 6 principes d'isolation (`P1` à `P6`) expliqués concrètement

Pour que cette architecture tienne dans la durée sans jamais se fissurer, le **Moteur Général (`M1` `m_portee`)** impose **6 principes d'isolation vérifiés en direct à chaque exécution** (complétés par les **18 garde-fous automatisés** détaillés au [Tome 6](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md)) :

1. **`P1` — On ne lit que ce qu'on a déclaré** : un module ne peut pas fouiller en douce dans les données d'un voisin ; il déclare explicitement ce qu'il lit (`reads` / `dependsOn`), sinon le Moteur coupe immédiatement (`500 LAYER_VIOLATION`).
2. **`P2` — Seul le propriétaire écrit, et rien n'est détruit physiquement** : un seul module a le droit d'écrire dans ses tables via Object Management (`500 WRITE_OUTSIDE_DOMAIN` / `UNTRACKED_WRITE`). De plus, aucune donnée métier utilisateur n'est effacée physiquement par `DELETE` : elle est annulée ou retirée logiquement (`cancelled` / `removed`) pour préserver toute la traçabilité historique.
3. **`P3` — Les dépendances descendent toujours, sans jamais faire de boucle** : un module de niveau `N3` peut appeler `N2`, `N1` ou `N0`, mais jamais l'inverse — et le Moteur (`M1`–`M10`) n'importe jamais rien du monde applicatif.
4. **`P4` — Zéro mémoire globale partagée entre requêtes** : chaque requête travaille exclusivement sur son propre état isolé (`stateOf(ctx)`), éliminant toute fuite de données entre deux appels simultanés (`500 AMBIENT_STATE`).
5. **`P5` — Étanchéité absolue entre utilisateurs (`user_id`)** : une partition utilisateur ne peut jamais lire ni modifier un seul octet appartenant à un autre utilisateur (`500 WRITE_OUTSIDE_PARTITION` / `404 NOT_FOUND`).
6. **`P6` — Une seule vérité calculée en base de données** : les calculs métier vivent en PostgreSQL (procédures pré-compilées et formules `@formule`) ; il est interdit de recréer un jumeau de calcul en JavaScript (`controle:calculs-js = 0`) ou dans les écrans (`controle:calculs = 0`).

---

# Annexes

## Annexe A — Cartographie des Deux Moteurs (`Moteur Général M1–M5` & `Moteur Orienté Forecast M6–M10`)

| Moteur | Organe | Service générique rendu | Objets SQL `M_` principaux (`S1`) | Services JS `N-1` (`S2`) | Reste hors moteur (`N0`–`N3`) |
| --- | :-: | --- | --- | --- | --- |
| **Moteur Général** | **M1** | Registre, isolation `P1`–`P6`, 37 erreurs, validation, horloge | `M_tables`, `M_colonnes` | `m_registre`, `m_portee`, `m_erreurs`, `m_validation` | Déclarations des modules métier |
| **Moteur Général** | **M2** | Stockage partitionné PG, ACID, CoW, `M_versions` O(1), rechargement | `M_store`, `M_partitions`, `M_versions`, `M_empreintes`, `M_lancements`, `M_resultats` | `m_sgbd`, `m_gestionnaire`, `m_brouillon`, `m_changements` | Schémas métier `<SEC>_*` |
| **Moteur Général** | **M3** | Object Management, idempotence, `M_transitions`, flux 4 classes, cibles | `M_objet_meta`, `M_details`, `M_etats`, `M_transitions`, `M_diagnostics`, `M_VIEW_{orphelins,garanties}` | `m_om`, `m_inspecteur`, `m_flux`, `m_cibles` | 19 listes d'états produit (`shared/produit/etats.mjs`) |
| **Moteur Général** | **M4** | Pré-compilateur `@formule`, auto-génération `PROC_*`, réglages, RBAC | `M_traitements`, `M_procedures`, `M_formules`, `M_reglages`, `M_listes`, `M_lectures` | `m_formules`, `m_reglages/*`, `m_lectures/*` | 36 métriques `bpm.*` et 99 calculs produit |
| **Moteur Général** | **M5** | HTTP, CSRF, SSE/`LISTEN`, auth, RJSF Texte, `CHUB` générique, introspection | `M_interfaces`, `M_journal`, `M_limites` | `m_http`, `m_auth`, `m_chub_bus`, `m_chub`, `m_texte`, `m_applications`, `m_introspection/*` | `CHUB_CATALOGUE` (85), `CHUB_INTERFACES`, textes RJSF TM |
| **Moteur Forecast** | **M6** | Temps civil UTC, récurrences O(1), calendrier unifié | `M_calendar_preferences`, `M_EXT_1_flux`, `M_VIEW_calendrier` | `m_temps`, `m_calendrier/*` | Sources calendrier métier |
| **Moteur Forecast** | **M7** | Cycles ancrés `1..28`, clôture atomique, reports, instantanés Live-or-Frozen | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items` | `m_periodes`, `m_snapshots`, `m_cloture` | `bpm.verrouCycleSuivant`, 6 `closingChecks`, bilans |
| **Moteur Forecast** | **M8** | Enveloppes génériques, demandes, dépassements, retours, abandons | `M_envelopes`, `M_envelope_{requests,overruns,returns,abandonments}` | `m_enveloppes/m_regles` | `FN_envelope_rules`, `PROC_FN_*` |
| **Moteur Forecast** | **M9** | Taxonomie hybride, plafonds Live-or-Frozen, grand livre & tendances | `M_budget_caps`, `M_EXT_1_taxonomie`, `M_EXT_2_plafonds`, `M_FUNC_tendance_glissante` | `m_plafonds` | Postes standard (`userType`), `withCapAlerts` |
| **Moteur Forecast** | **M10** | Hiérarchie parent ← enfants, simulateur `M10b`, signaux & parcours | — | `m_hierarchie`, `m_simulateur`, `m_signaux` | Types d'objectifs, 6 volets `sante`, 15 signaux météo |

## Annexe B — Spécification des 12 pistons SQL (`M_EXT_0/1/2_*`)

| Étage | Piston SQL exact | Producteur (`S3` / `S1`) | Contrat & rôle | Consommateurs (`S1` / `S3`) |
| :-: | --- | --- | --- | --- |
| **0** | `M_EXT_0_mouvements` | `budget` (`MQ_operations`) | Mouvements ponctuels et règlements matérialisés | `M_EXT_1_flux`, `M_FUNC_enveloppe_flux` |
| **0** | `M_EXT_0_series` | `budget` (`MB_recurrences`) | Définitions récurrentes actives | `M_EXT_1_flux` (`M_FUNC_occurrences`) |
| **0** | `M_EXT_0_elements` | `budget` (`MP_tasks`) | Éléments financés (part, heures, statut) | `M_EXT_2_enveloppes`, `PROC_FN_ventilations` |
| **0** | `M_EXT_0_liens_enveloppes` | `budget` (`MB_budgets` ↔ `M_envelopes`) | Lien enveloppe ↔ entité consommatrice et parent | `M_EXT_2_enveloppes`, `M_FUNC_enveloppe_*` |
| **0** | `M_EXT_0_taxonomie` | `budget` (`MB_cost_centers` + std) | Référentiel des postes (`std:*` + `cc_*`) et sens | `M_EXT_1_taxonomie` |
| **0** | `M_EXT_0_evenements` | `core` (`MP_tasks`), `budget` (`MQ_operations`), `patrimoine` (`PT_life_goals`) | Événements et jalons datés vers le calendrier *(3 branches `M_EXT_sql` ; écart colonnes héritées sur `PT_life_goals` signalé au Tome 0 §11.2)* | `M_VIEW_calendrier` |
| **0** | `M_EXT_0_points` | `bpm` (3 branches `UNION ALL`) | Opérations/échéances ouvertes/écartées + overruns + requests (`overrunId IS NULL`) | `M_EXT_2_points` |
| **1** | `M_EXT_1_flux` | Moteur `M6` | Chronologie unifiée réel + projeté sans double comptage | `M_VIEW_calendrier`, `PROC_MB_echeances` |
| **1** | `M_EXT_1_taxonomie` | Moteur `M9` | Taxonomie normalisée des postes par partition | `M_EXT_2_plafonds`, `PROC_MB_postes` |
| **2** | `M_EXT_2_enveloppes` | Moteur `M8` | Plafond effectif, consommé, disponible, dépassements | `PROC_FN_{enveloppes,ventilations,reglements,abandon}` |
| **2** | `M_EXT_2_points` | Moteur `M7` | Points de clôture croisés avec `M_closing_decisions` | `PROC_CL_cloture_points`, `PROC_CL_cloture` |
| **2** | `M_EXT_2_plafonds` | Moteur `M9` | Live-or-Frozen SQL (`M_budget_caps` vs `M_snapshot_items` `'cap'`) | `PROC_MB_postes`, `PROC_MB_postes_totaux`, `withCapAlerts` |

## Annexe C — Inventaire des 14 extensions JS typées (`M_EXT_<C|G|H|T|L>_*`)

| Famille | Identifiant exact | Rôle précis | Geste / appel déclencheur |
| :-: | --- | --- | --- |
| `C` | `M_EXT_C_schema` | Déclaration du schéma SQL de module (tables, index, `CHECK`, FK) | Installation / mise à jour base |
| `C` | `M_EXT_C_contratsEtage0` | Contrats de types SQL des 7 bus `M_EXT_0_*` | Démarrage & `controle:moteur` |
| `G` | `M_EXT_G_DeplacementTacheFinancee` | Bloque changement de `projectId` sur tâche financée | `N1 core` (`PUT /api/core/tasks/:id`) |
| `G` | `M_EXT_G_CategorieChargeValide` | Valide les catégories `MB_charge_categories` | Mutations `N2 budget` *(ignoré par BPM)* |
| `G` | `M_EXT_G_PointDepartFige` | Interdit modification de `openingStock`/`openingDate` déjà posés (`409 FROZEN_FIELD`) | `PATRIMOINE.MODIFIER`, `DEMARRAGE.EXECUTER` |
| `H` | `M_EXT_H_SyncNomBudgetSurProjet` | Synchronise le renommage d'un projet noyau vers son budget | `N1 core` (`PUT /api/core/projects/:id`) |
| `H` | `M_EXT_H_RetourTacheTerminee` | Déclenche `M_envelope_returns` en revenu dès `task.status = 'done'` | `N1 core` (`done`) ou `TACHE.RETOUR.CONFIGURER` |
| `T` | `M_EXT_T_enveloppe` | Projection enrichie d'une enveloppe moteur | Lectures `financement` / `bpm` |
| `T` | `M_EXT_T_enveloppeProjet` | Enveloppe enrichie de `FN_envelope_rules` et des tâches | `PROJETS.{VUE_ENSEMBLE,DETAIL}`, `TACHES.VUE_ENSEMBLE` |
| `L` | `M_EXT_L_muter` | Mutation atomique standardisée OM | 16+ commandes d'édition (`A5`/`A6`/`A7`) |
| `L` | `M_EXT_L_figer` | Persistance atomique `M_snapshots` + `M_snapshot_items` au `COMMIT` | `CLOTURE.FINALISER`, `CLOTURE.DIRECTE` |
| `L` | `M_EXT_L_reporter` | Écriture / annulation d'une décision de report dans `M_closing_decisions` | `CLOTURE.DECIDER` |
| `L` | `M_EXT_L_cloturer` | Exécution des reports glissants (`carried:true`) et passage à `'applied'` | `CLOTURE.FINALISER` |
| `L` | `M_EXT_L_plafond` | Écriture atomique d'état dans `M_budget_caps` (`active`/`pending`/`removed`) | `PLAFONDS.DEFINIR`, `initRecurringCaps` |

## Annexe D — Souveraineté des 5 sections, des 4 zones techniques & convention de préfixes SQL

| Zone | Préfixe | Nature / Strate | Collections / Tables propres | Délégué au Moteur (`M_`) |
| --- | :-: | :-: | --- | --- |
| 1 · Mon quotidien | `MQ_` | Section métier | `MQ_operations` *(+ imports)* | Temps/occurrences `M6`, calendrier `M6`, OM `M3` |
| 2 · Mes projets | `MP_` | Section métier | `MP_core_projects`, `MP_tasks` | Hiérarchie `M10`, enveloppes `M8`, hooks `M_EXT_H_*` |
| 3 · Mon budget | `MB_` | Section métier | `MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories` | Plafonds `M_budget_caps` (`M9`), occurrences (`M6`) |
| 4 · Patrimoine | `PT_` | Section métier | `PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals` | `M_EXT_G_PointDepartFige`, simulateur `M10b` |
| 5 · Cycles | `CL_` | Section métier | `CL_bpm_compositions` | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots*` (`M7`) |
| 6 · Financement | `FN_` | Zone technique `N2` *(futur moteur extractible)* | `FN_envelope_rules`, `FN_res_{enveloppes,ventilations,abandon,reglements}` | Stockage générique `M_envelopes*` (`M8`) |
| 7 · Moteur | `M_` | Zone technique `S1/S2` *(Moteur Général + Forecast)* | `M_interfaces`, `M_envelopes*`, `M_cycle*`, `M_closures`, `M_closing_decisions`, `M_budget_caps`, `M_snapshots*`, `M_versions`, `M_formules`, `M_traitements`, … | — *(est le Moteur)* |
| 8 · Réglages | `REG_` | Zone technique `N0` | `REG_parameters`, `REG_profile_parameters`, `REG_settings_{journal,rights,snapshots}` | Pré-compilateur `M4`, sync `M_interfaces` |
| 9 · Système | `SY_` | Zone technique `N0` | `SY_users`, `SY_credentials`, `SY_creation_requests` | Auth `M5`, idempotence `M3` |
| *(Hors-socle)* 5 AA | `AA_<SEC>_` | Applications autonomes | Stockage isolé par application autonome (ex. 18 tables `AA_MP_*`) | Jonction E/S encadrée ([Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)) |

## Annexe E — Les 9 flux inter-sections officiels (`shared/sections.json`)

| # | De → Vers | Flux officiel | Demandes `CHUB` / Pistons clés |
| :-: | --- | --- | --- |
| 1 | Budget → Quotidien | Échéances prévues | `M_EXT_0_series → M_EXT_1_flux` · `RECURRENCE.{REGLER,ECARTER,RETABLIR}` |
| 2 | Budget → Projets | Enveloppes | `M_EXT_T_enveloppeProjet` · `PROJET.ENVELOPPE.ALLOUER`, `TACHE.PART.*`, `DEPASSEMENT.*` |
| 3 | Projets → Quotidien | Flux des projets | `VIEW_MP_imputations` · `MOUVEMENTS.{REGISTRE,FLUX_PROJETS}`, `ENTREE.CREER` |
| 4 | Quotidien → Cycles | Réel du cycle | `M_EXT_0_mouvements`, `M_EXT_0_points` · `CLOTURE.PARCOURS.LIRE` |
| 5 | Budget → Cycles | Prévisions et plafonds | `M_EXT_2_plafonds` + `M_EXT_L_figer` (`kind='cap'`) · `BILANS.DETAIL.LIRE` |
| 6 | Projets → Cycles | Décisions de financement | `M_EXT_0_points` (branches 2 & 3) · `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER` |
| 7 | Cycles → Patrimoine | Résultat capitalisé | `CLOTURE.FINALISER` → `PT_capitalizations` |
| 8 | Patrimoine → Budget | Épargne visée | `VISION.MODIFIER`, `PILOTAGE.DIRECTIVES.LIRE`, `OBJECTIFS.PROVISIONS.LIRE` |
| 9 | Patrimoine → Projets | Financement hors cycle | `PROJETS.CREER` (`fundingSource:'patrimoine'`), `projets.prelevementsPatrimoine` |
