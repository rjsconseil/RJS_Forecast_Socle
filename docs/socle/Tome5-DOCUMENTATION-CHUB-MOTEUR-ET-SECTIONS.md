# Bible `CHUB` — Tome 5 : Les Deux Moteurs (`M_`), la Transmission Générale (`M_EXT_`) & l'Intégration des Sections

> **Statut** : Pivot central de la Bible Forecast (Série B · Tome 5/9) — Complément du socle [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) et de la spécification technique [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md).
> **Strates couvertes** : **`S1` Cœur SQL `M_` · `S2` m_shell `N-1` · Transmission Générale `M_EXT_` · `S3` Modules `N0`–`N3` · Zones techniques & Sections métier**.
> **Convention de vocabulaire officielle de ce tome** :
> - **« Le Moteur »** a deux couches : la partie de la base de données préfixée `M_`, tous niveaux compris, et le m_shell qui l'entoure. Il comprend aussi son **programme** : les six tables `REG_` et `SY_` qui enregistrent le comportement qu'il doit avoir ([configuration du moteur](./MOTEUR-M-EXT.md#7-configuration-du-moteur--ce-quil-lit-pour-savoir-comment-se-comporter)).
> - **« Moteur Général »** désigne la fondation du Moteur, adaptable à toute application : la partie en base des organes `M1` à `M5`.
> - **« Moteur Forecast »** désigne la partie du Moteur faite pour la prévision : la partie en base des organes `M6` à `M9`. `M10` n'a rien en base.
> - **« m_shell »** désigne toute la couche JavaScript du Moteur, la plus englobante. Ce sont les câbles qui permettent de l'actionner.
> - **« Organe » (`M1` à `M10`)** est un classement par fonction, qui couvre la base et le code. Définitions complètes : [vocabulaire du moteur](./MOTEUR-M-EXT.md#vocabulaire--le-moteur-ses-deux-parties-et-le-m_shell).
> - **« Transmission Générale (`M_EXT_`) »** désigne la technologie transverse et neutre qui relie le Moteur aux étages supérieurs et aux sections métier.

## Suivi des versions du Tome 5

| Version | Date | Nature de l'évolution |
| :-: | :-: | --- |
| **1.0** | 2026-12-21 | Création initiale du tome dans la Bible `1 + 9` (frontière `M_` vs métier, organes `M1`–`M10`, pistons `M_EXT_`, 5 sections et 9 flux). |
| **1.1** | 2026-12-21 | Refonte éditoriale : corps intégralement rédigé en sections/sous-sections, déplacement de toutes les matrices techniques en Annexes, préfixage `Tome5-`. |
| **2.0** | 2026-12-22 | **Refonte conceptuelle et didactique majeure** : séparation explicite en **Deux Moteurs** (*Moteur Général* `M1`–`M5` + *Moteur Orienté Forecast* `M6`–`M10`), définition de la **Transmission Générale (`M_EXT_`)** comme technologie autonome à frontière hermétique, distinction entre principes génériques et implémentation Forecast, standardisation des principes d'intégration des sections (nombre accessoire), éclairage stratégique sur les **4 zones techniques** et la trajectoire d'extraction de **`FN_`** (financement → futur moteur de facturation), ajout de **7 schémas didactiques**. |
| **2.1** | 2026-12-22 | **Ajout de 3 nouveaux chapitres autonomes et approfondis (sans modification des chapitres 1 à 4)** : **Chapitre 5** (*Les Sections métier* — origine historique `BPM-Astra`, symétrie de nommage `MQ_`/`MP_`/`MB_`/`PT_`/`CL_` de l'écran aux tables et aux procédures SQL, anatomie complète de chaque section), **Chapitre 6** (*Les 4 Zones techniques* — typologie radicalement différenciée de `M_`, `SY_`, `REG_`, `FN_`, 6 critères communs d'éligibilité, arbre de décision et processus d'homologation en 7 étapes pour créer une nouvelle zone technique), **Chapitre 7** (*Le Module Moteur de Financement `FN_`* — anatomie complète de bout en bout : modèle relationnel `M8` + `FN_`, naissance et régime des enveloppes, parts & modes de coût, workflow croisé demandes ↔ `awaiting-life` ↔ dépassements ↔ facturation, retours automatiques `M_EXT_H_RetourTacheTerminee`, protocole d'abandon `FUNC_FN_abandon`, 4 procédures `PROC_FN_*` et trajectoire vers un moteur autonome de facturation) + **14 nouveaux schémas Mermaid** (21 au total) et **Annexes F & G**. |
| **2.2** | 2026-12-22 | **Alignement complet Tome 10 (Lots 1–5)** : numérotation `m_manifeste_moteur.mjs` alignée sur `M1`–`M5` du Moteur Général ; zone technique `SY_` marquée explicitement `technique: true` dans `shared/sections.json` ; unification `PT_life_goals` (`M_EXT_0_evenements` + `FUNC_PT_objectifs`) ; bus CHUB moteur (`m_chub_bus.mjs` + `m_http.mjs` à 3 transports et fermeture des routes HTTP directes lorsque `chubCatalogue` est monté, en préservant l'autonomie du moteur générique `M1`–`M5` seul) ; suite automatisée d'équivalence bit-à-bit de `planRelecture` (`api/test/plan-relecture-equivalence.test.mjs`) sur les 5 scénarios (§19.4). |
| **2.3** | 2026-12-25 | **Vocabulaire fixé par Roosevelt** : « le Moteur » a deux couches, la partie de la base préfixée `M_` et le « m_shell », sa couche JavaScript ; « Moteur Orienté Forecast » devient « Moteur Forecast ». Aucun code ne change. |
| **2.4** | 2026-12-26 | **Lot 4 — Banc d'épreuve autonome complet sur base vierge (Chapitre 8)** : extraction boîte noire hors dépôt des 3 dossiers moteur (`109` fichiers), installation fraîche sur PostgreSQL 17.12 isolé en deux montages (**Moteur Général `M1`–`M5`** + 6 tables `REG_*`/`SY_*` + `m_shell`/`CHUB`/`M_app_*` puis **Moteur Complet `M1`–`M10`** avec 6/6 organes SQL et 12/12 pistons `M_EXT_`), banc de charge/LRU/concurrence (**11/11 batteries PASS, 0 échec**), observations terrain et notation de robustesse (**9,5 / 10**). |
| **2.5** | 2026-12-26 | **Clôture des 3 axes d'autonomie `M_` (§8.4–§8.5)** : découplage intégral de `base-de-donnees/moteur/m_recharger.mjs` via `base-de-donnees/moteur/m_introspection.mjs` (`110/111` fichiers autonomes, verrouillé en CI), options déclaratives complètes dans `m_installerAutonome` (`etats`, `transitions`, `diagnostics`, `listes`, `reglages`, `interfaces`, `applications`, `groupesApplications`, `recharger`, `restaurerCode`, `verifierTransitionsSql`), désinstallateur symétrique `m_desinstallerAutonome` (`base-de-donnees/moteur/m_desinstaller.mjs`, 2 temps, anti-`CASCADE` `SQLSTATE 2BP01`) et trigger SQL optionnel sur `M_transitions` (`M_PROC_attacher_triggers_transitions` / `M_PROC_detacher_triggers_transitions`). Note d'autonomie portée à **9,8 / 10**. |
| **2.6** | 2026-12-26 | **Lot 2 — Exploitation `M_`, parité jauges SQL, garde `M_transitions` actif & alignement PostgreSQL 17** : alignement complet des 4 jobs CI sur `postgres:17` ; ajout de la procédure `M_PROC_archiver_journal(retention_jours, dry_run, INOUT supprimees)` dans `m_noyau.sql`, du réglage `moteur.journalRetentionJours` (défaut `0` = tout garder, ou `≥ 7` jours) et de son branchement dans `scripts/exploitation/nuit.mjs` ; parité des seuils de jauge SQL `seuil.jauges` via `M_FUNC_reglage` dans `19-budget-partage.sql` et `20-famille.sql` ; activation permanente des 16 triggers `M_TRIG_transition_*` sur Forecast (`M_PROC_attacher_triggers_transitions` qualifié sans régression, +0,02 ms médian) ; purge des commentaires résiduels `PARAM_*` / `outils`. Note portée à **9,9 / 10**. |

---

## Sommaire du Tome 5

- [1. Genèse et anatomie des Deux Moteurs : du tout applicatif au socle réutilisable](#1-genèse-et-anatomie-des-deux-moteurs--du-tout-applicatif-au-socle-réutilisable)
- [2. La Transmission Générale (`M_EXT_`) : une technologie autonome et neutre](#2-la-transmission-générale-m_ext_--une-technologie-autonome-et-neutre)
- [3. Sections métier et 4 Zones techniques : comment la puissance irrigue l'application](#3-sections-métier-et-4-zones-techniques--comment-la-puissance-irrigue-lapplication)
- [4. Chaîne complète de puissance, localisation d'une règle & Principes d'isolation (`P1`–`P6`)](#4-chaîne-complète-de-puissance-localisation-dune-règle--principes-disolation-p1p6)
- [5. Les Sections métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`) : genèse Astra, symétrie de nommage et anatomie complète](#5-les-sections-métier-mq_-mp_-mb_-pt_-cl_--genèse-astra-symétrie-de-nommage-et-anatomie-complète)
- [6. Les 4 Zones techniques (`M_`, `SY_`, `REG_`, `FN_`) : typologie, critères d'éligibilité et création d'une nouvelle zone](#6-les-4-zones-techniques-m_-sy_-reg_-fn_--typologie-critères-déligibilité-et-création-dune-nouvelle-zone)
- [7. Le Module Moteur de Financement (`FN_`) : anatomie complète de bout en bout](#7-le-module-moteur-de-financement-fn_--anatomie-complète-de-bout-en-bout)
- [8. Extraction boîte noire, installation sur base vierge et banc d'épreuve autonome du Moteur du site (`M_` + `m_shell`)](#8-extraction-boîte-noire-installation-sur-base-vierge-et-banc-dépreuve-autonome-du-moteur-du-site-m_--m_shell)
- [Annexes](#annexes)

---

# 1. Genèse et anatomie des Deux Moteurs : du tout applicatif au socle réutilisable

## 1.1 Comment le Moteur est né — et ce qui qualifie une pièce moteur

RJS Forecast n'a pas été bâti en partant d'un moteur abstrait conçu sur papier. La démarche a suivi le chemin inverse, beaucoup plus pragmatique et robuste : **nous avons d'abord construit une application réelle qui fonctionne**, puis nous avons analysé tout ce qui tournait sous le capot pour **extraire, nettoyer et rassembler en une seule pièce autonome** tous les mécanismes fondamentaux que nous avons nommés **le Moteur**.

Pour éviter que ce Moteur ne redevienne un fourre-tout au fil des évolutions, une pièce (table SQL, fonction, procédure, fichier ou service) n'est qualifiée pour appartenir au Moteur que si elle obéit simultanément à **trois règles de qualification** :

1. **Règle de marquage absolu (`M_` / `m_`)** : tout ce qui appartient au Moteur porte le préfixe `M_` dans la base (qui surpasse même les préfixes de sorte `FUNC_`, `PROC_`, `VIEW_`, `TRIG_`) et `m_` en JavaScript. Dans PostgreSQL, tous les objets cohabitent dans le schéma courant unique (`current_schema()`) : un simple tri alphabétique regroupe immédiatement 100 % du Moteur en un seul bloc visuel. Réciproquement, il est formellement interdit à tout objet produit ou métier de commencer par `M_` ou `m_`.
2. **Règle d'indépendance descendante totale** : le Moteur ne sait jamais quelle application ni quelle interface tourne au-dessus de lui. Il n'importe aucun module métier (`api/src/modules/`), aucun fichier produit (`api/src/produit/`), aucune table métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `FN_`) et aucun nom d'interface (`bpm-astra`, `mon-projet-de-vie`).
3. **Règle d'extractibilité prouvée en boîte noire** : le Moteur n'est pas « théoriquement » isolé — il est **physiquement extractible**. Les tests automatisés copient les trois seuls dossiers moteur (`base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`) hors du dépôt, sans aucun fichier produit, et prouvent qu'ils démarrent et font tourner une application tierce autonome (`M_ENGINE_VERSION = '3.0.0'`).

## 1.2 La coupure fondamentale : Deux Moteurs complémentaires

En classant les **10 organes** du Moteur en deux familles de cinq, une évidence architecturale saute aux yeux : **le Moteur n'est pas monolithique : il a deux parties empilées**, que ce tome appelle les Deux Moteurs et qui servent deux ambitions stratégiques distinctes :

- En bas, le **Moteur Général (`M1` à `M5`)** rassemble tout ce dont **n'importe quelle application moderne** a besoin (calculs, formules et réglages, versions des données, états permis, journal). Le JavaScript y ajoute la gestion des objets, le serveur HTTP, le temps réel et les textes. Il ne connaît rien à la finance ni au forecast : tu peux reprendre **100 % de ce travail** demain pour construire un logiciel qui n'a strictement rien à voir avec RJS Forecast (gestion médicale, logistique, CRM, plateforme collaborative…).
- Juste au-dessus, posé sur le Moteur Général, le **Moteur Forecast (`M6` à `M9`)** apporte les briques génériques de la **prévision temporelle et financière** (temps civil et récurrences, cycles et clôtures figées, enveloppes de financement génériques, taxonomie et plafonds). L'organe `M10` (hiérarchie, simulateur de trajectoire, signaux) les complète en JavaScript seulement. Il ne connaît pas encore l'application spécifique « Mon projet de vie » : il est suffisamment large pour soutenir **plusieurs produits Forecast différents**, chacun avec sa propre vision métier et ses propres écrans.

```mermaid
flowchart TB
  subgraph APP["COUCHE APPLICATIVE (Au-dessus du Moteur)"]
    PROD["Applications et Sections métier\n(RJS Forecast / BPM, autres produits Forecast,\nou tout autre projet métier sans lien avec la finance)"]
  end

  subgraph TRANS["TRANSMISSION GÉNÉRALE (M_EXT_ — Transverse et neutre)"]
    TG["Interface hermétique (Étage 0) + Pipeline DAG (Étages 1..2) + 5 familles JS (C, G, H, T, L)"]
  end

  subgraph MOTEUR["LE MOTEUR"]
    SHELL["m_shell · la couche JavaScript, les câbles du Moteur\nVers les modules : erreurs, validation, écriture des objets, textes, M10\nVers la base : installation, accès PostgreSQL, isolation, HTTP, bus CHUB"]
    MF["MOTEUR FORECAST\nM6 Temps · M7 Cycles et instantanés\nM8 Enveloppes · M9 Plafonds"]
    MG["MOTEUR GÉNÉRAL (M1 à M5)\nCalculs @formule, réglages, versions O(1), états, journal"]
    SHELL --> MF
    SHELL --> MG
    MF --> MG
  end

  PROD <--> TRANS
  PROD <--> SHELL
  TRANS <--> MOTEUR
```

> **Convention de lecture** : **« le Moteur »** réunit la partie de la base préfixée `M_` et le m_shell. Les paragraphes 1.3 et 1.4 décrivent chaque **organe en entier**, base et code réunis, car c'est ainsi qu'on comprend son rôle. L'[Annexe A](#annexes) sépare, organe par organe, la base et le m_shell.

## 1.3 Le Moteur Général (`M1` à `M5`) : le socle universel pour tout projet

Le **Moteur Général**, avec son m_shell, est le châssis industriel qui rend une application rapide, sûre, gouvernable et impossible à corrompre, **quel que soit son domaine métier**. Chaque organe y joue un rôle simple et irremplaçable :

### 1.3.1 `M1` — Le chef d'orchestre et le garde-frontière (Noyau, Registre & Isolation)
Avant qu'une application ne s'exécute, `M1` enregistre tous ses modules dans l'ordre strict des niveaux (`N0 → N3`), vérifie qu'aucun module ne dépend d'un niveau supérieur et met en place la **portée d'isolation (`m_portee`)** qui interdit en direct toute lecture non déclarée ou toute écriture hors domaine. Il centralise aussi l'horloge système, les validations élémentaires et le catalogue normalisé des **41 codes d'erreur (`DomainError`)**.

### 1.3.2 `M2` — La salle des machines PostgreSQL (Stockage partitionné & Performance O(1))
`M2` transforme PostgreSQL en moteur multi-utilisateur ultra-rapide. Il cloisonne chaque profil par `user_id`, exécute chaque transaction en isolation `REPEATABLE READ`, prépare les mutations sur un brouillon isolé avant validation, et maintient le **compteur de versions O(1) (`M_versions`)** : chaque table porte un déclencheur qui incrémente un simple entier dès qu'elle bouge, ce qui permet de savoir en une fraction de milliseconde si un calcul déjà en cache est encore frais sans jamais rescanner les données. Il porte aussi l'installation automatique et le **rechargement sans perte** des bases vivantes lors des mises à jour.

### 1.3.3 `M3` — Le garant d'intégrité des écritures (Object Management & Flux)
`M3` interdit toute modification sauvage des données. Chaque création ou modification passe par une **commande contrôlée** : une création exige une clé d'idempotence (`requestKey`) pour qu'un double-clic ou une coupure réseau ne crée jamais de doublon ; une modification exige le numéro de version connu (`expectedRevision`) pour qu'un onglet n'écrase jamais silencieusement le travail d'un autre. `M3` vérifie aussi que chaque objet suit uniquement les **transitions d'état autorisées** (`M_etats`, `M_transitions`), contrôle en permanence l'absence d'orphelins (`M_VIEW_orphelins`, `M_VIEW_garanties`), et fournit la grammaire universelle des **4 classes de flux** (`m_flux`) et des **cibles neutres** (`m_cibles`) qui séparent ce que l'utilisateur voit de la plomberie technique.

### 1.3.4 `M4` — L'usine de calculs pré-compilés et de réglages
`M4` évite le piège classique des applications où les formules sont codées en dur un peu partout. Il pré-compile les formules métier (`@formule`) directement en fonctions PostgreSQL ultra-rapides (`STABLE`, plans génériques en cache), génère automatiquement les procédures et tables de cache résultat (`M_PROC_declarer_procedure`) et relie dynamiquement les dépendances entre tables (`M_procedures`). C'est aussi lui qui gouverne les paramètres du site, les listes administrables et les **droits RBAC** (qui peut voir ou régler quelle famille).

### 1.3.5 `M5` — La façade extérieure sécurisée (HTTP, Temps réel, `CHUB` générique & Textes)
`M5` assure tout le dialogue avec le monde extérieur : sécurité HTTP (CSRF, hôtes autorisés, limitation de requêtes `M_limites`), sessions authentifiées, diffusion temps réel **SSE** relayée entre serveurs par PostgreSQL `LISTEN/NOTIFY`, moteur pur de gestion de textes à trous (sans texte codé en dur), chargeur générique d'applications autonomes, table statique **`M_interfaces`** et bus générique **`m_chub_bus`**, ainsi que l'outillage d'introspection dédié aux applications Angular.

## 1.4 Le Moteur Forecast (`M6` à `M9`) et l'organe `M10` : la mécanique de prévision financière

Posé sur le Moteur Général, le **Moteur Forecast** assemble, avec `M10`, cinq organes dédiés à la maîtrise du temps, de l'argent engagé et des trajectoires. Aucun de ces cinq organes ne connaît l'interface « Mon projet de vie » : ils offrent des primitives universelles que n'importe quel produit Forecast (budget personnel, trésorerie d'entreprise, gestion associative, suivi de chantiers…) peut activer.

### 1.4.1 `M6` — Le temps civil et les répétitions (Récurrences O(1) & Calendrier)
`M6` manipule le temps calendaire de manière exacte (UTC, fins de mois de 28/29/30/31 jours), déplie en O(1) n'importe quelle série récurrente (`M_FUNC_occurrences`), fusionne flux passés et échéances futures sans jamais compter deux fois une échéance déjà réglée (`M_EXT_1_flux`), et projette l'ensemble dans une vue calendrier paramétrable (`M_VIEW_calendrier`, `M_calendar_preferences`).

### 1.4.2 `M7` — Les cycles bornés et la mémoire figée (Clôtures & Live-or-Frozen)
`M7` découpe le temps en périodes ancrées (`M_cycle_links`, `M_cycles`), rassemble tous les points en suspens avant fermeture (`M_EXT_2_points`), enregistre les reports vers les périodes futures (`M_closing_decisions`), puis scelle définitivement une période close (`M_closures`). Sa pièce maîtresse est le mécanisme **Live-or-Frozen** : au moment de clôturer, `M7` fige une photographie complète dans `M_snapshots` et `M_snapshot_items`. Conséquence capitale : **une période ouverte se calcule en direct ; une période close relit sa photographie figée** — ainsi, modifier une règle ou un plafond aujourd'hui ne réécrit jamais l'histoire passée.

### 1.4.3 `M8` — Les enveloppes de moyens génériques
`M8` fournit une mécanique générique complète d'allocation de moyens (`M_envelopes`) : demandes de financement (`M_envelope_requests`), autorisations et facturations de dépassement (`M_envelope_overruns`), retours programmés (`M_envelope_returns`) et abandons tracés (`M_envelope_abandonments`). À ce niveau moteur, une enveloppe est purement abstraite : elle ne sait pas s'il s'agit d'un projet personnel, d'une ligne de crédit ou d'un chantier — ce sont les couches supérieures qui lui donnent son sens métier.

### 1.4.4 `M9` — La taxonomie hybride et les plafonds non bloquants
`M9` permet de combiner des catégories standard fournies par le produit et des catégories créées par l'utilisateur (`M_EXT_1_taxonomie`), d'y attacher des plafonds à trois états (`active`, `pending`, `removed` dans `M_budget_caps`) qui passent automatiquement en mode Live-or-Frozen sur les cycles clos (`M_EXT_2_plafonds`), et d'évaluer des tendances glissantes (`M_FUNC_tendance_glissante`) et des jauges de grand livre.

### 1.4.5 `M10` — Hiérarchies, simulateur de trajectoire et signaux
`M10` n'a aucun objet en base : il vit entièrement dans le m_shell. Il regroupe trois briques d'intelligence transverse : la gestion d'arbres parent ← enfants (`m_hierarchie`), le **simulateur pluriannuel composé (`M10b`, `m_simulateur`)** capable de projeter un stock sur plusieurs décennies en tenant compte d'inflation, de rendement, d'objectifs qui consomment le capital, d'objectifs qui réservent du capital (avec vérification arrière LIFO) et — lorsque `patrimoine.actifsActifs` est activé — de la valorisation signée des actifs (`m_valeurActifDate`, symétrique de `M_FUNC_valeur_actif` en SQL) pour exposer liquidités et patrimoine total, ainsi que le moteur générique d'évaluation de signaux et de parcours (`m_signaux`).

## 1.5 Deux scénarios concrets de réutilisation boîte noire

Cette séparation en Deux Moteurs ouvre immédiatement deux niveaux de réutilisation industrielle sans rien réécrire :

```mermaid
flowchart LR
  subgraph S_A["Scénario A · Projet hors finance (CRM, santé, logistique)"]
    MG_A["Moteur Général\net son code (M1 à M5)"] --> TG_A["Transmission Générale\n(M_EXT_ · principes génériques)"] --> APP_A["Nouvelle application\n100 % hors Forecast"]
  end

  subgraph S_B["Scénario B · Autre produit Forecast (Pro, Association, Immobilier)"]
    M_B["Moteur complet\net son code (M1 à M10)"] --> TG_B["Transmission Générale\n(M_EXT_ + pistons Forecast)"] --> APP_B["Nouveau produit Forecast\navec sa propre vision et ses écrans"]
  end
```

- **Scénario A (extraire le Moteur Général et son JavaScript, `M1`–`M5`)** : tu emportes tout le socle technique (PostgreSQL partitionné, cache O(1), OM, formules `@formule`, HTTP/SSE/RBAC/RJSF Texte/CHUB) et tu construis par-dessus un autre moteur métier avec la même Transmission Générale `M_EXT_`.
- **Scénario B (extraire tout le Moteur et son JavaScript, `M1`–`M10`)** : tu emportes en plus toute la mécanique temporelle et financière (cycles, clôtures figées, enveloppes, plafonds, simulateur `M10b`) pour lancer un nouveau produit Forecast en quelques briques métier seulement.

---

# 2. La Transmission Générale (`M_EXT_`) : une technologie autonome et neutre

## 2.1 Pourquoi la Transmission Générale est une technologie à part entière

Un moteur isolé, si puissant soit-il, ne sert à rien s'il ne peut pas transmettre son couple aux roues. Mais à l'inverse, si l'on soude directement les roues au vilebrequin, on détruit le moteur au premier virage et on ne peut plus le sortir du capot.

C'est exactement la raison d'être de la **Transmission Générale (`M_EXT_`)**. Elle n'appartient ni à une section métier, ni à l'application `BPM`, ni même exclusivement au Moteur Forecast : c'est une **technologie d'interface et d'assemblage neutre**, conçue pour raccorder **n'importe quel moteur** (`M1`–`M5` seul, `M1`–`M10`, ou demain un tout autre moteur construit sur le Moteur Général) aux modules et sections qui consomment sa puissance.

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
    MOT["LE MOTEUR (Moteur Général + Moteur Forecast + m_shell)"]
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
- **Côté SQL (`1` racine `M_EXT_sql` + `12` pistons SQL)** : `budget` déverse ses faits dans 5 bus dédiés (`mouvements`, `series`, `elements`, `liens`, `taxonomie`) ainsi que ses opérations dans `evenements` ; `core` (échéances de tâches `MP_tasks`) et `patrimoine` (jalons `PT_life_goals`, unifiés en Lot 2) alimentent également `evenements` qui irrigue directement la vue calendrier `M_VIEW_calendrier` (`M6`) ; enfin `bpm` réunit les 3 sources de points ouverts dans `points` (opérations non réglées/écartées, dépassements ouverts et demandes de tâches non déjà liées à un dépassement). À l'Étage 1, `M_EXT_1_flux` produit une chronologie unifiée sans double comptage et `M_EXT_1_taxonomie` normalise tous les postes. À l'Étage 2, `M_EXT_2_enveloppes` calcule plafonds et consommés d'enveloppes, `M_EXT_2_points` croise les points de clôture avec les décisions de report, et `M_EXT_2_plafonds` bascule nativement entre plafonds vivants (`M_budget_caps`) et plafonds figés (`M_snapshot_items`) selon que le cycle est ouvert ou clos.
- **Côté JS** : **2 contrats** (`schema`, `M_EXT_C_contratsEtage0`) cadrent l'installation, **3 gardes** protègent le déplacement des tâches financées, le point de départ patrimonial figé et les catégories de charge, **2 hooks** synchronisent le nom des budgets avec les projets et déclenchent le revenu promis quand une tâche passe à `done`, **2 traducteurs** habillent les enveloppes génériques en enveloppes projet enrichies, et **5 leviers** (`muter`, `figer`, `reporter`, `cloturer`, `plafond`) exécutent de façon atomique les écritures majeures du système.

---

# 3. Sections métier et 4 Zones techniques : comment la puissance irrigue l'application

## 3.1 Principes standards d'intégration d'une section au Moteur (le nombre de sections est accessoire)

Le fait que RJS Forecast soit aujourd'hui découpé en **5 sections métier** (`shared/sections.json`) est une **proposition d'organisation propre à cette application** — ce n'est pas une loi universelle du Moteur. Demain, une autre application construite sur le Moteur Général ou le Moteur Forecast pourra compter 3, 7 ou 12 sections sans rien changer au Moteur.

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
- **`M_` (Le Moteur)** : regroupe le Moteur Général (`M1`–`M5`) et le Moteur Forecast (`M6`–`M9`) dans `current_schema()`. C'est le cœur technique pur.
- **`SY_` (Système — niveau `N0`)** : porte les fondations d'identité communes à tout le site — comptes utilisateurs (`SY_users`), identifiants d'authentification (`SY_credentials`) et reçus d'idempotence (`SY_creation_requests`).
- **`REG_` (Réglages — niveau `N0`)** : constitue le poste de commande transverse — paramètres du site (`REG_parameters`), préférences par profil (`REG_profile_parameters`), journal d'audit (`REG_settings_journal`), instantanés de réglages et droits RBAC (`REG_settings_rights`). Toute modification dans `REG_` se propage globalement via `M4` et SSE (`userId: null`).
- **`FN_` (Financement — middleware transverse `N2`)** : mérite un éclairage stratégique dédié ci-dessous, car son rôle est appelé à évoluer profondément.

## 3.4 Focus stratégique sur la zone `FN_` et le Moteur Autonome de Financement `F_` (livré en Option 3A)

Aujourd'hui, le financement des projets s'articule en **deux étages complémentaires** sur la Jambe 1, désormais doublés d'un **Moteur Autonome de Financement `F_` livré et exploité sur son propre processus** :
- **Dans le Moteur Forecast (`M8`, préfixe `M_`)** vivent les structures génériques réutilisables : `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns` et `M_envelope_abandonments`.
- **Dans la zone `FN_` (Middleware `N2 financement`, Jambe 1)** vivent la spécialisation métier « tâches et coûts horaires » — la table relationnelle 1-à-1 **`FN_envelope_rules`** (`taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`, liée en `ON DELETE CASCADE` à `M_envelopes`) — ainsi que les **5 procédures de la zone** et caches de calcul spécialisés (`FN_res_enveloppes`, `FN_res_ventilations`, `FN_res_abandon`, `FN_res_reglements`, `FN_res_sources`).
- **Dans le Moteur Autonome de Financement `F_` (`[En place]` · Option 3A `:3440`, [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md))** : l'extraction autonome est **livrée** dans `f_moteur/` (67 fichiers, 9 organes `F1`–`F9`, schéma PostgreSQL dédié `"Financement"` à 31 tables, processus HTTP autonome sur `:3440` détaché de la Jambe 2 derrière le dispatcheur Bi-CHUB `:3400`), tandis que la façade `N2` `FN_` sur la Jambe 1 conserve l'atomicité `REPEATABLE READ` en transaction unique avec `BPM`.

```mermaid
flowchart LR
  subgraph J1["JAMBE 1 (Atomicité transactionnelle BPM)"]
    M8_1["M8 · Enveloppes génériques\n(M_envelopes*)"] <-->|"M_EXT_2_enveloppes\n& M_EXT_T_enveloppe"| FN_1["Zone FN_ (Middleware N2)\nFN_envelope_rules + 5 PROC_FN_*\n(Financement projets & tâches)"]
  end

  subgraph AUTO["LIVRÉ · OPTION 3A (:3440 · Tome 11)"]
    M8_2["Dispatcheur Bi-CHUB (:3400)\n& Contrat F_EXT_"] <-->|"Processus autonome :3440\nSchéma Financement (31 tables)"| FN_EXT["MOTEUR AUTONOME F_\n(f_moteur/ · 9 organes F1–F9 :\nFinancement → Facturation)"]
  end

  J1 -.->|"Coexistence V2.0 Bi-CHUB"| AUTO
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

Pour relier ce Tome 5 aux autres tomes de la Bible (notamment le **[Tome 0](./Tome0-DOCUMENTATION-CHUB.md)** qui détaille le goulet `CHUB` et les 94 appels du cœur `BPM`, et le **[Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md)** qui décrit les 8 archétypes de propagation de bout en bout), voici la vue synthétique complète du chemin que parcourt la puissance du Moteur jusqu'à l'utilisateur :

```mermaid
flowchart TB
  MG["1 · MOTEUR GÉNÉRAL (M1..M5)\nStockage PG partitionné, M_versions O(1), OM, @formule, HTTP/SSE"]
  MF["2 · MOTEUR FORECAST (M6..M10)\nTemps/Récurrences, Cycles/M_snapshots, Enveloppes, Plafonds, Simulateur M10b"]
  F0["3 · FRONTIÈRE HERMÉTIQUE (Premier étage M_EXT_0_*)\nPrise standard du Moteur · Vues vides typées si moteur nu"]
  TG["4 · TRANSMISSION GÉNÉRALE (M_EXT_1..2 & C/G/H/T/L)\nPipeline DAG SQL j < k + Contrats, Gardes, Hooks, Traducteurs, Leviers"]
  SEC["5 · ZONES TECHNIQUES (SY_, REG_, FN_) & 5 SECTIONS (MQ_, MP_, MB_, PT_, CL_)\nLogique métier N0 → N1 Core → N2 Middlewares → N3 BPM"]
  CHUB["6 · GOULET CHUB (S4 · Tome 0)\n563 demandes au catalogue, dont 94 du cœur BPM · 4 classes (1/2/3/4a..4f) · M_interfaces"]
  UI["7 · COQUILLE /forecast (S5) & INTERFACE ACTIVE (S6)\nMon projet de vie (id=2, standard) + 5 interfaces spécifiques (id=3..7) — 0 logique métier en dur"]

  MG --> MF --> F0 --> TG --> SEC --> CHUB --> UI
```

En résumé, **la puissance monte** du bas vers le haut (PostgreSQL `M_` exécute en 2-RTT avec cache O(1), la Transmission `M_EXT_` achemine les données et les leviers, les sections et `BPM` composent le sens métier, `CHUB` filtre et projette les 4 classes de flux vers l'unique interface active), et **les intentions utilisateur descendent** en sens inverse selon les **8 archétypes finis** détaillés au [Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md).

## 4.2 Comment savoir en 10 secondes dans quelle couche ranger une règle

Face à n'importe quelle règle ou nouvelle idée fonctionnelle (voir aussi le guide complet du [Tome 7](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md)), une suite de questions simples tranche immédiatement son emplacement :
- **Est-ce purement visuel ou propre à un habitacle** (emplacement d'un bouton, fusion de pages en volets, présentation d'une jauge) ? → **`S6` Interface**.
- **Est-ce de la gestion de session navigateur, de confirmation UX, de révision ou d'idempotence côté client** ? → **`S5` Zone Tampon**.
- **Est-ce le routage d'une demande normalisée, la séparation des 4 classes ou le choix de l'interface active** ? → **`S4` `CHUB`**.
- **Est-ce une composition qui croise plusieurs domaines métier** (parcours guidé 5 étapes, santé globale, météo, 39 métriques `bpm.*`, contrôles de clôture) ? → **`N3` Application (`BPM`)**.
- **Est-ce une règle métier propre à un domaine réutilisable** (règle de valorisation horaire `FN_envelope_rules`, règle d'accord unique par tâche, verrou de source de financement) ? → **`N2` Middleware**.
- **Est-ce l'identité partagée d'un projet ou d'une tâche utilisée dans tout le site** ? → **`N1` Noyau (`core`)**.
- **Est-ce un compte utilisateur, un droit RBAC, un paramètre global ou un texte RJSF TM** ? → **`N0` Socle système (`SY_` / `REG_`)**.
- **Est-ce un mécanisme générique de prévision financière ou temporelle** (cycle, instantané, enveloppe abstraite, plafond) ? → **Moteur Forecast (`M6`–`M9`)** en base ; le simulateur et les signaux sont en JavaScript (`M10`).
- **Est-ce un mécanisme technique valable pour n'importe quel logiciel hors finance** (transaction ACID, cache O(1), OM, pré-compilateur `@formule`, HTTP/SSE) ? → **Moteur Général (`M1`–`M5`)** en base, ou son JavaScript.

## 4.3 Les 6 principes d'isolation (`P1` à `P6`) expliqués concrètement

Pour que cette architecture tienne dans la durée sans jamais se fissurer, le **m_shell (`M1`, `m_portee`)** impose **6 principes d'isolation vérifiés en direct à chaque exécution** (complétés par les **20 garde-fous automatisés** détaillés au [Tome 6](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md)) :

1. **`P1` — On ne lit que ce qu'on a déclaré** : un module ne peut pas fouiller en douce dans les données d'un voisin ; il déclare explicitement ce qu'il lit (`reads` / `dependsOn`), sinon le Moteur coupe immédiatement (`500 LAYER_VIOLATION`).
2. **`P2` — Seul le propriétaire écrit, et rien n'est détruit physiquement** : un seul module a le droit d'écrire dans ses tables via Object Management (`500 WRITE_OUTSIDE_DOMAIN` / `UNTRACKED_WRITE`). De plus, aucune donnée métier utilisateur n'est effacée physiquement par `DELETE` : elle est annulée ou retirée logiquement (`cancelled` / `removed`) pour préserver toute la traçabilité historique.
3. **`P3` — Les dépendances descendent toujours, sans jamais faire de boucle** : un module de niveau `N3` peut appeler `N2`, `N1` ou `N0`, mais jamais l'inverse — et le Moteur (`M1`–`M10`) n'importe jamais rien du monde applicatif.
4. **`P4` — Zéro mémoire globale partagée entre requêtes** : chaque requête travaille exclusivement sur son propre état isolé (`stateOf(ctx)`), éliminant toute fuite de données entre deux appels simultanés (`500 AMBIENT_STATE`).
5. **`P5` — Étanchéité absolue entre utilisateurs (`user_id`)** : une partition utilisateur ne peut jamais lire ni modifier un seul octet appartenant à un autre utilisateur (`500 WRITE_OUTSIDE_PARTITION` / `404 NOT_FOUND`).
6. **`P6` — Une seule vérité calculée en base de données** : les calculs métier vivent en PostgreSQL (procédures pré-compilées et formules `@formule`) ; il est interdit de recréer un jumeau de calcul en JavaScript (`controle:calculs-js = 0`) ou dans les écrans (`controle:calculs = 0`).

---

# 5. Les Sections métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`) : genèse Astra, symétrie de nommage et anatomie complète

> **Note de lecture autonome** : ce chapitre a été conçu pour se lire intégralement de manière indépendante. Il reprend et développe en profondeur la notion de section métier, son héritage historique issu de l'interface `BPM-Astra`, sa mécanique exacte de symétrie entre l'écran et le code (modèle de données, vues, fonctions, procédures et modules), puis l'anatomie complète de chacune des cinq sections.

## 5.1 Qu'est-ce qu'une section métier ? Périmètre, souveraineté et héritage de l'interface `BPM-Astra`

Dans l'architecture de RJS Forecast, une **section métier** est un grand domaine fonctionnel de la vie financière de l'utilisateur qui possède **trois attributions indissociables** : une **promesse utilisateur claire** (résumée par un verbe d'action unique), une **souveraineté exclusive d'écriture sur un ensemble de faits** (ce qu'elle seule a le droit de décider et d'écrire), et une **zone de nommage dédiée** qui traverse toute la plateforme de la base PostgreSQL jusqu'aux écrans.

Le terme même de **« section métier »** ne vient pas d'une abstraction théorique : il est directement hérité de **l'ancienne interface historique `BPM-Astra`** (supprimée, anciennement web/src/app/astra/astra-parts.ts). À l'origine du projet, `BPM-Astra` avait une vocation très précise : **montrer clairement et exhaustivement les 5 grandes familles de ce que RJS Forecast sait faire** — sans rien cacher derrière des parcours trop spécialisés. Chaque partie d'Astra possédait son entrée de menu, son rôle affiché, ses onglets de travail et sa **teinte visuelle propre** (`astra-quotidien`, `astra-projets`, `astra-budget`, `astra-patrimoine`, `astra-cycles`).

Avec la maturation du socle, cette découpe en cinq parties issues d'Astra a été hissée au rang de **contrat architectural unique dans `shared/sections.json`** (vérifié identique côté Angular par le test `web/src/app/platform/sections.spec.ts`). Même si l'interface standard active aujourd'hui est **« Mon projet de vie »** (`id = 2` dans `M_interfaces`, aux côtés de 5 interfaces spécifiques `id = 3..7`), **les 5 sections d'origine restent la grille de lecture directe de tout le back-office**.

Pour situer exactement leur périmètre dans la plateforme :
- **En dessous d'elles** vit le **Moteur** (`M_` : Moteur Général `M1`–`M5` + Moteur Forecast `M6`–`M9`) relié par la **Transmission Générale (`M_EXT_`)**, qui est 100 % agnostique du découpage en cinq sections.
- **À côté d'elles** vivent les **4 Zones techniques** (`M_`, `SY_`, `REG_`, `FN_`, détaillées au Chapitre 6), qui portent les fondations transverses sans appartenir à aucune section métier particulière.
- **Au-dessus d'elles** (en `S4`–`S6`) vivent le **goulet `CHUB`** (qui traduit les demandes d'interface vers le back-office), la **coquille neutre `/forecast`** et **l'interface active** (`Mon projet de vie` `id = 2` ou l'une des 5 interfaces spécifiques `id = 3..7`).
- **En prolongement hors-socle** peuvent se greffer jusqu'à **5 Applications Autonomes** (`AA_<SEC>_*`, une par section, comme *Mes projets PRINCE2* sur `MP_`), qui consomment le socle comme rampe de démarrage sans jamais le contaminer.

```mermaid
flowchart LR
  subgraph ASTRA["1 · GENÈSE HISTORIQUE DES 5 SECTIONS"]
    AP1["Mon quotidien\n(MQ_)"]
    AP2["Mes projets\n(MP_)"]
    AP3["Mon budget\n(MB_)"]
    AP4["Patrimoine\n(PT_)"]
    AP5["Cycles\n(CL_)"]
  end

  subgraph CAT["2 · CATALOGUE SOUVERAIN"]
    SJ["shared/sections.json\n(+ miroir vérifié Angular sections.ts)\nClé · Préfixe · Verbe · Promesse · Collections · 9 Flux"]
  end

  subgraph CODE["3 · PROJECTION DIRECTE DANS TOUT LE CODE (Direction assistée)"]
    DB["Modèle de données PostgreSQL\nMQ_* · MP_* · MB_* · PT_* · CL_*\n(calculé par m_tables_noms.mjs)"]
    SQL["Traitements SQL dédiés\nFUNC_{SEC}_*\nPROC_{SEC}_* · {SEC}_res_*"]
    API["Couche serveur N1–N3\nModules core / budget / patrimoine / cycle / bpm\n+ 11 branches M_EXT_sql"]
    MPV["Interface active (S6)\nMon projet de vie (id=2, standard)\nou interfaces spécifiques (id=3..7) via CHUB"]
  end

  AP1 & AP2 & AP3 & AP4 & AP5 --> SJ
  SJ --> DB
  SJ --> SQL
  SJ --> API
  API --> MPV
```

## 5.2 Les zones de nommage des 5 sections : un lien direct et symétrique entre écrans, modèle de données et traitements

La grande force de l'architecture RJS Forecast — ce que nous appelons la **« direction assistée »** du socle — tient dans un fait simple : **les cinq préfixes de section (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`) ne sont pas de simples étiquettes documentaires ; ils gouvernent mécaniquement le nommage de tout le code et de toute la base de données**.

À la seconde où l'on ouvre PostgreSQL ou le dossier `base-de-donnees/objets/`, le préfixe indique immédiatement quelle partie de l'application Astra / Forecast est concernée, et réciproquement, modifier une fonctionnalité dans une partie du site pointe sans ambiguïté vers son territoire en base :

1. **Modèle de données — Tables de collections (`<SEC>_<collection_snake>`)** : le moteur de nommage (`api/src/moteur/m_stockage/m_tables_noms.mjs`) lit `shared/sections.json` et dérive automatiquement le nom physique de chaque table en combinant le préfixe de la section et le nom de la collection en `snake_case` (`operations` → `MQ_operations`, `coreProjects` → `MP_core_projects`, `costCenters` → `MB_cost_centers`, `lifeGoals` → `PT_life_goals`, `bpmCompositions` → `CL_bpm_compositions`). Lorsque l'une des collections possède une table détail normalisée (`base-de-donnees/schema/details.mjs`), elle conserve exactement le même préfixe (ex. `PT_corrections` sur `PT_patrimoines`).
2. **Modèle de données — Tables de résultats pré-calculés (`<SEC>_res_<traitement>`)** : chaque traitement lourd enregistré par `M_PROC_declarer_procedure('<SEC>', '<traitement>', ...)` génère automatiquement (sauf `p_enregistrer => false`) une table de cache résultat préfixée par sa section (`MP_res_vie_financement`, `MB_res_postes`, `CL_res_bilans`, etc.), invalidée en O(1) via `M_versions`.
3. **Traitements SQL — Fonctions et Procédures (`FUNC_<SEC>_*`, `PROC_<SEC>_*`)** :
   - Les règles de calcul unitaires et filtres portent `FUNC_<SEC>_*` (ex. `FUNC_MQ_tresorerie`, `FUNC_MP_cout_projet`, `FUNC_MB_echeances`, `FUNC_PT_objectif_visible`, `FUNC_CL_cloture`) ;
   - Les relations communes à plusieurs calculs sont des fonctions qui prennent le profil (`FUNC_MB_budgets`, `FUNC_MB_plafonds`, `FUNC_MQ_flux_jour`, `FUNC_MP_imputations`) ; les sections n'ont aucune vue ;
   - Les procédures de recalcul et leur lot groupé portent `PROC_<SEC>_<traitement>` et `PROC_<SEC>_lot` (soit **55 procédures sur les 5 sections**, auxquelles s'ajoutent les **5 procédures de la zone `FN_`** et les 13 `PROC_FB_*` de Budget Famille pour former les **84 procédures** actives de la base). 27 gardent leur résultat dans une table `<SEC>_res_*` ; 41 sont des lectures simples (`p_enregistrer => false`), relues à chaque appel.
4. **Prolongement hors-socle (`AA_<SEC>_*`)** : lorsqu'une application autonome externe se branche sur une section (ex. *Mes projets PRINCE2* sur la section `MP`), le moteur préfixe automatiquement ses propres tables par `AA_` suivi du préfixe de section (`AA_MP_*`, 18 tables isolées). On reconnaît en un coup d'œil la section d'attache tout en gardant une étanchéité totale vis-à-vis du socle.

```mermaid
flowchart TB
  subgraph S6["STRATE 6 · ÉCRANS UTILISATEUR (Astra / Mon projet de vie)"]
    ECR["Partie Astra (ex. Mon budget · astra-budget)\nPages : Budget récurrent · Plafonds · Postes"]
  end

  subgraph S45["STRATES 4–5 · GOULET CHUB & COQUILLE /forecast"]
    CH["Demandes CHUB normalisées\n(ex. BUDGET_TYPE.LIRE · PLAFONDS.DEFINIR · POSTES.CREER)"]
  end

  subgraph S3["STRATE 3 · COUCHE SERVEUR (N1 Core · N2 Middlewares · N3 BPM)"]
    JS["Module JS propriétaire (ex. api/src/modules/budget/)\nCommandes OM · Lectures nommées · 6 branches M_EXT_sql"]
  end

  subgraph EXT["TRANSMISSION GÉNÉRALE (M_EXT_)"]
    BUS["Admission M_EXT_0_{series,taxonomie,...}\nProjection M_EXT_1_{flux,taxonomie} · Agrégation M_EXT_2_plafonds"]
  end

  subgraph S1["STRATE 1 · BASE DE DONNÉES POSTGRESQL (Zone de nommage MB_)"]
    T_FAIT["Tables de faits (souveraineté P2)\nMB_budgets · MB_recurrences · MB_cost_centers · MB_charge_categories"]
    T_OBJ["Objets SQL de traitement\nFUNC_MB_* · PROC_MB_* (9 procédures, dont 3 lectures simples) · PROC_MB_lot"]
    T_RES["Tables de cache résultat O(1)\nMB_res_sommes_periodes · MB_res_postes · MB_res_perspectives ..."]
    T_FAIT --> T_OBJ --> T_RES
  end

  ECR <--> CH <--> JS
  JS <--> T_FAIT
  JS --> BUS --> T_OBJ
  T_RES --> JS
```

## 5.3 Anatomie détaillée de chacune des 5 sections métier

### 5.3.1 Section 1 — `MQ_` : Mon quotidien (*« vivre le cycle »*)
- **Promesse et périmètre de décision** : savoir ce qui se passe aujourd'hui et agir dessus (régler, saisir, reporter, replanifier). `MQ_` est la seule section qui décide **ce qui s'est réellement passé** : les règlements effectifs, les montants et dates réels, les mouvements imprévus et les événements du jour.
- **Origine Astra et écrans** : teinte `astra-quotidien` ; regroupe les pages `Mon projet de vie` (accueil quotidien), `Mouvements` (`/mouvements`) et `Calendrier` (`/calendrier`).
- **Modèle de données (`MQ_*`)** :
  - **`MQ_operations`** : table centrale des mouvements financiers (`planned`, `realized`, `cancelled`), portant la date prévue, la date effective (`realizedDate`), la date d'imputation comptable (`accountingDate`), le montant prévu/réalisé, le lien éventuel à une récurrence (`recurrenceId` + `occurrenceDate`), à une tâche (`taskId`), à un poste (`costCenterId` / `standardCostCenter`), et toute la traçabilité de report (`carriedFrom*` / `carriedTo*`).
- **Traitements SQL et branchements Moteur** :
  - Fonctions unitaires (`00-regles.sql`) : `FUNC_MQ_date_imputation`, `FUNC_MQ_montant_affiche`, `FUNC_MQ_ecart`, `FUNC_MQ_tresorerie`.
  - Relation commune `FUNC_MQ_flux_jour` (`01-relations.sql`) et 2 lectures simples (`02-lectures.sql`) : `PROC_MQ_mouvements` et `PROC_MQ_calendrier` (qui lit le calendrier moteur `M6` `M_VIEW_calendrier`).
  - Branchement Transmission Générale : `MQ_operations` alimente directement deux bus d'étage 0 — **`M_EXT_0_mouvements`** (vers `M_EXT_1_flux` et `M_FUNC_enveloppe_flux`) et **`M_EXT_0_evenements`** (sorte `'operation'` vers `M_VIEW_calendrier`). `MQ_` n'a pas besoin de table `MQ_res_*` propre car ses agrégations de cycle sont portées par `CL_` (`CL_res_vie_*`) et `MB_` (`MB_res_sommes_periodes`).

### 5.3.2 Section 2 — `MP_` : Mes projets (*« réaliser »*)
- **Promesse et périmètre de décision** : sortir de la routine pour mener ses projets de bout en bout — les structurer, suivre l'avancement de leurs tâches et, quand on choisit de les financer, répartir leur enveloppe sur leurs tâches (en s'appuyant sur la zone technique `FN_`).
- **Origine Astra et écrans** : teinte `astra-projets` ; regroupe `Projets de la vie` (`/projets`), `Tâches` (`/taches`), les fiches détaillées (`/projets/:id`, `/projets/:id/budget`, `/projets/:id/taches`) ainsi que l'écran transverse de règlement d'enveloppes (`/financement/enveloppes`).
- **Modèle de données (`MP_*`)** :
  - **`MP_core_projects`** (porté par le noyau `N1 core`) : identité partagée d'un projet dans tout le site (`title`, `description`, `status`, dates, priorité, tags) + les deux colonnes de lien descendant vers le financement (`envelopeId` unique, `envelopeAmountCents`).
  - **`MP_tasks`** (porté par `N1 core`) : tâches rattachées à un projet (`projectId`, `status` dans `todo`/`blocked`/`doing`/`done`, `dueDate`, `completedAt`, `plannedHours`, `spentHours`) + les trois colonnes financières synchronisées depuis PostgreSQL (`allocatedShareCents`, `budgetGaugeCents`, `effectiveSpentCents`).
- **Traitements SQL et branchements Moteur** :
  - Fonctions (`00-filtres.sql`, `00-regles.sql`, `01-relations.sql`, `02-lectures.sql`, `04-application-projets.sql`) : `FUNC_MP_mouvement_valide`, `FUNC_MP_cout_projet`, `FUNC_MP_source_financement` ; `FUNC_MP_imputations` ; lectures simples `PROC_MP_taches`, `PROC_MP_demandes`, `PROC_MP_projets`, `PROC_MP_depassements`, `PROC_MP_reglements_projets`, et les 3 lectures de pont vers l'application autonome PRINCE2 (`PROC_MP_dossiers`, `PROC_MP_qualite`, `PROC_MP_livrables`).
  - **3 procédures auto-générées & caches `MP_res_*`** (`15-projets-finances.sql`, `18-reglements-cycles.sql`) : `PROC_MP_vie_synthese` (`MP_res_vie_synthese`), `PROC_MP_vie_financement` (`MP_res_vie_financement`) et `PROC_MP_reglements_cycles` (`MP_res_reglements_cycles`), groupées par `PROC_MP_lot`.
  - Branchement Transmission Générale : `MP_tasks` alimente `M_EXT_0_evenements` (échéances `dueDate` via `core`) et `M_EXT_0_elements` (parts et heures vers `M_EXT_2_enveloppes` et `PROC_FN_ventilations`) ; protégé par la garde `M_EXT_G_DeplacementTacheFinancee` et animé par les deux hooks `M_EXT_H_SyncNomBudgetSurProjet` et `M_EXT_H_RetourTacheTerminee`.

### 5.3.3 Section 3 — `MB_` : Mon budget (*« prévoir »*)
- **Promesse et périmètre de décision** : poser le cadre budgétaire de chaque cycle avant de le vivre — définir les budgets (budget de vie et budgets de projets), les échéances récurrentes, les postes de dépenses/revenus, les catégories de charge, les plafonds mensuels et l'épargne ou l'excédent visé.
- **Origine Astra et écrans** : teinte `astra-budget` ; regroupe `Budget récurrent` (`/budget`), `Plafonds` (`/plafonds`), la fiche par poste (`/plafonds/:poste`) et la gestion des postes (`/plafonds/postes`).
- **Modèle de données (`MB_*`)** :
  - **`MB_budgets`** : budget racine du projet de vie (`role = 'life'`) et budgets associés à chaque projet (`role = 'standard'`, liés 1-à-1 à `coreProjectId` et rattachés à `parentBudgetId`), portant `savingsTargetCents` et les objectifs d'excédent (`surplusTargetCents`, `surplusPeriods`, `surplusStartKey`).
  - **`MB_recurrences`** : règles répétitives (`weekly`, `monthly`, `yearly`, `firstDate`, `endDate`, `cancelledAt`, `essential`) dépliées à la volée en O(1) par `M6` (`M_FUNC_occurrences`).
  - **`MB_cost_centers`** : postes personnalisés créés par l'utilisateur (`direction`, `archived`, `essential`, `order`) qui fusionnent avec les postes standard du `userType` dans `M_EXT_1_taxonomie`.
  - **`MB_charge_categories`** : sous-catégories de charges rattachées à un poste (`costCenterRef`, validées par `M_EXT_G_CategorieChargeValide`).
  - **Budget à plusieurs (`budget.ouvrirPartage`, `partage/`)** : les mêmes tables, dont les lignes portent `shared`, plus `MB_budget_participants`, `MB_budget_shares`, `MB_budget_closure_dues` et `MB_operation_attachments`. Cadre des cycles, clôtures et plafonds vivent dans `M_cycle_links`, `M_closures` et `M_budget_caps`, comme pour une personne. Chaque geste n'existe qu'une fois (`budget/gestes.mjs`, `patrimoine/gestes.mjs`) ; ce qui change d'un budget à l'autre est une option de sa portée (`personnel.mjs`, `partage/portee.mjs`). L'application de niveau 3 apporte ses droits ; le budget personnel du même compte ne voit pas ces lignes, et inversement (`reserve` sur la nature). Lectures `PROC_MB_partage_*` (`19-budget-partage.sql`).
  - *(Les plafonds eux-mêmes vivent désormais dans la table moteur générique `M_budget_caps` de `M9`, accessibles via `M_EXT_2_plafonds`.)*
- **Traitements SQL et branchements Moteur** :
  - Fonctions (`00-filtres.sql`, `00-regles.sql`, `01-relations.sql`, `02-lectures.sql`, `06-echeances.sql`, `11-budget.sql`, `16-postes.sql`, `17-perspectives.sql`) : `FUNC_MB_echeances`, `FUNC_MB_postes_profil`, `FUNC_MB_budgets_cycle`, `FUNC_MB_lignes_reglees`, `FUNC_MB_lignes_prevues_cadre`, `FUNC_MB_sommes_periodes`, `FUNC_MB_postes_totaux`, `FUNC_MB_impact` ; `FUNC_MB_budgets`, `FUNC_MB_plafonds` ; lectures simples `PROC_MB_recurrences`, `PROC_MB_parts`, `PROC_MB_echeances_attendues`.
  - **6 procédures auto-générées & caches `MB_res_*`** : `PROC_MB_sommes_periodes`, `PROC_MB_progression_excedent`, `PROC_MB_postes`, `PROC_MB_postes_totaux`, `PROC_MB_impact`, `PROC_MB_perspectives` (groupées par `PROC_MB_lot`).
  - Branchement Transmission Générale : le module `budget` est le premier producteur de la Transmission Générale avec **6 branches `M_EXT_sql`** alimentant `mouvements`, `series`, `evenements`, `liens`, `elements` et `taxonomie`.

### 5.3.4 Section 4 — `PT_` : Patrimoine (*« accumuler et fixer le cap »*)
- **Promesse et périmètre de décision** : incarner la finalité de long terme de Forecast — poser le point de départ patrimonial, capitaliser l'épargne issue des cycles clos, fixer des objectifs de vie datés (`etudes`, `retraite`, `achat`, `securite`, `transmission`, `autre`) et projeter la trajectoire sur plusieurs décennies.
- **Origine Astra et écrans** : teinte `astra-patrimoine` ; regroupe `Patrimoine` (`/patrimoine`), `Objectif et projection` (`/objectif`) et `Objectifs datés` (`/objectif/echeances`).
- **Modèle de données (`PT_*`)** :
  - **`PT_patrimoines`** : stock initial (`openingStockCents`, `openingDate` — champs figés protégés après pose initiale par `M_EXT_G_PointDepartFige`), hypothèses de simulation (`horizonYears`, `annualReturnPct`, `inflationPct`, `contributionCents`, `contributionCadence`) et objectif global (`objectiveCents`).
  - **`PT_corrections`** (table détail 1-à-N déclarée dans `details.mjs`) : journal immuable et horodaté de toute correction exceptionnelle apportée à `openingStock` ou `openingDate` (ancienne valeur, nouvelle valeur, motif obligatoire, auteur).
  - **`PT_capitalizations`** : mouvements de capitalisation réels alimentant le stock (notamment à chaque clôture de cycle depuis `CL_`).
  - **`PT_life_goals`** : objectifs datés de vie (`targetCents`, `targetTodayCents`, `targetDate`, `type`, `priority`, `coreProjectId` quand un objectif est transformé en projet financé hors cycle).
  - **Épargne à plusieurs (`patrimoine.ouvrirPartage`)** : les mêmes tables, lignes `shared`, alimentées par la clôture d'un budget partagé ; lectures `PROC_PT_partage_epargne` et `PROC_PT_partage_objectifs`.
- **Traitements SQL et branchements Moteur** :
  - Fonctions (`00-filtres.sql`, `02-lectures.sql`) : `FUNC_PT_objectif_visible` ; lectures simples `PROC_PT_capitalisations`, `PROC_PT_patrimoine`, `PROC_PT_objectifs`.
  - Branchement Moteur : alimente `M_EXT_0_evenements` (jalons datés), s'appuie sur le garde `M_EXT_G_PointDepartFige` et exécute sa projection pluriannuelle composée (inflation, rendement, consommation vs réservation LIFO) sur l'organe moteur **`M10b` (`m_simulateur`)**.

### 5.3.5 Section 5 — `CL_` : Cycles (*« valider et clôturer »*)
- **Promesse et périmètre de décision** : rythmer et sceller la vie financière — ancrer le cycle périodique (jour 1 à 28), vérifier l'exhaustivité des règlements et des décisions de financement avant de passer au cycle suivant, exécuter les reports glissants, verrouiller la période et produire des bilans historiques immuables.
- **Origine Astra et écrans** : teinte `astra-cycles` ; regroupe `Clôture du cycle` (`/cloture`), `Bilans` (`/bilans`) et `Réglages du cycle` (`/cloture/reglages`).
- **Modèle de données (`CL_*` + délégation `M7`)** :
  - **`CL_bpm_compositions`** : table pivot qui relie en un seul nœud le projet de vie complet d'un utilisateur (`budgetId`, `patrimoineId`, `coreProjectId`, `principalBudgetId`, `cycleId`).
  - Toute la mécanique générique de périodes, décisions et photographies figées a été hissée dans le **Moteur Forecast `M7`** (`M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items`), pilotée par les leviers atomiques `M_EXT_L_reporter`, `M_EXT_L_cloturer` et `M_EXT_L_figer`.
- **Traitements SQL et branchements Moteur** :
  - **`CL_` concentre à elle seule 14 des procédures à résultat gardé du socle** (et 4 lectures simples : `PROC_CL_cycles`, `PROC_CL_resultats`, `PROC_CL_clotures`, `PROC_CL_flux_cycle`) (avec leurs 14 caches `CL_res_*` et `PROC_CL_lot`) :
    - Périodes (`07-cycles.sql`) : `PROC_CL_periodes` ;
    - Bilans Live-or-Frozen (`12-bilans.sql`) : `PROC_CL_bilans`, `PROC_CL_bilans_projets`, `PROC_CL_bilans_postes`, `PROC_CL_bilans_totaux`, `PROC_CL_bilans_registre` ;
    - Clôture (`13-cloture.sql`) : `PROC_CL_cloture_points`, `PROC_CL_cloture`, `PROC_CL_cloture_impacts` ;
    - Consolidation Projet de vie (`14-projet-de-vie.sql`) : `PROC_CL_vie_cycle`, `PROC_CL_vie_natures`, `PROC_CL_vie_a_traiter`, `PROC_CL_vie_resultats`, `PROC_CL_vie_projets`.
  - Branchement Transmission Générale : `bpm` alimente **`M_EXT_0_points`** par **3 branches `UNION ALL`** (mouvements ouverts/écartés, dépassements ouverts, demandes de tâches non liées à un dépassement), agrégées par `M_EXT_2_points`.

```mermaid
flowchart TB
  subgraph S_MQ["1 · MON QUOTIDIEN (MQ_)"]
    MQ_T["Tables : MQ_operations · MQ_imports"]
    MQ_P["SQL : FUNC_MQ_* · PROC_MQ_{mouvements,calendrier}"]
  end

  subgraph S_MP["2 · MES PROJETS (MP_)"]
    MP_T["Tables : MP_core_projects · MP_tasks\n(+ hors-socle : 18 tables AA_MP_*)"]
    MP_P["SQL : 3 PROC_MP_* (vie_synthese, vie_financement,\nreglements_cycles) · 8 lectures simples · MP_res_*"]
  end

  subgraph S_MB["3 · MON BUDGET (MB_)"]
    MB_T["Tables : MB_budgets · MB_recurrences\nMB_cost_centers · MB_charge_categories"]
    MB_P["SQL : 6 PROC_MB_* (sommes_periodes, progression_excedent,\npostes, postes_totaux, impact, perspectives) · MB_res_*"]
  end

  subgraph S_PT["4 · PATRIMOINE (PT_)"]
    PT_T["Tables : PT_patrimoines · PT_corrections\nPT_capitalizations · PT_life_goals"]
    PT_P["SQL : FUNC_PT_objectif_visible · 3 lectures simples PROC_PT_*\n(+ Simulateur pluriannuel moteur M10b)"]
  end

  subgraph S_CL["5 · CYCLES (CL_)"]
    CL_T["Table : CL_bpm_compositions\n(+ délégation M7 : M_cycles, M_closures, M_snapshots*)"]
    CL_P["SQL : 14 PROC_CL_* (periodes · 5 bilans*\n3 cloture* · 5 vie_*) · CL_res_*"]
  end

  S_MB -->|"Flux 1 & 2"| S_MQ
  S_MB -->|"Flux 2"| S_MP
  S_MP -->|"Flux 3"| S_MQ
  S_MQ & S_MB & S_MP -->|"Flux 4, 5, 6"| S_CL
  S_CL -->|"Flux 7"| S_PT
  S_PT -->|"Flux 8 & 9"| S_MB
  S_PT -->|"Flux 9"| S_MP
```

## 5.4 Illustration concrète : suivre une donnée réelle à travers les 5 sections

Pour rendre palpable l'orchestration des 5 zones de nommage, suivons un parcours utilisateur complet : *« Préparer un voyage d'été de 1 200 €, payer un billet de 400 €, clôturer le mois et observer l'impact sur le patrimoine »*.

```mermaid
sequenceDiagram
  actor U as Utilisateur (MPV / Astra)
  participant MB as Mon budget (MB_)
  participant MP as Mes projets (MP_ + FN_)
  participant MQ as Mon quotidien (MQ_)
  participant CL as Cycles (CL_ + M7)
  participant PT as Patrimoine (PT_ + M10b)

  U->>MP: 1. Crée le projet « Voyage d'été » (enveloppe 1 200 €)
  MP->>MB: Crée MB_budgets (standard) + M_envelopes (FN_)
  Note over MP,MB: MP_core_projects.envelopeId lié 1-à-1 à M_envelopes

  U->>MQ: 2. Règle un billet d'avion de 400 € sur le projet
  MQ->>MP: M_EXT_0_mouvements → PROC_FN_enveloppes met à jour payé=400 €, reste=800 €
  MQ->>MB: M_EXT_1_flux & PROC_MB_postes mettent à jour la jauge de poste

  U->>CL: 3. Ouvre la clôture du mois
  CL->>MQ: Lit les points non réglés (M_EXT_0_points branche 1)
  CL->>MB: Lit l'état Live des plafonds (M_EXT_2_plafonds)
  CL->>MP: Vérifie les dépassements / demandes ouverts (M_EXT_0_points branches 2 & 3)
  U->>CL: 4. Finalise la clôture du cycle
  CL->>CL: M_EXT_L_figer scelle M_snapshots & M_snapshot_items (Live → Frozen)

  CL->>PT: 5. Verse l'excédent réel du mois dans PT_capitalizations (Flux 7)
  PT->>PT: Recalcule la trajectoire long terme via M10b (m_simulateur)
  PT-->>MB: Recalibre l'épargne visée des prochains cycles (Flux 8)
```

À chaque étape, **aucune section ne viole le territoire d'une autre** : `MP_` crée le projet, `FN_` gouverne l'enveloppe, `MQ_` constate le paiement réel de 400 €, `CL_` fige l'instantané du cycle et `PT_` capitalise le résultat pour éclairer l'avenir.

## 5.5 Règles de frontière : ce qu'une section métier fait vs ce qu'elle n'a jamais le droit de faire

Une section métier reste propre et maintenable parce qu'elle respecte quatre interdits absolus :
1. **Jamais d'écriture dans la table d'une autre section** (`P2`) : `Mon quotidien` ne modifie jamais `MB_recurrences` ; `Cycles` n'édite jamais directement `PT_patrimoines` — il déclenche une capitalisation encadrée.
2. **Jamais de logique transverse enfouie dans une section** : un mécanisme qui sert plusieurs sections (comme l'authentification, les paramètres globaux ou le financement par enveloppes) doit sortir dans une **Zone technique** (Chapitre 6) ou dans le **Moteur**.
3. **Jamais de calcul métier dupliqué en JavaScript ou en Angular** (`P6`) : tout chiffre affiché provient d'une procédure `PROC_<SEC>_*` ou d'un organe moteur (`M10b`).
4. **Jamais de dépendance vers une application autonome hors-socle (`AA_<SEC>_*`)** : une section du socle doit continuer à tourner à 100 % même si les 5 applications autonomes sont désactivées.

---

# 6. Les 4 Zones techniques (`M_`, `SY_`, `REG_`, `FN_`) : typologie, critères d'éligibilité et création d'une nouvelle zone

> **Note de lecture autonome** : ce chapitre se lit indépendamment du reste du document. Il définit ce qu'est une zone technique, montre pourquoi les 4 zones actuelles (`M_`, `SY_`, `REG_`, `FN_`) appartiennent à des familles fondamentalement différentes, pose les 6 critères communs qui rendent un périmètre éligible, puis fournit l'arbre de décision et le processus complet en 7 étapes pour créer une nouvelle zone technique.

## 6.1 Qu'est-ce qu'une zone technique — et pourquoi existe-t-elle ?

Dans `shared/sections.json`, quatre territoires portent l'attribut explicite **`"technique": true`** et **`"tone": null`** (rangés volontairement en fin d'ordre, aux positions `70`, `80`, `90` et `99`, loin des 5 sections métier `1` à `5`) : **`M_` (Moteur)**, **`FN_` (Financement)**, **`REG_` (Réglages)** et **`SY_` (Système)**.

Une **zone technique** est un domaine souverain du socle qui **n'est pas une section métier présentée comme telle à l'utilisateur final**, mais qui porte un **service structurel, une gouvernance transverse ou un moteur spécialisé partagé** dont plusieurs sections métier — voire l'ensemble de la plateforme — dépendent simultanément.

Pourquoi les zones techniques sont-elles indispensables ? Sans elles, une architecture finit toujours par dériver vers l'un de ces deux défauts mortels :
- **La contamination d'une section métier** : par exemple, ranger les enveloppes de financement dans `MB_` (Budget) ou `MP_` (Projets) couplerait définitivement le financement à une seule section et empêcherait de financer demain d'autres objets métier (chantiers, contrats, entités).
- **La dispersion anarchique** : éparpiller les comptes, les réglages ou les compteurs techniques dans des tables non préfixées ferait perdre immédiatement la lisibilité globale de la base PostgreSQL et casserait la « direction assistée ».

```mermaid
flowchart TB
  subgraph SEC["5 SECTIONS MÉTIER (Colonnes fonctionnelles · order 1..5 · tone Astra)"]
    direction LR
    MQ["MQ_\nMon quotidien"]
    MP["MP_\nMes projets"]
    MB["MB_\nMon budget"]
    PT["PT_\nPatrimoine"]
    CL["CL_\nCycles"]
  end

  subgraph Z_N2["ZONE TECHNIQUE N2 · Moteur métier transverse (order 80)"]
    FN["FN_ · Financement\nRègles tâches/enveloppes · 4 PROC_FN_* · 15 routes\nSert MP_, MB_, MQ_, PT_, CL_ sans dépendre d'eux"]
  end

  subgraph Z_N0["ZONES TECHNIQUES N0 · Socle plateforme (order 90 & 99)"]
    direction LR
    REG["REG_ · Réglages (order 90)\nGouvernance à chaud · Formules · Listes · Textes · RBAC"]
    SY["SY_ · Système (order 99)\nIdentité · Authentification · Sessions · Idempotence"]
  end

  subgraph Z_MOT["ZONE TECHNIQUE S1/S2 (N-1) · Le Moteur pur (order 70)"]
    MOT["M_ · Le Moteur (M1–M5 Général + M6–M9 Forecast + M_EXT_)\n26 tables infra + 10 collections génériques · Extractible boîte noire"]
  end

  SEC --> FN
  SEC --> REG
  SEC --> SY
  FN --> MOT
  REG --> MOT
  SY --> MOT
```

## 6.2 Différenciation rigoureuse : 4 zones techniques, 4 natures radicalement différentes

Un piège fréquent consiste à croire que toutes les zones techniques se ressemblent sous prétexte qu'elles portent toutes `"technique": true`. En réalité, **`M_`, `SY_`, `REG_` et `FN_` représentent quatre familles architecturales totalement distinctes** :

### 6.2.1 `M_` — Zone technique de type « Cœur Moteur extractible » (`S1/S2`, `N-1`, `order: 70`)
- **Nature profonde** : ce n'est pas un module applicatif, c'est **la technologie centrale** qui fait tourner l'application (Moteur Général `M1`–`M5` + Moteur Forecast `M6`–`M9` + Transmission Générale `M_EXT_`).
- **Spécificités uniques** :
  - Seule zone autorisée à porter un **préfixe d'une seule lettre (`M_`)** qui surpasse tous les préfixes de sorte (`M_FUNC_*`, `M_PROC_*`, `M_VIEW_*`, `M_TRIG_*`, `M_EXT_*`) ;
  - Regroupe **26 tables d'infrastructure** (`M_tables`, `M_colonnes`, `M_versions`, `M_traitements`, `M_procedures`, `M_formules`, `M_reglages`, `M_listes`, `M_lectures`, `M_etats`, `M_transitions`, `M_snapshots`, `M_snapshot_items`, `M_interfaces`, `M_journal`, `M_limites`, …) et **10 collections génériques** (`M_envelopes*`, `M_cycle*`, `M_closures`, `M_closing_decisions`, `M_budget_caps`, `M_calendar_preferences`) ;
  - **Zéro dépendance vers le produit** : ses trois dossiers (`base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`) s'extraient physiquement dans un autre dépôt et démarrent à vide.

### 6.2.2 `SY_` — Zone technique de type « Infrastructure système & Identité » (`N0`, `order: 99`)
- **Nature profonde** : les fondations vitales sans lesquelles personne ne peut se connecter ni créer une donnée de façon fiable — **strictement zéro logique métier financière ni règle de pilotage**.
- **Tables souveraines** :
  - `SY_users` : existence de chaque profil (`label`, `userType`, `fictitious`) ;
  - `SY_credentials` : identifiants de connexion (`login` unique global, empreinte mot de passe `auth`, rôle `admin`/`member`, horodatage `sessionsFrom`), complétée par la table détail `SY_revoked_sessions` ;
  - `SY_creation_requests` : mémoire technique d'idempotence (`requestKey`, `fingerprint`, résultat mémorisé) empêchant tout doublon réseau.
- **Spécificités uniques** : `SY_` est la **zone de repli par défaut** du résolveur de noms (`m_tables_noms.mjs` : toute collection non déclarée ailleurs tombe dans `SY_`). Elle est quasi invisible du métier : les autres modules ne lisent jamais `SY_credentials` (qui n'expose qu'une extension contrôlée `compteDuUser` pour les droits RBAC).

### 6.2.3 `REG_` — Zone technique de type « Gouvernance & Pilotage transverse à chaud » (`N0`, `order: 90`)
- **Nature profonde** : le **poste de commande vivant** du site entier — rien à voir avec `SY_` (qui gère les comptes) ni avec `FN_` (qui gère de l'argent). `REG_` gouverne *comment* l'application calcule, formate, nomme, affiche et autorise ses réglages, **une seule fois pour toutes les pages**.
- **Tables souveraines** :
  - **4 tables purement système (`PURE_SYSTEM_COLLECTIONS`, `user_id IS NULL`)** : `REG_parameters` (valeurs réglées du site : formats, seuils, listes, textes RJSF TM, formules, interface `CHUB`), `REG_settings_snapshots` (instantanés de sauvegarde/restauration de configuration), `REG_settings_journal` (journal d'audit immuable de chaque changement avec `previous`/`value`/`author`), `REG_settings_rights` (droits RBAC par membre et famille de réglages) ;
  - **1 table partitionnée par profil (`user_id` non nul)** : `REG_profile_parameters` (préférences personnelles qui surchargent le défaut du site pour un profil donné).
- **Spécificités uniques** : chaque écriture dans `REG_` a un **rayon d'action global instantané** — elle peut déclencher la recompilation PostgreSQL de formules (`M4`), mettre à jour l'interface active dans `M_interfaces`, enregistrer un cliché d'audit et notifier en SSE tous les navigateurs connectés (`userId: null`).

### 6.2.4 `FN_` — Zone technique de type « Middleware moteur transverse / Proto-moteur extractible » (`N2`, `order: 80`)
- **Nature profonde** : totalement différente de `SY_` et `REG_`, `FN_` est un **véritable moteur métier transverse** vivant au niveau `N2` (`role: 'transverse'`, `dependsOn: ['users']`). Il porte des règles économiques lourdes (enveloppes, parts, valorisation horaire, demandes, dépassements, facturation, retours, abandons) qui irriguent les 5 sections métier tout en restant **aveugles à ces sections** grâce à l'inversion de contrôle (`financementTargets`, `financementPeriod`).
- **Spécificités uniques** : `FN_` ne duplique pas le stockage générique — il **s'appuie sur `M8` (`M_envelopes*`)** et y ajoute sa table détail 1-à-1 **`FN_envelope_rules`**, ses **4 procédures pré-compilées (`PROC_FN_*` / `FN_res_*`)**, ses **15 routes HTTP** et sa sonde d'intégrité **`FN-01`**. C'est la seule zone technique `N2` ayant vocation à s'autonomiser un jour en moteur externe (financement → facturation) — tout son fonctionnement interne fait l'objet du **Chapitre 7**.

```mermaid
flowchart LR
  subgraph T1["TYPE 1 · CŒUR MOTEUR (M_ · N-1)"]
    ZM["M_ (M1..M10 + M_EXT_)\nAgnostique produit · 26 tables infra\n+ 10 collections · Extractible boîte noire"]
  end

  subgraph T2["TYPE 2 · INFRASTRUCTURE SYSTÈME (SY_ · N0)"]
    ZSY["SY_ (users)\nComptes, auth, sessions révoquées,\nidempotence · Zone de repli par défaut"]
  end

  subgraph T3["TYPE 3 · GOUVERNANCE À CHAUD (REG_ · N0)"]
    ZREG["REG_ (administration)\nParamètres globaux/profil, audit,\nsnapshots, RBAC · Effet SSE global"]
  end

  subgraph T4["TYPE 4 · PROTO-MOTEUR TRANSVERSAL (FN_ · N2)"]
    ZFN["FN_ (financement)\nRègles tâches/enveloppes · 4 PROC_FN_*\n15 routes · Futur moteur facturation"]
  end

  ZREG -->|"Pilote formules M4 &\nM_interfaces"| ZM
  ZSY -->|"Fournit user_id (P5) &\nauth HTTP (M5)"| ZM
  ZSY -.->|"compteDuUser (rôle RBAC)"| ZREG
  ZFN -->|"S'appuie sur M8 (M_envelopes*)\n& M_EXT_2_enveloppes"| ZM
  ZREG -.->|"Seuils (ex. seuil.horizon.engage)\n& formules financement.*"| ZFN
```

## 6.3 Ce que toutes les zones techniques ont en commun : les 6 critères d'éligibilité

Malgré leurs quatre natures très différentes, `M_`, `SY_`, `REG_` et `FN_` partagent exactement **six propriétés structurelles**. Un futur besoin n'est éligible au statut de **zone technique** que s'il satisfait **simultanément ces 6 critères** :

1. **Transversalité prouvée (`≥ 2` sections ou toute la plateforme)** : son service est consommé par au moins deux sections métier distinctes, ou par l'infrastructure globale du site. Un besoin propre à une seule section reste dans cette section.
2. **Absence d'identité de section utilisateur (`technique: true`, `tone: null`)** : elle ne correspond pas à une grande promesse utilisateur autonome de type Astra ; ses effets apparaissent *à travers* les sections métier ou dans l'espace d'administration.
3. **Inversion de dépendance stricte (`P3`)** : les sections métier peuvent dépendre de la zone technique (ou s'y enregistrer par extension), mais **la zone technique n'importe jamais de code d'une section métier consommatrice**.
4. **Souveraineté propre en données et/ou en traitements (`P2`)** : elle dispose de son propre préfixe de nommage réservé (`<ZONE>_*`, et le cas échéant `PROC_<ZONE>_*` / `<ZONE>_res_*`), dans lequel elle seule écrit.
5. **Contrat d'interface explicite et découplé** : les consommateurs dialoguent avec elle par des contrats nommés stables (extensions déclaratives comme `financementTargets`, bus `M_EXT_`, lectures nommées `M_lectures` ou routes dédiées).
6. **Gouvernance et auditabilité autonomes** : son intégrité est vérifiable indépendamment des écrans (ex. `controle:moteur` pour `M_`, `FN-01` pour `FN_`, `REG_settings_journal` pour `REG_`, vérifications de session et d'idempotence pour `SY_`).

## 6.4 Détecter très tôt si une évolution exige une nouvelle zone technique

Dans la vie future de Forecast, de grands chantiers vont apparaître : gestion documentaire/pièces justificatives (`DOC_`), moteur de notifications multi-canal (`NT_`), connecteur d'agrégation bancaire (`BK_`), moteur de facturation externe (`FAC_`), etc. Pour décider **dès la phase de conception** — avant d'écrire la première table — s'il faut créer une nouvelle zone technique ou ranger le besoin ailleurs, on suit cet arbre de décision :

```mermaid
flowchart TD
  Q0["Nouvelle capacité à introduire dans la plateforme"] --> Q1{"1. Est-ce une brique 100 % générique\nréutilisable hors Forecast (ou brique de\nprévision financière universelle) ?"}
  Q1 -->|Oui| R_MOT["RANGER DANS LE MOTEUR\n(M_ en base, m_ en JavaScript)\nM1–M5 (général) ou M6–M10 (prévision)\n+ raccordement via M_EXT_"]
  Q1 -->|Non| Q2{"2. Est-ce un métier spécialisé hors du\ncœur du socle (ex. PRINCE2, outil expert) ?"}
  Q2 -->|Oui| R_AA["APPLICATION AUTONOME HORS-SOCLE (AA_{SEC}_)\nStockage isolé · Jonction E/S encadrée (Tome 8)"]
  Q2 -->|Non| Q3{"3. Sert-elle une seule section métier\nexistante (MQ_, MP_, MB_, PT_, CL_) ?"}
  Q3 -->|Oui| R_SEC["INTÉGRER DANS LA SECTION EXISTANTE\nNouvelle table / vue / PROC_{SEC}_*"]
  Q3 -->|Non| Q4{"4. Porte-t-elle une nouvelle grande\npromesse utilisateur de premier plan ?"}
  Q4 -->|Oui| R_NSEC["CRÉER UNE NOUVELLE SECTION MÉTIER\nPréfixe 2 lettres · order 6..69 · tone & flux déclarés"]
  Q4 -->|Non| Q5{"5. Sert-elle ≥ 2 sections (ou tout le site),\navec inversion de dépendance et données/\ncalculs souverains ?"}
  Q5 -->|Oui| R_ZTEC["CRÉER UNE NOUVELLE ZONE TECHNIQUE (XX_)\ntechnique: true · tone: null · order 71..98\nSuivre le processus d'homologation en 7 étapes"]
  Q5 -->|Non| R_REV["REQUALIFIER LE BESOIN\nProbablement un simple réglage (REG_)\nou une composition N3 (BPM)"]
```

Deux signaux d'alerte permettent de repérer très tôt une future zone technique :
- **Signal 1 — Deux sections veulent créer chacune leur propre copie d'un même mécanisme** (par exemple, `MQ_` veut attacher des justificatifs PDF aux dépenses *et* `MP_` veut attacher des devis PDF aux projets → naissance d'une zone technique documentaire transverse `DOC_` plutôt que deux tables parallèles).
- **Signal 2 — Un module transverse grossit au point de porter ses propres objets, états et procédures SQL** (exactement ce qui s'est produit pour le financement `FN_`, et ce qui pourrait se produire demain pour une facturation légale ou une synchronisation bancaire).

## 6.5 Règles et processus complet en 7 étapes pour créer une nouvelle zone technique

Créer une nouvelle zone technique est un acte structurant d'architecture. Pour préserver la symétrie du socle et tous les garde-fous automatisés, la mise en place suit obligatoirement **7 étapes ordonnées** :

1. **Étape 1 — Qualification, choix du type et réservation du préfixe** :
   - Valider les 6 critères d'éligibilité (§6.3) et identifier la strate exacte : **`N0`** (infrastructure système ou gouvernance, comme `SY_` / `REG_`) ou **`N2`** (middleware moteur transverse, comme `FN_`).
   - Choisir un préfixe court de **2 à 3 lettres majuscules** (`XX_` ou `XXX_`). **Interdictions absolues** : jamais `M_` (réservé au Moteur), jamais `AA_` (réservé aux applications autonomes), jamais un préfixe déjà pris (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `FN_`, `REG_`, `SY_`).
   - Attribuer un numéro `order` libre dans la plage technique **`71` à `98`** (entre `M_` en `70` et `SY_` en `99`).
2. **Étape 2 — Déclaration dans le catalogue souverain (`shared/sections.json`)** :
   - Ajouter l'entrée officielle avec `technique: true`, `tone: null`, `promise`, `decides` et `collections`.
   - Mettre à jour le miroir typé côté Angular (`web/src/app/platform/sections.ts`) pour maintenir le test de bijection `sections.spec.ts` au vert.
3. **Étape 3 — Création du module serveur et des contrats d'inversion de contrôle** :
   - Créer `api/src/modules/<nom>/` avec son niveau (`0` ou `2`), `role: 'transverse'` si `N2`, et une liste `dependsOn` **strictement descendante** (aucune dépendance vers une section métier consommatrice).
   - Définir les points d'extension par lesquels les sections consommatrices viendront se brancher (à l'image de `financementTargets` et `financementPeriod`), ainsi que les kinds Object Management (`prefix` de 3 lettres unique).
4. **Étape 4 — Modélisation physique dans PostgreSQL** :
   - Déclarer les collections et colonnes typées dans `base-de-donnees/schema/declarations.mjs` (et les éventuelles tables détail 1-à-1 / 1-à-N dans `details.mjs`).
   - Trancher explicitement le partitionnement : **partitionné par `user_id`** (cas standard multi-utilisateur, `P5`) ou **système pur (`PURE_SYSTEM_COLLECTIONS`, `user_id IS NULL`)** si la donnée gouverne tout le site.
   - Déclarer les listes d'états fermées et transitions légales dans `shared/produit/etats.mjs` (qui génère automatiquement les `CHECK` PostgreSQL et `M_transitions`).
5. **Étape 5 — Branchement au Moteur et à la Transmission Générale (`M_EXT_`)** :
   - Si la zone effectue des calculs SQL : créer son fichier numéroté dans `base-de-donnees/objets/`, écrire les traitements pré-compilés via `M_PROC_declarer_traitement` (`@formule`), et déclarer chaque procédure via `M_PROC_declarer_procedure('<ZONE>', '<nom>', ...)` — ce qui génère automatiquement `PROC_<ZONE>_<nom>`, `<ZONE>_res_<nom>`, `PROC_<ZONE>_lot` et l'entrée `M_lectures` (invalidation O(1) via `M_versions`).
   - Si la zone consomme ou enrichit un organe moteur : passer exclusivement par les bus `M_EXT_0_*` / étages `M_EXT_1..2_*` et extensions `M_EXT_<C|G|H|T|L>_*` (jamais de SQL métier dans `base-de-donnees/moteur/`).
6. **Étape 6 — Sonde d'intégrité, garde-fous et certification complète** :
   - Écrire une sonde `checks()` dédiée dans le module (ex. `XX-01`) vérifiant ses invariants de cohérence.
   - Vérifier la compatibilité de `controle:moteur`, `controle:chub`, `controle:calculs-js`, `base:verifier`, et passer `livrer:certifier` (incluant test d'isolation `P1`–`P6` et rechargement sans perte d'une base existante).
7. **Étape 7 — Homologation dans la Bible `CHUB`** :
   - Inscrire la nouvelle zone dans le **Tome 5** (Chapitre 6 + Annexe D & F), référencer ses éventuelles demandes dans le **Tome 0**, et ajouter ses symptômes/sondes au **Tome 6**.

```mermaid
flowchart LR
  E1["1 · Qualification\n6 critères · Strate N0/N2\nPréfixe XX_ (order 71..98)"]
  E2["2 · Catalogue\nshared/sections.json\n+ sections.ts (spec verte)"]
  E3["3 · Module API\napi/src/modules/{nom}/\nInversion de contrôle P3"]
  E4["4 · Schéma PG\ndeclarations.mjs / details.mjs\nPartitionné vs PURE_SYSTEM"]
  E5["5 · Moteur & M_EXT_\nPROC_XX_* + XX_res_*\nPistons & leviers M_EXT_"]
  E6["6 · Garde-fous\nSonde XX-01 · P1..P6\ncontrole:moteur & certifier"]
  E7["7 · Bible CHUB\nTome 5 · Tome 0 · Tome 6"]

  E1 --> E2 --> E3 --> E4 --> E5 --> E6 --> E7
```

---

# 7. Le Module Moteur de Financement (`FN_`) : anatomie complète de bout en bout

> **Note de lecture autonome** : ce chapitre constitue la monographie complète et autonome du moteur de financement **`FN_`**. Il couvre tout son périmètre : son architecture bicouche (`M8` + `FN_`), son modèle de données relationnel, la naissance et le régime des enveloppes, la ventilation sur les tâches et la valorisation horaire, le workflow croisé demandes ↔ `awaiting-life` ↔ dépassements ↔ facturation, les retours automatiques sur tâche terminée, le protocole d'abandon déterministe, les 4 procédures `PROC_FN_*` et sa trajectoire vers un futur moteur autonome de facturation.

## 7.1 Identité, rôle central et architecture bicouche (`M8` + `FN_`)

Le financement est l'un des mécanismes les plus puissants et les plus originaux de RJS Forecast : il permet de **donner un cadre financier vivant et gouverné à n'importe quel objet éligible** (aujourd'hui chaque *Projet de la vie*, demain potentiellement d'autres cibles), sans jamais mélanger les comptes du projet avec la trésorerie quotidienne ni perdre la maîtrise du budget global.

Pour obtenir à la fois une **puissance maximale** et un **découplage total**, le financement est bâti sur une **architecture bicouche** :
- **Couche basse — L'organe `M8` dans le Moteur Forecast (`M_`)** : fournit le stockage générique réutilisable (`M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments`), les primitives SQL pures (`M_FUNC_enveloppe_active`, `M_FUNC_enveloppe_flux`, étage 2 **`M_EXT_2_enveloppes`**) et l'adaptateur terminologique **`M_EXT_T_enveloppe`**. À cet étage, il n'existe aucun mot produit : ni « projet », ni « tâche », ni `'cycle'`, ni `'patrimoine'`, ni `'awaiting-life'`.
- **Couche haute — Le middleware transverse `FN_` (`api/src/modules/financement/`, niveau `N2`, `role: 'transverse'`)** : spécialise `M8` pour l'univers Forecast. Il ajoute la table détail 1-à-1 **`FN_envelope_rules`**, les **4 procédures pré-compilées** (`10-financement-fn.sql` → `PROC_FN_enveloppes`, `PROC_FN_ventilations`, `PROC_FN_abandon`, `PROC_FN_reglements` et leurs caches `FN_res_*`), **15 routes HTTP** propres (`/api/financement/*`) et la sonde d'intégrité permanente **`FN-01`**.

Fait architectural capital : **`financement` ne dépend que d'un seul module : `users` (`dependsOn: ['users']`)**. Il n'importe ni `core`, ni `budget`, ni `patrimoine`, ni `cycle`, ni `bpm`. Tout dialogue avec les projets et les périodes passe par **deux points d'extension par inversion de contrôle** :
- **`financementTargets`** : chaque consommateur déclare son adaptateur de cible. Pour les *Projets de la vie*, c'est `api/src/modules/budget/funding-fn-bridge.mjs` qui enregistre la cible **`targetType: 'coreProject'`** avec ses 6 callbacks (`resolveTarget`, `syncEnvelope`, `onRequestApproved`, `onReturnTriggered`, `onEnvelopeAbandoned`, `onEnvelopeClosed`), ainsi que l'extension `provisionProjectEnvelope` appelée par `core.buildProject`.
- **`financementPeriod`** : fourni par `bpm/project-figures.mjs` pour résoudre la période active d'un utilisateur et fixer automatiquement la date de facturation (`billingDate = period.end`) d'un dépassement autorisé.
- **`M_EXT_T_enveloppeProjet`** : instanciation du traducteur moteur `M_EXT_T_enveloppe` qui traduit en continu le vocabulaire neutre de `M8` (`'awaiting-funder'`, `'remaining'`, `'spent'`) vers le vocabulaire Forecast (`'awaiting-life'`, `'time-left'`, `'time-spent'`).

## 7.2 Modèle de données complet du financement (`M8` + `FN_` + ancrage métier)

Toute la mécanique de financement repose sur **six tables physiques coordonnées** (cinq en `M_` + une table détail `FN_`), reliées proprement aux objets consommateurs (`MP_core_projects`, `MP_tasks`, `MB_budgets`, `MQ_operations`) :

- **`M_envelopes`** *(préfixe ID `env`)* : l'entité reine. Porte `targetType` (`'coreProject'`), `funderType`/`funderId` (le budget parent financeur), `fundingSource` (`'cycle'` ou `'patrimoine'`), `amountCents` (null tant que hors régime), `allocationDate`, `status` (`'active'`, `'abandoned'`, `'closed'`), `abandonedAt`, `abandonReason`.
- **`FN_envelope_rules`** *(table détail 1-à-1 sur `M_envelopes`, `ON DELETE CASCADE`)* : porte les **4 réglages métier projets/tâches** de l'enveloppe : `taskFundingRequired` (booléen : financement de tâche requis), `taskCostMode` (`'time-left'` ou `'time-spent'`), `hourlyRateCents` (taux horaire optionnel) et `essential` (projet essentiel).
- **`M_envelope_abandonments`** *(table détail 1-à-1 sur `M_envelopes`, `ON DELETE CASCADE`)* : conserve la photographie exacte et auditable du dernier abandon exécuté (dotation avant/après, montant libéré, nombre de demandes/dépassements/retours annulés, dépassement éventuellement retaillé).
- **`M_envelope_requests`** *(préfixe ID `fnr`)* : demandes de part de budget formulées par un sous-élément (`requesterType: 'task'`, `requesterId`, `amountCents`, `status`, `overrunId` optionnel pointant vers un dépassement déclenché).
- **`M_envelope_overruns`** *(préfixe ID `fno`)* : dépassements de plafond (`amountCents`, `reason`: `'ventilation'` ou `'reglement'`, `status`, `requestId` optionnel, `periodKey`, `billingDate`, `billedAt`, `cancelledAt`).
- **`M_envelope_returns`** *(préfixe ID `fnx`)* : promesses de retour financier attachées à un élément source (`sourceType: 'task'`, `sourceId`, `label`, `amountCents`, `cadence`, et trace scellée de déclenchement `createdEntryType`, `createdEntryId`, `triggeredAt`, `cancelledAt`).

```mermaid
erDiagram
  M_envelopes ||--|| FN_envelope_rules : "regles metier 1-a-1 (CASCADE)"
  M_envelopes ||--o| M_envelope_abandonments : "trace abandon 1-a-1 (CASCADE)"
  M_envelopes ||--o{ M_envelope_requests : "demandes de part (fnr)"
  M_envelopes ||--o{ M_envelope_overruns : "depassements (fno)"
  M_envelopes ||--o{ M_envelope_returns : "retours promis (fnx)"
  M_envelope_requests |o..o| M_envelope_overruns : "lien croise awaiting-life"
  MP_core_projects ||--|| M_envelopes : "envelopeId unique 1-a-1"
  MP_core_projects ||--o{ MP_tasks : "sous-elements (requesterId)"
  MP_core_projects ||--o| MB_budgets : "budget standard associe"
  MB_budgets ||--o{ MQ_operations : "flux reels & prevus"

  M_envelopes {
    text id PK
    text targetType
    text funderId
    text fundingSource
    bigint amountCents
    date allocationDate
    text status
  }
  FN_envelope_rules {
    text parent_id PK
    boolean taskFundingRequired
    text taskCostMode
    bigint hourlyRateCents
    boolean essential
  }
  M_envelope_requests {
    text id PK
    text envelopeId FK
    text overrunId FK
    text requesterType
    text requesterId
    bigint amountCents
    text status
  }
  M_envelope_overruns {
    text id PK
    text envelopeId FK
    text requestId FK
    bigint amountCents
    text reason
    text status
    date billingDate
  }
  M_envelope_returns {
    text id PK
    text envelopeId FK
    text sourceType
    text sourceId
    bigint amountCents
    text cadence
    text createdEntryId
  }
```

## 7.3 Mécanismes de création, dotation, régime et cycle de vie d'une enveloppe

### 7.3.1 Naissance d'une enveloppe : provisionnement automatique 1-à-1 vs création directe
Une enveloppe peut naître selon deux chemins strictement encadrés par Object Management (`P2` : seul le module `financement` écrit dans `M_envelopes`) :
1. **Provisionnement automatique 1-à-1 à la création d'un projet** (cas nominal dans RJS Forecast) : dès que `core.buildProject` crée un nouveau projet (hors racine du projet de vie), il appelle l'extension **`provisionProjectEnvelope`** déclarée par `budget/funding-fn-bridge.mjs`. Dans la **même transaction PostgreSQL atomique**, `financement.buildEnvelope` crée l'enveloppe (`status: 'active'`, `targetType: 'coreProject'`, `FN_envelope_rules` initialisé) et retourne `envelopeId` + `envelopeAmountCents` que `core` enregistre immédiatement sur `MP_core_projects`. Un projet et son enveloppe naissent donc ensemble, tout ou rien.
2. **Création directe générique (`POST /api/financement/envelopes`)** : commande idempotente (`requestKey`) permettant de créer une enveloppe pour n'importe quel `targetType` enregistré dans `financementTargets` — préparant nativement l'ouverture à de futurs objets financés.

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant CH as Goulet CHUB / BPM (N3)
  participant CR as Module core (N1)
  participant BR as Pont budget/funding-fn-bridge (N2)
  participant FN as Module financement FN_ (N2)
  participant PG as PostgreSQL (M8 + FN_ + MP_ + MB_)

  U->>CH: Crée un projet financé (titre, montant 1 200 €, source cycle)
  CH->>CR: buildProject(tx, input, options) — Transaction unique BEGIN
  CR->>BR: Extension provisionProjectEnvelope(tx, options)
  BR->>FN: buildEnvelope(tx, targetType='coreProject', amount=1200, source='cycle')
  FN->>PG: INSERT M_envelopes (env_...) + INSERT FN_envelope_rules (1-à-1)
  FN->>BR: Callback syncEnvelope(tx, env)
  BR-->>CR: Retourne envelopeId + envelopeAmountCents
  CR->>PG: INSERT MP_core_projects (avec envelopeId & envelopeAmountCents)
  CH->>PG: INSERT MB_budgets (role='standard', coreProjectId, parentBudgetId)
  PG-->>U: COMMIT atomique · Projet, budget et enveloppe prêts ensemble
```

### 7.3.2 Hors régime vs En régime (`M_FUNC_enveloppe_active`) et états de santé
Une distinction fondamentale structure tout le module `FN_` :
- **Enveloppe hors régime (`regime = false`, `state = 'unallocated'`)** : créée sans montant attribué (`amountCents IS NULL` ou `allocationDate IS NULL`). Un projet peut ainsi exister et s'organiser librement avant d'être financé. **Règle d'or** : il est strictement interdit de poser une enveloppe à **`0 €`** (`409 FORBIDDEN_BY_RULE`) — soit l'enveloppe reste hors régime (`null`), soit elle reçoit un montant strictement positif.
- **Enveloppe en régime (`regime = true`)** : dès qu'un montant `> 0` et une `allocationDate` sont posés (à la création ou plus tard via `updateEnvelope`), l'enveloppe active tous ses contrôles et calcule son **plafond effectif** : `ceilingCents = allocationCents + approvedOverrunCents`. PostgreSQL classe alors en permanence sa santé dans l'un de ces trois états :
  - **`'ok'`** : aucun dépassement accordé en cours et dépenses engagées `<= ceilingCents` ;
  - **`'at-risk'`** : les dépenses engagées (`engagedCents`, incluant les occurrences récurrentes de charges sur l'horizon réglé `seuil.horizon.engage` de 365 jours par défaut) dépassent le plafond ;
  - **`'deficit'`** : au moins un dépassement autorisé (`approvedOverrunCents > 0`) n'est pas encore consolidé/facturé.

### 7.3.3 Verrou de source de financement et 3 gardes plancher à la modification (`applyEnvelopeUpdate`)
Lorsqu'une enveloppe active est modifiée, PostgreSQL (`PROC_FN_enveloppes`) protège quatre invariants inviolables avant le `COMMIT` :
1. **Verrouillage irréversible de `fundingSource`** : une enveloppe peut basculer librement entre `'cycle'` et `'patrimoine'` tant qu'elle n'a réglé aucune charge. Dès que `regime = true` et `hasPaid = true` (premier règlement postérieur à `allocationDate`), `fundingSourceLocked` passe à `true` : la source est verrouillée définitivement (`409 FORBIDDEN_BY_RULE`).
2. **Plancher des dépassements déjà facturés (`billedOverrunCents`)** : impossible de réduire `amountCents` sous la somme des dépassements déjà consolidés dans l'enveloppe.
3. **Plancher des parts ventilées (`minAllocationForSharesCents`)** : après simulation sur le brouillon SQL, si `sharesOverCeilingCents > 0`, la baisse est refusée tant que les parts de tâches n'ont pas été réduites d'abord.
4. **Plancher des dépenses réglées (`minAllocationForPaidCents`)** : si `paidOverCeilingCents > 0`, la baisse est refusée car l'argent a déjà été effectivement payé.

### 7.3.4 Cycle d'état d'une enveloppe (`active` ↔ `abandoned` → `closed`)
Toute enveloppe obéit à un graphe de transitions verrouillé dans `M_transitions` (`shared/produit/etats.mjs`) :
- **`active` → `abandoned`** : déclenche le protocole chirurgical d'abandon (§7.7). L'enveloppe n'accepte plus d'écriture métier tant qu'elle reste abandonnée.
- **`abandoned` → `active`** (`resumeEnvelope`) : **reprise réversible** qui réactive l'enveloppe, efface `abandonedAt`/`abandonReason`/`abandonment` et resynchronise la cible.
- **`active` ou `abandoned` → `closed`** (`closeEnvelope`) : **transition terminale irréversible** (ex. fin de vie 1-à-1 d'un projet). Elle est **refusée** s'il subsiste le moindre dépassement `'approved'` non facturé ; sinon, elle annule automatiquement les demandes ouvertes, refuse l'éventuel dépassement `'pending'`, annule les retours non déclenchés et notifie `onEnvelopeClosed`.

## 7.4 Ventilation sur les tâches, modes de coût et jauges (`PROC_FN_ventilations`)

Une fois l'enveloppe en régime, son montant peut être **ventilé en parts** sur des sous-éléments (les tâches `MP_tasks.allocatedShareCents`). La somme des parts ne peut jamais dépasser le plafond effectif (`availableCents = ceilingCents - sharesCents`), et toute modification de part passe par `syncTaskShareAndGauge` qui relit directement `PROC_FN_ventilations` (lecture `fnVentilations`) pour maintenir à jour les **3 colonnes financières** de chaque tâche : `allocatedShareCents`, `effectiveSpentCents` et `budgetGaugeCents` (jauge signée non bornée : `part - payé`).

De plus, `FN_envelope_rules` gouverne finement la manière dont le temps de travail se traduit en consommation budgétaire via deux modes traduits par `M_EXT_T_enveloppeProjet` :
- **Mode `'time-left'` (*Temps restant* — moteur `'remaining'`, mode par défaut)** : valorise la part restante à proportion des heures restantes par rapport aux heures prévues (`@formule(financement.resteSelonLeTemps)`), et calcule la valeur du temps consommé ainsi que l'équivalent heures des achats réels.
- **Mode `'time-spent'` (*Temps passé* — moteur `'spent'`)** : calcule le coût du temps passé directement en multipliant `spentHours` par `FN_envelope_rules.hourlyRateCents` (`@formule(financement.coutDuTempsPasse)`).

Enfin, pour empêcher qu'une tâche financée ne quitte son enveloppe en cassant la comptabilité, la garde déclarative **`M_EXT_G_DeplacementTacheFinancee`** bloque toute tentative de changer le `projectId` d'une tâche qui porte un financement.

## 7.5 Demandes de part, Dépassements, bascule `awaiting-life` et Facturation

C'est ici que réside le cœur décisionnel de `FN_` : la séparation rigoureuse entre **le niveau projet** (qui arbitre ses parts dans son plafond) et **le niveau projet de vie** (qui seul a le pouvoir d'accorder un dépassement de plafond).

### 7.5.1 Création et arbitrage d'une demande de part (`M_envelope_requests`)
- **Règle d'unicité** : un sous-élément `(requesterType, requesterId)` ne peut avoir **qu'une seule demande ouverte à la fois** sur une enveloppe (`UNIQUENESS_VIOLATION`, contrôlé aussi par la sonde `FN-01`).
- **Création (`createRequest`)** : la demande naît au statut **`'pending'`** (*À valider par le projet*).
- **Décision (`decideRequest`)** :
  - Si **`refuse`** ou **`cancel`** : la demande passe à `'refused'` ou `'cancelled'` (terminaux) ; si elle était déjà liée à un dépassement `'pending'`, celui-ci est refusé dans la même transaction.
  - Si **`approve`** : `FN_` interroge PostgreSQL (`PROC_FN_ventilations.requestOverCeilingCents`) pour mesurer si la demande tient dans le plafond effectif :
    - **Cas A — Ça tient (`requestOverCeilingCents <= 0`)** : la demande passe immédiatement à **`'approved'`**, et le callback **`onRequestApproved`** attribue la part et recalcule la jauge de la tâche dans la même transaction.
    - **Cas B — Ça déborde (`requestOverCeilingCents > 0`)** : la demande **ne peut pas être accordée seule par le projet**. `FN_` crée automatiquement un dépassement lié dans `M_envelope_overruns` (`reason: 'ventilation'`, `amountCents = requestOverCeilingCents`, `status: 'pending'`), renseigne `request.overrunId`, et bascule la demande au statut **`'awaiting-life'`** (*Autorisation du budget du projet de vie attendue*).

### 7.5.2 Arbitrage d'un dépassement (`M_envelope_overruns`) et réexamen automatique
Un dépassement peut naître soit automatiquement depuis une demande qui déborde (`reason: 'ventilation'`), soit directement lors d'une dépense ou d'une demande explicite (`createOverrun`, `reason: 'reglement'` ou `'ventilation'`, impossible hors régime). **Règle d'unicité absolue** (hors profil `allowMultiplePendingOverruns`) : une enveloppe ne peut avoir **qu'un seul dépassement `'pending'` à la fois** (`F_EXT_G_onePendingOverrun`).

Lors de l'arbitrage par le budget de vie (`decideOverrun`) :
- **Si refusé (`'refused'`) ou annulé (`'cancelled'`)** : toute demande liée en `'awaiting-life'` prend immédiatement le même statut terminal.
- **Si autorisé (`'approved'`)** :
  1. `approvalPatch` interroge l'extension **`financementPeriod`** pour fixer `billingDate = period.end` et `periodKey = period.key`. Le plafond effectif de l'enveloppe augmente immédiatement (`ceilingCents = allocationCents + approvedOverrunCents`) et son état passe à `'deficit'` (moyens réservés, pas encore facturés).
  2. Si une demande attendait en `'awaiting-life'`, PostgreSQL réévalue instantanément `requestTopUpOverCeilingCents` :
     - Si **`<= 0`** : la demande passe automatiquement à **`'approved'`** et `onRequestApproved` met à jour la tâche !
     - Si **`> 0`** (cas rare où la ventilation d'autres tâches a bougé entre la création du dépassement et son approbation) : `FN_` protège le plafond en repassant proprement la demande à **`'pending'`** (`overrunId = null`) et retourne un message `notice` expliquant exactement combien il manque encore.

### 7.5.3 Consolidation / Facturation à échéance (`billOverruns`)
Un dépassement `'approved'` est une autorisation temporaire rattachée à une échéance (`billingDate`, fin du cycle courant). Tant qu'il n'est pas facturé, il remonte dans `M_EXT_0_points` (branche 2) lors de la clôture du cycle.

Dès que `billingDate <= today` (ou sans date de blocage), **`billOverruns`** exécute la consolidation atomique :
1. Relit depuis PostgreSQL `allocationAfterBillingCents = rawAmountCents + billableOverrunCents` ;
2. Met à jour `M_envelopes.amountCents` avec ce nouveau montant consolidé et notifie `syncEnvelope` ;
3. Passe chaque dépassement concerné au statut terminal **`'billed'`** (`billedAt = today`).

```mermaid
flowchart TB
  START(["Demande de part créée\nM_envelope_requests · status = pending"]) --> DEC_R{"Décision sur la demande\n(decideRequest)"}

  DEC_R -->|"refuse / cancel"| R_END["Demande : refused ou cancelled\n(si overrun pending lié → refused)"]
  DEC_R -->|"approve"| CHK_PLAF{"SQL PROC_FN_ventilations :\nrequestOverCeilingCents ≤ 0 ?"}

  CHK_PLAF -->|"Oui (tient dans le plafond)"| R_OK["Demande : approved\n→ Callback onRequestApproved\n→ MAJ MP_tasks (part + jauge)"]
  CHK_PLAF -->|"Non (déborde de X €)"| WAIT["Création auto M_envelope_overruns\n(reason=ventilation, status=pending, amount=X €)\nDemande passe à : awaiting-life"]

  OVR_DIR(["Ou dépassement direct\n(reason=reglement / ventilation)\nstatus = pending"]) --> DEC_O
  WAIT --> DEC_O{"Arbitrage Projet de vie\n(decideOverrun)"}

  DEC_O -->|"refuse / cancel"| O_NO["Overrun : refused / cancelled\n→ Demande awaiting-life liée :\nrefused / cancelled"]
  DEC_O -->|"approve"| O_OK["Overrun : approved\nbillingDate = fin du cycle (financementPeriod)\nPlafond grimpe : allocation + approvedOverrun"]

  O_OK --> RECHK{"Si demande awaiting-life liée :\nrequestTopUpOverCeilingCents ≤ 0 ?"}
  RECHK -->|"Oui"| R_OK2["Demande → approved\n→ Callback onRequestApproved"]
  RECHK -->|"Non (ventilation modifiée)"| R_BACK["Demande → retour à pending (overrunId=null)\n+ notice explicative"]

  O_OK --> BILL{"Échéance atteinte :\nbillingDate ≤ today\n(billOverruns / Clôture)"}
  BILL --> BILLED["Overrun → billed (terminal)\nM_envelopes.amountCents += billableOverrunCents\n→ Callback syncEnvelope"]
```

## 7.6 Retours programmés (`M_envelope_returns`) et déclenchement automatique sur tâche terminée

Un projet financé ne consomme pas seulement de l'argent : l'achèvement d'une tâche peut aussi **générer un retour financier au profit du budget de vie parent** (vente d'un bien, subvention reçue à la livraison, loyer mensuel démarrant à la fin des travaux).

Le cycle complet d'un retour programmé comporte trois temps :
1. **Paramétrage (`setReturn`)** : une promesse de retour par `(envelopeId, sourceType, sourceId)` dans `M_envelope_returns`, avec son `label`, son `amountCents > 0` et sa **`cadence`** (`'once'` ponctuel, ou `'weekly'` / `'monthly'` / `'yearly'`). Passer `amount: null` annule proprement le retour (`cancelledAt = today`) tant qu'il n'a pas encore été déclenché.
2. **Déclenchement automatique dans la même transaction** : dès qu'une tâche passe au statut **`'done'`**, le hook déclaratif **`M_EXT_H_RetourTacheTerminee`** (ou un appel explicite `POST /api/financement/returns/:id/trigger`) invoque le callback **`onReturnTriggered`** de l'adaptateur `coreProject` :
   - Si `cadence === 'once'` : crée un mouvement de revenu planifié (`MQ_operations`, `direction: 'income'`) dans le budget parent (`parentBudgetId`), classé sur `std:autresRevenus` ;
   - Si `cadence` est récurrente : crée une récurrence de revenu (`MB_recurrences`) démarrant à la date du jour dans le budget parent.
3. **Scellement anti-doublon définitif** : `FN_` inscrit `createdEntryType`, `createdEntryId` et `triggeredAt` sur `M_envelope_returns`. Une fois déclenché (`isTriggeredReturn`), le retour devient **strictement immuable** : impossible de le modifier, de le supprimer ou de le déclencher une seconde fois.

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant CR as Module core (MP_tasks)
  participant HK as Hook M_EXT_H_RetourTacheTerminee
  participant FN as Module financement (M_envelope_returns)
  participant BR as Adaptateur budget (onReturnTriggered)
  participant PG as PostgreSQL (MQ_ / MB_ / M8)

  U->>CR: Passe la tâche à status = 'done' (Transaction unique BEGIN)
  CR->>HK: OM déclenche le hook post-mutation dans la portée P1
  HK->>FN: Vérifie l'existence d'un retour actif non déclenché pour (envelopeId, taskId)
  FN->>BR: Appelle adapter.onReturnTriggered(tx, envelope, ret)
  alt cadence = 'once' (ponctuel)
    BR->>PG: INSERT MQ_operations (income, planned, budgetId=parentBudgetId)
  else cadence = 'weekly' | 'monthly' | 'yearly'
    BR->>PG: INSERT MB_recurrences (income, firstDate=today, budgetId=parentBudgetId)
  end
  BR-->>FN: Retourne createdEntryType + createdEntryId + effet utilisateur
  FN->>PG: UPDATE M_envelope_returns (createdEntryType, createdEntryId, triggeredAt)
  Note over FN,PG: Retour désormais scellé (immuable · 0 risque de doublon)
  PG-->>U: COMMIT atomique · Tâche terminée + Revenu créé au budget de vie
```

## 7.7 Le protocole d'abandon d'enveloppe (`FUNC_FN_abandon` & `abandonEnvelope`)

Abandonner un projet en cours de route est l'une des opérations comptables les plus délicates d'un outil de prévision : le projet a peut-être déjà dépensé 350 € sur une enveloppe de 1 000 €, accumulé deux dépassements autorisés de 100 € et 200 €, ouvert une demande de part et programmé un retour. Comment rendre au budget de vie **exactement l'argent non consommé** sans jamais casser ce qui a déjà été payé ni ce qui a déjà été facturé ?

`FN_` résout ce problème de manière **100 % déterministe en base de données** avant toute écriture :
1. **Planification SQL exacte (`PROC_FN_enveloppes` + `FUNC_FN_abandon`)** :
   - Calcule la dotation minimale conservée après abandon (`allocationAfterAbandonCents`, via `@formule(financement.enveloppeApresAbandon)`) ;
   - Calcule le besoin résiduel éventuel à couvrir par des dépassements (`abandonNeedCents = greatest(0, paidCents - allocationAfterAbandonCents)`) et le montant total libéré (`releasedByAbandonCents`) ;
   - Trie tous les dépassements `'approved'` par ordre chronologique strict (`coalesce(decidedAt, requestedAt), createdAt`) et attribue à chacun l'une de ces **3 décisions mathématiques** :
     - **`kept`** : conservé intégralement car nécessaire pour couvrir les paiements déjà effectués ;
     - **`trimmed`** : retaillé exactement au centime près (`keptCents`) s'il chevauche la frontière de `abandonNeedCents` ;
     - **`cancelled`** : annulé intégralement car devenu inutile après arrêt du projet.
2. **Exécution atomique en 7 gestes synchronisés (`abandonEnvelope` via `M_EXT_L_muter`)** : dans une seule transaction `REPEATABLE READ`, `FN_` annule les demandes ouvertes (`cancelled`), refuse les dépassements `'pending'` (`refused`), annule les dépassements excédentaires (`cancelled`), retaille l'éventuel dépassement pivot (`amountCents = trimmed.amountCents`), annule les retours non encore déclenchés (`cancelledAt = today`), ramène `M_envelopes.amountCents` à `allocationAfterCents` avec `status = 'abandoned'` et sauvegarde l'aperçu complet dans `M_envelope_abandonments`, puis notifie `syncEnvelope` et `onEnvelopeAbandoned`.

```mermaid
flowchart LR
  IN["Demande d'abandon\n(abandonEnvelope)"] --> SQL["1 · Calcul SQL déterministe\nPROC_FN_enveloppes + FUNC_FN_abandon\n(tri chronologique des overruns approved)"]
  SQL --> PLAN["Plan d'abandon exact :\n• allocationAfterCents & releasedCents\n• Overruns : kept / trimmed / cancelled\n• Demandes ouvertes & retours à annuler"]
  PLAN --> TX1["2 · Nettoyage enfants FN_\n• Demandes ouvertes → cancelled\n• Overrun pending → refused\n• Overruns excédentaires → cancelled\n• Overrun pivot → retaillé (keptCents)\n• Retours non déclenchés → cancelledAt"]
  TX1 --> TX2["3 · Bascule enveloppe\nM_envelopes : status='abandoned'\namountCents = allocationAfterCents\n+ trace dans M_envelope_abandonments"]
  TX2 --> TX3["4 · Callbacks cible (P2)\nsyncEnvelope + onEnvelopeAbandoned\n→ COMMIT atomique (tout ou rien)"]
```

## 7.8 Les 5 moteurs de calcul SQL `PROC_FN_*`, caches `FN_res_*` et sonde `FN-01`

Le fichier `base-de-donnees/objets/10-financement-fn.sql` illustre parfaitement la pureté de la Transmission Générale : **il ne contient aucune mention directe des tables `MP_`, `MB_` ou `MQ_`**. Il consomme exclusivement les primitives moteur `M8` (`M_EXT_2_enveloppes`, `M_FUNC_enveloppe_flux`), le bus d'admission `M_EXT_0_elements`, la table détail `FN_envelope_rules`, les tables `M_envelope_*` et les formules pré-compilées `@formule(financement.*)` de `M4`.

Cinq procédures auto-générées (enregistrées par `M_PROC_declarer_procedure`, ouvertes en un seul lot 2-RTT `PROC_FN_lot` et invalidées en O(1) via `M_versions`) fournissent 100 % des chiffres de financement du site :
1. **`PROC_FN_enveloppes` → `FN_res_enveloppes` (lecture `fnEnveloppes`)** : **39 colonnes** par enveloppe (régime, source, `fundingSourceLocked`, dotation initiale, dépassements accordés/facturés, plafond, parts, disponible, engagé, payé, reste, à payer, non engagé, demandes en attente, état `'unallocated'|'ok'|'at-risk'|'deficit'`, et les **12 gardes de commande** utilisées par `f_envelopes.mjs`, `f_decisions.mjs` et `abandonPlan`).
2. **`PROC_FN_ventilations` → `FN_res_ventilations` (lecture `fnVentilations`)** : **33 colonnes** par couple `(envelopeId, requesterId)` — part, engagé, payé, ouvert, sans fin, mode de coût `'time-left'`/`'time-spent'`, coût du temps passé, pourcentages temps/achats, équivalent heures achats, jauge calculée (`computedGaugeCents`), et les deux gardes de sur-plafond (`requestOverCeilingCents`, `requestTopUpOverCeilingCents`).
3. **`PROC_FN_abandon` → `FN_res_abandon` (lecture `fnAbandon`)** : plan chronologique `kept / trimmed / cancelled / keptCents` pour chaque dépassement autorisé de chaque enveloppe en régime.
4. **`PROC_FN_reglements` → `FN_res_reglements` (lecture `fnReglements`)** : vue au niveau de chaque règlement réel (`operationId`) pour contrôler en direct si un paiement dépasse la part de sa tâche (`overShareCents`), nécessite un dépassement (`grantOverrunCents`) ou franchit le plafond de l'enveloppe (`overCeilingCents`).
5. **`PROC_FN_sources` → `FN_res_sources` (lecture `fnSources`)** : synthèse agrégée par source de financement (`cycle` vs `patrimoine`, enveloppes actives, montants engagés et réglés).

En complément, la **sonde d'intégrité permanente `FN-01`** (`api/src/modules/financement/index.mjs`) vérifie en continu quatre invariants sur toutes les enveloppes d'une base : cohérence exacte entre `status = 'abandoned'` et `abandonedAt`, unicité d'au plus un dépassement `'pending'` par enveloppe, unicité d'au plus une demande ouverte par `(requesterType, requesterId)`, et cohérence bidirectionnelle de chaque lien croisé `request.overrunId ↔ overrun.requestId`.

```mermaid
flowchart LR
  subgraph ENT["ENTRÉES NEUTRES (Étage 0 · 0 fuite MP_/MB_/MQ_)"]
    E0["M_EXT_0_mouvements\nM_EXT_0_series\nM_EXT_0_liens_enveloppes\nM_EXT_0_elements"]
    MT["Tables M8 + FN_\nM_envelopes* + FN_envelope_rules"]
  end

  subgraph M8["MOTEUR FORECAST M8"]
    MF["M_FUNC_enveloppe_flux\nM_EXT_2_enveloppes"]
  end

  subgraph PFN["5 PROCÉDURES PRÉ-COMPILÉES FN_ (10-financement-fn.sql · @formule)"]
    P1["PROC_FN_enveloppes\n→ FN_res_enveloppes (39 col.)"]
    P2["PROC_FN_ventilations\n→ FN_res_ventilations (33 col.)"]
    P3["PROC_FN_abandon\n→ FN_res_abandon (6 col.)"]
    P4["PROC_FN_reglements\n→ FN_res_reglements (16 col.)"]
    P5["PROC_FN_sources\n→ FN_res_sources"]
  end

  subgraph OUT["CONSOMMATEURS & GARDE-FOUS"]
    API["16 routes /api/financement/*\nCommandes & gardes JS (0 calcul JS)"]
    CONS["Projets (MP_), Budget (MB_),\nClôture (CL_) & BPM (N3)"]
    CHK["Sonde d'intégrité FN-01\n+ Invalidation O(1) M_versions"]
  end

  E0 & MT --> MF
  MF & MT --> P1
  P1 & E0 & MT --> P2
  P1 & MT --> P3
  P1 & E0 --> P4
  P1 & E0 --> P5
  P1 & P2 & P3 & P4 & P5 --> API --> CONS
  API -.-> CHK
```

## 7.9 Trajectoire accomplie : coexistence Jambe 1 (`FN_`) et Moteur Autonome de Financement `F_` (`:3440` Option 3A)

Parce que `FN_` était déjà rigoureusement isolé en deux étages (`M8` générique en bas, `FN_` spécialisé au-dessus), sans dépendance vers `MP_`/`MB_`/`MQ_`/`PT_`/`CL_` et avec ses 16 routes `/api/financement/*`, l'extraction vers un moteur autonome a été **réalisée et livrée en V2.0** :
- **Sur la Jambe 1 (`:3410`)** : la façade middleware `N2` `FN_` garantit l'atomicité transactionnelle `REPEATABLE READ` (0 latence réseau entre une dépense `BPM`, sa jauge de tâche et son contrôle de dépassement).
- **En processus autonome (`:3440` · Option 3A · [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md))** : le **Moteur Autonome de Financement `F_`** (`f_moteur/`, 67 fichiers, 9 organes `F1`–`F9`, schéma PostgreSQL dédié `"Financement"` à 31 tables) est détaché de la Jambe 2 et exposé derrière le dispatcheur Bi-CHUB `:3400` pour porter son propre cycle de vie extractible boîte noire (financement, puis facturation).

---

# 8. Extraction boîte noire, installation sur base vierge et banc d'épreuve autonome du Moteur du site (`M_` + `m_shell`)

> **Campagne de validation** : **26 décembre 2026 (Lot 4)** — Extraction physique boîte noire hors du dépôt `RJS_Forecast_Socle` vers un dossier isolé externe (`/Users/rjsdesign/Developer/`), exécutée sur une instance **PostgreSQL 17.12** vierge dédiée (port isolé `55434`, base `m_moteur_banc`, aucun lien vers la base locale du site) et **Node.js 26.13.1**, avec le Moteur en version **`3.0.0`** (empreinte autonome `19505c490a40…`). Après relevé complet, l'instance PostgreSQL et le dossier d'extraction ont été arrêtés et intégralement supprimés.

## 8.1 Procédure reproductible d'extraction boîte noire et d'installation sur base vierge

Pour prouver que le Moteur du site peut réellement alimenter une application tierce (générique ou financière) sans emporter aucune pièce métier de RJS Forecast, la sortie boîte noire suit **six étapes strictes** :

1. **Copier exclusivement les trois dossiers moteur (`109` fichiers)** dans un répertoire vierge hors dépôt :
   - `base-de-donnees/moteur/` (**18 fichiers** : installateur autonome `base-de-donnees/moteur/m_autonome.mjs`, noyau SQL `base-de-donnees/moteur/m_noyau.sql`, 6 fichiers d'organes SQL `m_primitives.sql`, `m_temps.sql`, `m_enveloppes.sql`, `m_cycles.sql`, `m_cycles_clotures.sql`, `m_plafonds.sql`, compilateurs de schéma/extensions/versions, `base-de-donnees/moteur/m_installer_applications.mjs`),
   - `shared/moteur/` (**15 fichiers** : grammaire `shared/moteur/m_grammaire.mjs`, compilateur `@formule`, flux 4 classes, états/diagnostics/listes, temps civil, inscriptions),
   - `api/src/moteur/` (**76 fichiers** : manifeste `api/src/moteur/m_manifeste_moteur.mjs`, assemblage `api/src/moteur/m_index.mjs`, registre, portées `api/src/moteur/m_portee.mjs`, stockage partitionné/LRU, Object Management, réglages `REG_*` et `M_app_*`, lectures 2-RTT, HTTP `api/src/moteur/m_services/m_http.mjs`, bus CHUB `api/src/moteur/m_services/m_chub_bus.mjs`, organes `M6`–`M10`).
   - **Zéro fichier produit Forecast** : absence vérifiée de `shared/sections.json`, `shared/produit/`, `shared/applications/`, `api/src/modules/`, `api/src/produit/`, `base-de-donnees/schema/`, `base-de-donnees/objets/`, `base-de-donnees/installation/`, `web/` et `f_moteur/`.
2. **Installer l'unique dépendance externe (`pg`)** : dans le dossier extrait, un `package.json` ESM minimal et une copie physique de `pg` (sans aucun lien symbolique vers le dépôt). L'audit statique des imports confirme que **107 des 109 fichiers** n'importent rien hors des trois dossiers moteur, `node:*` et `pg` ; seuls `base-de-donnees/moteur/m_installer.mjs` et `base-de-donnees/moteur/m_recharger.mjs` (réservés au site Forecast complet) référencent le produit et ne sont jamais importés en mode autonome.
3. **Vérifier le repli autonome du catalogue des sections** : en l'absence de `shared/sections.json`, `api/src/moteur/m_services/m_sections.mjs` bascule automatiquement sur `M_CATALOGUE_SECTIONS_AUTONOME` qui définit uniquement les 3 sections techniques (`moteur:M_`, `reglages:REG_`, `systeme:SY_`).
4. **Initialiser un cluster PostgreSQL 17 vierge et un schéma vide** (`initdb`, `pg_ctl start`, `createdb`, `CREATE SCHEMA`). Aucune extension PostgreSQL particulière ni aucune table préalable n'est requise.
5. **Installer la base en une seule transaction** via `m_installerAutonome(pgUrl, { modules, formules, sqlScripts, lectures, extensionsSql })` (`base-de-donnees/moteur/m_autonome.mjs`) :
   - vérifie que le schéma cible est strictement vide (refus explicite sinon),
   - crée les **30 tables techniques `M_*`** (`M_TABLES_BASE`), les **6 tables de paramétrage/idempotence** (`REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`, `REG_settings_snapshots`, `REG_settings_rights`, `SY_creation_requests`) et les tables des collections déclarées par les modules hôtes via `M_EXT_C_schema` (avec colonnes techniques OM, contraintes `CHECK`, clés étrangères `DEFERRABLE INITIALLY DEFERRED` et index),
   - compile les **7 vues d'admission `M_EXT_0_*`** (branches fournies par `M_EXT_sql` ou vues vides typées) et installe automatiquement chaque organe SQL de `M_FICHIERS_ORGANES` dont toutes les tables requises existent,
   - exécute `sqlScripts`, attache les triggers O(1) `M_TRIG_ver_*` et les triggers de recompilation `@formule` (`M_PROC_attacher_triggers_versions`), et enregistre l'empreinte `@installation` dans `M_store`.
   - En présence d'applications `N3` déclarant des services `N2`, `installerApplications(client, applicationsDeclarees(registry, parameters))` (`base-de-donnees/moteur/m_installer_applications.mjs`) initialise `M_app_signatures` et `M_app_module_params`.
6. **Monter le `m_shell` et la couche HTTP** via `m_creerMoteur({ pgUrl, modules, partitionCache })` (`api/src/moteur/m_index.mjs`) puis `createHttpHandler(socle, { authMode })` (`api/src/moteur/m_services/m_http.mjs`).

```mermaid
flowchart LR
  EXT["Extraction boîte noire\n3 dossiers M_ (109 fichiers)\n+ pg uniquement"] --> INST["m_installerAutonome()\n1 transaction sur schéma vide\n(51 ms général / 60 ms complet)"]
  INST --> PG["PostgreSQL 17.12 vierge\n30 tables M_ + 5 REG_ + SY_*\n+ organes SQL auto-sélectionnés\n+ triggers O(1) M_versions"]
  PG --> SHELL["m_creerMoteur() · m_shell\nP1–P6 · OM · Cache LRU\nREG_* · M_app_* · Lectures 2-RTT"]
  SHELL --> HTTP["createHttpHandler()\nMode ouvert (sans CHUB)\nou Mode fermé (m_chub_bus)"]
```

## 8.2 Inventaire des objets SQL installés à neuf (Montage A vs Montage B)

Le banc a installé le moteur sur deux schémas vierges distincts afin de prouver séparément la souveraineté du **Moteur Général (`M1`–`M5`)** et celle du **Moteur Complet (`M1`–`M10`)** :

| Mesure relevée sur PostgreSQL 17.12 | Montage A · Moteur Général (`M1`–`M5`) | Montage B · Moteur Complet (`M1`–`M10`) |
| --- | :-: | :-: |
| Schéma vierge cible & application tierce | `m_general` (« Atelier & Maintenance », non financier, 6 modules `N0`–`N3`) | `m_complet` (« Trésorerie & Cycles Indie », financier complet) |
| Durée d'installation fraîche (`m_installerAutonome`) | **51,1 ms** | **60,3 ms** |
| Organes SQL auto-installés (`M_FICHIERS_ORGANES`) | **2 / 6** (`m_primitives`, `m_temps`) | **6 / 6** (`m_primitives`, `m_temps`, `m_enveloppes`, `m_cycles`, `m_cycles_clotures`, `m_plafonds`) |
| Tables totales (`M_` / `REG_` / `SY_` / métier Forecast) | **40** (`30` `M_` · `5` `REG_` · `5` `SY_` · **`0` métier Forecast**) | **51** (`39` `M_` · `5` `REG_` · `7` `SY_` · **`0` métier Forecast**) |
| Vues SQL | **10** (`7` `M_EXT_0_*` + `M_VIEW_calendrier`, `M_VIEW_garanties`, `M_VIEW_orphelins`) | **10** (`7` `M_EXT_0_*` + `M_VIEW_calendrier`, `M_VIEW_garanties`, `M_VIEW_orphelins`) |
| Fonctions SQL | **54** | **62** (inclut les 5 pistons fonctionnels `M_EXT_1/2_*`) |
| Procédures SQL | **17** | **17** |
| Triggers actifs (`M_TRIG_ver_*` + `M_TRIG_*_recompile`) | **60** | **104** |
| **Total objets SQL installés** | **181** | **244** |
| Pistons SQL `M_EXT_0/1/2_*` opérationnels | 8 (`7` Étage 0 + `M_EXT_1_flux`) | **12 / 12** (`7` Étage 0 + `2` Étage 1 + `3` Étage 2) |
| Contrôle `M_VIEW_garanties` / `M_VIEW_orphelins` | **4 validées, `0` ko / `0` orphelin** | **28 validées, `0` ko / `0` orphelin** |

## 8.3 Protocole d'épreuve et résultats des 11 batteries (11 / 11 PASS, 0 échec)

Les **11 batteries automatisées** ont couvert l'ensemble du périmètre SQL et `m_shell` en **693,36 ms** au total :

| Batterie | Montage & périmètre éprouvé | Résultat | Durée | Faits vérifiés |
| :-: | --- | :-: | :-: | --- |
| **B0** | Audit d'extraction boîte noire & frontière produit | **PASS** | `4,98 ms` | `109` fichiers (`18 + 15 + 76`), `107/109` 100 % autonomes, `0` fichier produit Forecast, `0` symlink, `M_ENGINE_VERSION = 3.0.0`, `10` organes, `M_CATALOGUE_SECTIONS_AUTONOME`, grammaire `M_EXT_*`. |
| **B1** | Montage A · Installation fraîche Moteur Général `M1`–`M5` | **PASS** | `63,70 ms` | `m_installerAutonome` (`51,1 ms`), `181` objets SQL, `5` tables `REG_*` + `SY_creation_requests`, `0` table Forecast, refus sur schéma non vide, `0` garantie ko, `0` orphelin. |
| **B2** | Montage A · `m_shell` (`M1`–`M3`) : `P1`–`P6`, OM, gardes/hooks, transitions | **PASS** | `24,97 ms` | Refus P1 (`N1 → N2`), idempotence `SY_creation_requests` (`replayed: true` + `IDEMPOTENCY_CONFLICT`), garde `M_EXT_G_*`, hook `M_EXT_H_*`, `M_objet_meta.null_fields` (`M_FUNC_champ_efface`), `STALE_VERSION`, `M_etats`/`M_transitions` (`ouvert → en_cours → clos` accepté, `clos → ouvert` refusé), `M_FUNC_transition_permise`, `M_FUNC_etat_dans_groupe`, `M_PROC_synchroniser_filtre_etat`, refus `UNTRACKED_WRITE` (P2) et `LAYER_VIOLATION` (P4). |
| **B3** | Montage A · 6 tables `REG_*`/`SY_*`, `M_interfaces` et `M_app_*` | **PASS** | `17,84 ms` | Cycle complet sur les 5 tables `REG_*` (`REG_parameters` write/reset + `M_FUNC_reglage_entier`, `REG_profile_parameters` override/fallback/restauration, `REG_settings_journal`, `REG_settings_snapshots` put/remove, `REG_settings_rights` + `droitsEffectifs`/`permet`) et `SY_creation_requests` ; `M_interfaces` (`M_PROC_activer_interface`, unicité `M_interfaces_un_seul_actif_uniq`, repli standard) ; appels signés `N3 → N2` (`portail: 10 % → 15 %`, `mobile: 25 %`), `M_PROC_regler_profil_application`, `N3 → N3` intra-groupe autorisé vs hors groupe refusé, usurpation de signature refusée. |
| **B4** | Montage A · `@formule`, recompilation à chaud, 2-RTT et `M_versions` O(1) | **PASS** | `7,99 ms` | Lecture froide `0,36 ms` (`enregistre`) → chaude `0,21 ms` (`reutilise`, **−42 %**) ; mutation à chaud `calcul.atelier.cout` (`21 000 → 23 100 → 21 000`) via `M_formules` + `M_TRIG_formules_recompile` ; `INSERT` SQL brut incrémentant `M_versions` en O(1) et invalidant aussitôt le cache ; `M_PROC_nettoyer_cache`. |
| **B5** | Montage A · `m_http` ouvert (sans CHUB) puis `m_chub_bus` fermé | **PASS** | `24,39 ms` | Sans catalogue CHUB : `GET /api/health` (`200`) et routes directes ouvertes (`200`). Avec `chubCatalogue` : fermeture stricte des routes directes (`404`, `horsChub: true`), `POST /api/chub/demande` complet (`vueUtilisateur` + `pilotage['4d'].ecritureEffective`), enveloppe compacte (`x-chub-enveloppe: compacte`), rejet U2 des doublons `entree`/`contexte` (`400`), mutation `x-chub-written: 1`. |
| **B6** | Montage B · Installation complète `M1`–`M10` + garde DAG `M_EXT_` | **PASS** | `67,42 ms` | Garde statique DAG (`Violation DAG M_EXT_` sur `j >= k`), installation complète en `60,3 ms`, **6/6 organes SQL**, **12/12 pistons `M_EXT_0/1/2_*`**, `244` objets SQL, `0` table métier Forecast, `28` garanties validées, `0` orphelin. |
| **B7** | Montage B · Organe `M6` (temps, occurrences, flux, calendrier, 4 cadences) | **PASS** | `15,16 ms` | `M_FUNC_occurrences` fin de mois (`01-31 → 02-28 → 03-31 → 04-30`), `M_EXT_1_flux` sans double comptage sur occurrence matérialisée + cloisonnement `partages = false/true`, `M_VIEW_calendrier`, 4 cadences (`monthly`/`quarterly`/`weekly`/`biweekly`) et parité exacte SQL/JS sur `idCycle` (`NOV26_00002`). |
| **B8** | Montage B · Organe `M7` (cycles, checklist, reports, clôture, instantanés) | **PASS** | `20,61 ms` | `M_FUNC_cycle_periodes`, `M_FUNC_cycle_cadre` (`to_close` → `running`), `M_EXT_2_points` (`open` → `deferred` via `M_EXT_L_reporter`), clôture atomique `M_EXT_L_cloturer` + `M_EXT_L_figer` (`M_snapshots`/`M_snapshot_items`), parité SQL/JS (`M_FUNC_est_fige` / `m_estFige`, `M_FUNC_instantane_lignes` / `m_lignesInstantane`), `m_reconstituerActions`, `m_syntheseControlesCloture`. |
| **B9** | Montage B · Organes `M8` (enveloppes), `M9` (taxonomie, plafonds, actifs) & `M10` | **PASS** | `21,45 ms` | `M_EXT_2_enveloppes` exact sur 13 colonnes (`ceilingCents` `550 000`, `remainingCents` `430 000`, `paidBeforeAllocationCents` `15 000`, `pendingRequestsCents` `50 000`, `returnsCount` `1`, `deficit`) + `M_EXT_T_enveloppe` ; `M_EXT_1_taxonomie` hybride ; `M_EXT_2_plafonds` Live (`150 000`) vs Frozen (`130 000`) + `M_EXT_L_plafond` ; `M_FUNC_valeur_actif` (appréciation composée `10 608 797` > linéaire `10 599 789`, dépréciation et plancher `500 000`) ; `M10` (`m_deriverEtatParent`, `m_agregerUnites`, `m_simulerTrajectoire`, `m_agregerSignaux`, `m_parcoursPriorise`). |
| **B10** | Montage C · Stress `30 × 20 = 600` mouvements, LRU serré (`12`) et concurrence | **PASS** | `350,10 ms` | `600` créations (`631` commits, `651` entrées `M_journal`) par `10` workers en `209,95 ms` : **écriture p50 `3,06 ms` / p95 `6,21 ms`**, **lecture p50 `2,18 ms` / p95 `2,69 ms`** ; cache LRU strictement borné à `12/12` partitions (`80` évictions réelles, `723` chargements, `0` perte de données) ; 5 mises à jour concurrentes sur `expectedRevision: 1` → **1 succès + 4 `STALE_VERSION`** ; `0` garantie ko, `0` orphelin. |

## 8.4 Observations terrain et clôture des 3 axes de finition (v2.5)

À la suite de la campagne hors dépôt du 26 décembre 2026, les **trois principaux axes de finition** relevés sur banc ont été **implémentés, verrouillés en CI et prouvés en boîte noire hors dépôt** (`api/test/moteur-autonome-complet.test.mjs`) :

1. **Découplage intégral du rechargement base à base (`m_recharger.mjs`) — CLOS (`110 / 111` fichiers autonomes)** : les primitives d'introspection PostgreSQL vivent désormais dans `base-de-donnees/moteur/m_introspection.mjs`, `base-de-donnees/moteur/m_recharger.mjs` (`m_rechargerDepuis`, `m_collecterAutorisationsMigrations`) n'importe plus aucun fichier produit (verrouillé par la règle 4 de `scripts/controle-moteur.mjs`), et le site Forecast passe par la façade `base-de-donnees/installation/recharger.mjs`. Seul `base-de-donnees/moteur/m_installer.mjs` reste dédié à l'assemblage Forecast.
2. **Options déclaratives complètes dans `m_installerAutonome` — CLOS** : `base-de-donnees/moteur/m_autonome.mjs` accepte désormais nativement `etats`, `transitions`, `diagnostics`, `listes`, `reglages` (fusionné automatiquement avec les paramètres simples déclarés sur `modules`), `interfaces`, `applications` (auto-dérivées des modules signés), `groupesApplications`, `recharger` (couplé à `m_rechargerDepuis` + `ANALYZE`), `restaurerCode` (réinstallation du code sur données conservées) et `verifierTransitionsSql`.
3. **Désinstallateur symétrique à `f_uninstall` et garde SQL permanent sur `M_transitions` — CLOS** :
   - `base-de-donnees/moteur/m_desinstaller.mjs` (`m_desinstallerAutonome` / `m_desinstaller`, ré-exporté par `api/src/moteur/m_manifeste_moteur.mjs`) retire le moteur en **2 temps** (`data: false` retire triggers, procédures, vues, fonctions, caches `*_res_*` et tables de code en préservant **100 % des données** ; `data: true` retire aussi les données et supprime le schéma s'il est vide et différent de `public`), sous verrou consultatif exclusif et **sans aucun `CASCADE`** (blocage garanti en `SQLSTATE 2BP01` face à toute vue ou clé étrangère externe).
   - `base-de-donnees/moteur/m_noyau.sql` expose le trigger `M_FUNC_trig_transition_etat` piloté par `M_PROC_attacher_triggers_transitions(p_table)` et `M_PROC_detacher_triggers_transitions(p_table)`. Au **Lot 2**, l'attachement des 16 triggers `M_TRIG_transition_*` a été qualifié sur l'intégralité des tests, jeux d'essai et du banc CHUB (+0,02 ms médian, 0 régression) puis **activé par défaut sur Forecast** dans `m_installer.mjs` (`api/test/m-transitions-trigger-forecast.test.mjs`).
4. **Rétention maîtrisée de `M_journal` & parité PostgreSQL 17 / jauges SQL — CLOS (Lot 2)** :
   - `M_PROC_archiver_journal(retention_jours, dry_run, INOUT supprimees)` dans `m_noyau.sql` (0 = tout garder, `< 7` refusé en `22023`, `dry_run` sans suppression), couplée à `archiverJournal()` (`m_preparer.mjs`), au réglage `moteur.journalRetentionJours` (défaut `0`, administrable dans Réglages › Paramètres du site) et au travail de nuit (`scripts/exploitation/nuit.mjs`), testée par `api/test/m-journal-retention.test.mjs`.
   - Parité intégrale des seuils de jauge `seuil.jauges` en SQL via `M_FUNC_reglage('seuil.jauges', profil)` dans `19-budget-partage.sql` et `20-famille.sql` (zéro dérive entre `Mon projet de vie` et `Budget Famille`).
   - Alignement des 4 jobs CI (`.github/workflows/ci.yml`) sur **PostgreSQL 17** et purge des commentaires résiduels `PARAM_*` / `outils`.
5. **Repli autonome exemplaire de `m_sections.mjs` et `m_http.mjs`** : basculement automatique sur `M_CATALOGUE_SECTIONS_AUTONOME` dès l'absence de `shared/sections.json`, et double comportement de `createHttpHandler` (routes directes ouvertes pour une application générique `M1`–`M5`, fermeture hermétique automatique dès qu'un catalogue CHUB est branché).

## 8.5 Notation de la robustesse du processus et du fonctionnement autonome (`M_` + `m_shell`)

| Critère évalué | Banc initial | Après Lot 2 (v2.6) | Justification factuelle (26 décembre 2026) |
| --- | :-: | :-: | --- |
| **Extractibilité boîte noire et frontière produit** | `9,2 / 10` | **9,9 / 10** | `111` fichiers au Lot 2 (**`114` fichiers moteur actuels** : `20` `base-de-donnees/moteur/`, `15` `shared/moteur/`, `79` `api/src/moteur/`), unique dépendance externe `pg`, `m_recharger.mjs` découplé et verrouillé en CI, commentaires `PARAM_*`/`outils` purgés. Seul `m_installer.mjs` reste assumé côté site. |
| **Installation vierge, mise à jour et retrait (`M1`–`M10`)** | `9,3 / 10` | **9,9 / 10** | `51,1 ms` (général) / `60,3 ms` (complet), déclaratif complet, rechargement autonome `m_rechargerDepuis`, désinstallateur 2 temps `m_desinstallerAutonome` anti-`CASCADE` (`2BP01`) + `restaurerCode: true`, CI alignée sur **PostgreSQL 17**. |
| **Intégrité SQL, `@formule`, cache 2-RTT et `M_versions` O(1)** | `9,5 / 10` | **10,0 / 10** | `0` garantie ko, `0` orphelin, recompilation à chaud, cache 2-RTT (`−42 %`), invalidation O(1) sur SQL brut, 16 triggers `M_TRIG_transition_*` (`23514`) **actifs par défaut** sur Forecast et politique de rétention `M_PROC_archiver_journal` + `moteur.journalRetentionJours`. |
| **Complétude `m_shell` (`P1`–`P6`, `REG_*`/`SY_*`, `M_app_*`, `CHUB`)** | `9,6 / 10` | **9,8 / 10** | 6/6 tables `REG_*`/`SY_*` vérifiées, isolation `P1`–`P6` sans faille, appels signés `N3 → N2` et groupes `N3 → N3` actifs, `M_interfaces` atomique, dual-mode `m_http` ouvert ↔ fermé par `m_chub_bus`. |
| **Richesse et parité du Moteur Forecast (`M6`–`M10`)** | `9,5 / 10` | **9,8 / 10** | 6/6 organes SQL et 12/12 pistons `M_EXT_0/1/2_*` prouvés sur base vierge, parité SQL/JS complète y compris sur `seuil.jauges` (Mon projet de vie + Budget Famille), valorisation d'actifs `M_FUNC_valeur_actif` et primitives `M10`. |
| **Charge, cache LRU borné et concurrence optimiste** | `9,6 / 10` | **9,6 / 10** | `600` mouvements / `10` workers en `209,95 ms` (`p95` écriture `6,21 ms`, lecture `2,69 ms`), LRU borné à `12` (`80` évictions, `0` perte), `1` gagnant / `4` `STALE_VERSION` en course réelle. |
| **Note globale — robustesse et autonomie `M_` + `m_shell`** | `9,5 / 10` | **9,9 / 10** | **Cycle de vie autonome complet, garde `M_transitions` actif en SQL, rétention maîtrisée `M_journal`, parité jauges SQL et CI PostgreSQL 17.** |

---

# Annexes

## Annexe A — Cartographie des Deux Moteurs et de leur JavaScript (`M1`–`M10`)

| Partie | Organe | Service générique rendu | **En base** : objets `M_` principaux (`S1`) | **Dans le m_shell** : code `m_` (`S2`) | Reste hors moteur (`N0`–`N3`) |
| --- | :-: | --- | --- | --- | --- |
| **Moteur Général** | **M1** | Registre, isolation `P1`–`P6`, 41 codes d'erreur, validation, horloge | `M_tables`, `M_colonnes` | `m_registre`, `m_portee`, `m_erreurs`, `m_validation` | Déclarations des modules métier |
| **Moteur Général** | **M2** | Stockage partitionné PG, ACID, CoW, `M_versions` O(1), rechargement | `M_store`, `M_partitions`, `M_versions`, `M_empreintes`, `M_lancements` | `m_sgbd`, `m_gestionnaire`, `m_brouillon`, `m_changements` | Schémas métier `<SEC>_*` |
| **Moteur Général** | **M3** | Object Management, idempotence, `M_transitions`, flux 4 classes, cibles | `M_objet_meta`, `M_details`, `M_etats`, `M_transitions`, `M_diagnostics`, `M_VIEW_{orphelins,garanties}` | `m_om`, `m_inspecteur`, `m_flux`, `m_cibles` | 19 listes d'états produit (`shared/produit/etats.mjs`) |
| **Moteur Général** | **M4** | Pré-compilateur `@formule`, auto-génération `PROC_*`, réglages, RBAC | `M_traitements`, `M_procedures`, `M_formules`, `M_reglages`, `M_listes`, `M_lectures` | `m_formules`, `m_reglages/*`, `m_lectures/*` | 39 métriques `bpm.*` et 99 calculs produit |
| **Moteur Général** | **M5** | HTTP, CSRF, SSE/`LISTEN`, auth, RJSF Texte, `CHUB` générique, introspection | `M_interfaces`, `M_journal`, `M_limites` | `m_http`, `m_auth`, `m_chub_bus`, `m_chub`, `m_texte`, `m_applications`, `m_introspection/*` | `CHUB_CATALOGUE` (563), `CHUB_INTERFACES`, textes RJSF TM |
| **Moteur Forecast** | **M6** | Temps civil UTC, récurrences O(1), calendrier unifié | `M_calendar_preferences`, `M_EXT_1_flux`, `M_VIEW_calendrier` | `m_temps`, `m_calendrier/*` | Sources calendrier métier |
| **Moteur Forecast** | **M7** | Cycles ancrés `1..28`, clôture atomique, reports, instantanés Live-or-Frozen | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items` | `m_periodes`, `m_snapshots`, `m_cloture` | `bpm.verrouCycleSuivant`, 6 `closingChecks`, bilans |
| **Moteur Forecast** | **M8** | Enveloppes génériques, demandes, dépassements, retours, abandons | `M_envelopes`, `M_envelope_{requests,overruns,returns,abandonments}` | `m_enveloppes/m_regles` | `FN_envelope_rules`, `PROC_FN_*` |
| **Moteur Forecast** | **M9** | Taxonomie hybride, plafonds Live-or-Frozen, grand livre & tendances | `M_budget_caps`, `M_EXT_1_taxonomie`, `M_EXT_2_plafonds`, `M_FUNC_tendance_glissante` | `m_plafonds` | Postes standard (`userType`), `withCapAlerts` |
| m_shell seul | **M10** | Hiérarchie parent ← enfants, simulateur `M10b`, signaux & parcours | — | `m_hierarchie`, `m_simulateur`, `m_signaux` | Types d'objectifs, 6 volets `sante`, 15 signaux météo |

## Annexe B — Spécification des 12 pistons SQL (`M_EXT_0/1/2_*`)

| Étage | Piston SQL exact | Producteur (`S3` / `S1`) | Contrat & rôle | Consommateurs (`S1` / `S3`) |
| :-: | --- | --- | --- | --- |
| **0** | `M_EXT_0_mouvements` | `budget` (`MQ_operations`) | Mouvements ponctuels et règlements matérialisés | `M_EXT_1_flux`, `M_FUNC_enveloppe_flux` |
| **0** | `M_EXT_0_series` | `budget` (`MB_recurrences`) | Définitions récurrentes actives | `M_EXT_1_flux` (`M_FUNC_occurrences`) |
| **0** | `M_EXT_0_elements` | `budget` (`MP_tasks`) | Éléments financés (part, heures, statut) | `M_EXT_2_enveloppes`, `PROC_FN_ventilations` |
| **0** | `M_EXT_0_liens_enveloppes` | `budget` (`MB_budgets` ↔ `M_envelopes`) | Lien enveloppe ↔ entité consommatrice et parent | `M_EXT_2_enveloppes`, `M_FUNC_enveloppe_*` |
| **0** | `M_EXT_0_taxonomie` | `budget` (`MB_cost_centers` + std) | Référentiel des postes (`std:*` + `cc_*`) et sens | `M_EXT_1_taxonomie` |
| **0** | `M_EXT_0_evenements` | `core` (`MP_tasks`), `budget` (`MQ_operations`), `patrimoine` (`PT_life_goals`) | Événements et jalons datés vers le calendrier *(3 branches `M_EXT_sql` ; unifié sur `PT_life_goals` en Lot 2)* | `M_VIEW_calendrier` |
| **0** | `M_EXT_0_points` | `bpm` (3 branches `UNION ALL`) | Opérations/échéances ouvertes/écartées + overruns + requests (`overrunId IS NULL`) | `M_EXT_2_points` |
| **1** | `M_EXT_1_flux` | Moteur `M6` | Chronologie unifiée réel + projeté sans double comptage | `M_VIEW_calendrier`, `PROC_MB_echeances_attendues` |
| **1** | `M_EXT_1_taxonomie` | Moteur `M9` | Taxonomie normalisée des postes par partition | `M_EXT_2_plafonds`, `PROC_MB_postes` |
| **2** | `M_EXT_2_enveloppes` | Moteur `M8` | Plafond effectif, consommé, disponible, dépassements | `PROC_FN_{enveloppes,ventilations,reglements,abandon}` |
| **2** | `M_EXT_2_points` | Moteur `M7` | Points de clôture croisés avec `M_closing_decisions` | `PROC_CL_cloture_points`, `PROC_CL_cloture` |
| **2** | `M_EXT_2_plafonds` | Moteur `M9` | Live-or-Frozen SQL (`M_budget_caps` vs `M_snapshot_items` `'cap'`) | `PROC_MB_postes`, `PROC_MB_postes_totaux`, `withCapAlerts` |

## Annexe C — Inventaire des 14 extensions JS typées (`M_EXT_<C|G|H|T|L>_*`)

| Famille | Identifiant exact | Rôle précis | Geste / appel déclencheur |
| :-: | --- | --- | --- |
| `C` | `M_EXT_C_schema` | Déclaration du schéma SQL de module (tables, index, `CHECK`, FK) | Installation / mise à jour base |
| `C` | `M_EXT_C_contratsEtage0` | Contrats de types SQL des 7 bus `M_EXT_0_*` | Démarrage & `controle:moteur` |
| `G` | `M_EXT_G_DeplacementTacheFinancee` | Bloque changement de `projectId` sur tâche financée | `N1 core` (`CHUB.NOYAU.TACHES.MODIFIER`, cible interne `PUT /api/tasks/:id`) |
| `G` | `M_EXT_G_CategorieChargeValide` | Valide les catégories `MB_charge_categories` | Mutations `N2 budget` *(ignoré par BPM)* |
| `G` | `M_EXT_G_PointDepartFige` | Interdit modification de `openingStock`/`openingDate` déjà posés (`409 FROZEN_FIELD`) | `PATRIMOINE.MODIFIER`, `DEMARRAGE.EXECUTER` |
| `H` | `M_EXT_H_SyncNomBudgetSurProjet` | Synchronise le renommage d'un projet noyau vers son budget | `N1 core` (`CHUB.NOYAU.PROJETS.MODIFIER`, cible interne `PUT /api/projects/:id`) |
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
| 4 · Patrimoine | `PT_` | Section métier | `PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals`, `PT_assets`, `PT_asset_valuations` | `M_EXT_G_PointDepartFige`, `M_FUNC_valeur_actif`, simulateur `M10b` |
| 5 · Cycles | `CL_` | Section métier | `CL_bpm_compositions` | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots*` (`M7`) |
| 6 · Financement | `FN_` | Zone technique `N2` *(doublée du moteur autonome `F_` `:3440`)* | `FN_envelope_rules`, `FN_res_{enveloppes,ventilations,abandon,reglements,sources}` | Stockage générique `M_envelopes*` (`M8`) |
| 7 · Moteur | `M_` | Zone technique `S1/S2` *(Moteur Général + Forecast)* | `M_interfaces`, `M_envelopes*`, `M_cycle*`, `M_closures`, `M_closing_decisions`, `M_budget_caps`, `M_snapshots*`, `M_versions`, `M_formules`, `M_traitements`, … | — *(est le Moteur)* |
| 8 · Réglages | `REG_` | Zone technique `N0` | `REG_parameters`, `REG_profile_parameters`, `REG_settings_{journal,rights,snapshots}` | Pré-compilateur `M4`, sync `M_interfaces` |
| 9 · Système | `SY_` | Zone technique `N0` | `SY_users`, `SY_credentials`, `SY_creation_requests` | Auth `M5`, idempotence `M3` |
| *(App `N3`)* Budget Famille | `FB_` | Application `N3` inscrite | 11 tables `FB_*` + `PROC_FB_*` (partition partagée) | Middlewares `N2` Budget & Patrimoine (`ouvrirPartage`) |
| *(Hors-socle)* 5 AA | `AA_<SEC>_` | Applications autonomes | Stockage isolé par application autonome (ex. 18 tables `AA_MP_*`) | Jonction E/S encadrée ([Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)) |
| *(V2.0 Bi-Jambe)* Autres schémas | `F_`, `PRG_`, `EP_`, `2IAM` | Moteurs autonomes & Jambe 2 | Schémas `"Financement"` (`f_moteur/` `:3440`, [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)), `"2IAM"` (`2m_moteur/` `:3430`), `"Program"` / `"Operations"` (Jambe 2 `:3420`) | Routage Bi-CHUB `:3400` |

## Annexe E — Les 9 flux inter-sections officiels (`shared/sections.json`)

| # | De → Vers | Flux officiel | Demandes `CHUB` / Pistons clés |
| :-: | --- | --- | --- |
| 1 | Budget → Quotidien | Échéances prévues | `M_EXT_0_series → M_EXT_1_flux` · `RECURRENCE.{REGLER,ECARTER,RETABLIR}` |
| 2 | Budget → Projets | Enveloppes | `M_EXT_T_enveloppeProjet` · `PROJET.ENVELOPPE.ALLOUER`, `TACHE.PART.*`, `DEPASSEMENT.*` |
| 3 | Projets → Quotidien | Flux des projets | `FUNC_MP_imputations` · `MOUVEMENTS.{REGISTRE,FLUX_PROJETS}`, `ENTREE.CREER` |
| 4 | Quotidien → Cycles | Réel du cycle | `M_EXT_0_mouvements`, `M_EXT_0_points` · `CLOTURE.PARCOURS.LIRE` |
| 5 | Budget → Cycles | Prévisions et plafonds | `M_EXT_2_plafonds` + `M_EXT_L_figer` (`kind='cap'`) · `BILANS.DETAIL.LIRE` |
| 6 | Projets → Cycles | Décisions de financement | `M_EXT_0_points` (branches 2 & 3) · `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER` |
| 7 | Cycles → Patrimoine | Résultat capitalisé | `CLOTURE.FINALISER` → `PT_capitalizations` |
| 8 | Patrimoine → Budget | Épargne visée | `VISION.MODIFIER`, `PILOTAGE.DIRECTIVES.LIRE`, `OBJECTIFS.PROVISIONS.LIRE` |
| 9 | Patrimoine → Projets | Financement hors cycle | `PROJETS.CREER` (`fundingSource:'patrimoine'`), `projets.prelevementsPatrimoine` |

## Annexe F — Typologie comparée des 4 Zones techniques & Grille d'homologation d'une nouvelle zone

| Zone | Préfixe | Ordre | Type architectural | Strate | Tables souveraines | Partitionnement | Extraction / Évolution |
| --- | :-: | :-: | --- | :-: | --- | --- | --- |
| **Moteur** | `M_` | 70 | Cœur Moteur (Général + Forecast) | `S1/S2` (`N-1`) | 26 tables infra + 10 collections génériques (`M_*`) | Mixte (catalogue global + `user_id`) | Déjà extractible boîte noire (`M_ENGINE_VERSION = 3.0.0`) |
| **Financement** | `FN_` | 80 | Middleware `N2` + Moteur autonome `F_` livré | `N2` / `:3440` | `FN_envelope_rules` + 5 caches `FN_res_*` (adossé à `M8`) ; `F_*` (31 tables dans `"Financement"`) | Par `user_id` (`P5`) | Moteur autonome `F_` livré en Option 3A ([Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)) |
| **Réglages** | `REG_` | 90 | Gouvernance & pilotage à chaud | `N0` | 4 système pur (`REG_parameters`, `REG_settings_*`) + `REG_profile_parameters` | 4 `PURE_SYSTEM_COLLECTIONS` (`NULL`) + 1 profil | Reste au cœur du poste de commande du socle |
| **Système** | `SY_` | 99 | Infrastructure identité & fiabilité | `N0` | `SY_users`, `SY_credentials`, `SY_revoked_sessions`, `SY_creation_requests` | Par `user_id` + sécurité globale | Socle vital minimal (zone de repli par défaut) |

## Annexe G — Référentiel synthétique du module Moteur de Financement (`FN_`)

| Dimension | Identifiants exacts dans le socle | Rôle / Règle clé |
| --- | --- | --- |
| **Tables `M8` + `FN_`** | `M_envelopes` (`env`), `FN_envelope_rules` (1-à-1), `M_envelope_abandonments` (1-à-1), `M_envelope_requests` (`fnr`), `M_envelope_overruns` (`fno`), `M_envelope_returns` (`fnx`) | Stockage générique dans `M8`, règles tâches/horaires dans `FN_` (`ON DELETE CASCADE`) |
| **5 Procédures & Caches SQL** | `PROC_FN_enveloppes` (`FN_res_enveloppes`, 39 col.), `PROC_FN_ventilations` (`FN_res_ventilations`, 33 col.), `PROC_FN_abandon` (`FN_res_abandon`, 6 col.), `PROC_FN_reglements` (`FN_res_reglements`, 16 col.), `PROC_FN_sources` (`FN_res_sources`) + `PROC_FN_lot` | 0 référence `MP_`/`MB_`/`MQ_` ; pré-compilées `@formule(financement.*)` ; invalidation O(1) `M_versions` |
| **États & Transitions (`M_transitions`)** | Enveloppe : `active ↔ abandoned → closed` · Demande : `pending → approved / awaiting-life / refused / cancelled` ; `awaiting-life → approved / pending / refused / cancelled` · Dépassement : `pending → approved / refused / cancelled` ; `approved → billed / cancelled` | `closed`, `approved` (demande), `billed`, `refused`, `cancelled` sont terminaux |
| **Inversion de contrôle & Extensions** | `financementTargets` (`coreProject` : `resolveTarget`, `syncEnvelope`, `onRequestApproved`, `onReturnTriggered`, `onEnvelopeAbandoned`, `onEnvelopeClosed`), `financementPeriod`, `provisionProjectEnvelope`, `M_EXT_T_enveloppeProjet`, `M_EXT_H_RetourTacheTerminee`, `M_EXT_G_DeplacementTacheFinancee` | `dependsOn: ['users']` uniquement — 0 dépendance statique vers les consommateurs |
| **16 Routes HTTP `/api/financement/*`** | `GET /targets` · `GET/POST /envelopes` · `GET/PUT /envelopes/:id` · `POST /envelopes/:id/{abandon,release,resume,close}` · `POST /envelopes/:id/requests` · `POST /requests/:id/decide` · `POST /envelopes/:id/overruns` · `POST /overruns/:id/decide` · `POST /overruns/bill` · `PUT /envelopes/:id/returns` · `POST /returns/:id/trigger` | Façade additive générique pour tout `targetType` + sonde d'intégrité permanente **`FN-01`** ; doublée par le moteur autonome `F_` (`:3440`, [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)) |
