# Forecast · Le moteur et CHUB, de la base de données au geste utilisateur

**Tome 10 · Édition 2.0 (Alignement intégral 100 % CHUB livré — Lots 1 à 5)** · 22 décembre 2026 · Moteur `3.0.0` · Protocole CHUB `1.0.0` · **216 demandes CHUB (100 %)** · **7 portes CI bloquantes actives**

> **Suivi d'alignement livré (Lots 1–5 · PR #259 → #263)** : **100 % des lectures ET commandes applicatives de Forecast** (205 routes modules `N0`–`N3` + 9 cibles HTTP spéciales + 2 alias à clé fixe = **216 demandes**) passent désormais exclusivement par **CHUB** (`POST /api/chub/demande`, `GET /api/chub/flux`, `POST /api/chub/telecharger`). Les routes HTTP directes historiques sont **fermées en exploitation (`404 horsChub: true`)** ; les uniformisations **U1–U6**, l'unification `PT_life_goals`, la numérotation `M1`–`M5`, le drapeau `SY_` `technique: true`, les ouvertures UX MPV (§17), le banc de mesure p50/p95 et la preuve d'équivalence `planRelecture` (§19.4) sont **en place et certifiés**. Les 5 arbitrages métier `A`–`E` (§20.3) restent volontairement distincts.

> **Comment un achat de 60 € peut-il produire un résultat de cycle de −60 € dans un cas, de 0 € dans l’autre, et conduire au même patrimoine après clôture ?** Parce que Forecast distingue la date du paiement, la décision d’imputation, la source de financement et le moment où un résultat devient du patrimoine. On peut suivre ces quatre informations depuis un bouton jusqu’à PostgreSQL, puis les retrouver dans les chiffres affichés.

Ce guide s’adresse à la personne qui conçoit Forecast, à celle qui l’utilise pour décider et à celle qui doit le faire évoluer. Il réunit en deux parties la matière des tomes 0 à 9. Le numéro 10 sert à retrouver ce fichier dans le dossier. Les contrats exécutables restent dans le dépôt.

> **Décision d’architecture demandée · 100 % des lectures de Forecast doivent passer par CHUB.** Dès l’ouverture, y compris avant connexion, chaque lecture d’un écran, d’un service de plateforme ou d’une application autonome passe par le contrat central. Cela inclut les aperçus, les exports, les reprises et les relectures après écriture. L’écran ne connaît aucune route interne de secours. Cette règle cible est le minimum à livrer. Le [bilan de couverture et les critères de sortie](#lecture-integrale) expliquent précisément le travail restant.

**Lecture en cinq minutes.** Commencer par [le schéma](#schema) et [le cas des 60 €](#experience), puis aller aux [quatre niveaux du back-office](#n0) et au [trajet d’une demande](#bus). Pour préparer un atelier d’interface, utiliser le [répertoire des gestes](#gestes) et le [plan d’ouverture des fonctions](#ouverture). Pour examiner le code, suivre les liens de chaque chapitre et les [recommandations classées](#recommandations).

## Une application, deux questions

**I · [Le moteur](#moteur).** Qui détient les faits, qui peut les modifier, qui calcule leurs conséquences et qui garantit la cohérence du résultat ?

**II · [CHUB](#chub).** Comment l’interface choisie demande-t-elle ce travail, récupère-t-elle une réponse exploitable et guide-t-elle l’utilisateur jusqu’à sa prochaine décision ?

**Repères de lecture.** « En place » signifie que le mécanisme est identifiable dans cette révision. « Vérifié » désigne une observation sur une base d’essai isolée ou un test cité. « Cible » et « Recommandation » décrivent un changement à réaliser. Une fonction inscrite au catalogue peut être disponible côté serveur sans bouton dédié. Le contrôle d’un droit reste une décision du serveur.

<a id="schema"></a>

## Le schéma à retenir

**Cible obligatoire pour toutes les lectures**

```text
Utilisateur ⇄ Interface ⇄ Tampon ⇄ CHUB ⇄ Propriétaire ⇄ Moteur JS ⇄ PostgreSQL
                                    │
                                    ├── N0 · profils, réglages, inspection
                                    ├── N1 · projets, tâches
                                    ├── N2 · services, domaines, applications autonomes
                                    └── N3 · composition BPM
```

Une notification, un lien profond ou un retour de connexion peuvent provoquer une nouvelle demande. Celle-ci repasse toujours par CHUB. À l’intérieur du serveur, le propriétaire utilise ses dépendances et le moteur sans rappeler le bus par HTTP.

**Un même geste, quatre responsabilités.** La personne demande « Où sont passés les 60 € du projet Cuisine ? ». En partant du cœur, chaque niveau ajoute une information indispensable.

| Niveau | Ce qu’il reçoit et ce qu’il apporte | Ce que CHUB doit permettre de demander |
|---|---|---|
| [Cœur](#moteur) · PostgreSQL et JavaScript | Conserve les faits et leurs versions, calcule les montants et garantit que les modifications liées aboutissent ensemble | Faire exécuter le traitement par son propriétaire, avec une réponse correspondant à une révision cohérente |
| [N0](#n0) · Contexte | S’appuie sur les partitions et les contrôles du cœur. Identifie le profil autorisé et les réglages applicables | « Dans quel espace suis-je et que puis-je consulter ? » |
| [N1](#n1) · Identité du travail | Rattache au profil N0 le projet et la tâche. Leur identité subsiste même si la personne change leur nom | « De quel projet et de quelle tâche s’agit-il ? » |
| [N2](#n2) · Domaines | Utilise les références du noyau N1 lorsque le domaine en a besoin. Qualifie le mouvement, ses dates, sa source et sa part de budget | « Quel achat a été réglé, à quelle date et avec quels moyens ? » |
| [N3](#n3) · Application | Compose les résultats de N2 avec les références de N1 et le contexte N0. Relie l’achat au cycle et au stock | « Pourquoi mon résultat et mon patrimoine ont-ils évolué ainsi ? » |

**Le point de passage reste unique.** Depuis une page, CHUB peut déléguer une lecture simple au propriétaire concerné. Une question qui croise plusieurs domaines est confiée à l’acteur qui sait les composer. Le navigateur n’a pas à interroger séparément les quatre niveaux pour produire un total.

**État réel de la révision étudiée**

```mermaid
flowchart TB
    U["Personne · comprendre, prévoir, agir"]
    I["S6 · Interface active<br/>BPM-Astra ou Mon projet de vie"]
    T["S5 · Coquille et relais<br/>formulaire, contexte, restitution"]
    H["S4 · CHUB<br/>choisir une demande et sa cible"]
    B["N3 · BPM<br/>composer le projet de vie"]
    D["N2 · Budget, patrimoine et services communs"]
    P["N1 · Projets et tâches"]
    A["N0 · Identité, administration et inspection"]
    M["S2 · Moteur JavaScript N−1<br/>registre, transactions, lectures, signaux"]
    SQL[("S1 · PostgreSQL<br/>faits, règles, calculs et mémoire")]
    U <--> I
    I <--> T
    T <-->|contrat CHUB| H
    H <-->|82 demandes| B
    H <-->|3 demandes interface| A
    T -.->|Accès BPM direct actuel| B
    T <-->|services communs| A
    T <-->|projets et tâches| P
    T <-->|calendrier et navigation| D
    B --> D
    B --> P
    B --> A
    D --> P
    D --> A
    P --> A
    B <--> M
    D <--> M
    P <--> M
    A <--> M
    M <--> SQL
    M -.->|SSE · changement à relire| T
```

**Lecture du dessin.** Les quatre boîtes N0 à N3 forment ensemble la strate **S3**. Les flèches entre elles résument les dépendances autorisées de certains modules. Elles ne prescrivent aucune traversée obligatoire de toutes les boîtes. Les doubles flèches regroupent demande et réponse. Les pointillés distinguent le chemin direct encore actif et l’avis de changement envoyé aux autres écrans. Les routes directes passent elles aussi par le serveur HTTP et ses contrôles. Le dessin omet les extensions pour rester lisible. Leur sens exact est donné [plus loin](#transmission).

**Sans lecteur Mermaid**, il suffit de retenir cette phrase. L’utilisateur agit dans une page. Un relais prépare sa demande. CHUB ou la route directe appelle le responsable. Les modules demandent au moteur de lire ou de modifier les faits. PostgreSQL établit un résultat cohérent. Le serveur le restitue et, si les faits ont changé, prévient les autres écrans concernés.

### Quatre façons de situer une même pièce

- **S1 à S6** indiquent où se trouve le travail, de la base à l’écran. Le S de cette coupe ne désigne pas les lots historiques de livraison S1 à S5.
- **N−1 puis N0 à N3** disent qui peut s’appuyer sur qui. L’enveloppe JavaScript du moteur est appelée N−1 dans les tomes. Le registre des modules commence effectivement à N0. Le mot `core` désigne le noyau des projets en N1. Le cœur de persistance est plus bas, en S1.
- **M1 à M10** décrivent des fonctions du moteur. Une fonction peut associer SQL et JavaScript. Les suffixes `0`, `1`, `2` de `M_EXT_` désignent des étages de transmission SQL indépendants de N0, N1 et N2.
- **MQ, MP, MB, PT, CL** répondent à une question de l’utilisateur. **M, SY, REG, FN** servent plusieurs questions. Le préfixe d’une table indique son domaine de rangement. Le propriétaire de son écriture se vérifie au registre.

**Exemple.** Une opération se trouve dans `MQ_operations`. Elle relève du quotidien pour l’utilisateur. Le module `budget` de niveau N2 en contrôle l’écriture. BPM en N3 l’expose avec le contexte du projet de vie. CHUB peut router cette intention par `CHUB.ENTREE.CREER`. Cinq descriptions du même fait, une seule opération.

<a id="experience"></a>

## Le cas témoin · la cuisine, la colle et les deux mois

Deux profils d’essai identiques disposent de **5 000 €** au départ, avec un cycle mensuel ancré le 1ᵉʳ. Le 1ᵉʳ novembre, chacun crée le projet *Cuisine*, doté de **1 200 €**, puis attribue **300 €** à la tâche *Poser le carrelage*, estimée à dix heures. Un achat de colle de **60 €** est prévu le 29 novembre. Aucune autre opération. La seule variable est la source du projet, **cycle** ou **patrimoine**.

**Avant le règlement.** Attribuer 1 200 € limite les moyens du projet. Répartir 300 € donne à la tâche une part de ces moyens. Annoncer l’achat documente un engagement. Ces trois gestes n’ont encore retiré ni 1 200 €, ni 300 €, ni 60 € du stock. Une prévision peut déjà changer.

**Au changement de mois.** Le paiement a eu lieu le 30 novembre. Le 3 décembre, la personne veut le valider avec une date comptable au 2 décembre. Le premier essai, sur le profil financé par le cycle, a donné `CYCLE_AWAITING_CLOSURE`. Le verrou du cycle suivant est actif. Il faut d’abord traiter novembre.

- **Cycle.** La colle est un point ouvert de novembre. Le report vers décembre, puis la finalisation de novembre à 0 €, placent la prévision au 1ᵉʳ décembre. La révision de la ligne passe de 1 à 2. Il faut relire la ligne avant de la régler.
- **Patrimoine.** Cet achat hors cycle ne figure pas dans les points à reporter de novembre. La clôture est possible directement dans ce scénario. La prévision conserve le 29 novembre et la révision 1. L’achat sera imputé au stock lors de sa validation.

**Après validation**, les lectures CHUB donnent les résultats suivants. Les colonnes correspondent à deux expériences distinctes. Il n’y a jamais deux débits sur le même profil.

| Chiffre relu au 3 décembre | Projet financé par le cycle | Projet financé par le patrimoine |
|---|---:|---:|
| Résultat clos de novembre | 0 € | 0 € |
| Réglé en décembre sur le cycle, `periodPaidCents` | 60 € | 0 € |
| Prélevé en décembre sur le stock, `wealthChargeCents` | 0 € | 60 € |
| Reste de l’enveloppe après règlement | 1 140 € | 1 140 € |
| Résultat de décembre, `bpm.resultatPeriode` | −60 € | 0 € |
| Point de départ de décembre, `bpm.patrimoineConstitue` | 5 000 € | 5 000 € |
| Patrimoine disponible à date, `bpm.patrimoineDisponible` | 5 000 € | 4 940 € |
| Patrimoine après clôture estimé, `bpm.patrimoineFinPeriode` | 4 940 € | 4 940 € |
| Point de départ de janvier après clôture effective de décembre | **4 940 €** | **4 940 €** |

**Ce que le site devrait rendre évident.** « Payé le 30 novembre » et « imputé le 2 décembre » répondent à deux questions. Une ligne de traçabilité en novembre n’est pas une seconde charge. Dans le premier cas les 60 € passent par le résultat de décembre. Dans le second, ils sont déjà retirés du patrimoine disponible. Les retrancher une seconde fois à la clôture fausserait janvier.

Le cas a été joué via le bus HTTP avec une horloge de recette, y compris le rejeu de la création et la clôture de décembre au 3 janvier. Les deux profils, leurs projets et leurs écritures ont été créés sur un serveur PostgreSQL jetable. Les [messages correspondants](#messages) permettent de reproduire le raisonnement.

## Plan détaillé

**I · Le moteur, du cœur vers les usages**

1. [Fonctions M1 à M10 et séparation des responsabilités](#moteur)
2. [PostgreSQL, installation, catalogues et calcul](#postgres)
3. [Lecture, écriture et mémoire de la décision](#transactions)
4. [Transmission générale M_EXT_](#transmission)
5. [N0 · Mettre un profil en contexte](#n0)
6. [N1 · Donner une identité aux projets et aux tâches](#n1)
7. [N2 · Appliquer les règles de domaine](#n2)
8. [N3 · Composer Forecast avec BPM](#n3)
9. [Cinq sections, neuf flux et quatre zones techniques](#sections)
10. [Financement, ventilation et arbitrage](#financement)
11. [Clôture, patrimoine et projection](#cloture)

**II · CHUB, de l’intention à la restitution**

12. [Porte d’entrée, interfaces et services communs](#chub)
13. [Le contrat du bus et ses acteurs](#bus)
14. [Zone tampon, quatre classes de flux et formulaires](#tampon)
15. [Huit parcours de propagation et exemple HTTP](#propagation)
16. [Répertoire des gestes et des demandes](#gestes)
17. [Fonctions à rendre plus accessibles](#ouverture)
18. [Diagnostic de bout en bout](#diagnostic)
19. [Recommandations de code](#recommandations) · [100 % des lectures par CHUB](#lecture-integrale) · [Objectifs datés et calendrier](#ecart-objectif)
20. [Conception, extensions et maintien de la documentation](#evolution)

---

<a id="moteur"></a>

# Partie I — Le moteur qui fait tenir les chiffres ensemble

## 1. Ce qui appartient au moteur et ce qui appartient à Forecast

Un même projet apparaît dans une liste de tâches, un calendrier, une décision de financement et un bilan. Si chaque écran reconstitue ses propres règles, un paiement peut être réel pour l’un, encore attendu pour l’autre et compté deux fois dans la projection. Forecast donne une identité au fait, confie sa modification à un propriétaire et fournit des lectures adaptées aux questions posées.

La base PostgreSQL est le cœur de cette organisation. Elle conserve les faits, les relations et les états, applique des contraintes, calcule des résultats et garde les traces qui permettent de les expliquer. Le JavaScript qui l’entoure connaît la demande en cours, son auteur, sa portée et la suite de décisions à prendre. Il sait notamment quand préparer un brouillon, faire vérifier ses conséquences, refuser la demande ou la valider. Une application peut donc ajouter une façon de lire un résultat sans définir une nouvelle façon de le calculer.

### 1.1 Deux ensembles complémentaires dans une même exécution

Le tome 5 appelle **moteur général** les capacités nécessaires à toute application structurée, et **moteur orienté Forecast** les capacités utiles à une application qui anticipe, finance et clôture. Cette distinction explique la réutilisation. Le dépôt les assemble dans le même processus et la même base. Découper leur documentation en deux ne crée ni deux serveurs ni deux transactions.

Une fonction mérite d’entrer dans le moteur si l’on peut remplacer les noms du produit par des entrées explicites et tester le comportement séparément. Répartir une enveloppe entre des éléments est réutilisable. Reconnaître qu’ici ces éléments sont des tâches d’un projet de la vie, et que le financeur est le budget de vie, relève de l’adaptation à Forecast.

**Convention retenue.** Dans le [tome 5](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md), le récit commence par le registre en M1 et traite les calculs en M4. Le [manifeste exécutable](../../api/src/moteur/m_manifeste_moteur.mjs) place le noyau SQL et la précompilation en M1, le registre et les réglages en M4. On conserve les deux ensembles du tome et les identifiants du manifeste. Une formule fait ainsi intervenir M4 pour sa définition et M1 pour son exécution SQL.

### 1.2 Moteur général · M1 à M5

**M1 · Qu’est-ce qui a changé et que faut-il calculer ?** Le [noyau SQL](../../base-de-donnees/moteur/m_noyau.sql) reçoit des modèles, des paramètres et les versions des données. Il prépare les calculs, compare les empreintes et ouvre les lectures de résultats. Si une formule de marge change, c’est ici qu’on cherche les traitements SQL qui l’utilisent.

**M2 · Pour qui et à quelle révision travaille-t-on ?** Le [gestionnaire de données](../../api/src/moteur/m_stockage/m_gestionnaire.mjs) tient les vues en mémoire, les files d’écriture et les révisions. L’[adaptateur PostgreSQL](../../api/src/moteur/m_stockage/m_sgbd.mjs) lit et persiste les partitions. Deux profils peuvent avoir chacun un projet *Cuisine* sans partager le moindre règlement. Une session qui revient après une modification doit retrouver une vue à jour.

**M3 · Qui peut changer cet objet ?** [Object Management](../../api/src/moteur/m_objets/m_om.mjs), abrégé OM, identifie la nature, le propriétaire, les références et la révision. Il suit les objets créés ou modifiés et rassemble la commande, le reçu éventuel et son journal. Un formulaire d’édition de tâche ne peut pas s’attribuer le droit d’écrire directement une opération.

**M4 · Quelles règles et quels acteurs sont disponibles ?** Le [registre](../../api/src/moteur/m_registre.mjs) vérifie les dépendances, les natures, les rôles et les extensions. La [gestion des règles](../../api/src/moteur/m_reglages/) fournit les paramètres effectifs, métriques, droits et conventions d’affichage. Un changement d’objectif et une modification de la formule commune d’un indicateur n’ont ni la même portée ni le même circuit de validation.

**M5 · Comment l’extérieur accède-t-il au travail ?** Les [services](../../api/src/moteur/m_services/) accueillent les requêtes, appliquent les contrôles de transport et de session, construisent le bus générique et annoncent les changements. La liste des demandes Forecast leur est fournie par le produit. Cette injection rend possible un autre catalogue sans intégrer de règle « cuisine » ou « budget de vie » dans le transport.

### 1.3 Moteur orienté Forecast · M6 à M10

**M6 · Quand un fait doit-il apparaître ?** Le [temps civil](../../base-de-donnees/moteur/m_temps.sql) transforme une série et une fenêtre de dates en occurrences. La série « loyer mensuel » n’est créée qu’une fois. Une occurrence réglée ou écartée possède une trace spécifique. La clé de rapprochement doit rester celle de l’échéance, même quand le paiement est décalé. Générer douze lignes définitives à chaque affichage ferait perdre cette distinction.

**M7 · Quelle version du passé conserver ?** Les [périodes, décisions et instantanés](../../api/src/moteur/m_cycles/) distinguent ce qui évolue encore et ce qui a été certifié. La [partie SQL](../../base-de-donnees/moteur/m_cycles_clotures.sql) rapproche les points ouverts des décisions. Le projet de vie choisit quels points sont pertinents. Une clôture ne prend son sens que si on peut encore expliquer, trois mois plus tard, les moyens disponibles et les reports décidés ce jour-là.

**M8 · Que peut-on engager ?** Une enveloppe porte une cible, des moyens et une date d’attribution. Les [primitives](../../api/src/moteur/m_enveloppes/m_regles.mjs) traduisent les notions génériques de financeur et de mode de coût. Les [calculs SQL](../../base-de-donnees/moteur/m_enveloppes.sql) rapprochent moyens et flux. La zone FN décide ensuite comment instruire une demande. L’enveloppe de 1 200 € et l’achat de 60 € ont deux identités et deux cycles de vie.

**M9 · Où se situe la limite ?** Le [référentiel des postes et plafonds](../../base-de-donnees/moteur/m_plafonds.sql) rassemble les postes communs et personnels. Le [service de jauges](../../api/src/moteur/m_services/m_plafonds.mjs) traduit un rapport de consommation en niveau de vigilance. Un plafond de poste peut avertir. Une limite de financement peut exiger une décision avant de payer. Les présenter avec le même message conduirait à une mauvaise action.

**M10 · Comment lire la suite ?** La [hiérarchie](../../api/src/moteur/m_services/m_hierarchie.mjs) agrège des éléments et dérive un état parent. Le [simulateur](../../api/src/moteur/m_services/m_simulateur.mjs) déroule les échéances et les hypothèses. Les [signaux](../../api/src/moteur/m_services/m_signaux.mjs) classent les points à traiter. Une trajectoire dépend de ses hypothèses. Elle ne doit ni créer un paiement ni faire passer un objectif futur pour du patrimoine acquis.

### 1.4 La preuve utile de réutilisation

Trois répertoires contiennent les fonctions portables du moteur. [base-de-donnees/moteur](../../base-de-donnees/moteur/) installe les objets PostgreSQL. [api/src/moteur](../../api/src/moteur/) les exploite et assemble les modules. [shared/moteur](../../shared/moteur/) partage les conventions nécessaires sans les redéfinir de chaque côté.

Pour une application de suivi d’interventions, M1 à M5 suffisent à identifier les opérations, contrôler les droits et tenir le journal. Pour une application d’entretien périodique dotée d’un budget, les échéances de M6 et les moyens de M8 s’ajoutent. Les ordres d’intervention et leurs décisions restent propres au produit. Ces exemples illustrent une possibilité. Les essais [moteur autonome](../../api/test/moteur-autonome.test.mjs) et [extraction hors dépôt](../../api/test/moteur-extraction.test.mjs) vérifient réellement l’exécution d’une application tierce sans les modules Forecast.

<a id="postgres"></a>

## 2. PostgreSQL, cœur du moteur

### 2.1 Avant qu’un utilisateur ouvre la page

L’[installation](../../base-de-donnees/moteur/m_installer.mjs) et le [démarrage de l’API](../../api/src/moteur/m_index.mjs) ont des missions distinctes. L’installateur crée le schéma à partir des déclarations, installe les objets compatibles avec les modules présents, assemble les extensions SQL et prépare les catalogues. Le site ouvre une base déjà installée. Le moteur ne doit pas improviser la structure manquante au milieu d’une commande.

À l’ouverture, `createSocle` assemble les modules. Le gestionnaire vérifie la présence des tables, charge la partition système et rend les catalogues disponibles dans le contexte de cette instance. Les données des profils sont chargées selon les besoins. Le serveur compose les routes et lie les demandes CHUB aux acteurs effectivement présents. Sans table de calcul il manque une capacité de la base. Sans acteur il manque une cible du bus. Repeindre le bouton ne résout aucun de ces deux cas.

Un changement de schéma passe par l’installation et la [reprise des données](../../base-de-donnees/moteur/m_recharger.mjs). La révision étudiée a déjà remplacé de nombreux noms `PARAM_*` par `M_*`. Les noms historiques persistent dans certains commentaires. Les noms actifs sont ceux du schéma installé. Le test de migration n’autorise aucune réinstallation sur la base d’un utilisateur pendant une recette.

### 2.2 Lire la base selon ce que l’on cherche

**Le fait.** `MQ_operations` contient une opération. `MP_tasks` porte sa tâche éventuelle. `MB_budgets` identifie le budget auquel l’opération est attachée. Ces tables répondent à « que s’est-il passé ? ». Un libellé commun ne suffit jamais à joindre deux objets. Les identifiants et la portée du profil sont essentiels.

**La structure.** Les [tables du moteur](../../base-de-donnees/moteur/m_tables.mjs) décrivent les collections dans `M_tables`, les objets et leurs liens dans `M_entites` et `M_relations`, les champs et les détails normalisés dans `M_colonnes` et `M_details`. Un détail relationnel absent doit rester détectable. Recréer silencieusement une valeur vide ferait passer une anomalie pour une décision de l’utilisateur.

**Les règles.** `M_etats` donne le vocabulaire et les groupes, `M_transitions` encadre les passages d’un état à un autre, `M_listes` donne les choix, `M_diagnostics` les situations à signaler. `M_reglages` porte les définitions et valeurs d’origine. `REG_parameters` et `REG_profile_parameters` portent les personnalisations selon la portée admise. L’interface montre la valeur effective et, si nécessaire, son origine.

**Le calcul.** `M_formules` décrit les expressions. `M_traitements` décrit les modèles SQL qui les emploient. `M_procedures` relie une fonction de calcul, son résultat et sa lecture. `M_lectures` est le répertoire des jeux de données accessibles aux modules. Le résultat technique d’une procédure reste distinct du dossier métier.

**La preuve et la fraîcheur.** `M_objet_meta` conserve des métadonnées d’objet. `M_journal` retrace la commande. `SY_creation_requests` permet de reconnaître une création rejouée. `M_partitions` indique quelle révision est publiée. `M_versions`, `M_empreintes` et `M_lancements` servent à établir la validité ou à expliquer l’exécution d’un calcul. `M_snapshots` et `M_snapshot_items` conservent l’état retenu lors d’un événement tel qu’une clôture. Le cache peut être recalculé. L’instantané témoigne d’une décision passée.

### 2.3 De la formule au chiffre

Prenons « reste de trésorerie d’une tâche ». Dans la [procédure de ventilation](../../base-de-donnees/objets/10-financement-fn.sql), le modèle appelle `@formule(financement.tresorerieRestante | part => x.part, paye => x.paye)`. La ligne donne des valeurs à deux entrées nommées. Le sens du calcul reste décrit par la formule. Le modèle sait sur quelles lignes travailler.

1. Le produit déclare ses [calculs](../../api/src/produit/calculs/) et ses [métriques BPM](../../api/src/modules/bpm/metrics.mjs). Le moteur distingue notamment un calcul sur des entrées, un agrégat sur des lignes et une métrique qui peut dépendre d’autres chiffres.
2. L’[analyse de l’expression](../../shared/moteur/m_formules.mjs) et sa [traduction SQL](../../shared/moteur/m_formules_sql.mjs) structurent la règle. Le modèle réutilise les entrées autorisées. Le navigateur n’envoie pas de SQL.
3. `M_PROC_declarer_traitement` enregistre le modèle. `M_FUNC_resoudre_macros_formule` remplace les appels par les expressions attendues. `M_PROC_compiler_calculs` prépare les fonctions de calcul. Les dépendances permettent de cibler les recompilations lorsqu’une formule évolue.
4. `M_PROC_declarer_procedure` organise la lecture du résultat. Pour la ventilation, suivre `FUNC_FN_ventilations` → `FN_res_ventilations` lorsque le résultat est enregistré → `PROC_FN_ventilations` → lecture `fnVentilations`. La procédure peut aussi calculer et rendre un résultat sans le conserver. La table de résultat n’a pas vocation à recevoir une saisie utilisateur.
5. Le serveur restitue le montant, son contexte et, si le contrat le prévoit, ses entrées. Le composant applique le format choisi. Le montant de 6 000 centimes se lit 60 €. Une métrique déjà exprimée en euros, telle la valeur de `bpm.resultatPeriode`, ne doit pas subir une deuxième conversion.

**À contrôler lors d’une modification.** Changer la définition d’un libellé, changer la formule et corriger une ligne sont trois actions distinctes. La première modifie la lecture humaine. La deuxième peut modifier les résultats recalculables pour plusieurs profils. La troisième touche un fait d’un profil. Une modification de réglage ne doit pas écrire de nouveaux mouvements pour simuler son effet.

### 2.4 Ce que compte réellement l’installation de référence

**Vérifié sur une base neuve** avec les modules locaux chargés. Les nombres ci-dessous sont un constat daté, sans plafond architectural. Ils excluent les valeurs personnelles.

| Répertoire observé | Nombre | Portée |
|---|---:|---|
| `M_tables` | 47 | Collections enregistrées, dont 18 `AA_MP_*`. Ce nombre ne dénombre pas toutes les tables physiques. |
| `M_interfaces` | 2 | Deux interfaces de référence enregistrées |
| `M_formules` | 143 | Expressions déclarées dans cette installation |
| `M_reglages` | 506 | Définitions de réglages |
| `M_listes` | 135 | Lignes de listes, plusieurs codes possibles par liste |
| `M_etats` et `M_transitions` | 71 et 45 | Valeurs et transitions déclarées |
| `M_diagnostics` | 111 | Entrées du catalogue de diagnostics |
| `M_traitements` | 15 | Modèles de traitement enregistrés |
| `M_lectures` | 39 | 27 lectures rattachées à une procédure et 12 sélections directes documentées |

On peut vérifier les deux derniers chemins avec cette requête de lecture, sur un schéma de recette déjà sélectionné. Les guillemets conservent la casse des noms PostgreSQL.

```sql
SELECT l.nom AS lecture, l.procedure, p."fonctionCalcul", p."tableResultat"
FROM "M_lectures" AS l
LEFT JOIN "M_procedures" AS p ON p.nom = l.procedure
ORDER BY l.nom;
```

Le `LEFT JOIN` garde les lectures SQL sans procédure associée. Ici, « directe » signifie que **le moteur** sélectionne le résultat en base. La page qui le demande doit toujours passer par CHUB. Leurs justifications figurent dans [lectures-directes.mjs](../../api/src/produit/lectures-directes.mjs). Par exemple `echeances` utilise une fonction déjà bornée et `wealth` une agrégation existante. Toute absence de procédure ne constitue donc pas une erreur.

<a id="transactions"></a>

## 3. Comment le moteur répond et comment il écrit

### 3.1 Une lecture ordinaire

La lecture « Règlements par cycle » choisit le profil, la période et le nombre de cycles à présenter. `DataManager.within` vérifie les révisions pertinentes. Pour une route de lecture, la liste déclarée des jeux de données guide le chargement. Le serveur assemble ce qui est déjà prêt et ne prépare que ce qui manque. L’assemblage peut réclamer un complément contrôlé si un lot n’est pas encore chargé.

Un **lot** est ici un ensemble nommé de lignes nécessaires au serveur. Les 13 lots déclarés pour `/api/bpm/reglements-par-cycle` ne représentent donc ni 13 clics, ni 13 requêtes HTTP, ni nécessairement 13 calculs relancés. On y trouve notamment `projects`, `fnEnveloppes`, `fnVentilations`, `operations`, `postings`, `periodes` et `reglementsCycles`. Ce dernier est calculé par [PROC_MP_reglements_cycles](../../base-de-donnees/objets/18-reglements-cycles.sql). [BPM](../../api/src/modules/bpm/reglements-par-cycle.mjs) range ensuite les lignes par projet, source et période.

Lorsque les lectures ne sont pas immédiatement disponibles, [le lecteur SQL](../../api/src/moteur/m_stockage/m_ecrans.mjs) vérifie la révision et travaille sur une image cohérente en `REPEATABLE READ READ ONLY`. `M_PROC_ouvrir_lots` groupe l’ouverture des procédures. Le client enchaîne ensuite les récupérations de curseurs, les fermetures et les sélections directes. **Deux allers-retours** désignent le principe de regroupement de cette partie du protocole. Les contrôles de révision, les limites de transaction et le trajet navigateur–serveur s’ajoutent. Une lecture peut aussi laisser des traces techniques de cache ou de lancement sans modifier de fait financier.

Trois notions de durée coexistent. La vue en mémoire dépend du profil, du jour et de sa fraîcheur. Les résultats SQL réutilisables dépendent des entrées versionnées et des paramètres. Les instantanés historiques sont reliés à une décision. Vider le premier niveau ne doit pas changer le dernier.

### 3.2 Une écriture en sept contrôles

1. **Entrée.** HTTP identifie la session et la cible, vérifie les droits et la portée. Le module valide les champs de son ressort. Un identifiant reçu dans un formulaire ne donne aucun droit sur l’objet.
2. **Création ou édition.** Une création protégée par OM exige une `requestKey` stable de 8 à 200 caractères. L’empreinte porte sur la commande, le profil logique et le contenu. Même clé et même empreinte permettent de retrouver le résultat. Une clé déjà utilisée pour un autre contenu donne `IDEMPOTENCY_CONFLICT`. Pour une édition, la révision attendue concerne l’objet désigné par la commande.
3. **Brouillon.** [OM](../../api/src/moteur/m_objets/m_om.mjs) ouvre un état de travail à partir d’une vue publiée immuable. Le propriétaire crée ou modifie l’objet, contrôle les références, appelle les gardes et les réactions prévues. Une seule demande peut produire plusieurs objets suivis dans le même brouillon.
4. **Vérification des conséquences.** Quand une garde a besoin du nouveau total, [les passes de calcul](../../api/src/moteur/m_stockage/m_changements.mjs) font évaluer le brouillon par PostgreSQL. Une projection intermédiaire utilise `SAVEPOINT rjs_apercu`. Le retour au point de sauvegarde annule ces écritures d’essai avant la poursuite. Un aperçu utilisateur utilise le même principe d’annulation et n’acquiert aucune charge.
5. **Différence et propriété.** Le gestionnaire compare l’avant et l’après. Il vérifie les modifications suivies, les partitions et les références. Une commande sans changement peut rendre `written: false`. Le refus d’une garde doit laisser intact l’état publié.
6. **Persistance.** La tentative utilise une unité SQL en `REPEATABLE READ`. Le moteur vérifie les versions, écrit les changements et leurs compléments, puis relit les résultats nécessaires avant validation. Si une partie échoue, la transaction est annulée. Le reçu d’une création, le journal et ses objets doivent raconter la même histoire.
7. **Publication.** Après le succès SQL, le gestionnaire publie la nouvelle révision et rattache les lots conservés ou recalculés. L’API répond. Si une révision a changé, le canal de notification peut prévenir les autres vues. Un écran qui ne se rafraîchit pas ne suffit pas à conclure à une écriture perdue.

Dans le code étudié, la limite interne de relectures d’un brouillon est de 24 et la boucle du gestionnaire autorise jusqu’à 12 tentatives sur `PERSISTENCE_CONFLICT`. Ce sont deux protections différentes. Un `STALE_VERSION` métier appelle une relecture et une nouvelle décision. Il serait dangereux de le masquer par une soumission automatique de l’ancienne saisie.

### 3.3 Éviter les confusions de version

- **`expectedRevision`** répond à « est-ce encore l’objet que j’ai vu ? ». Pour une part de tâche, il faut la révision du budget concerné. Pour le règlement d’une opération, celle de l’opération.
- **Révision de partition** répond à « est-ce la bonne image de travail de ce profil ? ». Elle protège aussi contre les écritures concurrentes d’une autre instance.
- **`M_versions` et empreintes** répondent à « les sources de ce résultat sont-elles encore valides ? ». Les versions sont entretenues par déclencheurs. Le coût de consultation d’une version ne dépend pas du nombre de mouvements de la table. La lecture complète conserve le coût de ses sources, de ses lignes et de ses dépendances.
- **`requestKey`** répond à « cette intention de création a-t-elle déjà abouti ? ». La conservation des reçus est bornée, par défaut à trente jours avec purge paresseuse. Une clé créée au hasard à chaque tentative ne protège pas contre un deuxième débit.
- **`expectedResultCents`** répond à « est-ce le montant que j’avais accepté de capitaliser ? ». Il protège la confirmation de clôture lorsqu’il est fourni.

### 3.4 Pourquoi réutiliser un résultat est une décision contrôlée

[`planRelecture`](../../api/src/moteur/m_lectures/m_relecture.mjs) n’autorise une reprise partielle que si le changement local est démontrable. Une seule partition de profil, un pas de révision, le même jour, des lots complets et un graphe connu permettent d’identifier les lectures à reprendre. Une nouvelle capture implique de tenir compte des tables d’instantanés. Une table inconnue, un changement système ou des réglages transverses conduisent au chemin conservateur.

**Test mental.** Modifier un libellé de tâche peut laisser intacts certains agrégats. Changer le mode de financement peut déplacer une charge entre résultat et stock. Changer une formule de portée globale peut concerner plusieurs profils. Une optimisation doit démontrer l’équivalence avec une relecture complète dans ces trois situations.

<a id="transmission"></a>

## 4. Comment les modules parlent au moteur sans le spécialiser

### 4.1 Le principe de la transmission générale

Le produit connaît `MQ_operations` et `MB_recurrences`. Le moteur du temps connaît des mouvements et des séries. La transmission `M_EXT_` donne à ces deux côtés un contrat commun. Le module fournit une projection conforme. L’installateur assemble des branches homogènes. Le moteur exécute ensuite ses calculs sur ces entrées sans importer le module fournisseur.

Un **piston**, dans le vocabulaire du tome 5, désigne une telle pièce de transmission. En SQL, le contrat porte sur des colonnes et leurs types. En JavaScript, il peut s’agir d’une garde, d’un adaptateur ou d’une fonction de modification. Le mot ne désigne ni un appel HTTP ni un processus d’arrière-plan.

```mermaid
flowchart LR
    F["Tables et objets des modules"] --> E["Étage 0<br/>entrées typées"]
    E --> X["Étage 1<br/>flux et taxonomie"]
    E --> Y["Étage 2<br/>enveloppes et points"]
    X --> R["Lectures de section"]
    Y --> R
    E --> C["Vue calendrier SQL"]
    Z["Plafonds et instantanés M_"] --> P["Étage 2<br/>plafonds"]
    P --> R
    R --> V["Composition et restitution"]
```

Le dessin montre des chemins possibles. La règle de [compilation](../../base-de-donnees/moteur/m_extensions_sql.mjs) impose qu’une dépendance entre étages aille d’un numéro inférieur vers un numéro supérieur. Un étage 2 peut utiliser directement l’étage 0. Il n’existe aucune obligation de lire l’étage 1. `M_VIEW_calendrier` lit directement les événements admis. La boucle de vie « budget → dépenses → patrimoine → nouveau budget » s’étend dans le temps et ne crée pas de boucle de calcul SQL.

### 4.2 Les douze entrées et transformations SQL

Les sept entrées possèdent un schéma connu par `M_EXT_C_contratsEtage0`. Des producteurs peuvent s’ajouter par `M_EXT_sql`. Si aucun n’est disponible, le compilateur sait fournir une vue vide typée. Cela permet d’installer un ensemble de modules plus petit. Une vue vide valide ne prouve toutefois pas qu’une source attendue a été correctement raccordée.

| Contrat | Qui apporte quoi | Question à laquelle il contribue |
|---|---|---|
| `M_EXT_0_mouvements` | Budget projette les opérations datées | Qu’est-ce qui est déjà enregistré ? |
| `M_EXT_0_series` | Budget décrit les récurrences | Quelles occurrences peuvent exister ? |
| `M_EXT_0_elements` | Adaptation Budget des tâches et de leurs parts | Sur quel élément imputer ce coût ? |
| `M_EXT_0_liens_enveloppes` | Budget relie conteneur, enveloppe et parent | Quel financeur porte le projet ? |
| `M_EXT_0_taxonomie` | Budget apporte les postes personnalisés | À quel poste rattacher la ligne ? |
| `M_EXT_0_evenements` | Noyau, Budget et Patrimoine déclarent des branches | Quel fait est daté et présentable ? |
| `M_EXT_0_points` | BPM prépare échéances, demandes et dépassements | Que reste-t-il à décider ? |
| `M_EXT_1_flux` | M6 rapproche séries et mouvements matérialisés | Quelles lignes restent une fois les doubles comptes écartés ? |
| `M_EXT_1_taxonomie` | M9 réunit standard et postes personnels | Quel catalogue employer pour ce profil ? |
| `M_EXT_2_enveloppes` | M8 croise enveloppe, liens, éléments et flux | Quelle marge et quel engagement ? |
| `M_EXT_2_points` | M7 rapproche points et décisions | Traité, encore ouvert ou reporté ? |
| `M_EXT_2_plafonds` | M9 choisit les plafonds actifs ou figés | Quelle limite vaut pour cette période ? |

### 4.3 Les quatorze pièces JavaScript et le point de raccordement

La [grammaire](../../shared/moteur/m_grammaire.mjs) distingue les contrats numérotés, les familles typées et `M_EXT_sql`. On retrouve ainsi les **27 identifiants** signalés par le contrôle moteur, soit 12 noms d’étages, 14 noms typés et le nom de raccordement SQL.

- **C · Déclarer.** `M_EXT_C_schema` décrit le schéma et sert à la validation. `M_EXT_C_contratsEtage0` fixe les colonnes d’entrée. L’enjeu est de refuser un contrat incompatible au montage.
- **G · Garder.** `M_EXT_G_DeplacementTacheFinancee` retient une tâche liée financièrement. `M_EXT_G_CategorieChargeValide` contrôle une catégorie dans son périmètre. `M_EXT_G_PointDepartFige` préserve le point de départ patrimonial.
- **H · Réagir.** `M_EXT_H_SyncNomBudgetSurProjet` propage le changement de nom. `M_EXT_H_RetourTacheTerminee` déclenche le retour prévu d’une tâche terminée si les conditions sont réunies. Une réaction transactionnelle fait partie de l’écriture en cours. Un signal SSE vient après.
- **T · Traduire.** `M_EXT_T_enveloppe` définit la traduction bidirectionnelle. `M_EXT_T_enveloppeProjet` adapte au produit les mots du financeur et des modes de coût.
- **L · Agir.** `M_EXT_L_muter` encadre une mutation, `M_EXT_L_reporter` enregistre une décision, `M_EXT_L_cloturer` l’applique, `M_EXT_L_figer` fixe la mémoire et `M_EXT_L_plafond` traite la limite d’un poste.

Pour contrôler un raccordement, suivre le nom depuis sa déclaration jusqu’à son appel, puis tester la conséquence attendue avec et sans fournisseur. Un identifiant repéré par un contrôle statique ne suffit pas à démontrer que la bonne colonne arrive en production. Le [cas des objectifs datés](#ecart-objectif) en donne un exemple concret.

<a id="n0"></a>

## 5. N0 · Mettre un profil en contexte

**Question de départ.** Qui utilise Forecast, quel ensemble de données peut-il ouvrir, avec quels droits et quelles références communes ?

**Lien avec le cœur.** Le moteur fournit le mécanisme d’isolation, le stockage, la session, les paramètres et OM. N0 leur donne le sens nécessaire au site. Dans [l’assemblage réel](../../api/src/modules/index.mjs), `users`, `administration` et `object-management` sont enregistrés au niveau 0. Aucun n’a besoin d’un module métier pour être défini. L’inspecteur est livré avec le moteur et enregistré comme module transversal. Il faut le distinguer du service OM qui contrôle toutes les écritures.

### 5.1 La personne et sa partition

[Users](../../api/src/modules/users/index.mjs) connaît l’utilisateur et ses moyens de connexion. [Le service HTTP](../../api/src/moteur/m_services/m_http.mjs) résout la session avant de confier le travail à l’acteur. En mode `required`, une session authentifiée établit l’identité du profil. Les choix de profil permis en mode local de recette ne constituent pas un contrat d’authentification de production.

La partition système porte notamment les informations communes. Une commande de profil travaille sur la vue autorisée de ce profil avec les éléments système nécessaires. Le système ne doit pas charger indistinctement les comptes pour répondre à une simple question publique. La résolution anonyme de l’interface en donne un exemple vérifié par [les tests d’interface CHUB](../../api/test/chub-interface.test.mjs).

### 5.2 Ce que signifie « créer mon projet de vie »

Le geste commence dans N0. Lorsqu’il trouve la composition `initialUserBundle`, le service `users` lui confie le travail spécialisé. [BPM la fournit](../../api/src/modules/bpm/extensions.mjs) dans sa propre portée. Le même brouillon rassemble, dans l’ordre métier,

1. la personne dans `SY_users`,
2. le projet racine dans `MP_core_projects`, créé sans enveloppe de projet secondaire,
3. le budget de vie dans `MB_budgets`,
4. le patrimoine initial dans `PT_patrimoines`,
5. la composition qui associe les trois références dans `CL_bpm_compositions`,
6. la liaison du budget à son calendrier dans `M_cycle_links`,
7. les périodes nécessaires dans `M_cycles` lorsque l’ancrage le permet.

Le nombre de lignes SQL nécessaires à ces responsabilités varie selon le parcours. L’enregistrement de justificatifs de connexion, des reçus et du journal dépend du parcours. La composition initiale exige un montant de départ explicite. Zéro est un renseignement, une dette peut donner un montant négatif. Dans des données plus anciennes ou d’autres parcours, un montant inconnu reste inconnu.

**Le point d’architecture.** N0 sait qu’un fournisseur peut compléter la création. Il n’importe pas BPM. La composition N3 sait exactement quels propriétaires appeler. La racine garde une identité commune au budget et au patrimoine, y compris si aucun projet secondaire n’existe encore.

### 5.3 Réglages, textes et observation

[Administration](../../api/src/modules/administration/index.mjs) fournit le démarrage de l’écran, les droits par famille, les réglages, l’état de CHUB et les textes applicables. Le site peut spécialiser un texte pour l’interface courante, puis revenir au standard. L’en-tête `x-interface` contribue à ce choix. Il ne donne pas le rôle d’administrateur.

Le réglage effectif d’une préférence doit être recherché dans sa portée, globale ou individuelle. Une valeur de profil admise peut remplacer la valeur du site. Une réinitialisation supprime l’effet de la surcharge dans le circuit prévu. Une formule ou un seuil partagé peut avoir des conséquences au-delà de la page qui a déclenché le changement. Le [catalogue chargé à l’ouverture](../../api/src/moteur/m_stockage/m_catalogues.mjs) et le [paramètre résolu à l’usage](../../api/src/moteur/m_reglages/m_parametres.mjs) ne sont pas interchangeables. Ne pas supposer que toute modification SQL est observée à chaud.

L’[inspecteur](../../api/src/moteur/m_objets/m_inspecteur.mjs) rassemble les contrôles fournis par les modules. Un contrôle non exécuté, une alerte et une erreur ne donnent pas la même assurance. La règle `C05` laissée ouverte dans [l’inspection BPM](../../api/src/modules/bpm/inspection.mjs) concerne la consolidation des projets sans montant attribué. Elle ne doit pas devenir implicitement une autorisation de cumuler tous les budgets.

**Vers N1 et CHUB.** N1 reçoit un titulaire et une portée. CHUB atteint N0 pour la sélection d’interface, et dépend des contrôles de N0 pour les autres demandes. Une connexion, une gestion des droits ou un chargement des textes reste accessible par les services de plateforme.

<a id="n1"></a>

## 6. N1 · Donner une identité aux projets et aux tâches

**Question de départ.** De quelle tâche parle-t-on, à qui appartient-elle et dans quel projet se trouve-t-elle ? On doit pouvoir répondre avant même de connaître le coût du travail.

**Lien avec N0.** [`core`](../../api/src/modules/core/index.mjs) déclare `users` comme seule dépendance. Il possède `coreProject` et `task`, rangés dans `MP_core_projects` et `MP_tasks`. Un projet de la vie, un objectif de projection et une tâche ne se substituent pas les uns aux autres. Le titre peut changer. L’identité du projet reste le point d’ancrage.

### 6.1 Quatre identifiants pour quatre décisions

- `coreProjectId` retrouve le projet et son organisation. Une fiche de projet s’ouvre avec cette identité.
- `taskId` retrouve l’élément de travail qui reçoit une part et peut générer une dépense.
- `budgetId` désigne le budget à contrôler quand on modifie cette part. Le numéro de révision de la tâche ne remplace pas celui du budget.
- `envelopeId` identifie l’enveloppe qui porte les moyens et les décisions du financeur. La présence de l’identifiant ne prouve pas qu’un montant a été accordé.

Une tâche peut d’abord être préparée sans projet. Lui choisir une destination modifie une relation du noyau. Dès que des liens financiers existent, déplacer la tâche déplacerait aussi le sens de ses règlements passés. Le socle vérifie donc les conditions de cette opération.

### 6.2 Trois réactions qui expliquent la direction réelle des dépendances

**Déplacer.** Une garde fournie par Budget examine notamment la part, le retour, la demande ouverte, les opérations et les récurrences de la tâche. Un refus conserve le rattachement. Il doit indiquer quelles dépendances empêchent le déplacement. Effacer de l’historique pour libérer un bouton serait une mauvaise réponse.

**Renommer.** Le noyau enregistre le nouveau titre. La réaction de Budget peut répercuter le nom sur le budget concerné. Cette propagation ne change ni l’allocation ni le stock.

**Terminer.** Au passage à `done`, une réaction recherche un retour actif, prévu et non déclenché. Elle peut créer la ligne attendue et enregistrer son origine. Sans retour programmé, la fin de la tâche n’invente pas un gain. Le [code des extensions](../../api/src/modules/budget/funding-extensions.mjs) permet de distinguer le changement de statut, l’émission d’un retour et l’encaissement.

**Vers N2 et CHUB.** Budget s’appuie sur le noyau pour les objets qu’il finance. La création guidée d’un projet peut passer par `CHUB.PROJETS.CREER`. Un changement de statut du noyau utilise directement `POST /api/tasks/:id/status`. Les deux parcours peuvent déclencher une règle financière. La route d’entrée ne décide pas à elle seule de toutes les conséquences.

<a id="n2"></a>

## 7. N2 · Appliquer les règles de domaine

**Question de départ.** Que signifie prévoir, régler, financer ou projeter cet objet ? À ce niveau, une opération financière a un sens précis, y compris si aucune page BPM n’est montée.

**Lien avec N1.** Le projet et la tâche fournissent des identités stables. Les services qui les utilisent les déclarent. Certains services comme `cycle` n’ont besoin d’aucune identité. Les forcer à passer systématiquement par N1 pour respecter un dessin en escalier créerait une dépendance artificielle.

### 7.1 Le service technique de temps

[`cycle`](../../api/src/modules/cycle/index.mjs) expose les règles de date, les périodes et les cadences. Il ne possède pas les objets « clôture » ou « période persistée ». L’ancrage mensuel est borné entre 1 et 28 lorsqu’il est renseigné. Ainsi un paiement le 8 du mois peut relever de la période commencée le mois précédent pour un ancrage au 10. La date du calendrier civil ne suffit pas à identifier le cycle.

Le service est technique. Budget et Patrimoine utilisent ses règles, chacun dans son contexte. BPM reçoit les capacités temporelles par les façades métier. Le registre refuse une dépendance directe d’une application N3 vers un middleware technique N2.

### 7.2 Les quatre services transverses

**Calendrier.** [`calendar`](../../api/src/modules/calendar/index.mjs) assemble des configurations `calendarDefaults`, des natures et des fournisseurs `calendarSources`. Il projette une fenêtre de dates, avec ses préférences. Cocher une source change une présentation. Valider une échéance appelle la commande de son propriétaire. La vue SQL `M_VIEW_calendrier` offre une autre projection des événements. Les chemins doivent être comparés avant d’affirmer qu’ils sont équivalents.

**Navigation.** [`navigation`](../../api/src/modules/navigation/index.mjs) fournit sections et réglages de navigation. Une cible décrit l’intention « ouvrir cette tâche ». Chaque interface lui associe un chemin. Masquer l’accès à une page n’annule aucune échéance et ne remplace pas un contrôle d’accès côté serveur.

**Financement.** [`financement`](../../api/src/modules/financement/index.mjs) possède les enveloppes, demandes, dépassements et retours. Il dépend de `users`. Les modules consommateurs lui déclarent des cibles et les services qui permettent de les retrouver. Il peut ainsi financer un projet sans importer tout le module Budget. La [section 10](#financement) détaille les arbitrages.

**Applications autonomes.** [`applications`](../../api/src/modules/applications/index.mjs) dépend de `users` et `core`. Il porte le mécanisme d’inscription, de calcul, d’instanciation et de gestion des collections propres aux applications de section. Son placement à la fin de la liste d’assemblage ne fait pas de lui un niveau supérieur à BPM. Les routes `/api/aa/*` sont aujourd’hui distinctes du contrat BPM de CHUB. Leurs lectures doivent toutes être inscrites dans le canal unique, y compris celles des collections propres à chaque application.

### 7.3 Les deux services métier

**Budget** dépend de `users`, `core`, `cycle` et `financement`. Il possède budget, plafond, poste, catégorie, opération et récurrence. Il vérifie ce qui peut être saisi, comment l’échéance devient un fait et comment un règlement de projet est imputé. Une prévision récurrente relève de MB. L’échéance effectivement matérialisée prend place dans MQ. Dans les deux cas, [l’auteur de la mutation](../../api/src/modules/budget/index.mjs) reste Budget.

**Patrimoine** dépend de `users`, `core` et `cycle`. Il possède patrimoine, capitalisation et objectif daté. Il protège le point de départ et applique les hypothèses de projection. L’existence d’une référence vers un budget dans un objet ne donne pas à Patrimoine le droit de réécrire ce budget. [Ses déclarations](../../api/src/modules/patrimoine/index.mjs) le rendent vérifiable.

**Vers N3 et CHUB.** Comment le résultat du budget devient-il du patrimoine, si les deux services métier ne dépendent pas l’un de l’autre ? BPM les compose. Il demande au premier ce qui peut être clôturé et au second d’inscrire la capitalisation correspondante dans la même commande. Les [tests de frontières](../../api/test/bpm-boundaries.test.mjs) vérifient aussi que Budget et Patrimoine fonctionnent sans charger BPM.

<a id="n3"></a>

## 8. N3 · Composer Forecast avec BPM

**Question de départ.** Que faut-il montrer ou décider pour cette personne, à ce moment, en reliant ses projets à son projet de vie ? Un domaine isolé connaît son résultat. L’application connaît le parcours.

**Lien avec N2.** [BPM](../../api/src/modules/bpm/index.mjs) déclare directement `users`, `core`, `budget`, `patrimoine`, `calendar` et `financement`. Il peut donc réunir la situation du jour, les engagements, les projets et leurs sources. Il possède aussi des objets de coordination, dont la composition, la liaison, les périodes, les clôtures et les décisions de clôture. Leur stockage peut porter le préfixe `M_`, même si la nature est enregistrée par BPM.

### 8.1 Les trois travaux de BPM

**Composer une lecture.** Le [tableau de bord et les commandes principales](../../api/src/modules/bpm/principal.mjs) s’appuient sur le contexte partagé du profil et de la période. [Les variables](../../api/src/modules/bpm/variables.mjs) apportent les valeurs d’origine. [Les métriques](../../api/src/modules/bpm/metrics.mjs) explicitent les relations entre chiffres. Le registre expose les lignes qui permettent de les expliquer. Une synthèse peut donc guider vers un sous-ensemble précis de mouvements.

**Coordonner une écriture.** [Créer un projet](../../api/src/modules/bpm/project-commands.mjs) demande au noyau de créer l’identité, à Budget d’établir la branche rattachée au budget de vie et au financement d’établir les moyens selon la demande. Sur la même logique, modifier ensemble l’objectif patrimonial et l’horizon requiert les références de deux objets. L’orchestrateur fait coopérer leurs propriétaires dans une unité atomique.

**Ordonner le travail restant.** Le [parcours](../../api/src/modules/bpm/parcours.mjs), la [météo](../../api/src/modules/bpm/meteo.mjs) et la [clôture](../../api/src/modules/bpm/closing.mjs) transforment des résultats en questions et en cibles. Une alerte peut suggérer de relever une part, relire une ligne ou reporter une échéance. L’écran doit distinguer le conseil, le blocage réel et le simple état informatif.

### 8.2 Le passage vers CHUB

Le fichier [routes.mjs](../../api/src/modules/bpm/routes.mjs) donne le point de jonction. Une route peut appeler un service du module BPM, une commande Budget ou une composition. Le [catalogue CHUB](../../api/src/produit/chub-catalogue.mjs) associe à chaque couple méthode et chemin une intention stable. L’acteur annoncé est `bpm` pour les 82 routes de ce périmètre. L’auteur d’une écriture sous-jacente peut être Budget, le noyau ou Patrimoine.

**Exemple.** `CHUB.ENTREE.CREER` est le nom historique du contrat de création d’une ligne. Le champ `direction` peut indiquer une charge. Le serveur choisit le budget de vie si le corps ne désigne aucun budget. Dans notre cas, oublier le budget du projet changerait la destination demandée. Le relais doit le résoudre à partir du contexte de la tâche, puis le serveur vérifier la relation.

### 8.3 Les six règles qui empêchent les raccourcis

Les [principes exécutables](../../api/src/moteur/m_principes.mjs), le [registre](../../api/src/moteur/m_registre.mjs) et la [portée par module](../../api/src/moteur/m_portee.mjs) sont les références à employer pour une revue.

| Principe | Application au cas Cuisine | Signal d’une violation |
|---|---|---|
| P1 · Sens unique | Le noyau appelle une extension déclarée. Budget fournit la garde. | Import ou accès vers le dessus, dépendance non déclarée |
| P2 · Écriture unique | Le propriétaire modifie son objet via OM. | `WRITE_OUTSIDE_DOMAIN`, `UNTRACKED_WRITE` |
| P3 · Façade publique | Un consommateur emploie l’API publique du fournisseur. | Import d’un fichier interne voisin |
| P4 · Lecture déclarée | La nature lue et la dépendance doivent être admises. | `LAYER_VIOLATION` ou test de lecture en défaut |
| P5 · Données gérées | Le gestionnaire orchestre, l’adaptateur stocke. | Écriture directe ou hors partition |
| P6 · Rôles N2 | Budget et Patrimoine restent indépendants. BPM compose. | Dépendance entre deux services métier ou accès N3 direct à `cycle` |

Le code du registre fait foi sur le rôle précis. Ainsi `navigation` est déclaré **transverse**, bien que certains commentaires le rangent parmi les services métier. Le classement se lit dans `role`. De même, l’ordre d’affichage des sections et l’ordre d’enregistrement des modules répondent à deux besoins différents.

<a id="sections"></a>

## 9. Cinq sections, neuf flux et quatre zones techniques

### 9.1 Les décisions de l’utilisateur

Le [catalogue des sections](../../shared/sections.json) définit une carte fonctionnelle héritée de l’organisation de BPM-Astra. Mon projet de vie peut regrouper les mêmes questions autrement. Une application autonome peut approfondir une seule section. Changer la disposition d’une page ne déplace pas la propriété des faits.

**MQ · Mon quotidien.** « Que dois-je régler, recevoir ou corriger ? » Une ligne associe un sens, une date, un montant et un poste. Le règlement peut préciser une autre date et un autre montant. Le registre doit mener jusqu’à l’origine de la ligne, distinguer l’échéance de la série et proposer l’action pertinente pour son état. Une charge réglée change le réel, une charge prévue alimente le reste à payer.

**MP · Mes projets.** « Sur quelle tâche agir et avec quels moyens ? » Projet et tâche sont les supports d’organisation. Une tâche libre peut attendre un rattachement. Une tâche financée doit pouvoir montrer sa part, le réglé, les engagements, le financeur et les décisions en suspens. Les changements de projet passent par les gardes de N1. L’utilisateur retrouve le règlement dans le quotidien et dans les cycles.

**MB · Mon budget.** « Que puis-je raisonnablement prévoir ? » Les revenus et dépenses récurrents, les postes, les objectifs d’épargne et les plafonds structurent le cycle. Une récurrence se modifie pour agir sur la série. On intervient sur une occurrence pour gérer un événement ponctuel. Les plafonds sont techniquement stockés dans `M_budget_caps`. Le métier Budget reste responsable de leur modification.

**PT · Patrimoine.** « Quel est mon stock disponible et que deviendra-t-il ? » Le capital de départ, les résultats déjà capitalisés, les prélèvements directs et les objectifs datés ont des fonctions différentes. La page doit permettre de passer du stock à l’origine d’une variation, puis de l’objectif aux hypothèses qui le rendent possible.

**CL · Cycles.** « Que manque-t-il pour arrêter cette période et commencer la suivante ? » La période courante guide l’action. Les points de clôture organisent ce qui reste à arbitrer. Le bilan conserve les choix et leur contexte. Une opération reportée reste traçable dans le passé et actionnable dans sa période de destination.

### 9.2 La circulation complète entre sections

Les numéros reproduisent `flows` du catalogue commun. Chaque ligne indique aussi une question à laquelle un lien d’interface devrait répondre. Ce sont des flux métier. Ils ne confèrent aucun droit d’écriture supplémentaire.

| Flux | Ce qui circule | Lien utile au lecteur |
|---|---|---|
| 1 · MB → MQ | Échéances prévues | Quelle série explique cette ligne du jour ? |
| 2 · MB → MP | Moyens attribués et arbitrages | Quelle part reste à répartir ? |
| 3 · MP → MQ | Dépenses et gains des tâches | Quel projet et quelle tâche expliquent ce mouvement ? |
| 4 · MQ → CL | Règlements et écarts au prévu | Que faut-il pointer, écarter ou reporter ? |
| 5 · MB → CL | Prévisions et plafonds | Quel poste explique l’écart du bilan ? |
| 6 · MP → CL | Décisions et dépassements | Qui doit encore arbitrer avant la clôture ? |
| 7 · CL → PT | Résultat capitalisé | Quelle clôture justifie ce versement ou ce retrait ? |
| 8 · PT → MB | Objectif et effort d’épargne | Quelle hypothèse ajuster au prochain cycle ? |
| 9 · PT → MP | Financement sur stock et objectif convertible en projet | Quel achat affectera directement le patrimoine ? |

### 9.3 Les zones techniques et leurs frontières

**`M_`** garde les capacités générales, leurs catalogues, les enveloppes, les cycles et les instantanés. **`SY_`** porte l’identité, les justificatifs et les reçus. **`REG_`** porte les surcharges, les droits, les captures et le journal des réglages. **`FN_`** porte les règles et résultats spécialisés du financement. Parmi les objets de ce dernier ensemble figurent `FN_envelope_rules` et les tables `FN_res_*`. Les enveloppes elles-mêmes résident dans `M_envelopes`.

Une zone peut donc avoir un rôle essentiel sans posséder une liste de collections métier dans `sections.json`. FN en est l’exemple. Depuis l'alignement Lot 1, les quatre zones techniques (`M`, `SY`, `REG`, `FN`) portent toutes explicitement `technique: true` dans `shared/sections.json`, garantissant une lecture uniforme de la carte technique.

**Convention de lecture.** Les objets moteur commencent par `M_`, y compris `M_FUNC_*`, `M_PROC_*`, `M_VIEW_*` et `M_TRIG_*`. Les fichiers du moteur portent `m_`. Les objets spécialisés commencent par la sorte puis le domaine, par exemple `FUNC_FN_reglements`, `PROC_MP_reglements_cycles` et `VIEW_PT_objectifs`. Les tables de faits commencent par leur préfixe. Le schéma PostgreSQL courant porte ces noms.

Une zone supplémentaire se justifie si plusieurs domaines l’utilisent, si sa décision ne correspond à aucune section existante, si elle a ses propres faits ou traitements, si ses dépendances restent orientées, si elle expose un contrat identifiable et si elle se teste isolément. Le besoin d’un nouveau volet de page ne remplit pas ces critères.

<a id="financement"></a>

## 10. Financer un projet de la vie

### 10.1 Suivre les trois soldes avant de demander une décision

Dans le cas Cuisine, juste après l’achat, il reste **900 € à répartir** sur l’enveloppe initiale, **240 € de trésorerie sur la tâche** et **1 140 € non réglés sur les moyens du projet**. Ces chiffres supposent une seule part de 300 €, un règlement de 60 €, aucun autre engagement et aucun dépassement accordé. Les additionner créerait de l’argent fictif. Chacun répond à une question distincte.

La part encore non dépensée de la tâche appartient déjà aux moyens du projet. De même, une autorisation de dépassement élargit un droit. Elle n’est pas la preuve d’un achat. Pour décider d’une nouvelle dépense, il faut encore consulter les engagements et l’état de la source.

### 10.2 La naissance et le réglage d’une enveloppe

Le [pont Budget–Financement](../../api/src/modules/budget/funding-fn-bridge.mjs) relie une cible du produit au mécanisme générique. Le noyau sait solliciter `provisionProjectEnvelope`. La racine du projet de vie choisit explicitement le chemin sans enveloppe. Un projet secondaire peut être préparé sans montant. [Financement](../../api/src/modules/financement/builders.mjs) vérifie la cible, le financeur, la source et les règles d’attribution. Le service générique possède également une route de création directe `/api/financement/envelopes` qui n’est pas une demande BPM.

Le moteur reconnaît le régime financé lorsque montant et date d’attribution sont renseignés. La commande de création interdit une attribution nulle de 0 €. La valeur absente décrit un autre état. Une validation antérieure à l’attribution peut relever de l’historique hors enveloppe. Il faut examiner les règles de la branche avant d’appliquer au passé les contrôles d’un projet récent.

Une modification de la source s’appuie sur `fundingSourceLocked`. Le contrôle tient compte des règlements. Une demande de baisse doit également respecter les dépassements déjà facturés, les parts déjà distribuées et le montant déjà réglé. L’écran doit expliquer quel plancher empêche la baisse et offrir l’accès aux tâches ou aux décisions qui le justifient.

### 10.3 Quatre lectures spécialisées

| Lecture | Fonction de la procédure | Comment s’en servir |
|---|---|---|
| `fnEnveloppes` | `PROC_FN_enveloppes` établit attribution, plafond effectif, parts, engagé, payé et santé. | Distinguer le disponible à répartir du montant restant après paiement. |
| `fnVentilations` | `PROC_FN_ventilations` rapproche parts, temps, achats, retours et demandes. | Expliquer une jauge de tâche, notamment une différence entre temps et trésorerie. |
| `fnReglements` | `PROC_FN_reglements` inclut le règlement en cours d’examen dans les contrôles. | Chiffrer la part ou l’autorisation manquante avant de confirmer. |
| `fnAbandon` | `PROC_FN_abandon` prépare la restitution des moyens et les ajustements nécessaires. | Montrer ce qui sera libéré et ce qui doit rester couvert. |

Les [déclarations de lecture](../../api/src/modules/financement/lectures.mjs) et le [SQL FN](../../base-de-donnees/objets/10-financement-fn.sql) donnent les entrées précises. Les états `unallocated`, `ok`, `at-risk` et `deficit` décrivent une situation financière. Les états `active`, `abandoned` et `closed` décrivent le cycle de vie de l’enveloppe. Un projet actif peut demander une intervention financière.

### 10.4 Temps, part et trésorerie

Pour une tâche de dix heures dotée de 300 €, 60 € d’achats représentent 20 % de la part, soit deux heures **équivalentes** à ce rythme de conversion. Cela ne prouve pas que deux heures de travail ont été déclarées. Si une seule heure a été enregistrée, le suivi du temps et les paiements produisent légitimement deux lectures différentes.

En mode `time-left`, le calcul utilise notamment `financement.resteSelonLeTemps`. En mode `time-spent`, le coût du travail s’appuie sur `financement.coutDuTempsPasse` et le taux horaire. `financement.tresorerieRestante` rapproche au contraire part et payé. Le [traducteur de cible](../../api/src/modules/financement/targets.mjs) relie ces libellés à `remaining` et `spent`. Une part ou une durée manquante ne doit pas devenir un pourcentage artificiel. En cas de dépassement, une jauge plafonnée graphiquement à 100 % doit conserver l’excédent signé en chiffres.

### 10.5 Demander, autoriser, payer et facturer

**Demande de part.** Une tâche demande un montant. Si le projet peut le financer dans ses moyens, le responsable arbitre la répartition. Lorsque l’accord dépend du niveau supérieur, la demande peut attendre le budget de vie, `awaiting-life` dans le produit et `awaiting-funder` dans le vocabulaire M8. La demande et la part acquise doivent rester discernables.

**Dépassement.** Une autorisation approuvée mais non consolidée contribue au plafond effectif. Dans un exemple sans autre événement, 1 200 € alloués et 100 € accordés donnent 1 300 € de plafond. Lorsque les 100 € sont facturés au sens du module, ils sont intégrés au montant attribué et quittent le supplément approuvé. Le plafond reste 1 300 €. [La décision et sa consolidation](../../api/src/modules/financement/decisions.mjs) ne créent pas une deuxième dépense de 100 €.

**Règlement.** La [garde Budget](../../api/src/modules/budget/guards.mjs) fait évaluer le règlement dans le brouillon. Avec la règle de financement par tâche active, une charge exige le projet approprié, une tâche compatible et une part. Une insuffisance de part et une insuffisance d’enveloppe sont deux refus différents. Si `fund: true` est demandé, la procédure de financement peut régulariser les moyens et le règlement dans la même transaction. Une part déjà positive peut rester inchangée et le dépassement de tâche être accepté. Ne jamais envoyer cet accord silencieusement.

**Retour.** Une tâche peut avoir un retour au budget de vie prévu à son achèvement. Le déclenchement conserve le lien avec l’entrée créée. Une seconde visite de l’écran ne doit rien créer. La [gestion des retours](../../api/src/modules/financement/returns.mjs) et la réaction à la fin de tâche expliquent à la fois le déclencheur et la protection contre une duplication.

### 10.6 Abandon, reprise et fermeture

Le [plan d’abandon](../../api/src/modules/financement/commands.mjs) détermine ce qui doit rester couvert et ce qui peut être libéré. Le produit traite les prévisions encore ouvertes et les récurrences concernées. Les règlements passés restent explicables. Libérer des moyens inutilisés ne constitue pas une recette. Une reprise réactive le projet. On doit relire ses moyens et ses échéances avant de présumer que tous les anciens choix sont rétablis.

La fermeture définitive de l’enveloppe est une autre décision. Un dépassement déjà accordé mais non facturé peut empêcher cette fermeture. Aucune de ces actions ne constitue la clôture du cycle de vie mensuel.

**Choix d’architecture.** Conserver FN dans N2 tant que l’atomicité de la dépense, de la part et de la décision du financeur apporte une garantie utile. Réexaminer une extraction lorsque la facturation a un domaine vraiment distinct, plusieurs consommateurs indépendants, une nécessité de livraison séparée et des contrats éprouvés. Il faudra alors démontrer comment reprendre une décision interrompue entre les deux systèmes sans double imputation.

<a id="cloture"></a>

## 11. Passer du cycle au patrimoine, puis de l’objectif au budget

### 11.1 Les dates et la source

La date prévue fixe une attente. `realizedDate` situe le paiement ou l’encaissement. Pour un règlement de projet, `accountingDate` choisit l’imputation et prend par défaut la date réelle. [La règle](../../api/src/modules/budget/guards.mjs) interdit une validation antérieure au paiement ou postérieure au jour de travail. Le cycle concerné doit aussi autoriser cette écriture. Une date valide ne garantit pas que la période soit ouverte.

La source d’une opération de projet est résolue à partir de la saisie, de la source déjà mémorisée le cas échéant, puis de celle du budget. Une ligne financée sur patrimoine peut être rangée dans une colonne de période à titre chronologique. Sa présence dans cette colonne ne suffit pas pour l’ajouter au résultat du cycle. Les postes ordinaires du budget de vie suivent le circuit du cycle.

### 11.2 Quand une période devient un bilan

Le parcours courant collecte les points, les décisions, leurs échéances et les conséquences. En mode clôture, le verrou peut empêcher d’engager la période suivante. Un point ouvert admissible se reporte vers une destination. Retirer le report avant la finalisation rouvre la décision. La prévision est effectivement déplacée lorsque la clôture applique le report.

[`finalizeClosing`](../../api/src/modules/bpm/closing.mjs) vérifie l’avancement et les contrôles bloquants. Le [contrôle de cohérence](../../api/src/modules/bpm/closing-checks.mjs) distingue notamment les points traités, l’intégrité et la possibilité de retrouver le résultat. Un pourcentage de 100 % ne dispense pas d’examiner ces contrôles. [`recordClosure`](../../api/src/modules/bpm/index.mjs) recalcule la situation depuis l’état antérieur et compare le montant présenté si le client le fournit.

En une même commande, le système lie la clôture à une capitalisation de même montant, conserve les données nécessaires à la relecture et applique les décisions prévues par le parcours. Les données de clôture et l’instantané portent notamment le détail des plafonds et des projets retenus. Les lectures de [bilans](../../api/src/modules/bpm/bilans.mjs) distinguent ce qui est disponible sous forme figée et ce qui peut encore être calculé, notamment pour l’historique. Déduire une règle passée du plafond courant serait incorrect.

**Deux chemins existent.** `CLOTURE.FINALISER` suit le parcours guidé. `CLOTURE.DIRECTE.EXECUTER` appelle une commande distincte qui partage l’enregistrement de clôture. Le partage de cette fonction ne garantit pas l’identité des contrôles en amont. L’entrée directe exige une revue de parité avant toute mise en avant dans l’interface.

### 11.3 Un stock, trois questions

Les formules d’origine de BPM se lisent comme suit, hors surcharge de paramétrage.

- **Point de départ du cycle** · stock d’ouverture + résultats capitalisés retenus − prélèvements de projets antérieurs à la période.
- **Patrimoine disponible à date** · stock d’ouverture + résultats capitalisés retenus − prélèvements de projets cumulés à date.
- **Patrimoine après clôture** · point de départ du cycle + résultat de la période − prélèvements sur patrimoine de la période.

Le dernier calcul repart du **point de départ**. Si on partait du disponible qui intègre déjà la colle du projet financé sur stock, puis qu’on retirait à nouveau 60 €, le résultat serait faux. Le [cas témoin](#experience) permet de repérer cette erreur même quand deux écrans affichent le même montant de fin de période.

### 11.4 De la projection à la prochaine décision

[Les objectifs datés](../../api/src/modules/patrimoine/objectives.mjs) expriment notamment une valeur d’aujourd’hui et une date cible. La [projection](../../api/src/modules/patrimoine/projection.mjs) utilise un point de départ connu, les apports, la durée, le rendement et l’inflation selon la configuration. Elle distingue le montant nominal, le pouvoir d’achat et la couverture d’objectifs. La nature d’un objectif détermine son effet dans la simulation. Un achat futur n’est pas une opération déjà réalisée.

L’écran doit pouvoir expliquer ce qui a changé entre deux projections. A-t-on ajouté une dépense réelle, déplacé un objectif, changé l’effort d’épargne, modifié une hypothèse ou clôturé le cycle ? Chaque réponse mène à une page différente. C’est le rôle de CHUB et des relais que de restituer ces chemins sans déplacer le calcul dans l’interface.

---

<a id="chub"></a>

# Partie II — CHUB, de la demande de l’utilisateur à l’action suivante

## 12. Une porte d’entrée, deux interfaces, deux circuits de service

**CHUB signifie Central HUB.** Il répond à deux questions. « Quelle interface doit accueillir cette personne ? » puis « Quel acteur sait traiter cette intention ? ». La première question concerne le branchement de l’interface. La seconde concerne le contrat du back-office. Réussir la première ne démontre pas que toutes les pages ont adopté le second.

### 12.1 Quand on ouvre `/forecast/bilans`

1. La [coquille neutre](../../web/src/app/chub/forecast-host.page.ts) isole le sous-chemin `bilans`. Elle conserve les paramètres et le fragment de l’adresse.
2. Le [service d’interface](../../web/src/app/core/chub-interface.ts) obtient la sélection par `GET /api/chub/interface`. Le démarrage des réglages peut également fournir cet état. La résolution publique est accessible avant connexion.
3. [Administration](../../api/src/modules/administration/index.mjs) lit la sélection disponible en base et s’appuie sur la [règle de résolution](../../api/src/moteur/m_reglages/m_chub.mjs). Une ligne active de `M_interfaces` a priorité. En l’absence de ligne active, le paramètre `chub.interfaceActive` applicable est considéré, puis le standard. Le [catalogue produit](../../api/src/produit/chub-interfaces.mjs) donne 1 pour `bpm-astra` et 2 pour `mon-projet-de-vie`.
4. L’interface résout la cible sémantique « bilans » avec le [registre du site](../../web/src/app/platform/applications.ts). Un lien projet peut transporter `coreProjectId` et un lien mouvement l’identité de la ligne. Sans résolution, la coque retombe sur l’accueil prévu. Les paramètres explicitement présents dans le lien prévalent sur ceux de la cible résolue.
5. Les [gardes de routage](../../web/src/app/chub/chub-route.guard.ts) peuvent rediriger un accès à une interface inactive ou à une vue de recette désactivée. L’API garde le dernier mot sur les droits de lire et de modifier.

**Nommage stabilisé (U6 · `[En place]`).** Dans la réponse HTTP et dans le service Angular [`ChubInterfaceService`](../../web/src/app/core/chub-interface.ts), les deux identités sont explicitement séparées : `interfaceId()` porte l'identifiant entier (`1`, `2`, …) et `interfaceCode()` porte le code texte (`'bpm-astra'`, `'mon-projet-de-vie'`), en plus des accesseurs rétrocompatibles.

**Bascule contrôlée.** `CHUB.INTERFACE.CONFIGURER` et `CHUB.INTERFACE.REINITIALISER` visent le paramètre fixe `chub.interfaceActive`. Le changement de paramètre peut générer dans la même transaction un appel à `M_PROC_activer_interface`. Le champ `origin` explique la source retenue. Pour vérifier une bascule, observer le résultat de la commande, relire la résolution et ouvrir une adresse neutre. Un simple succès HTTP ne démontre pas qu’un ancien choix en base a disparu.

### 12.2 Les deux circuits du tome 3, vus dans le code

**Aujourd’hui**, le site distingue l’accès métier et les services partagés. **Dans la cible**, ces familles conservent leurs propriétaires derrière une entrée de lecture unique. Leurs adresses ci-dessous servent à comprendre le code actuel et à contrôler la parité. Aucune ne doit être recopiée dans une nouvelle page.

**Circuit métier.** Le serveur dispose de `POST /api/chub/demande`, de `GET /api/chub/catalogue` et de la résolution d’interface. Le catalogue lie exactement 82 demandes BPM aux 82 routes correspondantes et ajoute trois demandes d’administration. Une demande logique de lecture peut donc voyager dans un POST.

**État de l’intégration (`[En place]` · 100 % CHUB).** L’intégralité du navigateur (`Mon projet de vie`, `BPM-Astra`, les 5 applications autonomes, les réglages, l’administration, le calendrier, le noyau, l’authentification, les téléchargements OM et les abonnements SSE) transite désormais exclusivement par [`ChubClient`](../../web/src/app/chub/chub-client.service.ts) et ses 5 primitives (`lire`, `apercevoir`, `executer`, `abonnerFlux`, `telecharger`), typées depuis [`chub-contrats.gen.ts`](../../web/src/app/chub/chub-contrats.gen.ts) (**216 demandes**). Les routes HTTP directes historiques sont **fermées côté serveur** (`404 NOT_FOUND`, `horsChub: true`) et **0 appel direct** (`HttpClient`, `EventSource`, `fetch`, `XMLHttpRequest`, littéral `/api/`) n’est toléré hors `web/src/app/chub/` (Porte CI #2 bloquante sur 553 fichiers front).

**Circuit des services communs.** Le noyau d’identité, les réglages, les projets et tâches, le calendrier, la navigation et le temps réel répondent à des besoins partagés par les applications. Ils ne passent pas tous par la liste des 85 demandes. D’autres routes d’administration, d’inspection, de financement et d’applications autonomes existent également.

| Service | Adresse vérifiée dans les sources | Sens pour l’utilisateur |
|---|---|---|
| Session et profils · N0 | `GET /api/auth/status`, `POST /api/auth/login`, `POST /api/auth/logout`, `/api/users` | Ouvrir son espace et s’assurer que les données sont les siennes |
| Démarrage, textes et réglages · N0 | `GET /api/reglages/bootstrap`, `/api/reglages/*`, `/api/admin/*` | Retrouver les libellés, formats, apparence et droits applicables |
| Projets et tâches · N1 | `PUT /api/projects/:id`, `PUT /api/tasks/:id`, `POST /api/tasks/:id/attach`, `/detach`, `/status`, `/time` sous la même tâche | Modifier le travail commun à toutes les vues |
| Calendrier · N2 | `GET /api/calendar`, `GET /api/calendar/:id`, `PUT /api/calendar/:id/preferences` | Choisir le calendrier, sa fenêtre et les sources visibles |
| Navigation · N2 | `GET /api/navigation/sections`, `GET /api/navigation/settings` | Retrouver ses pages et leurs accès |
| Temps réel · S2 | `GET /api/changes` | Savoir qu’une relecture est utile après une modification |

**Rectification des adresses du tome 3.** Le préfixe `/api/core/` n’apparaît pas dans les routes du [noyau](../../api/src/modules/core/index.mjs). Les préférences du calendrier incluent l’identifiant du calendrier dans le [routeur](../../api/src/modules/calendar/index.mjs). Copier une adresse pédagogique sans revenir au routeur conduirait à documenter des appels introuvables.

### 12.3 Ce qu’il faut voir dans le sens retour

L’onglet reçoit la réponse de sa demande. Un autre onglet peut voir un changement d’origine distante par **SSE**, le flux d’événements envoyé par le serveur. Le client marque les requêtes avec `x-client-id` et [DataChanges](../../web/src/app/core/data-changes.ts) reconnaît les annonces de sa propre origine. Le serveur distingue un changement de profil d’un changement global. Le relais entre instances s’appuie sur les notifications PostgreSQL. Lors d’une reprise, la révision et le changement éventuel de `buildId` aident à rétablir la bonne vue.

L’avis distant ne contient pas la nouvelle vérité comptable. Il signale qu’il faut relire. La relecture doit conserver le contexte de l’écran, écarter les réponses tardives et ménager un brouillon en cours. Quand l’utilisateur a déjà confirmé, un incident local de rafraîchissement doit proposer « Relire le résultat » et éviter de lui faire rejouer un paiement.

<a id="bus"></a>

## 13. Ce qui se passe à l’intérieur du Central HUB

### 13.1 Quatre responsabilités, quatre endroits à inspecter

**Décrire.** [`chub-catalogue.mjs`](../../api/src/produit/chub-catalogue.mjs) donne pour chaque demande le domaine, l’acteur, la méthode logique, le modèle de route, les noms de paramètres, les alias éventuels, l’exposition et les indicateurs de protection. L’extension `chubCatalogue` apporte cette liste au moteur.

**Résoudre.** [`createChubBus`](../../api/src/moteur/m_services/m_chub_bus.mjs) construit un index des couples méthode–route et un index des noms de demandes. Un doublon de demande est refusé au montage. Une entrée dont la cible manque peut apparaître avec `disponible: false`. Un nom inconnu et une cible absente donnent tous deux `NOT_FOUND` avec des détails différents.

**Autoriser et exécuter.** [`m_http.mjs`](../../api/src/moteur/m_services/m_http.mjs) gère la session, le format, la garde de la cible, les droits d’administration, le contexte d’interface et la partition. La cible est une fonction déjà enregistrée. Le serveur n’émet pas une seconde requête HTTP vers sa propre API. La même fonction de traitement est accessible par le chemin direct.

**Restituer.** Le bus applique [`separerFluxReponse`](../../shared/moteur/m_flux.mjs), conserve la réponse métier dans `donnees` et ajoute au résultat les métadonnées du protocole. Une erreur HTTP suit le contrat d’erreur du serveur. Il faut donc traiter aussi les réponses non réussies en dehors de l’enveloppe de succès.

```mermaid
sequenceDiagram
    actor U as Utilisateur
    participant R as Relais de page
    participant H as HTTP et CHUB
    participant B as Acteur BPM
    participant O as Propriétaire et OM
    participant P as PostgreSQL
    participant V as Autre onglet
    U->>R: Confirmer le règlement
    R->>H: Demande, saisie et révision attendue
    H->>H: Résoudre, autoriser et choisir la partition
    H->>B: Appeler le gestionnaire enregistré
    B->>O: Contrôler la ligne et sa source
    opt Calcul nécessaire dans le brouillon
        O->>P: Évaluer le règlement sous point de sauvegarde
        P-->>O: Part et plafond après ce règlement
        O->>P: Annuler la projection provisoire
    end
    alt Refus ou révision dépassée
        O-->>B: Motif et contexte
        B-->>H: Erreur de domaine
        H-->>R: Erreur structurée
        R-->>U: Corriger ou relire
    else Validation
        O->>P: Écrire les changements et valider
        P-->>O: Révision confirmée
        O-->>B: Résultat
        B-->>H: Données composées
        H-->>V: Avis SSE si changement
        H-->>R: Vue, pilotage et données
        R-->>U: Montrer la source et la période touchées
    end
```

Ce scénario décrit le chemin par CHUB. Sur le chemin direct actuel, le relais appelle la route adaptée et reçoit son résultat brut. Le propriétaire, les gardes, le calcul du règlement et la transaction doivent rester identiques.

### 13.2 Comment une intention devient un appel

Le format externe est `{ demande, entree, contexte }`. L’objet `entree` porte les valeurs nécessaires au métier, y compris les références que le relais a résolues. `contexte` porte les informations techniques admises dans le corps. Une partie du contexte, telle la session et les en-têtes HTTP, voyage ailleurs.

Pour `CHUB.TACHE.PART.DEFINIR`, la cible est `PUT /api/bpm/project-budgets/:id/shares/:taskId`. Le résolveur emploie la valeur fixe éventuelle, puis le nom du paramètre, puis son alias. Ici, `budgetId` peut fournir `id`. Le résolveur encode le segment et retire les paramètres consommés du corps. S’il manque `taskId`, la demande échoue avant l’appel métier.

Pour une cible `GET`, les entrées restantes deviennent des paramètres de requête, hors valeurs nulles ou vides. Pour une autre méthode, elles deviennent le corps. Les champs de `contexte` complètent ce corps lorsqu’une clé n’y figure pas déjà. **Conséquence actuelle** · si un même champ technique figure dans les deux objets, `entree` garde la priorité. Un contrat plus robuste devrait refuser le doublon et limiter les champs admis par demande.

Le catalogue public est un outil de découverte. Il n’expose pas toutes les règles de validation, les alias et les paramètres fixes du catalogue interne. Le drapeau `revision` n’enseigne ni quel objet relire ni comment traiter une seconde révision. Le drapeau `idempotence` décrit le contrat prévu. C’est la commande qui doit effectivement le garantir.

### 13.3 Ce que peut déduire le client d’un statut HTTP

- **201** peut accompagner une création logique POST avec `replayed: false`. Le reçu prouve que l’intention protégée a été traitée.
- **200** peut correspondre à une lecture, un aperçu, une édition, un rejeu ou une commande inchangée. Observer notamment `replayed`, `written` et la valeur relue avant d’annoncer une modification.
- **4xx** appelle une décision fondée sur le code métier et le champ. Deux refus 409 peuvent demander des gestes très différents.
- **Indisponibilité ou réponse perdue.** Conserver la tentative. Pour une création protégée, une répétition sûre reprend la même clé et le même contenu. Pour l’écriture sans cette garantie, relire d’abord l’état et traiter explicitement l’incertitude.

<a id="tampon"></a>

## 14. La zone tampon et la qualité du geste

### 14.1 Du cadre de page au champ de saisie

Le site donne les services communs et accueille l’interface. Le cadre de l’interface fixe le parcours, la page et la période active. La surface de travail peut ensuite être une ligne, une jauge, un formulaire ou un panneau latéral. Un même contrat peut être invoqué depuis plusieurs surfaces. La surface doit conserver l’intention et le contexte, en particulier lors du retour à la page d’origine.

Le tome 1 distingue huit façons de déclencher un travail. Le **cadre** demande la situation à l’ouverture. Le **sélecteur** change le périmètre. L’**aperçu** teste une saisie. Le **geste rapide** valide un cas simple. La **jauge** propose une nouvelle limite. Le **formulaire** collecte les champs liés. L’**édition en lot** prépare plusieurs lignes. L’**arbitrage de clôture** exige des décisions explicites. Un seul bouton « Enregistrer tout » peut couvrir plusieurs commandes. Il ne promet l’atomicité de l’ensemble que si le serveur la fournit.

### 14.2 Les quatre classes en situation

**Classe 1 · VueUtilisateur.** « Colle », la date, le poste, le montant formaté et le texte décrivant le cycle sont des informations à comprendre. Il faut expliquer la différence entre « inconnu », « zéro » et « calcul impossible ». La réponse ne doit pas laisser croire que zéro a été saisi si le stock initial est inconnu.

**Classe 2 · CollecteUtilisateur.** La personne choisit un règlement de 60 €, indique la date réelle et confirme le financeur. Elle peut reculer ou corriger sa saisie. L’intention utilisateur peut être exprimée par « régler cette ligne » sans lui faire manipuler un identifiant de base.

**Classe 3 · ContexteTechniqueEntrant.** Le relais garde la révision de l’objet, une clé d’intention stable le cas échéant et le contexte de l’envoi. Les intercepteurs ajoutent notamment `x-interface` et `x-client-id`. Le serveur détermine l’identité autorisée. Le choix d’un autre projet par l’utilisateur doit modifier le contexte de la commande, pas la session.

**Classe 4 · PilotageInterface.** La réponse comprend ce dont l’écran a besoin pour agir correctement sans montrer le détail technique. Les six sous-types donnent des responsabilités précises.

| Sous-type | Exemple reçu | Transformation attendue |
|---|---|---|
| 4a · Identité et concurrence | `id`, `taskId`, `revision` | Retenir la référence et la bonne version jusqu’à la confirmation |
| 4b · Routage | `target`, `query`, `fragment` | Proposer « Voir la tâche » dans l’interface active |
| 4c · Capacités | `canClose`, `blocking`, `fundingSourceLocked` | Expliquer l’indisponibilité et proposer le préalable |
| 4d · Fraîcheur | `replayed`, `remoteVersion`, `snapshotId` | Distinguer un rejeu, une vue actualisée et un état figé |
| 4e · Présentation | `formats`, `ton`, `provenance` | Appliquer une unité et expliquer l’origine |
| 4f · Diagnostic | `field`, `details`, `capAlerts`, `error` | Enrichir le bon champ, montrer la conséquence et la solution |

La séparation actuelle parcourt les objets et conserve la position des lignes dans les tableaux. Une clé technique emporte tout son sous-arbre. Une clé de classe 3 rencontrée durant cette projection est écartée de la vue. Les noms inconnus passent généralement en classe 1. C’est une convention de projection. **Le serveur doit filtrer les informations non autorisées avant cette étape**, puisque `donnees` conserve l’objet métier entier.

### 14.3 Les relais existants et leur limite

Le [relais d’écran](../../web/src/app/platform/tampon/relais-ecran.ts) associe une clé, un chargement et une projection. Le [relais d’action](../../web/src/app/platform/tampon/relais-action.ts) stabilise une clé par empreinte de tentative, protège la soumission en cours et écarte le retour d’un autre profil. Il distingue l’échec d’une commande de l’échec local de son affichage. Le [relais de navigation](../../web/src/app/platform/tampon/relais-navigation.ts) traduit les cibles. Le [traducteur d’erreurs](../../web/src/app/platform/tampon/relais-erreur.ts) sépare le message lisible et les détails techniques.

Quatre fichiers MPV utilisent les fabriques de relais d’écran ou d’action dans cette révision. Ils donnent des exemples partiels à relire avant d’étendre le dispositif.

- [Vue du patrimoine](../../web/src/app/mon-projet-de-vie/bpm/pages/patrimoine-overview.relais.ts) · lecture et présentation du stock.
- [Règlements](../../web/src/app/mon-projet-de-vie/bpm/projects/reglements.relais.ts) · suivi des projets par cycle.
- [Tâches](../../web/src/app/mon-projet-de-vie/bpm/projects/tasks.controller.ts) · interaction autour du contexte projet.
- [Dialogues de financement](../../web/src/app/mon-projet-de-vie/bpm/projects/funding-dialogs.relais.ts) · commandes et réponses d’arbitrage.

Une page peut donc avoir un relais tout en conservant `BpmApi`. Réciproquement, importer `ChubClient` ne garantit pas une présentation pure. `demander` rend l’enveloppe complète, `lire` rend `donnees` et `executer` génère une clé par appel si le contexte n’en impose pas une. Une reprise réseau doit utiliser la clé conservée par le relais quand la demande est idempotente.

<a id="propagation"></a>

## 15. Huit parcours de propagation

Le tome 4 regroupe les demandes par conséquences. Cette classification aide à choisir une expérience et un test. Elle ne constitue pas un champ du protocole. Une même commande peut déclencher des contrôles supplémentaires selon la source, le statut et la présence d’une tâche.

| Famille | Nombre | Effet recherché et point de vigilance |
|---|---:|---|
| A1 · Résolution publique | 1 | Choisir l’interface accessible avant connexion, sans charger tous les profils |
| A2 · Lecture ciblée | 12 | Lire un contexte ou une liste, sans mutation métier |
| A3 · Lecture composée | 28 | Croiser plusieurs domaines et signaler les données figées ou projetées |
| A4 · Aperçu | 2 | Calculer les conséquences, puis annuler la projection provisoire |
| A5 · Mutation délimitée | 26 | Créer, éditer ou annuler avec la protection de la cible |
| A6 · Flux financier | 5 | Contrôler les conséquences sur le brouillon, le financement, les échéances et les limites |
| A7 · Composition atomique | 6 | Faire aboutir ensemble des modifications liées ou tout annuler |
| A8 · État ou administration | 5 | Trois actions sans indicateur de clé ou de révision au catalogue et deux actions administratives révisées |

**Une traversée A3.** La personne demande les dépenses d’un projet sur deux cycles. Le relais sélectionne `cycles: 2`. La lecture utilise la liaison temporelle, place les lignes par date comptable et source, puis fournit les colonnes par projet et une colonne future. Le tableau doit distinguer « payé sur le cycle », « payé sur le patrimoine » et « prévu », y compris si les trois affichent le même montant.

**Une traversée A4.** La personne saisit 60 €. Le relais attend que les champs indispensables soient présents. Il peut demander l’effet sur les opérations et les plafonds. L’utilisateur qui corrige le montant à 65 € ne doit jamais voir l’aperçu de 60 € reprendre la main. Annuler le formulaire laisse la situation comptable intacte. Une nouvelle validation doit recontrôler les versions et les conséquences.

**Une traversée A6.** Pour passer d’une saisie à une charge, il faut distinguer ponctuel ou récurrent, prévu ou réalisé, budget de vie ou projet, cycle ou patrimoine, date de rattachement, état de la part et conséquences sur les limites. Ces choix expliquent comment un même formulaire peut produire une série, une opération, un refus ou un arbitrage.

**Une traversée A7.** Le changement simultané d’horizon et d’objectif écrit la composition et le patrimoine avec les deux révisions pertinentes. Si le stock ou l’objectif a été modifié dans un autre onglet, une erreur sur le second objet doit aussi annuler le premier changement. La page doit permettre de comparer les nouvelles valeurs sans perdre le brouillon.

<a id="messages"></a>

### 15.1 Les demandes du cas Cuisine

Toutes les enveloppes suivantes sont adressées à `POST /api/chub/demande` en JSON. Ce sont des messages pédagogiques pour une recette isolée. Le profil est déjà créé, le cycle est ancré au 1ᵉʳ et le stock de départ vaut 5 000 €. Les valeurs entre chevrons désignent les identifiants reçus précédemment. Les clés illustrées sont propres à une intention dans un seul essai.

**Créer les moyens.** Réutiliser `coreProjectId` pour créer la tâche avec `CHUB.TACHES.CREER` et les champs `projectId`, `title` et `plannedHours`. Employer ensuite `CHUB.TACHE.PART.DEFINIR` avec `budgetId`, `taskId`, `amount: 300` et la révision courante du budget.

```json
{
  "demande": "CHUB.PROJETS.CREER",
  "entree": {
    "title": "Cuisine",
    "amount": 1200,
    "fundingSource": "cycle"
  },
  "contexte": { "requestKey": "guide-cuisine-cycle-01" }
}
```

**Annoncer le règlement.** Ici `amount` est un montant en euros. L’opération renvoyée porte un montant de 6 000 centimes et la révision 1. Dans l’essai, la première création a donné 201. Le rejeu à contenu et clé identiques a donné 200 et `replayed: true`.

```json
{
  "demande": "CHUB.ENTREE.CREER",
  "entree": {
    "label": "Colle",
    "direction": "charge",
    "amount": 60,
    "date": "2026-11-29",
    "status": "planned",
    "costCenterRef": "std:logement",
    "budgetId": "<budget du projet>",
    "taskId": "<tâche carrelage>"
  },
  "contexte": { "requestKey": "guide-colle-cycle-01" }
}
```

**Passer novembre.** Relire `CHUB.CLOTURE.PARCOURS.LIRE`. Sur le profil cycle, prendre l’identifiant du point ouvert. Sur le profil patrimoine, la ligne ne figure pas dans ces points. La commande suivante est alors inutile.

```json
{
  "demande": "CHUB.CLOTURE.DECIDER",
  "entree": {
    "periodKey": "2026-11",
    "defer": {
      "pointId": "<point ouvert de la colle>",
      "toPeriodKey": "2026-12"
    }
  }
}
```

Relire le parcours jusqu’à ce que les conditions de clôture soient remplies. Envoyer `CHUB.CLOTURE.FINALISER` avec `periodKey`, une nouvelle `requestKey` et `expectedResultCents` égal au résultat de l’aperçu confirmé, ici 0. Puis relire la ligne via `CHUB.MOUVEMENTS.LIGNE.DETAIL`. La révision 2 de l’exemple correspond au report réellement appliqué.

**Régler.** L’identifiant de chemin s’appelle `id` pour cette demande. Le 30 novembre reste la date du paiement. Le 2 décembre porte l’imputation. Dans l’essai sur patrimoine, la révision relue valait encore 1. On ne peut donc pas recopier systématiquement la valeur 2.

```json
{
  "demande": "CHUB.OPERATION.REGLER",
  "entree": {
    "id": "<opération colle>",
    "realizedDate": "2026-11-30",
    "accountingDate": "2026-12-02",
    "realizedAmount": 60
  },
  "contexte": { "expectedRevision": 2 }
}
```

**Prouver le résultat.** Lire d’abord les flux du projet, ensuite `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` avec `period` égal à `2026-12`. Relever le résultat, le point de départ, le disponible et le patrimoine après clôture. Finaliser décembre quand il est terminé puis relire janvier. Les [montants attendus](#experience) permettent de vérifier indépendamment chaque source.

```json
{
  "demande": "CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE",
  "entree": { "cycles": 2 }
}
```

### 15.2 Que peut-on déjà démontrer sur la compatibilité ?

**Vérifié.** Après les deux clôtures, l’horloge de recette a été placée au 3 février 2027. Pour chaque demande logique `GET`, un appel direct et un appel CHUB ont été exécutés sur chaque profil. Les paramètres de chemin ont été résolus avec les objets de l’essai. La comparaison porte sur la réponse JSON directe et `donnees` du bus. **41 paires concordantes par profil, soit 82 comparaisons réussies.**

La date de l’expérience explique un résultat intermédiaire instructif. Au 3 janvier, demander l’aperçu de clôture de janvier renvoyait 422 sur les deux chemins, car la période était encore en cours. En février, l’aperçu de janvier a réussi. Une parité des refus est aussi importante que la parité des réponses réussies.

Cette expérience ne vérifie pas chaque combinaison de filtres, de droits ou de données inconnues. Elle ne valide pas non plus la projection des classes 1 et 4 ni la parité des 44 demandes de méthode logique POST ou PUT. Ces dernières exigent de comparer les états finaux sur des jeux de données jumeaux pour éviter de doubler une écriture.

<a id="gestes"></a>

## 16. Répertoire des gestes et des demandes

### 16.1 Retrouver une demande à partir du geste utilisateur

Les seize gestes du tome 2 sont ici des points d’entrée dans le répertoire. Le numéro de la dernière colonne renvoie à la demande ci-dessous. Dans une application, le lien devrait transporter le contexte. La personne ne devrait pas avoir à rechercher son projet, sa période ou son poste après chaque déplacement.

| Situation | Information à recueillir ou conserver | Vérification avant de conclure | N° |
|---|---|---|---|
| 1. Saisir une charge ou un gain | Sens, poste, date, montant, série éventuelle, budget et tâche | L’aperçu identifie-t-il le bon destinataire ? | 30–33, 36 |
| 2. Pointer rapidement | Ligne ou couple série–occurrence, date et montant réels | L’échéance est-elle encore ouverte ? | 22, 33, 37 |
| 3. Corriger une ligne | Révision et choix entre annuler le règlement, la ligne ou l’occurrence | La prévision doit-elle réapparaître ? | 34–40 |
| 4. Revoir les récurrences | Identité de chaque série, cadence et dates | Quelles lignes ont effectivement été enregistrées ? | 25–26, 36, 40 |
| 5. Ajuster un plafond | Poste, budget, seuil et mode de fusion | Que change le réglage au prochain affichage ? | 45–48 |
| 6. Créer un poste | Sens et libellé, référence renvoyée | L’opération utilise-t-elle la référence nouvellement créée ? | 41–44 |
| 7. Organiser un projet | Projet existant ou nouveau, rattachement, source | Quel historique doit être conservé ? | 66–69, 84–85 |
| 8. Ajuster ses moyens | Montant, date, source, mode de coût | Les parts et dépenses existantes restent-elles couvertes ? | 74–75 |
| 9. Organiser une tâche | Projet éventuel, statut, temps et liens financiers | Le déplacement ou la fin déclenche-t-il une garde ou un retour ? | 72–73 et service N1 |
| 10. Ventiler une part | Budget, tâche, montant, décision du financeur | L’accord porte-t-il sur la bonne révision ? | 76–77, 79–80 |
| 11. Instruire un dépassement | Montant, motif, statut et échéance | Distinguer demande, autorisation et consolidation | 81–83 |
| 12. Programmer un retour | Source, montant, libellé et cadence | Est-il déjà déclenché ? Quelle entrée en résulte ? | 78 |
| 13. Arrêter un cycle | Point, destination, montant approuvé | Clôture unique, report et capitalisation concordent-ils ? | 49–57 |
| 14. Choisir l’ancrage | Jour, date de départ, première période | Quel cycle contient la date demandée ? | 8–12 |
| 15. Fixer un cap | Objectif, horizon, hypothèses, valeurs connues | Quels objets et quelles révisions changeront ensemble ? | 58–65 |
| 16. Ouvrir son espace et le calendrier | Profil, préférences, fenêtre et sources | Quels éléments relèvent du référentiel et lesquels du profil ? | 1, 4–7 et services N0/N2 |

**Traçabilité d’un champ.** « Montant payé » part d’un terme d’interface, devient une saisie `realizedAmount` dans la monnaie de la page, est contrôlé par Budget et stocké en centimes dans `MQ_operations.realizedAmountCents`. Les lectures traduisent ce fait en totaux par source. Le libellé de la ligne ne détermine jamais le sens du mouvement. Pour étendre cette chaîne, consulter les [saisies](../../api/src/produit/saisies.mjs), les [champs](../../api/src/produit/champs.mjs), les [textes](../../web/src/app/core/rjsf-texte/textes.ts) et la [commande d’opération](../../api/src/modules/budget/operations.mjs).

<a id="repertoire"></a>

### 16.2 Les 85 demandes existantes, dans l’ordre du catalogue

Chaque ligne donne le **nom complet**, la **cible logique du serveur**, la **famille de propagation** et ce que permet la réponse. La colonne de protection reprend les indicateurs du catalogue. **Clé** désigne l’idempotence déclarée, **Rév.** la vérification de version déclarée, **—** l’absence de ces deux indicateurs. Les contrôles d’identité, de rôle et de métier restent applicables. Pour le chemin de demande, le client envoie toujours un POST au bus.

Les mentions **commun**, **Astra**, **BO** et **hub** transcrivent respectivement `mpv+astra`, `astra`, `bo-bpm` et `chub`. Ce sont des étiquettes de catalogue. Elles ne prouvent ni la présence d’un bouton ni son absence. Le classement A1–A8 est la lecture fonctionnelle du tome 4. Les adresses internes sont ici des repères de vérification pour le développeur.

#### Domaine 0 · Choisir l’interface

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 1 | `CHUB.INTERFACE.RESOUDRE` | `GET /api/chub/interface` | A1 · — · hub | Choisir l’interface active et expliquer son origine. |
| 2 | `CHUB.INTERFACE.CONFIGURER` | `PUT /api/admin/parameters/:key` · `clé fixe` | A8 · Rév. · hub | Choisir l’identifiant d’interface avec les droits requis. |
| 3 | `CHUB.INTERFACE.REINITIALISER` | `POST /api/admin/parameters/:key/reset` · `clé fixe` | A8 · Rév. · hub | Restaurer le standard et contrôler le choix réellement relu. |

#### Domaine 1 · Ouvrir et préparer le projet de vie

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 4 | `CHUB.COMPOSITION.PREPARATION.LIRE` | `GET /api/bpm/preparation` | A2 · — · BO | Repérer les éléments manquants d’une composition. |
| 5 | `CHUB.COMPOSITION.PREPARER` | `POST /api/bpm/prepare` | A7 · Clé · BO | Préparer les liens manquants sans dupliquer la racine. |
| 6 | `CHUB.DEMARRAGE.PROFIL.LIRE` | `GET /api/bpm/setup` | A2 · — · commun | Retrouver le budget, le patrimoine et leurs versions. |
| 7 | `CHUB.DEMARRAGE.EXECUTER` | `POST /api/bpm/setup` | A7 · Clé · BO | Appliquer ensemble les choix initiaux validés. |

#### Domaine 2 · Situer le temps

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 8 | `CHUB.CYCLE.HORLOGE.LIRE` | `GET /api/bpm/cycle/clock` | A2 · — · BO | Situer aujourd’hui par rapport à la période active. |
| 9 | `CHUB.CYCLE.OUVRIR` | `POST /api/bpm/cycle/open` | A8 · — · commun | Matérialiser le cycle si nécessaire. |
| 10 | `CHUB.CYCLE.CONFIGURER` | `PUT /api/bpm/cycle` | A5 · Rév. · commun | Définir ou corriger l’ancrage dans les limites autorisées. |
| 11 | `CHUB.CYCLE.PERIODES.LISTER` | `GET /api/bpm/periods` | A2 · — · BO | Parcourir les périodes disponibles avant une date. |
| 12 | `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE` | `GET /api/bpm/periods/by-date` | A2 · — · BO | Trouver le cycle réel d’une date civile. |

#### Domaine 3 · Comprendre et anticiper

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 13 | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | `GET /api/bpm/dashboard` | A3 · — · commun | Lire les chiffres de la période choisie. |
| 14 | `CHUB.PILOTAGE.SYNTHESE.LIRE` | `GET /api/bpm/summary` | A3 · — · commun | Obtenir une lecture synthétique du cycle. |
| 15 | `CHUB.PILOTAGE.CHIFFRE.LIRE` | `GET /api/bpm/figures/:key` | A3 · — · BO | Expliquer une métrique avec sa clé et ses entrées. |
| 16 | `CHUB.PILOTAGE.GESTION_VIE.LIRE` | `GET /api/bpm/life-management` | A3 · — · commun | Ordonner les décisions du projet de vie. |
| 17 | `CHUB.PILOTAGE.METEO.LIRE` | `GET /api/bpm/meteo` | A3 · — · Astra | Identifier les signaux prioritaires. |
| 18 | `CHUB.PILOTAGE.DIRECTIVES.LIRE` | `GET /api/bpm/directives` | A3 · — · Astra | Retrouver les actions conseillées et leurs cibles. |
| 19 | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | `GET /api/bpm/financial-outlook` | A3 · — · Astra | Examiner la trésorerie à venir sur un horizon. |
| 20 | `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` | `GET /api/bpm/impact` | A3 · — · BO | Examiner le périmètre et les effets par budget. |

#### Domaine 4 · Lire le quotidien

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 21 | `CHUB.MOUVEMENTS.REGISTRE.LIRE` | `GET /api/bpm/register` | A3 · — · commun | Filtrer et rapprocher les mouvements. |
| 22 | `CHUB.MOUVEMENTS.LIGNE.DETAIL` | `GET /api/bpm/lines/:id` | A3 · — · commun | Relire l’identité, la situation et le contexte d’une ligne. |
| 23 | `CHUB.MOUVEMENTS.REVENUS.LIRE` | `GET /api/bpm/incomes` | A3 · — · BO | Distinguer les entrées du reste des mouvements. |
| 24 | `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE` | `GET /api/bpm/due` | A3 · — · BO | Traiter d’abord les échéances dues. |
| 25 | `CHUB.BUDGET.TYPE.LIRE` | `GET /api/bpm/budget-type` | A3 · — · commun | Revoir le budget récurrent de référence. |
| 26 | `CHUB.BUDGET.RECURRENCES.LISTER` | `GET /api/bpm/recurrences` | A2 · — · BO | Retrouver les définitions de série du budget. |
| 27 | `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE` | `GET /api/bpm/project-flows` | A3 · — · commun | Distinguer les flux d’un projet par source. |
| 28 | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | `GET /api/bpm/reglements-par-cycle` | A3 · — · commun | Lire les cycles passés, courant et suivant par projet. |
| 29 | `CHUB.MOUVEMENTS.HISTORIQUE.LIRE` | `GET /api/bpm/history` | A3 · — · commun | Remonter l’historique des mouvements. |
| 30 | `CHUB.MOUVEMENTS.APERCU.SIMULER` | `POST /api/bpm/operations/preview` | A4 · — · commun | Mesurer les effets d’une saisie avant de l’enregistrer. |

#### Domaine 5 · Agir sur les lignes et séries

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 31 | `CHUB.ENTREE.CREER` | `POST /api/bpm/operations` | A6 · Clé · commun | Créer une ligne ou une série selon la cadence. |
| 32 | `CHUB.OPERATION.MODIFIER` | `PUT /api/bpm/operations/:id` | A6 · Rév. · commun | Corriger une opération ponctuelle. |
| 33 | `CHUB.OPERATION.REGLER` | `POST /api/bpm/operations/:id/realize` | A6 · Rév. · commun | Valider le règlement de l’opération. |
| 34 | `CHUB.OPERATION.ANNULER_REGLEMENT` | `POST /api/bpm/operations/:id/cancel-realization` | A5 · Rév. · commun | Retirer la réalisation et examiner le retour au prévu. |
| 35 | `CHUB.OPERATION.ANNULER` | `POST /api/bpm/operations/:id/cancel` | A5 · Rév. · commun | Annuler l’opération concernée. |
| 36 | `CHUB.RECURRENCE.MODIFIER` | `PUT /api/bpm/recurrences/:id` | A6 · Rév. · commun | Corriger la définition et examiner la portée temporelle. |
| 37 | `CHUB.RECURRENCE.REGLER_ECHEANCE` | `POST /api/bpm/recurrences/:id/settle` · `recurrenceId → id` | A6 · Clé · commun | Matérialiser le règlement d’une échéance précise. |
| 38 | `CHUB.RECURRENCE.ECARTER_ECHEANCE` | `POST /api/bpm/recurrences/:id/skip` · `recurrenceId → id` | A5 · Clé · commun | Écarter une occurrence sans éteindre toute la série. |
| 39 | `CHUB.RECURRENCE.RETABLIR_ECHEANCE` | `POST /api/bpm/recurrences/:id/restore` · `recurrenceId → id` | A5 · Rév. · commun | Réintégrer l’occurrence avec la version du mouvement écarté. |
| 40 | `CHUB.RECURRENCE.ANNULER` | `POST /api/bpm/recurrences/:id/cancel` | A5 · Rév. · commun | Annuler une série en explicitant le sort des règlements. |

#### Domaine 6 · Organiser les postes et les limites

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 41 | `CHUB.POSTES.CATALOGUE.LIRE` | `GET /api/bpm/cost-centers` | A2 · — · commun | Proposer les postes utilisables. |
| 42 | `CHUB.POSTES.CREER` | `POST /api/bpm/cost-centers` | A5 · Clé · commun | Créer une référence personnelle pour le sens choisi. |
| 43 | `CHUB.POSTES.SYNTHESE.LIRE` | `GET /api/bpm/centers` | A3 · — · commun | Comparer les montants de chaque poste. |
| 44 | `CHUB.POSTES.DETAIL.LIRE` | `GET /api/bpm/centers/:ref` | A3 · — · commun | Expliquer le montant d’un poste par ses lignes. |
| 45 | `CHUB.PLAFONDS.LIRE` | `GET /api/bpm/spending-caps` | A3 · — · commun | Lire les limites applicables à la période. |
| 46 | `CHUB.PLAFONDS.REVUE.LIRE` | `GET /api/bpm/caps-review` | A3 · — · BO | Repérer les plafonds à réexaminer. |
| 47 | `CHUB.PLAFONDS.APERCU.SIMULER` | `POST /api/bpm/caps/preview` | A4 · — · commun | Mesurer le risque de franchissement avant la décision. |
| 48 | `CHUB.PLAFONDS.DEFINIR` | `PUT /api/bpm/caps` | A5 · Rév. · commun | Modifier les limites du budget de vie. |

#### Domaine 7 · Clôturer et relire

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 49 | `CHUB.CLOTURE.PARCOURS.LIRE` | `GET /api/bpm/closing` | A3 · — · commun | Examiner les points, contrôles et impacts. |
| 50 | `CHUB.CLOTURE.RESUME_CADRE.LIRE` | `GET /api/bpm/closing/brief` | A2 · — · commun | Afficher l’état de clôture dans le cadre commun. |
| 51 | `CHUB.CLOTURE.DECIDER` | `POST /api/bpm/closing/decisions` | A8 · — · commun | Reporter un point admissible ou retirer sa décision. |
| 52 | `CHUB.CLOTURE.FINALISER` | `POST /api/bpm/closing/finalize` | A7 · Clé · commun | Confirmer le résultat et appliquer le parcours. |
| 53 | `CHUB.CLOTURE.APERCU.LIRE` | `GET /api/bpm/closures/preview` | A2 · — · BO | Examiner le résultat d’une période terminée. |
| 54 | `CHUB.CLOTURES.LISTER` | `GET /api/bpm/closures` | A2 · — · commun | Retrouver les clôtures enregistrées. |
| 55 | `CHUB.CLOTURE.DIRECTE.EXECUTER` | `POST /api/bpm/closures` | A7 · Clé · BO | Enregistrer par le circuit direct soumis à son propre contrat. |
| 56 | `CHUB.BILANS.LISTER` | `GET /api/bpm/bilans` | A3 · — · commun | Choisir une période à relire. |
| 57 | `CHUB.BILANS.DETAIL.LIRE` | `GET /api/bpm/bilans/:periodKey` | A3 · — · commun | Expliquer un bilan par sa période et ses instantanés. |

#### Domaine 8 · Projeter et fixer des objectifs

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 58 | `CHUB.PATRIMOINE.MODIFIER` | `PUT /api/bpm/patrimoine` | A5 · Rév. · Astra | Gérer le patrimoine dans les limites des champs figés. |
| 59 | `CHUB.VISION.MODIFIER` | `PUT /api/bpm/vision` | A7 · Rév. · Astra | Ajuster la trajectoire et éventuellement l’objectif lié. |
| 60 | `CHUB.PROJECTION.CALCULER` | `GET /api/bpm/projection` | A3 · — · commun | Explorer la trajectoire selon les hypothèses. |
| 61 | `CHUB.OBJECTIFS.PROVISIONS.LIRE` | `GET /api/bpm/events` | A3 · — · BO | Mesurer les provisions pour les événements datés. |
| 62 | `CHUB.OBJECTIFS.LISTER` | `GET /api/bpm/goals` | A2 · — · commun | Retrouver les objectifs et leurs montants de référence. |
| 63 | `CHUB.OBJECTIFS.CREER` | `POST /api/bpm/goals` | A5 · Clé · commun | Créer un objectif daté. |
| 64 | `CHUB.OBJECTIFS.MODIFIER` | `PUT /api/bpm/goals/:id` | A5 · Rév. · commun | Modifier une cible existante. |
| 65 | `CHUB.OBJECTIFS.SUPPRIMER` | `POST /api/bpm/goals/:id/remove` | A5 · Rév. · commun | Retirer un objectif de la planification. |

#### Domaine 9 · Réaliser et financer les projets

| N° | Demande | Cible logique | Famille · protection · exposition | Décision ou lecture |
|---:|---|---|---|---|
| 66 | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | `GET /api/bpm/projects` | A3 · — · commun | Comparer les projets et leur financement. |
| 67 | `CHUB.PROJETS.CREER` | `POST /api/bpm/projects` | A5 · Clé · commun | Créer un projet de la vie. |
| 68 | `CHUB.PROJETS.ADOPTER_NOYAU` | `POST /api/bpm/projects/adopt` | A5 · Clé · commun | Rattacher un projet du noyau au parcours BPM. |
| 69 | `CHUB.PROJETS.DETAIL.LIRE` | `GET /api/bpm/projects/:id` · `coreProjectId → id` | A3 · — · commun | Revoir le projet, ses moyens et ses tâches. |
| 70 | `CHUB.PROJETS.BRANCHES_VIE.LISTER` | `GET /api/bpm/life-projects` | A2 · — · BO | Consulter les branches du projet de vie. |
| 71 | `CHUB.PROJETS.BRANCHE_VIE.CREER` | `POST /api/bpm/life-projects` | A5 · Clé · BO | Créer une branche selon la composition autorisée. |
| 72 | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | `GET /api/bpm/tasks` | A3 · — · commun | Retrouver les tâches de plusieurs projets. |
| 73 | `CHUB.TACHES.CREER` | `POST /api/bpm/tasks` | A5 · Clé · commun | Créer une tâche libre ou rattachée. |
| 74 | `CHUB.PROJET.ENVELOPPE.ALLOUER` | `PUT /api/bpm/project-budgets/:id/allocation` · `budgetId → id` | A5 · Rév. · commun | Attribuer ou réviser les moyens et leur source. |
| 75 | `CHUB.PROJET.REGLES_COUT.MODIFIER` | `PUT /api/bpm/project-budgets/:id/task-cost` · `budgetId → id` | A5 · Rév. · commun | Choisir le mode de valorisation du travail. |
| 76 | `CHUB.TACHE.PART.DEFINIR` | `PUT /api/bpm/project-budgets/:id/shares/:taskId` · `budgetId → id` | A5 · Rév. · commun | Fixer ou retirer la part d’une tâche. |
| 77 | `CHUB.TACHE.PART.LIBERER` | `POST /api/bpm/project-budgets/:id/shares/:taskId/release` · `budgetId → id` | A5 · Rév. · commun | Libérer la part qui peut être rendue. |
| 78 | `CHUB.TACHE.RETOUR.CONFIGURER` | `PUT /api/bpm/project-budgets/:id/returns/:taskId` · `budgetId → id` | A5 · Rév. · commun | Programmer le retour lié à la tâche. |
| 79 | `CHUB.TACHE.BUDGET.DEMANDER` | `POST /api/bpm/project-budgets/:id/requests/:taskId` · `budgetId → id` | A5 · Clé · commun | Soumettre une demande de part. |
| 80 | `CHUB.TACHE.BUDGET.DECIDER` | `POST /api/bpm/task-budget-requests/:id/decision` · `requestId → id` | A5 · Rév. · commun | Arbitrer la demande sur les objets concernés. |
| 81 | `CHUB.PROJET.DEPASSEMENT.DEMANDER` | `POST /api/bpm/project-budgets/:id/overruns` · `budgetId → id` | A5 · Clé · commun | Demander l’autorisation de dépasser l’enveloppe. |
| 82 | `CHUB.PROJET.DEPASSEMENT.DECIDER` | `POST /api/bpm/overruns/:id/decision` · `overrunId → id` | A5 · Rév. · commun | Accepter ou refuser le dépassement. |
| 83 | `CHUB.PROJET.DEPASSEMENTS.FACTURER` | `POST /api/bpm/overruns/bill` | A8 · — · commun | Consolider les dépassements éligibles. |
| 84 | `CHUB.PROJET.ABANDONNER` | `POST /api/bpm/project-budgets/:id/abandon` · `budgetId → id` | A7 · Rév. · commun | Abandonner en protégeant les dépenses déjà réglées. |
| 85 | `CHUB.PROJET.REPRENDRE` | `POST /api/bpm/project-budgets/:id/resume` · `budgetId → id` | A5 · Rév. · commun | Rouvrir le projet et relire ses moyens. |

<a id="ouverture"></a>

## 17. Fonctions à rendre plus accessibles

### 17.1 L’utilisateur part d’un chiffre, d’un délai ou d’une décision

**Principe de conception proposé.** À côté d’un chiffre, permettre de comprendre son origine, d’identifier les lignes qui le composent et d’agir sur une ligne autorisée. Au retour, conserver la période, les filtres et la position de lecture. Les renvois chiffrés ci-dessous correspondent au [répertoire](#repertoire). Les pages existent dans les [parcours MPV](../../web/src/app/mon-projet-de-vie/parcours/). Les enchaînements décrits constituent des propositions à vérifier écran par écran.

| Question et point de départ dans `/mon-projet-de-vie` | Ce que la personne devrait voir et pouvoir faire | Preuve à rapporter après l’action |
|---|---|---|
| « Que dois-je traiter maintenant ? » · accueil et `budget` | Afficher la première anomalie qui empêche d’avancer, sa conséquence et un accès à la ligne. Donner la provenance d’un indicateur au clic · 13 à 20 | Relire le chiffre et sa décomposition avec la même période. Expliquer le changement ou l’absence d’effet |
| « Que me reste-t-il à régler ? » · `mouvements` et `calendrier` | Rapprocher échéances, revenus et séries. Séparer « régler cette fois », « écarter cette échéance » et « modifier la série » · 21 à 26, 29 à 40. Obtenir aussi les sources du calendrier via CHUB | Retrouver la ligne et le prochain terme. Pour une échéance écartée, proposer le rétablissement avec la bonne version |
| « Pourquoi mon poste dépasse-t-il sa limite ? » · `budget` | Ouvrir le détail du poste, distinguer engagé et réglé, simuler le plafond, comparer avant d’enregistrer · 41 à 48 | Rattacher le nouveau disponible à chaque ligne contributrice. Distinguer une modification de plafond d’une réduction de dépense |
| « Comment réaliser ce projet ? » · `projets`, `projets/:id`, `taches` | Si le projet existe déjà au noyau, proposer de le rattacher. Montrer la tâche sans part, l’enveloppe libre et l’action appropriée · 66 à 78 | Retrouver le même projet et la même tâche dans les deux vues. Vérifier que l’allocation seule laisse le réalisé inchangé |
| « Puis-je engager cet achat ? » · `projets/:id/budget` et `projets/:id/taches` | Donner le reste de la tâche, la source, le montant excédentaire éventuel et le décideur. Permettre de demander une part ou un dépassement avant le règlement · 30, 74 à 83 | Revenir sur l’achat prêt à valider. Montrer séparément autorisation, paiement et consolidation |
| « Quel cycle a supporté ce coût ? » · `reglements` | Du projet au poste puis à l’achat, afficher les dates prévue, payée et comptable. Ouvrir l’annonce, l’imputation ou le prélèvement sur stock · 22, 27 à 29, 33 et 34 | Une seule imputation effective. L’autre cycle conserve la trace pertinente. La part de tâche et le financement restent explicables |
| « Pourquoi le mois suivant est-il bloqué ? » · `cloture`, `bilans`, `cloture/reglages` | Montrer les points ouverts avec une décision pour chacun. Annoncer l’effet du report et le stock de sortie. Expliquer séparément le réglage du prochain cycle · 8 à 12, 49 à 57 | Retrouver le bilan figé, le report en entrée du mois suivant et le stock de départ correspondant |
| « Mon objectif est-il encore atteignable ? » · `patrimoine`, `objectif`, `objectif/echeances` | Distinguer stock constaté, effort prévisionnel et hypothèses. Ouvrir l’objectif qui crée l’écart. Comparer deux dates avant de choisir · 58 à 65 | Relire l’objectif, les provisions, la projection et le calendrier avec le même identifiant |

**Exemple de fiche de confirmation, à partir du cas Cuisine**

```text
Colle · 60 €                                      Cuisine › Poser le carrelage
Payée le 30 novembre         Comptabilisée le 2 décembre        Source · cycle

Novembre       Trace du paiement                         0 € de charge imputée
Décembre       Charge à la validation                                     60 €
Tâche          Disponible après règlement                         300 → 240 €
Patrimoine     Aucun prélèvement direct. Le résultat entrera à la clôture.

[Revoir les dates]                                      [Valider le règlement]
```

Cette fiche correspond au moment qui suit le report de novembre. Avec la source patrimoine, la dernière ligne annoncerait le prélèvement de 60 € sur le stock et décembre indiquerait 0 € de charge sur le cycle. La date réellement conservée par le moteur fait foi. L’interface ne doit jamais reconstituer l’historique d’une prévision déplacée à partir de la seule date courante.

### 17.2 Comment reconnaître une capacité encore mal exposée

Le catalogue étiquette **60** demandes communes à MPV et Astra, **5** Astra, **17** back-office BPM et **3** CHUB. Les **22** entrées Astra ou back-office sont des pistes d’examen. Un libellé d’exposition ne prouve ni l’absence d’un écran ni l’utilisation du bus.

**Contre-exemple vérifié dans les sources.** Les entrées 58 et 59 sont marquées Astra. Le [relais Objectif de MPV](../../web/src/app/mon-projet-de-vie/bpm/pages/objectif.relais.ts) emploie pourtant `saveCap`. La [connexion](../../web/src/app/platform/connexion/api.service.ts) choisit `updatePatrimoine` pour l’objectif seul ou `updateVision` pour la vision, avec le cas d’une révision patrimoniale associée. La bonne intervention consiste à raccorder ce geste à CHUB en conservant ses protections. Ajouter un second formulaire ferait doublon.

| Entrées à examiner | Décision proposée |
|---|---|
| 4, 5, 7 · préparation et démarrage | Identifier le profil incomplet, offrir une reprise guidée et réserver les opérations techniques au parcours habilité |
| 8, 11, 12 · temps | Expliquer dans la fiche de règlement à quel cycle correspond chaque date, notamment pour un cycle décalé |
| 15, 17 à 20 · chiffre, météo, directives, trésorerie, impact | Partir du chiffre affiché, ouvrir ses causes et le bon geste. Rendre les hypothèses de prévision visibles |
| 23, 24, 26, 46 · revenus, échéances, séries, plafonds | Présenter des filtres préremplis du registre ou du budget. Garder une seule fiche d’édition par objet |
| 53, 55 · aperçu et clôture directe | Vérifier la parité des règles, droits, points restants et conséquences. Garder la clôture guidée comme action de référence tant que cette preuve manque |
| 58, 59, 61 · cap et provisions | Expliquer le passage d’une ambition à l’effort requis, puis la différence avec un mouvement réellement enregistré |
| 70, 71 · branches de vie | Établir d’abord la relation à l’unique composition active. Expliciter le résultat d’une création et écarter toute double prise en compte |

**Preuve d’ouverture (`[En place]` · Lot 5 P5).**
- **Fiche de confirmation 3 axes avant validation (`P5.1a`)** : [`BpmPostingImpact`](../../web/src/app/mon-projet-de-vie/bpm/ui/posting-impact.ts) est rendu dans [`line-detail.html`](../../web/src/app/mon-projet-de-vie/bpm/ui/line-detail.html) pour **toutes les lignes réglables** (budget de vie comme projets), avec synthèse serveur sans calcul client sur les 3 axes (**Cycle** + trace de paiement si cycle décalé ou reporté `8, 11, 12`, **Tâche & enveloppe** via `reads-register.mjs`, **Patrimoine** direct vs clôture). Vérifié par [`posting-impact.spec.ts`](../../web/src/app/mon-projet-de-vie/bpm/ui/posting-impact.spec.ts).
- **Distinction des 3 soldes & 3 états (`P5.1b`)** : [`projectBudgetTiles`](../../web/src/app/mon-projet-de-vie/bpm/projects/project-budget-tiles.ts) expose désormais une tuile dédiée `available` (*À répartir entre les tâches* = `availableCents`) distincte du *Non réglé de l'enveloppe* (`remainingCents`) et de la trésorerie de tâche ; [`MetricTilesComponent`](../../web/src/app/shared/metric-tiles.component.ts) distingue visuellement `unknown`, `zero` et `unavailable` via `data-value-state` et émet `(figureSelected)`. Vérifié par [`metric-tiles.component.spec.ts`](../../web/src/app/shared/metric-tiles.component.spec.ts).
- **Traçabilité « du chiffre au fait » (`P5.2` · entrée 15)** : [`BpmFigureTrace`](../../web/src/app/mon-projet-de-vie/bpm/ui/figure-trace.ts) ouvre la provenance complète (`CHUB.PILOTAGE.CHIFFRE.LIRE`, statut figé/vivant, formule, arbre des faits sources) en fenêtre modale par-dessus [`Mon quotidien`](../../web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html) sans perdre la période ni les filtres. Vérifié par [`figure-trace.spec.ts`](../../web/src/app/mon-projet-de-vie/bpm/ui/figure-trace.spec.ts) et [`mpv-quotidien.page.spec.ts`](../../web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.spec.ts).
- **Entrées qualifiées (`P5.3` · §17.2)** : filtres préremplis en 1 clic depuis `Mon quotidien` (`direction=income` · 23, `status=due` · 24, `budget` récurrent · 26, `volet=plafonds` · 46) ; clôture directe (`53, 55`) verrouillée par `closing.assertDirectClosureCoherence` (Lot 1) en gardant la clôture guidée comme action de référence MPV ; branches de vie (`70, 71`) rattachées à l'unique composition active `CL_bpm_compositions`.


<a id="diagnostic"></a>

## 18. Diagnostic de bout en bout

### 18.1 Remonter un résultat inattendu en six questions

Sur un écart, garder la situation intacte. Noter l’heure de référence, l’interface, le profil de test, la période explicite, l’objet en cause et les valeurs attendues. Éviter toute nouvelle validation tant qu’on ignore si la précédente a abouti.

| Étape | Question à poser | Premier indice décisif |
|---|---|---|
| S6 · page | Le montant observé est-il celui de la bonne colonne et du bon filtre ? | Distinguer zéro, donnée absente, prévision, réalisé et figé. Inspecter l’unité, les arrondis et le libellé |
| S5 · relais | Le formulaire et la réponse concernent-ils toujours le même objet ? | Identité, dates, révision, brouillon, réponse tardive, état du chargement. Si la réponse est juste, corriger la restitution |
| S4 · CHUB | Quelle demande a été reçue et autorisée ? | Nom, cible résolue, statut, contexte, contenu de `donnees` et classes projetées. Dans la version actuelle, vérifier aussi si l’appel a évité le bus |
| S3 · N3 à N0 | Quel acteur a choisi le périmètre et qui possède le fait ? | Suivre la composition BPM, le domaine, le noyau et les paramètres réellement utilisés. Une opération existe-t-elle sous le bon projet, avec la bonne source ? |
| S2 · moteur JS | Quelle révision, quel lot et quel état ont servi ? | Même partition, même horloge, lecture vivante ou figée, transaction terminée, signal transmis. Comparer une relecture dans une seconde session autorisée |
| S1 · PostgreSQL | Les faits et le calcul expriment-ils la même chose ? | Dans une copie isolée, comparer ligne, projection SQL, vue, règle active et éventuel bilan arrêté. Conserver le même profil et la même période |

Un chiffre diffère entre deux onglets. Si une relecture explicite CHUB corrige le second, examiner l’abonnement, l’origine du signal et l’invalidation. Si les réponses divergent encore, contrôler le contexte puis les révisions des vues mémoire. Si la même révision donne des réponses différentes, comparer les lots, les paramètres et l’éventuel bilan figé avant de soupçonner la persistance. Ne jamais recalculer un bilan historique en l’écrasant pour le faire coïncider avec les hypothèses du jour.

### 18.2 Ce que le site doit proposer face à une erreur

La [table des erreurs](../../api/src/moteur/m_erreurs.mjs) donne le code précis. Un statut commun à plusieurs refus ne suffit pas à choisir la résolution.

| Retour du serveur | Réaction recommandée |
|---|---|
| 400 · `VALIDATION`, `FORMULA_INVALID` | Conserver les champs et pointer la valeur ou la règle invalide |
| 401 ou 403 · `AUTH_REQUIRED`, `FORBIDDEN` | Rétablir la session si nécessaire, puis vérifier le droit effectif. Aucun essai par une adresse directe |
| 404 · `NOT_FOUND` | Distinguer une intention inconnue, une cible indisponible et un objet disparu. Conserver le contexte utile au retour |
| 409 · `STALE_VERSION`, `CLOSING_PREVIEW_STALE` | Relire par CHUB, afficher ce qui a changé et demander une nouvelle décision |
| 409 · `IDEMPOTENCY_CONFLICT`, `ALREADY_SETTLED` | Rechercher le résultat de l’action précédente. Ne jamais créer une autre clé pour forcer le règlement |
| 409 · `PERIOD_CLOSED`, `CYCLE_IN_CLOSING`, `CYCLE_AWAITING_CLOSURE` | Ouvrir respectivement le bilan, le parcours en cours ou le cycle précédent à terminer |
| 409 · `FROZEN_FIELD` | Expliquer pourquoi la valeur est figée et orienter vers le réglage habilité |
| 422 · `FUTURE_REALIZATION`, `FORBIDDEN_BY_RULE`, `OVERRUN_AUTHORIZATION_REQUIRED` | Conserver une prévision, expliciter la condition ou ouvrir la demande d’arbitrage selon le code |
| 422 · `CLOSING_INCOMPLETE`, `CLOSING_INCOHERENT` | Lister les décisions manquantes ou le contrôle de cohérence bloquant. Préserver le dernier bilan validé |
| 503 · `PERSISTENCE_UNAVAILABLE` | Signaler l’indisponibilité. En cas de réponse perdue, vérifier l’état enregistré avant tout rejeu de commande |
| 500 · `LAYER_VIOLATION`, `UNTRACKED_WRITE`, `LOTS_ABSENTS` | Transmettre une référence de diagnostic à l’équipe. Corriger le chemin de code, le suivi d’écriture ou le lot manquant |

### 18.3 Trois pièges de lecture

- **Mouvement visible, total inchangé.** Examiner le sens, l’état, la date comptable, le financement et la période filtrée. Le registre et le résultat répondent à deux questions distinctes. Rejouer le [cas des deux profils](#experience).
- **Objectif visible sur une page, absent d’un calcul.** Vérifier les noms et la sémantique des champs à chaque lecture. Un même identifiant peut être lu par deux producteurs différents. Voir [l’écart reproduit](#ecart-objectif).
- **Bonne donnée, mauvais texte.** Comparer l’interface active, la clé demandée, le contexte envoyé, l’origine du texte et la version chargée au démarrage. Un changement de langue ou de vocabulaire ne doit pas modifier la valeur brute.

Pour chaque incident, le test à ajouter doit échouer à l’endroit où l’information s’est perdue et vérifier également le résultat final rendu à la personne. Conserver les identifiants de corrélation nécessaires au diagnostic sans recopier de données personnelles dans les traces.


<a id="recommandations"></a>

## 19. CHUB pour 100 % des lectures et recommandations de code

<a id="lecture-integrale"></a>

### 19.1 Décision minimale · toutes les lectures de Forecast passent par CHUB

> **Règle de livraison. Toute demande qui fournit une information de Forecast à une interface est identifiée, autorisée, exécutée et restituée sous le contrôle de CHUB. Zéro lecture applicative directe. Zéro chemin de secours hors CHUB. Zéro application exemptée.**

Cette règle commence **avant la connexion** et s’applique jusqu’à la fin de la session. Elle couvre les interfaces actives ou réactivables, la coquille, les gardes de navigation, les services communs, les applications autonomes, les outils d’administration et de diagnostic, les tâches de rafraîchissement et les éventuels futurs clients. Elle inclut les appels automatiques, les lectures implicites et les réponses qui transportent une représentation mise à jour. La livraison comporte **une bascule complète**. On peut organiser le développement par propriétaire et comparer les résultats en recette. Une livraison comportant un seul parcours de lecture directe reste non conforme.

**Ce que cela change pour une personne.** Elle ouvre une échéance dans un calendrier, la retrouve dans un projet, passe sur le bilan, puis revient par un lien partagé. Les quatre entrées demandent à CHUB les lectures adaptées au même contexte. Les présentations peuvent différer. Les mêmes faits, versions, règles d’accès et dates de référence doivent expliquer les quatre résultats.

**Ce que cela change pour le moteur.** CHUB est le point de passage des demandes applicatives. Il délègue à N0, N1, N2 ou N3 selon le contrat. Une demande peut lire plusieurs tables ou lots dans un contexte cohérent. Les dépendances internes, lectures de transaction et appels SQL restent locaux au serveur. Refaire un tour HTTP pour chaque table casserait ce contexte et multiplierait inutilement le travail. CHUB ne prend possession ni des formules de PostgreSQL ni des décisions des domaines.

#### Périmètre vérifié et écart à combler

Le comptage ci-dessous rapproche chaque couple **méthode logique + modèle de route** du registre des modules et du catalogue. La colonne « reliées » mesure une capacité déclarée du serveur. Elle ne mesure ni le trafic des pages ni l’adoption effective du client CHUB.

| Niveau et propriétaire | GET déclarés | Reliés | À traiter | Familles concernées |
|---|---:|---:|---:|---|
| N0 · `users` | 2 | 0 | 2 | Profil et types de profils |
| N0 · `administration` | 33 | 1 | 32 | Démarrage, droits, préférences, textes, formats, seuils, règles, journaux, indicateurs, erreurs et administration. Seule la résolution de l’interface est déjà reliée en GET |
| N0 · `object-management` | 9 | 0 | 9 | Objets, types, intégrité, diagnostic, architecture et exports |
| N1 · `core` | 4 | 0 | 4 | Listes et détails des projets et des tâches |
| N2 · `cycle` | 1 | 0 | 1 | Situation du cycle commun |
| N2 · `calendar` | 3 | 0 | 3 | Vue, catalogue et calendrier identifié |
| N2 · `navigation` | 2 | 0 | 2 | Sections et réglages de navigation |
| N2 · `financement` | 3 | 0 | 3 | Cibles, enveloppes et détail |
| N2 · `budget` | 5 | 0 | 5 | Budgets, détail, centres de coût, récurrences et catégories |
| N2 · `patrimoine` | 1 | 0 | 1 | Situation patrimoniale commune |
| N2 · `applications` | 4 | 0 | 4 | Catalogue, réglages, collections et objets des applications autonomes |
| N3 · `bpm` | 40 | 40 | 0 | Les 40 lectures disposent d’une entrée. Leur consommation dans les pages reste à unifier |
| **12 modules** | **107** | **41** | **66** | **Écart sur les GET déclarés uniquement** |

Les 66 lignes à traiter n’imposent pas mécaniquement 66 noms supplémentaires. Une même intention peut servir plusieurs présentations si périmètre, filtres, droits et résultats coïncident. Pour chaque ancienne lecture, conserver une correspondance testée avec une demande précise ou établir qu’elle est retirée de toute surface applicative. Les 40 lectures BPM déjà inscrites sont elles aussi soumises à l’interdiction d’accès direct.

**Reproduire l’inventaire depuis la racine du dépôt**, sans ouvrir de base. Ce relevé est un outil de diagnostic de la révision étudiée. Le contrôle permanent devra prendre en compte toutes les extensions effectivement chargées.

```sh
node --input-type=module <<'JS'
import { SOCLE_MODULES } from './api/src/modules/index.mjs'
import { createSocle } from './api/src/moteur/m_index.mjs'
import { CHUB_CATALOGUE } from './api/src/produit/chub-catalogue.mjs'
const s = await createSocle({ modules: SOCLE_MODULES, sansBase: true })
try {
  const lignes = SOCLE_MODULES.flatMap(m => s.routesOf(m)
    .filter(([methode]) => methode === 'GET')
    .map(([methode, route]) => ({
      module: m.id, route,
      reliee: CHUB_CATALOGUE.some(c => c.methode === methode && c.route === route)
    })))
  const ecarts = lignes.filter(l => !l.reliee)
  console.table(ecarts)
  console.log({ total: lignes.length, reliees: lignes.length - ecarts.length, ecarts: ecarts.length })
} finally {
  await s.close()
}
JS
```

#### Les lectures que le décompte des GET ne suffit pas à protéger

- **Six entrées GET particulières du [serveur HTTP](../../api/src/moteur/m_services/m_http.mjs).** `/api/auth/status` fournit l’état de session. `/api/changes` porte les notifications. `/api/admin/runtime`, `/api/health` et `/metrics` décrivent l’exploitation. `/api/chub/catalogue` est déjà une adresse CHUB, à intégrer au contrat d’introspection. Toute consommation par le site doit appartenir à CHUB. Les sondes d’infrastructure indépendantes de Forecast ne fournissent aucun accès alternatif aux pages.
- **Calculs et aperçus en POST.** Les aperçus d’opération et de plafond sont déjà au catalogue. Il faut aussi couvrir `/api/calendar/preview`, `/api/admin/metrics/:key/preview` et `/api/aa/:app/calculs`. Le verbe HTTP ne prédit pas l’effet réel. Un calcul sans persistance demeure une lecture.
- **Exports.** Le contenu de `/api/om/csv/:file` et `/api/om/export.zip` est une lecture. CHUB doit porter la demande, les droits et la transmission du fichier jusqu’au dernier octet, y compris pour un flux interrompu. Un lien direct fourni après autorisation recréerait un second accès.
- **Reprises et lectures cachées.** Inclure préchargement au survol, résolution d’une adresse profonde, changement d’interface ou de profil, retour au premier plan, reconnexion, relecture après mutation et synchronisation entre onglets. Un contenu de configuration servi en JSON statique reste couvert s’il fournit une donnée de Forecast. Les fichiers exécutables, les polices et les images décoratives relèvent de la distribution du site.
- **Réponse d’une commande.** Une écriture qui livre le nouveau détail d’un objet fournit aussi une lecture. Je recommande de faire passer **toutes les commandes** par le même contrat CHUB. Tout éventuel accusé technique distinct doit se limiter à l’état de la commande. La représentation métier est toujours fournie par CHUB.

#### Un seul contrat, trois formes de transport

```text
Page, garde, relais, application autonome ou administration
                         │
                 Client CHUB unique
                         │
          ┌──────────────┼────────────────┐
          │              │                │
     Demande JSON    Abonnement       Téléchargement
          └──────────────┼────────────────┘
                         │
        Catalogue, droits, contexte, exécution, trace
                         │
              N0  ou  N1  ou  N2  ou  N3
                         │
                Moteur JS et PostgreSQL
```

1. **Demande ordinaire.** Utiliser `POST /api/chub/demande` pour les lectures et aperçus. Faire de `CHUB.INTERFACE.RESOUDRE` l’intention canonique de la résolution. Si `GET /api/chub/interface` demeure, cette adresse CHUB appelle exactement le même traitement central. Même discipline pour l’introspection. Les noms supplémentaires tels que `CHUB.SESSION.ETAT.LIRE`, `CHUB.SITE.DEMARRAGE.LIRE` ou `CHUB.CALENDRIER.VUE.LIRE` sont proposés ici et restent à créer.
2. **Abonnement.** Une intention CHUB autorise le flux de changements et le rattache à la session active. Le client CHUB possède la connexion SSE, le dernier état vu et sa reprise. Chaque événement pertinent déclenche une lecture nommée par le même client. Fermer l’abonnement au changement de profil et ignorer toute réponse de l’ancienne session. Aucun composant n’ouvre lui-même `/api/changes`.
3. **Téléchargement.** Une demande typée renvoie un flux binaire CHUB avec les en-têtes adaptés. Ne pas convertir une archive en arbre JSON. Le serveur applique la sélection de partition et les autorisations avant l’envoi, puis trace l’issue de la transmission.

Le transport spécialisé reste sous la même autorité que le JSON. Préfixer une adresse par `/api/chub/` ne suffit pas. La preuve est l’exécution d’une demande déclarée par le même mécanisme de sélection, de contrôle et de restitution.

#### Où intervenir dans le code

| Point d’intervention | Changement recommandé | Propriété à préserver |
|---|---|---|
| [Catalogue produit](../../api/src/produit/chub-catalogue.mjs), inscriptions des modules et [bus](../../api/src/moteur/m_services/m_chub_bus.mjs) | Partir des inscriptions propriétaires pour produire un catalogue exécutable unique. Déclarer nom, version, acteur, effet, schémas, droits, portée, fraîcheur, lot et type de réponse. Refuser doublon et cible orpheline au montage | Le produit décrit ses intentions. Le moteur demeure générique. Un client ne choisit jamais une URL cible |
| [Serveur HTTP](../../api/src/moteur/m_services/m_http.mjs) | Extraire un traitement commun de session, garde, partition, exécution et restitution. Fermer l’exposition directe des lectures historiques en exploitation. Garder les fonctions internes pour les propriétaires | Les tests comparatifs appellent les fonctions dans un environnement isolé. Aucune ancienne adresse n’est utilisable comme repli par le navigateur |
| [Client CHUB](../../web/src/app/chub/chub-client.service.ts), [connexion BPM](../../web/src/app/platform/connexion/api.service.ts) et [services communs](../../web/src/app/core/api.service.ts) | Générer les types de demandes et réponses depuis les contrats. Déléguer chaque méthode au client unique. Ne plus déclarer de transport dans les pages ou applications | Les signatures utiles aux relais peuvent être conservées. Révisions, filtres, valeurs nulles, dates et identifiants restent explicites |
| [Initialisation](../../web/src/app/app.config.ts), [session](../../web/src/app/core/auth-session.ts), [interface](../../web/src/app/core/chub-interface.ts) et [démarrage](../../web/src/app/core/site-bootstrap.ts) | Fournir un client minimal sans dépendance aux réglages qu’il charge. Demander le contexte public autorisé, puis les données de la session établie. Retirer le repli qui relance en parallèle les anciens services directs | Un démarrage public ne charge aucun profil privé. Un démarrage interrompu offre une nouvelle tentative par CHUB et une explication |
| [Textes](../../web/src/app/core/rjsf-texte/textes.ts), [changements](../../web/src/app/core/data-changes.ts) et applications autonomes | Transmettre l’interface, la portée et l’identité de l’onglet au même endroit. Dédupliquer les relectures simultanées de même contexte | Aucun mélange de textes, données, versions ou droits entre deux profils, fenêtres ou applications |

**Point critique relevé dans le serveur.** La branche directe de `m_http.mjs` limite actuellement `GET /api/users` au profil connecté quand la connexion est exigée. Elle permet aussi, sous contrôle administrateur, le ciblage explicite d’une partition par `userId` pour OM ou le journal. Elle traite les réponses `__download`. La branche CHUB possède déjà ses gardes et son contrôle des droits, mais ces trois traitements particuliers figurent dans l’autre branche. Une simple inscription de routes oublierait ces comportements. Extraire les règles avant de raccorder les cibles, puis tester profil ordinaire, administrateur, partition inconnue et export refusé. C’est une condition de conception pour les nouvelles demandes. Ce constat n’établit aucune exposition actuelle de ces routes par le bus.

**Fraîcheur et indisponibilité.** Un cache alimenté et contrôlé par CHUB doit inclure dans sa clé l’identité de session et de partition, l’interface, la demande, ses paramètres normalisés, les droits applicables et la période de référence. Invalider sur la révision pertinente, le changement de droits, la sortie de session et le passage du jour lorsque le calcul en dépend. Une donnée ancienne autorisée à rester visible porte son horodatage et interdit la validation fondée sur une version incertaine. Quand CHUB est indisponible, afficher l’état et proposer de réessayer via CHUB. Ne jamais tenter l’ancienne adresse.

#### Comment refuser automatiquement une livraison incomplète

Le [contrôle CHUB actuel](../../scripts/controle-chub.mjs) constitue une base pour le catalogue et l’interface neutre. Un contrôle vert sur les 82 routes BPM ne certifie pas l’exclusivité du canal à l’échelle du site. Je recommande les preuves cumulatives suivantes.

| Preuve exigée | Critère bloquant proposé |
|---|---|
| Contrat serveur complet | Chaque lecture historique a une correspondance vérifiée ou une preuve de retrait. Chaque nouvelle lecture, y compris non-GET et hors registre, a une intention, un propriétaire et un test. Zéro cible manquante ou effet non déclaré |
| Dépendances du navigateur | Analyser les imports et les appels réels, y compris URL construites, `HttpClient`, `fetch`, `XMLHttpRequest`, `EventSource`, téléchargements, travailleurs et liens de données. Seul le transport CHUB est habilité. Un exemple volontairement interdit doit faire échouer le contrôle |
| Fermeture côté serveur | Depuis un client applicatif, les anciennes adresses de lecture et d’aperçu n’exposent plus de résultat, même avec une session valide. Le catalogue ne permet jamais d’exécuter une route libre |
| Preuve réseau de bout en bout | Lancer le navigateur depuis une session vierge en bloquant et comptant tout appel de données hors CHUB. Visiter les deux interfaces, chaque application, les réglages et l’administration. Tester lien profond, filtres, fichiers, reconnexion et deuxième onglet. **Zéro tentative de lecture directe**, même interceptée ou suivie d’un succès |
| Parité fonctionnelle et droits | Vérifier réponse, codes de refus, révisions, totaux, unités, historique, fichiers et portée, avec deux profils, un visiteur et un administrateur. Vérifier aussi l’absence de changement persistant ou d’avis d’écriture à la lecture |
| Panne volontaire | Rendre CHUB indisponible au démarrage puis en cours d’utilisation. Aucun appel de secours. Retour maîtrisé, brouillon préservé et reprise par la même demande |
| Suivi d’exploitation | Corréler intention, propriétaire, issue et durée sans contenu privé. Mesurer tentatives directes et taux de lectures ayant une trace CHUB. Un parcours sans événement mesuré doit être signalé comme non vérifié |

**Seuil final.** La couverture du contrat doit atteindre 100 % des lectures applicatives recensées. La part des lectures effectivement servies sous contrôle CHUB doit atteindre 100 % sur les parcours exécutés. Le nombre d’appels directs, de replis et de scénarios obligatoires non exécutés doit être nul. Ces trois mesures sont complémentaires. Les 82 comparaisons du [chapitre 15](#propagation) constituent une première preuve de fidélité des réponses existantes, sans valoir réception de cette cible.


#### Ajouter ou modifier une demande

1. Déclarer la demande au catalogue, puis l'appeler dans le scénario [`champs-chub.mjs`](../../api/scripts/champs-chub.mjs) : le relevé échoue si une demande n'est jamais appelée avec succès.
2. Lancer `npm run contrat -- --maj`. La commande réécrit [`champs-chub.json`](../../api/test/contrat/champs-chub.json) et [`CHAMPS-DES-DEMANDES.md`](CHAMPS-DES-DEMANDES.md), et refuse un champ retiré ou renommé.
3. Relire la différence : elle montre les champs ajoutés, envoyés ou reçus.

### 19.2 Les six corrections du tome 3 et leurs preuves de réussite

**U1 · Une lecture ne déclenche aucune écriture apparente.** Priorité bloquante pour la bascule. [L’intercepteur](../../web/src/app/core/data-changes.ts) considère actuellement comme écriture un POST vers l’API hors chemin terminé par `/preview`. Toutes les demandes CHUB ordinaires empruntent le même POST. Une lecture réussie peut donc avancer le compteur de modification local et provoquer une autre lecture. Le risque de boucle dépend de l’écran abonné.

- Déclarer l’effet dans le contrat. Appliquer le contexte `SILENT_WRITE` pour les lectures et aperçus au niveau du transport. Couvrir aussi les appels génériques à `demander`. Conserver l’en-tête d’origine.
- Pour une commande, faire confirmer par le serveur l’existence d’un changement effectif et sa portée. Un rejeu sans effet ne doit pas simuler une seconde modification.
- **Test.** Charger un écran réactif, effectuer cent lectures, deux aperçus, une commande et son rejeu. Attendre zéro incrément pour les lectures, une invalidation utile pour la mutation et aucune boucle à la réception de son propre événement.

**U2 · Donner à chaque champ une signification stable.** [La séparation des flux](../../shared/moteur/m_flux.mjs) classe aujourd’hui des champs par leur nom et peut déplacer un sous-arbre entier. `interfaces[i].code` désigne une interface. `error.code` désigne une erreur. Une alerte de plafond peut comprendre à la fois un texte affichable et un diagnostic.

- Décrire les chemins de réponse par intention, avec leurs types, leurs champs facultatifs et les parties destinées à l’affichage ou au pilotage. Valider le résultat après application des droits. La copie `donnees` impose de filtrer avant toute projection.
- Réserver les champs de contexte. Aujourd’hui, à la fusion du corps d’une commande, une clé déjà présente dans `entree` prend le pas sur la même clé de `contexte`. Refuser les doublons contradictoires et dériver l’identité de la session.
- **Test.** Comparer les trois représentations sur une liste d’interfaces, un plafond avec alerte, une erreur et une liste vide. Inclure valeurs nulles, tableaux ordonnés, montants nuls et informations réservées à l’administrateur.

**U3 · Préciser la protection des trois commandes particulières.** Les demandes 9, 51 et 83 n’annoncent au catalogue ni clé d’idempotence ni révision obligatoire. Pour `CYCLE.OUVRIR`, conserver l’absence d’effet quand l’état demandé existe déjà. Pour `CLOTURE.DECIDER`, vérifier la version du point ou du parcours lu. Pour `PROJET.DEPASSEMENTS.FACTURER`, associer une clé au contenu de la consolidation et contrôler en transaction les éléments encore éligibles.

**Test.** Deux onglets prennent une décision concurrente. Une seule décision compatible doit l’emporter. Un rejeu de facturation après perte de réponse doit rendre le résultat déjà obtenu, sans deuxième impact. Le test doit aussi essayer deux clés différentes sur les mêmes dépassements.

**U4 · Rattacher le rétablissement à la bonne opération.** La [commande de récurrence](../../api/src/modules/budget/recurrence-commands.mjs) attend pour la demande 39 la révision de l’opération écartée, disponible dans `skipped[i].revision`. L’interface connaît surtout la série et la date. Renvoyer depuis le détail l’identité de l’opération et un jeton explicitement nommé. Vérifier ensemble série, occurrence, opération et version.

**Test.** Écarter deux termes, modifier la série, restaurer un seul terme. Une ancienne version de l’opération doit provoquer un conflit explicite. Le terme voisin reste écarté.

**U5 · Donner un contrat unique aux commandes multi-objets.** La demande 59 emploie une seconde révision `wealthTarget.expectedRevision`. La demande 80 utilise `expectedBudgetRevision`. Normaliser les versions attendues dans `contexte.expectedRevisions`, sur le modèle du démarrage, avec des identifiants sans ambiguïté. Le propriétaire vérifie les versions dans la même transaction. Une clé d’idempotence protège le rejeu d’une intention. Une version protège l’état sur lequel elle est décidée. Les deux répondent à des risques différents.

**Test.** Faire varier le patrimoine seul entre lecture et enregistrement de la vision, puis le budget seul entre demande et arbitrage. Dans chaque cas, aucune partie de l’ensemble ne doit avoir été enregistrée sur une version périmée.

**U6 · Donner un sens vérifiable à « Réinitialiser l’interface ».** Écart reproduit dans la base d’essai. Après activation SQL de l’interface 2 par `M_PROC_activer_interface`, sans surcharge du paramètre, la résolution a donné `origin = base` et `activeId = 2`. La demande 3 avec `expectedRevision = 0` a renvoyé HTTP 200 et `written = false`. La résolution suivante donnait toujours 2. La remise à zéro du paramètre seul n’a donc pas annulé le choix en base.

Je recommande que « Revenir à l’interface standard » lève explicitement les deux sources de sélection dans une seule transaction autorisée et tracée. Vérifier le choix courant, retirer la surcharge, désactiver la sélection explicite avec la procédure prévue et émettre un avis après validation. Si l’on offre aussi « Effacer la surcharge », afficher la sélection qui restera active. Les deux effets doivent être compréhensibles avant le clic.

**Test.** Compléter les [essais d’interface](../../api/test/chub-interface.test.mjs) sur les cas standard, choix SQL seul, paramètre seul, choix combiné, modification concurrente, second clic et administrateur absent. Relire par CHUB, rouvrir un lien neutre et vérifier le résultat dans un autre onglet.

<a id="ecart-objectif"></a>

### 19.3 Corriger un écart de fond entre l’objectif daté et sa projection SQL

**Un passage unique par CHUB rend l’origine du chiffre traçable. Il faut aussi vérifier que les producteurs en amont comprennent la même donnée.** Le cas suivant donne un test de non-régression concret.

**Expérience isolée.** Création via `CHUB.OBJECTIFS.CREER` de « Vélo », type `achat`, échéance au 1ᵉʳ septembre 2027, valeur actuelle 1 200 €. La lecture des objectifs et celle des provisions ont toutes deux retrouvé « Vélo ». La route du calendrier patrimoine, interrogée pour septembre 2027 sur ce jeu d’essai, l’a aussi retourné. La vue SQL générale du calendrier ne contenait aucune ligne de sorte `goal` pour cet objectif.

| Chemin vérifié | Données observées et explication |
|---|---|
| [Création de l’objectif](../../api/src/modules/patrimoine/objectives.mjs) et table `PT_life_goals` | `label`, `date` et `targetTodayCents` renseignés, avec 120 000 centimes. `title`, `targetDate` et `targetCents` étaient nuls |
| [Calendrier du patrimoine](../../api/src/modules/patrimoine/calendar-default.mjs) | La source fondée sur les objets emploie les champs renseignés. Cela explique la présence effective de l’événement sur ce chemin |
| [Contribution SQL du patrimoine](../../api/src/modules/patrimoine/index.mjs) à `M_EXT_0_evenements` | La branche sélectionne `title`, `targetDate` et `targetCents`. Sa condition sur `targetDate` exclut cette ligne de `M_VIEW_calendrier` |
| [Vue des objectifs](../../base-de-donnees/objets/02-calculs.sql) | `VIEW_PT_objectifs` s’appuie aussi sur le second jeu de champs. L’écart peut donc se propager au calcul de la différence au stock |

**Correction proposée.** Fixer d’abord le sens du montant. Une valeur en euros d’aujourd’hui et un coût futur après inflation ne sont interchangeables que sous des hypothèses particulières. Faire publier par le propriétaire une projection de référence distinguant libellé, date, montant actuel, coût futur calculé, statut et portée. Raccorder les deux vues et la source du calendrier à ce contrat. Inventorier les anciennes lignes comportant un seul jeu de colonnes, les cas concordants et les contradictions. Traiter les contradictions explicitement avant reprise. Éviter deux écritures indépendantes du même attribut.

**Réception.** Créer, modifier, déplacer et retirer l’objectif. À chaque opération, comparer par identifiant et profil l’objet, la vue SQL, le calendrier demandé par CHUB, la liste et les provisions. Vérifier les frontières de mois, une inflation non nulle et deux profils ayant le même libellé. Un objectif retiré disparaît des échéances actives sans modifier une dépense réalisée ni réécrire un bilan clos.

### 19.4 Garder des lectures rapides avec un seul point d’entrée (`[Vérifié]` · Lot 5 P6)

**Mesures réelles p50 / p95 par intention CHUB (`npm run chub:bench` · 30 itérations à chaud via `POST /api/chub/demande` sur PostgreSQL isolé, conteneur de 4 cœurs, 22 décembre 2026).** Les mesures d'avant cette date portaient sur un jeu d'essai refusé en grande partie ; le banc s'arrête désormais à la première demande refusée.

| Intention CHUB | Lots SQL | Lecture à froid | **p50 (chaud)** | **p95 (chaud)** | Enveloppe compacte | Compressée |
|---|---:|---:|---:|---:|---:|---:|
| `CHUB.REGLAGES.BOOTSTRAP.LIRE` | 0 | 60,1 ms | **24,2 ms** | **28,7 ms** | 481,4 Ko | 125,1 Ko |
| `CHUB.PILOTAGE.METEO.LIRE` | 29 | 139,0 ms | **36,4 ms** | **50,3 ms** | 14,0 Ko | 3,9 Ko |
| `CHUB.PILOTAGE.GESTION_VIE.LIRE` | 24 | 68,9 ms | **14,3 ms** | **18,0 ms** | 18,3 Ko | 4,4 Ko |
| `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | 14 | 57,4 ms | **5,3 ms** | **8,9 ms** | 65,7 Ko | 8,2 Ko |
| `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | 13 | 52,3 ms | **5,0 ms** | **7,0 ms** | 3,8 Ko | 1,2 Ko |
| `CHUB.CLOTURE.PARCOURS.LIRE` | 12 | 58,9 ms | **5,4 ms** | **8,1 ms** | 16,2 Ko | 4,5 Ko |
| `CHUB.PILOTAGE.CHIFFRE.LIRE` | 13 | 50,3 ms | **3,7 ms** | **4,4 ms** | 7,3 Ko | 2,0 Ko |
| `CHUB.MOUVEMENTS.LIGNE.DETAIL` | 7 | 36,5 ms | **2,4 ms** | **4,7 ms** | 3,8 Ko | 1,5 Ko |

Une écriture prend 78 ms (médiane) quand le mois compte 20 mouvements et 102 ms quand il en compte 300, soit 1,3 fois plus. `npm run chub:bench -- --verifier`, lancé par les contrôles GitHub, échoue si cette croissance dépasse 2,5, si le démarrage dépasse 550 000 octets avant compression ou si une durée sort des limites écrites dans [`bench-chub.mjs`](../../scripts/bench-chub.mjs).

**Contrôle de justesse automatisé (`[En place]` · [`plan-relecture-equivalence.test.mjs`](../../api/test/plan-relecture-equivalence.test.mjs)).** La suite compare bit-à-bit 10 lectures CHUB complètes (`dashboard`, `summary`, `life-management`, `meteo`, `register`, `bilans`, `closing`, `projects`, `patrimoine`, `goals`) entre un serveur vivant (relecture sélective active) et une instance froide ouverte sur la même base PostgreSQL, sur les **5 scénarios exigés** : mutation locale, changement de jour (`SOCLE_TODAY`), modification d’un paramètre global (`REG_parameters`), clôture de période (`M_snapshots`/`M_snapshot_items` figé + ouvert) et changement de profil (`User A ↔ User B`). **70 comparaisons complètes concordantes, 0 divergence.**


<a id="evolution"></a>

## 20. Concevoir, étendre et maintenir Forecast

### 20.1 De l’idée à la preuve, en sept décisions

Prenons un besoin simple. Depuis un bilan, retrouver l’achat d’un projet annoncé sur un autre cycle et comprendre qui l’a financé. La réponse peut utiliser des lectures existantes.

1. **Intention et section.** La question porte sur le bilan CL. MP explique le projet, MQ la ligne, MB le résultat et PT le prélèvement éventuel. Le bilan reste le point de retour.
2. **Geste.** Prévoir une action « Voir les achats du projet » sur le montant concerné. Conserver la période, le projet et le filtre. Un bilan clos reste consultable sans être éditable.
3. **Données.** Séparer les valeurs à afficher, les sélections de l’utilisateur, le contexte résolu et le pilotage. Définir la signification d’une date absente et d’un montant nul. Préciser la source de chaque montant.
4. **CHUB.** Essayer les demandes 57, 28 et 22. Vérifier la conservation de l’identité entre leurs réponses. Si une information manque, étendre la lecture propriétaire ou créer une intention explicite. Interdire toute récupération directe par la page.
5. **Responsable.** N3 compose le récit de la période. N2 établit les mouvements et le financement. N1 donne le projet et la tâche. N0 borne la consultation. Respecter les [six principes](#n3) et les règles du bilan figé.
6. **Moteur.** Chercher la source de la date d’annonce avant d’ajouter un champ. Si l’historique ne permet pas de la retrouver, formaliser le fait à conserver à l’avenir et afficher « date d’annonce inconnue » pour les anciens cas. Une date reconstruite arbitrairement fausserait la lecture d’un cycle passé.
7. **Recette.** Rejouer l’achat sur les deux sources, avec report, changement de libellé, règlement annulé, droit insuffisant et période close. Prouver l’absence de double imputation et de lecture hors CHUB. Revenir au même bilan avec le même contexte.

Le résultat utile est que la personne peut justifier une variation de 60 € en remontant à la pièce qui l’explique. Le nombre de nouvelles pages ou de nouvelles demandes n’est pas un critère de réussite.

### 20.2 Trois manières d’étendre l’application

**Autre présentation du même métier.** Ajouter une interface si les décisions, les faits et les règles sont identiques. Définir ses cibles sémantiques, ses textes, ses composants et ses parcours. La sélection CHUB permet de comparer les expériences. Le contrat métier commun reste vérifiable avec les mêmes cas de référence.

**Autre application de composition N3.** Une nouvelle responsabilité transverse peut justifier une autre application au-dessus de services N2. La proposition du tome 8 d’associer explicitement chaque interface à son application évite qu’une bascule globale pour BPM ne change l’accueil d’un autre produit. Déclarer en huit rubriques son identité et son préfixe, ses dépendances, son schéma et ses transitions, ses lectures et formules, ses intentions CHUB, ses interfaces et cibles, ses droits et textes, puis son activation et son retrait. Tester qu’une application peut être désactivée sans empêcher les autres de démarrer.

**Application autonome spécialisée.** Elle conserve ses objets propres, son organisation interne et son interface. Les [cinq inscriptions web](../../web/src/app/sections/inscriptions.ts) et le [module de services des applications](../../api/src/modules/applications/index.mjs) se situent à des endroits différents. Cinq inscriptions ne signifient pas cinq interfaces de remplacement de BPM. **La décision du § 19.1 modifie sur ce point la proposition du tome 8. Toute lecture d’une application autonome, y compris celle de ses propres collections, passe par CHUB.** L’isolation du propriétaire reste entière.

| Espace inscrit | Lecture à garantir par CHUB | Frontière à maintenir lors d’une action |
|---|---|---|
| [Mon quotidien](../../web/src/app/sections/quotidien/application/inscription.ts) · `/mon-quotidien` | Mouvements, repères et préférences applicables | Le propriétaire d’une opération contrôle sa création et son règlement |
| [Mes projets](../../web/src/app/sections/projets/application/inscription.ts) · `/mes-projets` | Projet du noyau, tâches, moyens et dossier spécialisé PRINCE2 | Le dossier de gestion ne crée aucune seconde trésorerie. Les modifications de tâche passent par les commandes du noyau |
| [Mon budget](../../web/src/app/sections/budget/application/inscription.ts) · `/mon-budget` | Budget, postes, séries, plafonds et période | Une proposition ou simulation attend une confirmation avant toute écriture |
| [Mon patrimoine](../../web/src/app/sections/patrimoine/application/inscription.ts) · `/mon-patrimoine` | Stock, apports, échéances et hypothèses | Les projections conservent leur statut d’estimations. Les écritures passent par le domaine patrimonial |
| [Mes cycles](../../web/src/app/sections/cycles/application/inscription.ts) · `/mes-cycles` | Périodes, clôtures, instantanés et tendances | Une analyse historique ne réécrit jamais les bilans clos |

Ces liaisons indiquent le périmètre à garantir lorsqu’une fonction est proposée. Les espaces n’ont pas tous la même profondeur fonctionnelle. Les 18 collections `AA_MP_*` montrent le degré de spécialisation du dossier projets. Le [test d’isolation](../../api/test/application-isolation.test.mjs) doit rester compatible avec le client commun, sans import d’une page d’une autre application.

### 20.3 Cinq choix métier à garder distincts de la refonte de CHUB

Ces propositions du tome 8 demandent chacune une décision métier et une preuve chiffrée. Leur mention dans ce guide ne vaut pas activation.

- **D · Consolidation de plusieurs budgets.** L’intention 20 existe. Le [contrôle C05](../../api/src/modules/bpm/inspection.mjs) reste déclaré `not-run` pour les projets de la vie sans budget attribué par le budget de vie. Avant de publier un total consolidé, préciser quelle source porte chaque flux et comment éliminer les doubles comptes. Afficher le périmètre exclu tant que cette décision manque.
- **B · Réservation prévisionnelle.** Si l’on souhaite montrer les moyens déjà promis, présenter une simulation distincte du disponible constaté. Attribuer une enveloppe ou une part ne doit jamais amputer le cycle ou le patrimoine. À mesure qu’un achat devient réel, déduire l’engagement correspondant de la prévision pour éviter de le compter deux fois.
- **C · Étalement d’un gros projet.** Distinguer l’effort mensuel souhaité, la somme réellement mise de côté et les règlements. Un report déplace une prévision. La clôture fixe ce qui s’est réellement produit.
- **A · Acquisition d’un actif.** Définir le passage entre argent disponible, prix payé et valeur de l’actif. L’achat réduit la liquidité une fois. Une réévaluation future de l’actif n’est pas une seconde recette du cycle.
- **E · Fréquences de cycle et catégories.** Vérifier ancrages, bornes, échéances, clôtures et instantanés avant de généraliser les fréquences. Statuer séparément sur le rôle de `MB_charge_categories` en recherchant ses producteurs, lecteurs et données existantes.

### 20.4 Ce qui est vérifié et verrouillé en CI (Édition 2.0 · Lots 1 à 5 livrés)

Toutes les exigences architecturales des chapitres 17, 18 et 19 sont désormais **en place et protégées par 7 portes CI bloquantes cumulatives** :

| Preuve / Porte CI | Implémentation vérifiée | Résultat |
|---|---|---|
| **Porte #1 · Contrat serveur 100 %** | [`controle-chub.mjs`](../../scripts/controle-chub.mjs) + [`chub-catalogue.mjs`](../../api/src/produit/chub-catalogue.mjs) + [`chub-contrats.gen.ts`](../../web/src/app/chub/chub-contrats.gen.ts) | **216/216 demandes** en bijection mécanique (205 routes modules N0–N3 + 9 spéciales + 2 alias), 0 orpheline |
| **Porte #2 · Zéro fuite front** | `scannerCodeFrontChub` dans `controle-chub.mjs` + test négatif dans [`chub-bus.test.mjs`](../../api/test/chub-bus.test.mjs) | **553 fichiers front scannés**, **0** `HttpClient` / `EventSource` / `fetch` / `XMLHttpRequest` / `/api/` hors `web/src/app/chub/` |
| **Porte #3 · Fermeture routes directes** | [`m_http.mjs`](../../api/src/moteur/m_services/m_http.mjs) + [`chub-fermeture-routes.test.mjs`](../../api/test/chub-fermeture-routes.test.mjs) | **`404 horsChub: true`** sur 21 routes historiques testées en modes `local` et `required` (y compris admin) ; autonomie moteur `M1`–`M5` préservée |
| **Porte #4 & #6 · E2E 100 % CHUB + panne 503** | [`chub-integral.e2e.mjs`](../../e2e/chub-integral.e2e.mjs) + espions réseau sur toute la suite E2E | **0 appel hors CHUB** sur `/forecast`, MPV, Astra, Réglages, exports `/api/chub/telecharger`, SSE 2ᵉ onglet `/api/chub/flux` ; brouillon préservé et reprise propre sur panne 503 |
| **Porte #5 · Cas témoin 60 € & matrice 4 rôles** | [`chub-cas-temoin-60e.test.mjs`](../../api/test/chub-cas-temoin-60e.test.mjs) | **« Colle · 60 € · Cuisine »** (`cycle` → 4 940 € vs `patrimoine` → cycle intact) + visiteur / User A / User B isolé / Admin `SEC-07` 100 % via CHUB |
| **Porte #7 · Observabilité & Prometheus** | [`m_http.mjs`](../../api/src/moteur/m_services/m_http.mjs) + [`m_prometheus.mjs`](../../api/src/moteur/m_services/m_prometheus.mjs) | Journaux structurés (`chub.demande`, `chub.hors_chub_rejected`), compteurs `rjs_chub_*`, bloc `chub` dans `CHUB.ADMIN.RUNTIME.LIRE` |
| **U1–U6, `PT_life_goals`, UX MPV & `P6`** | [`chub-transports-et-u2-u5.test.mjs`](../../api/test/chub-transports-et-u2-u5.test.mjs), [`patrimoine-objectifs-unifies.test.mjs`](../../api/test/patrimoine-objectifs-unifies.test.mjs), [`plan-relecture-equivalence.test.mjs`](../../api/test/plan-relecture-equivalence.test.mjs), [`bench-chub.mjs`](../../scripts/bench-chub.mjs), `BpmPostingImpact` 3 axes, `projectBudgetTiles` 3 soldes, `MetricTilesComponent` 3 états, `BpmFigureTrace` | **100 % vert** : U1–U6 résolues, objectif « Vélo » unifié dans `M_VIEW_calendrier` & `VIEW_PT_objectifs`, 0 divergence `planRelecture`, p95 ≤ 10,5 ms |

```sh
npm run controle:moteur -- --verifier
npm run controle:chub -- --verifier
SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test npm run chub:bench
SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test node --test api/test/chub-*.test.mjs api/test/plan-relecture-equivalence.test.mjs api/test/patrimoine-objectifs-unifies.test.mjs
```

### 20.5 Maintenir un document unique et vérifiable

À chaque évolution, actualiser la décision, le propriétaire, les consommateurs, le contrat, l’exemple chiffré et sa preuve. Relever la nouvelle révision du code. Régénérer l’inventaire depuis le catalogue et comparer les résultats aux routes réellement servies. Lorsqu’un comportement change, indiquer dans quelle version il a été constaté. Un simple changement de nom dans la documentation ne corrige aucune divergence de contrat.

**Correspondance avec les dix documents sources.** Cette synthèse se lit seule. Les liens ci-dessous permettent de revenir à la formulation historique et de retrouver la responsabilité éditoriale prévue par le tome 9.

- [Tome 0 · Référence du protocole](./Tome0-DOCUMENTATION-CHUB.md) · strates, inventaires et contrats. Repris dans les chapitres 1 à 4 et 12 à 16.
- [Tome 1 · Interfaces et émetteurs](./Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) et [tome 2 · Données et formulaires](./Tome2-DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md) · parcours et gestes, chapitres 12, 14, 16 et 17.
- [Tome 3 · Canal et services du socle](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md) · fil directeur de la partie II et corrections U1 à U6. [Tome 4 · Propagation verticale](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) · huit parcours, chapitres 13 à 16.
- [Tome 5 · Moteur et sections](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) · trame de la partie I, des fonctions M1 à M10 au financement et à la clôture. [Tome 6 · Diagnostics](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md) · chapitres 18 et 19.
- [Tome 7 · Fabrique fonctionnelle](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md), [tome 8 · Applications et évolutions](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) et [tome 9 · Gouvernance](./Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md) · critères d’ouverture, arbitrages et entretien, chapitres 17 à 20.

**Le test le plus simple pour une nouvelle fonctionnalité.** Depuis l’écran, peut-on expliquer à la personne quel fait justifie son chiffre, qui a le droit de le changer, ce que son geste va modifier et où elle en verra la conséquence ? Depuis le code, peut-on suivre cette même histoire par une demande CHUB jusqu’à son propriétaire, puis jusqu’au fait en base ? Si l’une de ces réponses manque, le parcours reste à compléter.

[Revenir au schéma](#schema) · [Rejouer les 60 €](#experience) · [Consulter les demandes](#repertoire) · [Vérifier l’exigence de lecture intégrale](#lecture-integrale)
