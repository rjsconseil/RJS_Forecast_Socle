# Journal des changements

Les PR du socle, de la plus récente à la plus ancienne. La référence de l'architecture est
[la Bible du socle](docs/socle/README.md).

## Socle — Maintenance, MCO et Supervision ont chacune leur application — 1er janvier 2027

- **Trois familles, trois applications** : `/maintenance`, `/mco` et `/supervision` remplacent `/exploitation`. Chacune hérite du cadre de l'interface mère, ajoute son air de famille, puis sa personnalité : ses chiffres, ses gestes, son alerte.
- **Chaque famille ouvre sur ses enfants**, lus dans l'arbre, avec leur lignée et leur état du moment. L'adresse d'un enfant est son prénom (`/mco/incidents`). Les anciennes adresses mènent toujours au bon écran.
- **`controle:poupees` compare les écrans à l'arbre** : accueil, enfants, ordre des naissances, adresses.
- Limite : un seul module serveur, `exp`, sert encore les trois.
- Base : trois interfaces au lieu d'une, et une note de version de l'arbre. Lancer `npm run base:mettre-a-jour -- --jambe2`.

## Socle — L'équipe et les règles de Programme — 1er janvier 2027

- **Équipe** (`/programme/equipe`) : ouvrir une équipe, inviter par code, changer un rôle, retirer ou réinviter un membre. Les rôles et les droits sont ceux, déjà éprouvés, de Budget Famille.
- **Règles** (`/programme/regles`) : 37 règles d'argent, de cycles, de tickets et de contrôles, rangées en huit onglets, avec recherche. Elles s'écrivent dans la base de la jambe 2 et ne changent rien à la jambe 1.
- **Vocabulaire professionnel** dans Programme : Programme, Projet, Capital et Réserve remplacent Projet de vie, Projet de la vie, Patrimoine et Épargne ; les dépenses du quotidien deviennent des dépenses de fonctionnement. Le menu dit Finances, Projets financés et Cycles. Mon Projet de Vie garde ses mots.
- Fondation : une interface peut nommer un chiffre à sa façon (`nom.<clé>` dans son contenu de textes).
- Le menu du bas ne montre plus le détail des réglages du site dans Programme : un seul lien y mène.
- Base : aucun changement.

## Socle — Pilotage montre l'argent et ce qui presse — 1er janvier 2027

- **Cockpit** : le solde prévu et le patrimoine du cycle, calculés par le moteur commun ; l'argent des projets (enveloppe, réglé, engagé, reste, en attente d'accord) ; **« À traiter en priorité »** classe budgets dépassés, accords demandés, jalons en retard, risques critiques, tâches en retard, décisions et livrables à valider, et ouvre l'endroit où chacun se règle.
- **Projets & Vagues** : enveloppe, réglé, engagé et échéance de chaque projet, avec le total du programme. La fiche d'un projet montre sa période et ce que son budget a déjà payé.
- **Livrables & Risques** : chaque livrable dit son projet et sa validation ; chaque risque mène à son projet.
- **Aucun chiffre inventé** : un projet sans budget affiche « Sans budget », un espace sans cycle « Cycle à configurer ».
- Base : deux procédures, `PROC_PRG_budgets` et `PROC_PRG_attention`. Aucune table nouvelle. Lancer `npm run base:mettre-a-jour -- --jambe2`.
- **Mise à jour de la jambe 2 seule** : une ligne absente de l'inventaire des objets n'arrête plus la mise à jour quand l'objet existe. `--laisser <schéma.nom>` garde une fonction d'ailleurs telle quelle. Ces écarts sont dits, rien n'est écrit sur eux.

## Socle — Deux textes corrigés dans Ticketing et Connaissance — 1er janvier 2027

- La tuile « Tickets ouverts » de Ticketing affichait `{p1}` au lieu du nombre de tickets critiques.
- Le bloc « Moteurs » nomme le bon espace de la base : Ticketing, Knowledge.
- Aucun changement de la base.

## Socle — Ticketing et Connaissance ont leurs propres tables — 1er janvier 2027

- **Chaque sœur a son espace dans la base** : les tickets et leur historique dans `"Ticketing"` (`TCK_tickets`, `TCK_events`), la base de connaissance dans `"Knowledge"` (`KB_spaces`, `KB_articles`, `KB_revisions`). Ces tables étaient rangées chez Exploitation et chez Programme.
- **Rien n'est perdu** : la mise à jour reprend les lignes de l'ancien emplacement, comparées une à une. Une fiche d'application peut dire son schéma (`schemaPg`).
- Les écrans et les adresses ne changent pas.
- Base : deux schémas, cinq tables renommées, quatre fonctions renommées. Lancer `npm run base:mettre-a-jour -- --jambe2`.

## Socle — Le portail et la Forge entrent dans la famille — 1er janvier 2027

- **Le portail des outils montre la fratrie de Programme**, puis les trois unions et leurs enfants. Un bouton « Liens de parenté » ouvre la famille d'une application : tous ses proches, lus dans l'arbre de la base.
- **La Forge prend le cadre commun de ses sœurs** : teinte, note de synthèse, alerte sur les identifiants à synchroniser, accès au portail et à Connaissance.
- Aucun changement de la base.

## Socle — Connaissance a son application — 1er janvier 2027

- **Connaissance, petite sœur de Programme** : `/connaissance`, ses demandes `CHUB.CON.*`. `/programme/connaissance` et `/programme/kb` y mènent.
- **Des espaces, comme de petits sites** : chacun a sa page d'accueil, son sommaire et ses articles. Un article garde ses versions, se compare et se restaure.
- **Hors des cycles** : les articles et leurs versions ne se lisent qu'à la demande.
- Base : table des espaces et colonne `spaceId` sur les articles, note de version de l'arbre. Lancer `npm run base:mettre-a-jour -- --jambe2`.

## Socle — Ticketing a son application — 1er janvier 2027

- **Ticketing, petite sœur de Programme** : `/ticketing`, ses demandes `CHUB.TCK.*`, une file, un suivi des délais et l'écoute des événements. `/programme/tickets` y mène.
- **Un ticket est une tâche dès son ouverture** : elle est demandée à Programme (`tacheDemandee`, `ops-gouvernance`), jamais écrite à côté. Ouvrir, planifier, avancer et confier un ticket change la tâche dans la même écriture : les deux passent, ou aucun.
- **Une tâche ne sert qu'un ticket**, et seulement une tâche de la même équipe.
- Base : colonne `taskId` sur les tickets, note de version de l'arbre. Lancer `npm run base:mettre-a-jour -- --jambe2`.

## Socle — Chaque écran de la suite dit sa famille — 1er janvier 2027

- **Le cadre commun montre le lien de parenté** : sous le titre, le nom de famille et la place de l'application (« Petite sœur », « Enfant de Programme »). Le menu range les applications dans l'ordre de la famille.
- **Trois airs de famille** : colonne verte pour Maintenance, chapelet d'étapes framboise pour MCO, bandeau de mesures ambre pour Supervision.
- **Un seul arbre** : le site reçoit une copie de celui de la base (`npm run genealogie:suite`), et `controle:poupees` refuse une copie en retard.
- Aucun changement de la base.

## Socle — Une saisie ne tombe plus en erreur quand un calcul s'enregistre au même instant — 1er janvier 2027

- **Défaut corrigé** : une commande qui relisait ses chiffres pendant qu'un résultat du même profil se gardait en arrière-plan rendait « Erreur interne inattendue ». Elle se rejoue maintenant d'elle-même, et rien n'est écrit deux fois.
- **Réinstaller le moteur de Financement pendant que le site lit** ne s'arrête plus sur un blocage croisé de PostgreSQL : l'installation se refait, en entier, jusqu'à cinq fois.
- Aucun changement de la base.

## Socle — L’arbre de la suite devient un modèle de données — 1er janvier 2027

- **Une table par personne** : l’interface Programme, Programme, ses sœurs, les trois unions et leurs neuf enfants ont chacun leur table. Son nom porte le niveau, la parenté et le prénom (`GEN_2_frere_aine_programme`). Une ligne par relation, avec l’id de l’autre et le lien de parenté.
- **Une table de résultat** (`GEN_res_famille`) réunit toutes les relations. Le site ne lit qu’elle.
- **La note de version fait naître les applications** : elle ne dit que la mère, le père ou le conjoint. L’installation calcule le reste, des deux côtés à la fois. Ajouter une application à l’arbre, c’est une entrée ([notice](docs/socle/GENEALOGIE.md)).
- **Aucune contradiction possible** : la base refuse un lien sans retour ou un retour qui ne répond pas. `npm run base:verifier` compare les tables aux notes de version.
- **Lecture** : `CHUB.OPS.GENEALOGIE.LIRE` dit de qui chaque application hérite, sa fratrie et ses enfants. Aucun écran ne change encore : le cadre de famille vient ensuite.
- **Base à mettre à jour** : schéma `Genealogie`, côté jambe 2. La jambe 1 ne change pas.

## Socle — Un seul projet, une seule tâche — 1er janvier 2027

- **Programme et Mon Projet de Vie partagent leurs projets et leurs tâches** (`MP_core_projects`, `MP_tasks`). `PRG_projects` et `PRG_project_tasks` n'en gardent que ce qui est propre à Programme : vague, code, responsable, priorité de tâche, poids, jalon, dépendances. 15 colonnes en double sont parties.
- **Un projet ouvert dans Mon Projet de Vie se suit dans Programme** sans rien saisir ; il attend sa vague.
- **L'état d'un projet se déduit de ses tâches**, avec les mots du noyau. Les boutons « Passer en cours » et « Marquer terminé » partent. Priorités : élevée, moyenne, basse.
- **Retirer une tâche d'un projet ne l'efface plus**, et n'en fait plus une tâche annulée.
- **Un point unique pour demander une tâche** depuis un autre service : `ouvrirTacheDans`, `changerEtatTacheDans`, `planifierTacheDans` (`ops-gouvernance`).
- Contrat : les champs en double quittent les demandes de projets et de tâches de Programme (liste dans `api/scripts/contrat-additif.mjs`).
- Base : lancer `npm run base:mettre-a-jour -- --jambe2`.

## Socle — Mettre à jour la jambe 2 seule — 1er janvier 2027

- **`npm run base:mettre-a-jour -- --jambe2`** : quand seule la jambe 2 a changé, ses schémas sont réinstallés et rechargés sur place. Le reste de la base n'est ni copié ni réécrit, 2IAM et son journal compris.
- **Refus avant d'écrire** si autre chose a changé (structure ou catalogues) : il faut alors la mise à jour complète. `--sans-bascule` fait l'essai à blanc.
- **Un échec rend la base d'avant.** Les schémas remplacés sont gardés jusqu'à la mise à jour suivante.
- Aucun changement des tables.

## Socle — La connaissance ne ralentit plus les cycles — 1er janvier 2027

- **Articles lus à la demande** : ouvrir un profil ou clôturer un cycle ne charge plus les articles de la base de connaissance ni leurs anciennes versions. Avec 3 000 articles, ouvrir un profil passe de 358 à 117 ms, et clôturer un cycle de 457 à 259 ms : autant que sans article.
- **Pour toute autre nature au volume sans limite** : `onDemand: true` dans sa déclaration ([manuel technique](docs/socle/MANUEL-TECHNIQUE-MOTEUR.md), 3.4). Lire de telles données là où elles ne sont pas chargées est refusé, au lieu de rendre une liste vide.
- **Corrigé** : après un redémarrage, l'historique des échanges d'état des outils se relisait vide (ni identifiant, ni outil, ni date). Les données étaient bien en base.
- Aucun écran ne change, aucune table non plus. La fiche de Programme entre dans la version de la base : lancer `npm run base:mettre-a-jour`.

## Socle — Mon Projet de Vie dans Programme — 1er janvier 2027

- **Trois familles de plus dans Programme**, après Opérations : Quotidien, Mes projets et Cycles. Ce sont les écrans de Mon Projet de Vie, avec toutes leurs fonctions, sur les données de la jambe 2. La jambe 1 ne change pas.
- **Un bloc à part** (`web/src/app/programme/gestion/`), provisoire : Programme en reprendra les fonctions, puis le bloc s'enlèvera d'un coup. `npm run controle:poupees` refuse qu'un écran de Programme s'appuie dessus.
- **Le cadre commun** : une famille peut avoir sa teinte et ranger un outil sous un autre ; un outil ouvert peut compléter « Nouveau », « Aller vers » et la barre de titre.
- **Ouverture du site allégée de 95 ko** : la table des demandes ne répète plus ses valeurs courantes, et la fiche de Programme ne charge plus d'avance ce que seuls ses écrans emploient.
- **Textes de chaque interface** : une fiche qu'une fonction complète est maintenant reconnue ; sinon ses textes partaient avec toutes les interfaces.
- **À suivre** : le menu Réglages modifie encore ceux de la jambe 1, et l'invitation des membres de l'équipe n'a pas encore sa page.
- Aucun changement de la base.

## Socle — La jambe 2 reçoit BPM, à plusieurs — 1er janvier 2027

- **Tous les services** : Budget, Patrimoine et Financement tournent maintenant en jambe 2, avec Mon Projet de Vie et l'équipe de Budget Famille. Leur code est celui de la jambe 1, leurs tables et leurs données sont propres à la jambe 2.
- **Une copie du moteur de Financement** (`Financement_Program`) : un projet de Programme reçoit une vraie enveloppe. Ce moteur ne lit rien de la jambe 1.
- **À plusieurs dès le départ** : un pilote invite ses collègues avec un code, comme dans Budget Famille. Tous travaillent sur les mêmes projets, budgets, tickets et livrables. Un pilote décide, un contributeur tient le quotidien, un observateur lit.
- Sans équipe, rien ne change : un compte travaille seul dans son espace. La Forge et 2IAM restent personnels.
- **Base à mettre à jour** (`npm run base:mettre-a-jour`) : 68 tables de plus dans `Program`, et le schéma `Financement_Program`. La jambe 1 ne change pas.
- **Restaurer une sauvegarde** : dans une base vide, la restauration passe maintenant en trois étapes. En une seule, la base agrandie dépassait les limites d'un PostgreSQL réglé d'origine.
- Les pages de Mon Projet de Vie arrivent dans Programme à la prochaine livraison.

## Socle — Forecast_Jambe_2 sur l'accueil — 1er janvier 2027

- **Accueil** : une carte « Forecast_Jambe_2 » (`/forecast-jambe-2`) ouvre l'application choisie pour la Jambe 2. Les liens directs vers Programme, Exploitation et la Forge y sont rangés.
- **Même mécanisme que la Jambe 1** : `/admin/interfaces-jambe-2` choisit l'application et le verrou. Tout est tenu dans la base de la Jambe 2, sans effet sur la Jambe 1.
- **La Jambe 2 ne propose que ses applications** : elle listait aussi celles de la Jambe 1, et revenir à la valeur livrée y désignait Mon projet de vie. Sa valeur livrée est maintenant Programme.
- **Verrou** : une application de la Jambe 2 suit le verrou de la Jambe 2, et non plus celui de la Jambe 1.
- Aucun changement de la base.

## Socle — Les interfaces d'exploitation en poupées russes — 1er janvier 2027

- **Six poupées** : plateforme, suite, application, famille, outil, bloc. Chacune ne connaît que celle qui la contient. Programme, Exploitation et la Forge suivent toutes les trois ce modèle ([notice](docs/socle/POUPEES-RUSSES.md)).
- **Une fiche par application** (`<app>.application.ts`) : menu, familles, onglets, titres, adresses, recherche et signalement en sont tirés. Ajouter un écran, c'est ajouter un outil à la fiche.
- **Un cadre et des blocs communs** remplacent les versions propres à chaque écran. Les 20 outils gardent leurs adresses, leurs gestes et leurs numéros 2IAM.
- **À l'écran** : les onglets ne montrent que la famille ouverte ; ⌘K cherche dans toute l'exploitation ; « Signaler » est partout et porte le code de l'outil ; les états se lisent en français ; un chiffre jamais mesuré s'écrit « — ».
- **Contrôle** : `npm run controle:poupees -- --verifier`, à chaque PR. `npm run app:creer -- --suite <famille>` prépare une application conforme.
- Fichiers scellés modifiés à dessein : le plan du site et la navigation acceptent un pictogramme par page (`icon`). Aucun changement de la base.

## Socle — Manuels corrigés sur 2IAM, la Forge et l'installation — 1er janvier 2027

- **2IAM (`RJSF-MR-03`)** : l'exemple qui crée un objectif était refusé par le serveur ; il est remplacé par un exemple essayé. Le manuel dit où lire le résultat, à quoi sert chaque clé, et comment charger les numéros après une installation neuve.
- **Forge (`RJSF-MA-01`, `RJSF-MD-01`)** : elle écrit dans le dossier du site, un fichier après l'autre, et prépare une application sans la terminer. Ces limites et la décision à prendre sont dans `RJSF-ST-01`.
- **Installation (`RJSF-ME-01`, `RJSF-MD-01`, guide d'exploitation, déploiement)** : `npm run base:installer` installe déjà les cinq schémas ; lancer ensuite `base:installer:jambe2` échouait.
- Aucun changement du site ni de la base.

## Socle — L'historique réuni dans `docs/archives` — 1er janvier 2027

- `docs/` ne montre plus que la documentation officielle, les textes techniques liés au code et un seul dossier d'historique : les dossiers de départ, les relevés des livraisons et les notes des versions 1.0 à 1.3 rejoignent [`docs/archives/`](docs/archives/). Rien n'est supprimé, les liens suivent.
- La publication d'une version lit aussi ses notes dans `docs/archives/versions/`.
- La photo du contrat et trois tests ne dépendent plus du jour où ils tournent : ils échouaient depuis le 1er janvier, sans défaut du site.

## Socle — Documentation officielle V3 et plateforme 3.0.0 — 31 décembre 2026

- **Un seul corpus** : onze documents rangés en sept thèmes, plus deux classeurs (`00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx` pour s'y repérer, `RJSF-RP-01` pour la liste des objets). Ils remplacent 75 PDF et 11 classeurs répartis dans trois dossiers, dont beaucoup se répétaient ou décrivaient un état dépassé.
- **Relu contre le code** : chaque document a été réécrit ou corrigé à partir du code et d'une base neuve. Nouveaux : architecture multi-CHUB (`RJSF-DA-02`), moteur 2IAM (`RJSF-MR-03`), CHUB (`RJSF-MR-04`), applications (`RJSF-MA-01`), installation (`RJSF-ME-01`), exploitation (`RJSF-ME-02`), méthode, limites et trajectoire (`RJSF-ST-01`).
- **Les écrans suivent** : les neuf outils de la jambe 2 mènent à leur chapitre V3 ; un ancien chemin déjà enregistré en base ouvre le document qui le remplace (`99_Sources/correspondance-v3.json`).
- **Réglages sans effet signalés** : le simulateur du CHUB prévient que `jambe2NbInstances` et `cellules` ne font rien pour l'instant.
- **Contrôle élargi** : `npm run docs:officielle:verifier` suit les onze documents et refuse un renvoi vers un document inexistant, un lien mort du dépôt ou un fichier hors liste.
- La plateforme annonce la version **3.0.0** ([ce qu'elle contient, et ses limites](docs/VERSION-3.0.md)). La version de la base ne change pas : rien à réinstaller.
- Retirés : les anciens générateurs de documents et de classeurs, que plus rien n'utilise.

## Socle — Défauts relevés par la lecture complète, partie 3 — 31 décembre 2026

- **Listes déroulantes** : 44 listes montraient parfois un choix et en enregistraient un autre ; chacune marque désormais le choix retenu (contrôle `api/test/ecrans-listes-deroulantes.test.mjs`).
- **Hors ligne** : une saisie gardée ne repart que sous son profil et vers son CHUB (`x-rjs-chub` sur chaque demande) ; une session expirée ou un serveur saturé ne la fait plus perdre.
- **Plusieurs CHUB** : une session dont le CHUB signataire ne connaît pas le compte est refusée en Jambe 2 ; le journal 2IAM d'un autre CHUB est réservé à l'administration.
- **Moteur du site** : les vieux reçus de demandes sont effacés par la base seule ; une série de dates ancienne est lue en entier.
- **Services** : une coupure de PostgreSQL n'arrête plus la Jambe 2, 2IAM ni Financement.
- **Écrans** : Mon projet de vie, Budget Famille, Financement, Réglages, Exploitation, Programme et Forge (réponses tardives ignorées, conflits signalés, commandes réelles et clôtures confirmées, sondes réelles seulement, lecture des articles sans blocage).
- **Clôture d'un cycle** : les chiffres des projets de la vie (enveloppes, parts, réglé, reste à répartir) sont de nouveau figés dans la clôture.
- **Annuaire des comptes** : le refus d'une réplique n'est plus masqué par la panne d'une autre.
- La version de la base ne change pas.

## Socle — Finalisation Multi-CHUB étanche, 2IAM multi-CHUB, sécurité P0/P1/P2, docs et certification 3,25 M — 31 décembre 2026

- **Multi-CHUB étanche (Lot 1A)** : secret de session configurable par CHUB (`sessionSecretEnv` + rotation `*_PREVIOUS`) et dérivation HKDF-SHA256 par défaut (`rjs-chub-session-v1:<chubId>`, CHUB `principal` inchangé). `start.mjs` n'injecte plus le secret maître dans les CHUB secondaires ; Jambe 2, annuaire signé (`strict: true`), Financement et 2IAM valident chaque jeton contre la clé exacte du CHUB porté par `x-rjs-chub`.
- **2IAM nativement multi-CHUB (Lot 1B)** : réglage agnostique `protocole.cible_hote` dans `2m_moteur/`, routage amont `/api/c/<chubId>/chub/demande`, isolation `scope_id` par CHUB (`<chubId>::<idProjet>`), surcharges de manuels `api/data/2iam/chubs/<chubId>/` + filtrage par lot applicatif, nouvelle demande `CHUB.2IAM.CHUBS.LISTER` (`GET /api/ops/2iam/chubs`), parité Jambe 2 et mise à jour de [MULTI-CHUB.md](docs/socle/MULTI-CHUB.md).
- **Cloisonnement navigateur par CHUB (Lot 1C)** : cookie compagnon `rjs_chub_ui` (non-HttpOnly, filtré en amont) + capture autoritaire de `x-rjs-chub` dans `ChubClient` (`ChubContextService`) ; brouillons (`TamponBrouillons`), file hors-ligne IndexedDB (`ChubFileHorsLigneService`) et 5 clés d'état utilisateur isolés par CHUB (`principal` rétro-compatible).
- **Sécurité & durcissement — lecture complète, partie 2 (Lot 2A)** :
  - *P0 sécurité* : fermeture du contournement RBAC `agent_ia` sur `modifierKb` (KB publiée), anti-SSRF strict sur `executerSondes` et `notifications-dispatch` (`redirect: 'error'`, `[::1]`, plages metadata/IPv4-mapped), correction du crash live `ntfy` Node 26 sur caractères français (RFC 2047 UTF-8), anti-injection shell distante dans `scripts/livraison/deployer.mjs` (`quoteSh` + validateurs), anti-symlink `.tgz` et protection `F_`/`2M_` dans `scripts/installer-application.mjs`.
  - *Moteurs, intégrité & exploitation* : suppression définitive du reliquat SQL `FUNC_FN_trig_recompile_moteur()`, validation croisée des séparateurs profil + convergence `restaurerProfil`, `SAVEPOINT sp_pgss` dans `pgHealthStats`, `Object.hasOwn` dans `parseFormula` et `exportCsv`, neutralisation CSV étendue (tableaux, `\r`, `ops-gouvernance`), `−0 €`/pourcentage calendrier, `timingSafeEqual` sur `/metrics`, `limit` borné `[1..5000]`, `IMPORT_MAX_LIGNES` + `isSafeInteger` sur import bancaire direct, `decodeURIComponent`/`checkRow` 400 + `readResults` en transaction `REPEATABLE READ` unique + pré-validation `ENTREES.ALIMENTER`, `corpus-sync` sur `manuels`, pièces jointes post-commit, garde-fous ordonnanceur `ops-mco`, HTTP 413 sans `ECONNRESET`, `statsCache` post-commit borné (128), timeouts et fermeture propre des agents `keepAlive`.
- **Documentation & PDF (Lot 2B + validation officielle)** : élimination des derniers anciens noms du Moteur du site dans l'étude 2IAM, `Documentation_Outils` et `Documentation_Exploitation` ; correction `MP_projects` → `MP_core_projects` (`DA-01`, `DE-01`) ; garde-fous `existsSync` sur les 9 polices `.woff2` étendus aux 3 fabriques restantes + alignement géométrie `> 629 px` ; **passage en version officielle validée de `RJSF-MR-01` v1.2 et `RJSF-MR-02` v1.2** (propagation `v1.2` dans `DA-00/01/02`, `DE-01/02/03`, `MD-01` et la cartographie officielle) ; synchronisation intégrale des 17 miroirs `03_Operationnel/` et **suppression définitive des 5 dossiers/PDF doublons obsolètes** `docs/Documentation_Exploitation/{sources/rjsf-*,RJSF-*.pdf}` ; tous les PDF et cartographies XLSX reconstruits avec 0 défaut.
- **Performance & certification 3,25 M profils / 34,7 Go (Lot 3)** : coalescing `inFlight` sur `creerVerificateurDeCompte`, `SOCLE_PG_POOL_FINANCEMENT` configurable, `poolSante` dédié Financement, matérialisation des CTE dans `F_EXT_2_flows.sql` (scans `F_setting_values` ÷ 2 016×, Financement P50 `2 104,9 ms` → `9,1 ms`). Certification finale : `155 646 / 155 646` (100 %), `968,55 req/s`, P50 `38,0 ms`, `5/5` checkers `0` échec, `0` deadlock, `0` seq scan sur `2IAM.2M_journal`, intégrité 3 moteurs `0/0/0`.
- Essais : `multi-chub`, `2iam-multi-chub`, `lot2a-moteur-durcissement`, `lot2a-secu-ops-scripts`, `lot2b-post1a`, `lot2b-post1b`, `moteur-renommage-sur-place`, `financement-autonome-3a`, `chub-context.service.spec.ts`.

## Socle — Lecture complète, première partie : mise à niveau d'une base, réglages et formats — 31 décembre 2026

- **Mise à niveau sur place** : `base:renommer-moteur` remet aussi à niveau un moteur de Financement installé dans une autre version, dans la même transaction, données gardées. L'écart faisait annuler toute l'opération.
- **Santé du moteur de Financement** : elle compare la version installée à celle du code. Elle répondait « ok » alors que toutes ses opérations étaient refusées.
- **Réglages** : le point ne peut plus servir à la fois aux décimales et aux milliers, dans aucun ordre ; une restauration ou un import passe d'un jeu de séparateurs à l'autre. L'historique des textes ne garde que les textes réécrits (il recopiait tout le dictionnaire à chaque changement).
- **Montants** : un montant arrondi à zéro ne s'écrit plus « -0 € », sur le serveur comme à l'écran.
- **Calendrier** : une condition sur une nature d'objet inconnue est refusée à l'enregistrement, au lieu de faire échouer la lecture.
- **Export CSV** : tout texte qui ressemble à une formule de tableur est neutralisé ; un retour à la ligne reste dans sa cellule.
- **Commentaires** : les chemins de fichiers qui n'existaient plus depuis le rangement du code sont corrigés.
- Essais : `inspecteur-csv`, `formats`, `textes`, `calendar`, `moteur-renommage-sur-place`, `financement-autonome-3a`.

## Socle — Revue de la plateforme : droits, exploitation, exactitude et documentation — 31 décembre 2026

- **Droits** : le moteur du site applique désormais `adminOnly` à toute route qui le déclare, y compris sur la Jambe 2 seule. Dans la Forge, écrire du code, des identifiants ou la topologie est réservé à l'administrateur, et aucune demande ne choisit l'emplacement des fichiers. Les commandes d'exploitation réelles exigent l'administrateur.
- **Moteurs autonomes** : ils vérifient que le compte et la session existent encore, contrôlent l'origine des appels comme les CHUB, et réservent à l'administrateur un réglage ou une formule qui vaut pour tous. Leurs réponses d'erreur ne montrent plus de détail technique.
- **Commandes longues** : sauvegarde, préparation et travail de nuit ne sont plus coupés à 20 s ni à 5 min. L'écran répond « toujours en cours » après 20 s et le résultat final est enregistré. La « dernière nuit » affichée est bien la plus récente (c'était la plus ancienne).
- **Travail de nuit borné** : 60 min de contrôles et 60 min de préparation au plus, profils récents d'abord (`SOCLE_NUIT_CONTROLES_MINUTES`, `SOCLE_NUIT_PREPARATION_MINUTES`). La recopie d'une base lit chaque table une seule fois.
- **Couper les sauvegardes** : `SOCLE_SAUVEGARDES=non` dans `api/data/site.env` arrête toutes les sauvegardes (nuit, mises à jour, déploiement, Exploitation). État du site le dit au lieu d'annoncer un retard.
- **Surveillance** : les cinq schémas sont mesurés, `2IAM` compris ; rien n'est affiché « OK » sans mesure.
- **Exactitude** : deux créations identiques arrivant en même temps pouvaient répondre « introuvable » à la seconde ; créer une enveloppe par `/api/financement` répondait une erreur après avoir écrit ; un code de secours de la double authentification pouvait servir deux fois en même temps ; les codes numérotés (tickets, incidents, tâches, risques, articles) pouvaient se répéter ; un ticket rouvert gardait sa date de résolution.
- **Documentation** alignée sur le code : architecture (cinq schémas mesurés), README, variables de déploiement, guides d'exploitation, fiches EP et OUT.
- Essais : `api/test/revue-droits-et-commandes.test.mjs`.

## Socle — Le moteur du site en anglais, rangé dans `m_moteur/` — 30 décembre 2026

- **Un seul dossier** : `api/src/moteur/`, `shared/moteur/` et `base-de-donnees/moteur/` deviennent `m_moteur/api/`, `m_moteur/shared/` et `m_moteur/base-de-donnees/`, comme `f_moteur/`.
- **Noms en anglais** : tout nom préfixé `M_` ou `m_` (tables, fonctions, procédures, branchements, fichiers, fonctions JavaScript). Correspondance complète : [MOTEUR-NOMS-ANGLAIS.md](docs/socle/MOTEUR-NOMS-ANGLAIS.md). Les tables `REG_*` et `SY_creation_requests` gardent leur nom.
- **Mise à niveau** : `npm run base:renommer-moteur`, site arrêté, renomme sur place sans recopier les données (sauvegarde avant, ou `--sans-sauvegarde` pour ne garder que l'ancienne structure, tout ou rien, comparaison avec une base neuve ; 31 s pour 1,5 million de profils d'essai). `npm run base:mettre-a-jour` reprend aussi une base aux anciens noms, dans tous ses schémas ; `npm run base:verifier` lit encore une base pas encore mise à niveau. Essais : `api/test/moteur-noms-anglais.test.mjs`, `api/test/moteur-renommage-sur-place.test.mjs`.
- **Aucun calcul, aucune donnée, aucune réponse du site ne change.**

## Socle — Plusieurs CHUB, et une jambe 2 qui ne dépend d'aucun — 30 décembre 2026

- **Autant de CHUB qu'on veut** : une liste `chubs` dans la topologie. Chacun a son lot d'applications, ses services, son moteur du site et sa propre copie du moteur de Financement, dans son schéma ou sa base. Sans autre CHUB déclaré, rien ne change.
- **Une seule adresse** : la façade mène au CHUB demandé (`/api/c/<id>/…`, en-tête ou porte ouverte). Une session par CHUB, jamais mélangées.
- **Jambe 2 indépendante** : elle ne lit plus les tables de la Jambe 1. Elle interroge un annuaire signé, commun à tous les CHUB, et continue quand l'un d'eux, ou tous, s'arrêtent.
- **Commandes** : `npm run base:installer:chub` ; `base:mettre-a-jour` emporte tous les CHUB de la base ; `npm start` lance chaque CHUB et ses répliques, et relance seul celui qui tombe.
- **Corrigé** : `npm start` ne lançait pas les répliques de la Jambe 1 que l'aiguilleur sollicitait ; enregistrer la topologie depuis la Forge éteignait les moteurs autonomes 2IAM et Financement.
- Guide : [docs/socle/MULTI-CHUB.md](docs/socle/MULTI-CHUB.md). Essais : `api/test/multi-chub.test.mjs`.

## Socle — Montée en charge, premier cycle à 1,5 million de profils : performance des trois moteurs — 30 décembre 2026

- **Lire un profil** : ses lignes, son journal et ses instantanés se lisent avec des requêtes préparées une fois par connexion ; `M_objet_meta` est lue une fois au lieu d'être jointe à chaque table. Les contrôles de révision ont leur propre petit groupe de connexions (`SOCLE_PG_FAST_POOL`).
- **Versions par profil** : une table de détail (`M_details`) ne périme plus les résultats gardés de tous les profils, seulement ceux du profil propriétaire (`M_FUNC_trig_version_parent_*`).
- **Résultats gardés, au choix** : `CALL "M_PROC_regler_materialisation"(procédure, actif, raison, purger)` fait calculer une procédure à la volée, sans rien garder (`M_materialisation_exclusions`).
- **Répliques de la Jambe 1** : l'aiguilleur garde chaque profil sur la même réplique (`SOCLE_J1_REPLICAS_URLS`) et `/healthz` les compte toutes.
- **Moteur 2IAM** : les 13 demandes passent par le service autonome ; surface d'exécution et statistiques du journal gardées en mémoire.
- **Deux défauts corrigés à la relecture** : les premiers accès simultanés d'un même profil à la Jambe 2 étaient refusés (19 sur 20) ; un élément archivé dans 2IAM restait exécutable jusqu'à dix secondes. Essais : `api/test/stress-cycle1-consolidation.test.mjs`.

## Socle — Autonomie complète du Moteur du site `M_` (rechargement découplé, installation déclarative, désinstallateur 2 temps et trigger `M_transitions`) — 26 décembre 2026

- **Découplage intégral de `m_recharger.mjs` (`110/111` fichiers moteur 100 % autonomes)** :
  - Extraction des primitives PostgreSQL dans `base-de-donnees/moteur/m_introspection.mjs` ; `base-de-donnees/moteur/m_recharger.mjs` (`m_rechargerDepuis`, `m_collecterAutorisationsMigrations`) n'importe plus aucun fichier produit (verrouillé par la règle 4 de `scripts/controle-moteur.mjs`).
  - Ajout de la façade produit `base-de-donnees/installation/recharger.mjs` injectant `DETAILS` et `MIGRATIONS` pour les scripts et migrations du site Forecast.
- **Options déclaratives complètes dans `m_installerAutonome`** (`base-de-donnees/moteur/m_autonome.mjs`) :
  - Prise en charge native de `etats`, `transitions`, `diagnostics`, `listes`, `reglages` (fusionné avec les paramètres simples déclarés sur `modules`), `interfaces`, `applications` (auto-dérivées des modules signés), `groupesApplications`, `recharger` (couplé à `m_rechargerDepuis` + `ANALYZE`), `restaurerCode` et `verifierTransitionsSql`.
- **Désinstallateur symétrique à `f_uninstall` et trigger SQL optionnel sur `M_transitions`** :
  - Nouveau `base-de-donnees/moteur/m_desinstaller.mjs` (`m_desinstallerAutonome` / `m_desinstaller`, exporté par `m_manifeste_moteur.mjs`) : retrait en 2 temps (`data: false` préserve 100 % des données pour restauration par `restaurerCode: true` ; `data: true` supprime aussi les données et le schéma s'il est vide et ≠ `public`), verrou consultatif exclusif et protection anti-`CASCADE` (`SQLSTATE 2BP01`).
  - Ajout dans `base-de-donnees/moteur/m_noyau.sql` du trigger optionnel `M_FUNC_trig_transition_etat` et des procédures `M_PROC_attacher_triggers_transitions` / `M_PROC_detacher_triggers_transitions` (`SQLSTATE 23514` sur passage interdit par `M_transitions`).
- **Tests & Documentation** : nouvelle suite `api/test/moteur-autonome-complet.test.mjs` (incluant extraction boîte noire hors dépôt dans `/tmp`), mise à jour de `docs/socle/Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md` (v2.5, note autonomie `M_` portée à `9,8 / 10`) et `docs/socle/CHIFFRES-DE-LA-BIBLE.md`.

## Socle — Bancs d'épreuve autonomes hors dépôt des moteurs `F_` et `M_` (`Lots 3 et 4`) — 26 décembre 2026

- **Lot 3 · Banc d'épreuve autonome du Moteur de Financement (`F_`) sur base PostgreSQL 17.12 vierge hors dépôt** :
  - Extraction boîte noire du seul dossier `f_moteur/` (`65` fichiers, dépendance unique `pg`, `f_controlSources` à `0` anomalie), installation en `62,6 ms` (`124` objets dans `F_objects`, `0` anomalie `F_VIEW_integrity`) et exécution de **10 / 10 batteries PASS (`846,5 ms`)** sur 3 montages : moteur seul sans N2 (24 leviers dont 23 routés, `POST /feed`, étalement, investissement, 7 réglages, recompilation à chaud, cache 2-RTT `−38 %`, `STALE_VERSION`, charge `500` enveloppes / `1 000` mouvements en `380,7 ms`), branchement sur hôte étranger + mini-relais N2 (`F_EXT_sql`, `F_EXT_T_vocabulary`, capteurs sur table hôte), et moteur général `F1`–`F5` seul + organe tiers `F11` + protection anti-`CASCADE` (`SQLSTATE 2BP01`) + retrait `f_uninstall` en 2 temps sans résidu.
  - Comparaison croisée chiffrée : `14 / 14` indicateurs clés concordants au centime près. Mise à jour de `docs/socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md` (chapitre 7 avant les Annexes, correction des 5 dérives `RJSF-MR-02 §25`, notation **9,4 / 10**).
- **Lot 4 · Banc d'épreuve autonome du Moteur du site (`M_` + `m_shell`) sur base PostgreSQL 17.12 vierge hors dépôt** :
  - Extraction boîte noire des 3 dossiers moteur (`109` fichiers, `107/109` 100 % autonomes, dépendance unique `pg`, repli `M_CATALOGUE_SECTIONS_AUTONOME`) et exécution de **11 / 11 batteries PASS (`693,36 ms`)** sur 3 montages : **Montage A** (Moteur Général `M1`–`M5` en `51,1 ms`, `181` objets, `0` table Forecast, `m_shell` complet, isolation `P1`–`P6`, 6 tables `REG_*`/`SY_*`, `M_interfaces`, appels signés `M_app_*` `N3 → N2` et groupes `N3 → N3`, recompilation `@formule` à chaud, cache 2-RTT `−42 %`, dual-mode `m_http` ouvert ↔ fermé par `m_chub_bus`), **Montage B** (Moteur Complet `M1`–`M10` en `60,3 ms`, `244` objets, **6/6 organes SQL** et **12/12 pistons `M_EXT_0/1/2_*`**, garde DAG, cycles/clôtures/instantanés Live-or-Frozen, enveloppes, taxonomie, plafonds, valorisation d'actifs et `M10`), et **Montage C** (charge `600` mouvements / `10` workers en `209,95 ms`, `p95` écriture `6,21 ms` / lecture `2,69 ms`, LRU serré à `12` avec `80` évictions sans perte et concurrence `STALE_VERSION`).
  - Mise à jour de `docs/socle/Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md` (chapitre 8 avant les Annexes, notation **9,5 / 10**).

## Socle — Consolidation de CHUB et absorption du reliquat `bpm` dans l'architecture souveraine — 26 décembre 2026

- **Back-office N3 `mon-projet-de-vie` auto-inscrit à parité totale avec `famille` et `financer`** :
  - Renommage du module N3 `api/src/modules/bpm/` → `api/src/modules/mon-projet-de-vie/` (`id: 'mon-projet-de-vie'`, routes internes `/api/mon-projet-de-vie/*`, signature `'sig:app:mon-projet-de-vie'`, fiche `shared/applications/mon-projet-de-vie.json`).
  - Extraction des 89 demandes CHUB dans `api/src/modules/mon-projet-de-vie/demandes.mjs` : `api/src/produit/chub-catalogue.mjs` ne code plus en dur une seule demande N3 et perd `−95` lignes. Suppression des expositions historiques mortes (`mpv+astra`, `astra`, `bo-bpm`) au profit de `mon-projet-de-vie` et `mon-projet-de-vie-bo`.
  - Migration SQL idempotente et non destructive `base-de-donnees/installation/migrations/consolidation-chub-mpv.mjs` transférant `M_app_signatures`, `M_app_module_params`, `M_app_group_members` et `REG_settings_journal` (`app:bpm/*` → `app:mon-projet-de-vie/*`) tout en conservant `CL_bpm_compositions` et les clés historiques `bpm.*` sans perte de données.
- **Consolidation CHUB / Zone Tampon et dissolution de `platform/connexion/` + `mon-projet-de-vie/bpm/`** :
  - Promotion des primitives transverses neutres dans `web/src/app/platform/tampon/` (`tampon-contexte.ts` : `TamponContextePage`, `TamponRafraichissement`, `etatRequeteUrl`, `creerChargeurTampon` ; `tampon-brouillons.ts` : `TamponBrouillons` avec relecture transparente des brouillons `bpm-form:`).
  - Suppression intégrale de `web/src/app/platform/connexion/` et `web/src/app/platform/page-context.ts` ; création de la Zone Tampon souveraine `web/src/app/mon-projet-de-vie/tampon/` (`MpvAcces` + `modeles/`) symétrique à `famille/tampon/`.
  - Dissolution de l'ancien sous-dossier `web/src/app/mon-projet-de-vie/bpm/` : remontée directe des dossiers sous `mon-projet-de-vie/` (`vues/`, `vie/`, `projets/`, `objectifs/`, `ui/`, `contrats/`, `ref-styles/`, `testing/`, `mpv-ecrans.ts`) et retrait de `builtOn: 'bpm'` / `origine` dans `MPV_APPLICATION`.
- **Garde-fous, contrats et Bible alignés** : `shared/moteur/m_flux.mjs` (`MpvAcces`, `TamponRafraichissement`, `creerChargeurTampon`, `TamponBrouillons`, `mon-projet-de-vie/tampon`), `frontiere-presentation.test.mjs`, `application-isolation.test.mjs`, contrat du socle (`182` exports site, `306` routes API, `303` demandes CHUB intactes), textes, fixtures et Bible (`58` chiffres, `0` anomalie).

## Socle — Parité Frontière #1 (`famille/` + `financement/` + `creerEcriture` MPV) et options conditionnelles A, C et E dans Budget Famille — 25 décembre 2026

- **Parité hermétique de la Frontière #1 sur les 3 interfaces actives (`mon-projet-de-vie`, `famille`, `financement`)** :
  - Extraction de `web/src/app/financement/financer.relais.ts` (Zone Tampon traduisant les erreurs via `traduireErreurTampon`) ; `FinancerPage` n'importe plus `FinancerAcces` au runtime.
  - Renforcement de `shared/moteur/m_flux.mjs` (`ChubClient`, `FamilleAcces`, `FinancerAcces` interdits en Présentation pure) et extension de l'audit AST `api/test/frontiere-presentation.test.mjs` sur 100 % des `@Component` de `mon-projet-de-vie/`, `famille/`, `financement/` et `calendar/` ainsi que toute la Zone Tampon (`famille/tampon/`, `financement/financer.relais.ts`).
  - Migration des 3 derniers contrôleurs MPV à gestion d'écriture manuelle (`mpv-postes.controller.ts`, `mpv-cycle-reglages.controller.ts`, `mpv-objectifs-dates.controller.ts`) sur `creerEcriture` / `creerEcritureParLigne` et retrait des 2 avertissements ESLint résiduels (`npm --prefix web run lint` : `0` erreur, `0` avertissement).
- **Exposition conditionnelle des options A, C et E dans Budget Famille (strictement invisibles par défaut)** :
  - **A · Actifs patrimoniaux (`patrimoine.actifsActifs = false` par défaut)** : procédure SQL `FUNC_PT_partage_detail` (`partageDetail`), extension de `patrimoine/partage.mjs` + `budget/partage/mouvements.mjs` (3 modes : épargne seule, budget seul, mixte), 4 nouvelles demandes additives `CHUB.FAMILLE.ACTIFS.{CREER,MODIFIER,REEVALUER,CEDER}` et panneau conditionnel `FamilleEpargneActifs` sur `/famille/patrimoine`.
  - **C · Étalement multi-cycles d'enveloppe (`financement.etalementActif = false` par défaut)** : support `spread` / `etaler` dans le relais N2 `financement/partage.mjs`, exposition des 6 colonnes d'étalement dans `FUNC_FB_projets`, saisie et carte conditionnelles sur `/famille/projets/:id`.
  - **E · Multi-cadences de cycle (`cycle.cadencesAutorisees = 'monthly'` par défaut)** : prise en charge native de `frequence` dans `FUNC_MB_partage_cadre`, `19-budget-partage.sql` et `20-famille.sql`, réglage de la cadence du foyer dans `budget/partage/participants.mjs` (figée dès la première clôture) et affichage conditionnel sur `/famille/reglages`.
- Tests d'intégration dédiés (`api/test/famille-options-ace.test.mjs`) et tests Angular (`web/src/app/famille/famille-options-ace.spec.ts`), textes RJSF (`+51` clés `libelle.famille.*`), contrat additif (`303` demandes CHUB) et fixtures régénérés. Mise à jour mineure de la base (`FUNC_PT_partage_detail`, `FUNC_MB_partage_cadre`, `FUNC_FB_projets`).

## Socle — Suppression définitive de l'archive `bpm/` + `astra/` (`bpm-astra`) et bascule de `Mon projet de vie` en interface standard — 25 décembre 2026

- **Suppression intégrale de l'archive `bpm-astra` (`−227` fichiers, `−36 772` lignes dans `web/src/app/bpm/` et `web/src/app/astra/`)** : `Mon projet de vie` (`id = 2`) devient l'interface standard de RJS Forecast (`role: 'standard'`, `CHUB_STANDARD_INTERFACE_ID = 2`, identifiants `2 = mon-projet-de-vie`, `3 = famille`, `4 = financement` inchangés en base `M_interfaces`). Les écrans de démarrage `/creer` et `/creer/projet-de-vie` sont rattachés à `MPV_APPLICATION`.
- **Purge complète des résidus** : `−716` clés textes standard devenues orphelines (`−103` ambiguïtés), `−73` classes CSS mortes (`−742` lignes SCSS, `styles:audit` à `0` classe morte), retrait des exclusions `--coverage-exclude` de `web/package.json` (`940/940` tests Angular, `84,87 %` lignes).
- **Corrections structurelles mises au jour par la suppression** :
  - `base-de-donnees/moteur/m_installer.mjs` : nettoyage atomique dans `M_interfaces` des interfaces retirées du catalogue et remise au standard si `chub.interfaceActive` visait une interface supprimée.
  - `api/src/moteur/m_services/m_introspection/m_carte_reglages.mjs` : suivi des fichiers `*.controller.ts` et `*.relais.ts` dans la carte des réglages (`listes` de nouveau tracées).
  - `web/src/app/plan/navigation-adapter.ts` : suppression du doublon de nœuds `:id` quand `menu === false`.
  - `web/src/app/reglages/pages/ensemble.page.ts` : inclusion de l'interface standard dans `ORDRE_DES_SECTIONS` de la Vue d'ensemble Réglages.
  - `api/src/moteur/m_reglages/m_apparence.mjs` : libellé neutre sans référence à `BPM-Astra` (clôture du point `RJSF-MR-01 §25.3`).
- Contrat du socle (`179` exports site, `302` routes API, `299` demandes CHUB), manifeste, fixtures et chiffres de la Bible régénérés (`0` anomalie sur tous les contrôles).

## Socle — Rationalisation Front `S5`–`S6` : Zone Tampon unifiée (`0` `bpmLoader` brut) et purge de composants/CSS morts — 25 décembre 2026

- **Zone Tampon `S5` unifiée (`creerLectureTampon`)** : nouvelle fabrique `creerLectureTampon<TCle, T>` dans `web/src/app/platform/tampon/relais-ecran.ts` (mutualisée avec `creerRelaisEcran` via `projeterErreurLecture`), traduisant systématiquement les erreurs réseau via `traduireErreurTampon` (`ErreurLectureTampon` + `cycleAConfigurer`, zéro fuite d'objet HTTP vers la Présentation pure).
- **Migration intégrale de Mon projet de vie (`36` appels sur `18` contrôleurs/relais)** : `0` appel `bpmLoader` brut subsiste dans l'ensemble des interfaces spécifiques actives (`mon-projet-de-vie/`, `famille/`, `financement/`), `bpmLoader` retiré du contrat `mon-projet-de-vie/bpm/contrat-interface/connexion.ts`, et garde-fou permanent ajouté dans `api/test/application-isolation.test.mjs`.
- **Purge de code, styles et textes prouvés morts (`−830` lignes TS/SCSS + `39` clés textes et `18` ambiguïtés mortes)** : retrait de `web/src/app/bpm/pages/dashboard-parts.ts`, `dashboard-parts.spec.ts`, de la feuille morte `web/src/app/bpm/ref-styles/bpm-dashboard-wealth.component.scss` (`446` lignes), des sélecteurs associés (`.bpm-empty`, `.dashboard-wealth`, `styles:audit` à `0` classe morte) et des 39 clés textes devenues orphelines (`npm run textes:site` régénéré).
- Aucun changement fonctionnel visible ni de schéma PostgreSQL ; aucun fichier moteur touché.

## Socle — Sharding CI E2E Chromium en 2 lots et banc haute charge (100 profils / 10 000 opérations) — 25 décembre 2026

- **Sharding CI E2E Chromium en 2 lots équilibrés en durée (~50/50)** : nouvelle table canonique `scripts/e2e-lots.mjs` (`lot 1/2` : `e2e:auth` + `navigation`, `ecrans`, `textes`, `gestes`, `mpv`, `chub`, `applications` ; `lot 2/2` : `projets` sur 7 mois, lancé directement sans pré-chargement redondant), option `--lot k/n` (`SOCLE_E2E_LOT`) dans `scripts/e2e-ci.mjs`, test de couverture intégrale `api/test/e2e-sharding.test.mjs`, et parallélisation dans `.github/workflows/ci.yml` (`e2e-tests` en 2 jobs + job agrégateur `e2e` conservant le nom de contrôle requis `Interface (site construit, Chromium)`).
- **Banc haute charge reproductible (`npm run charge:haute`)** : `scripts/charge-simultanee.mjs` supporte `--haute-charge` (`100` profils, `10 000` opérations réelles pré-chargées par transactions Object Management, vagues de `20` profils / `40` fenêtres sur `2` instances API partageant PostgreSQL, pression cache LRU `maxPartitions = 64`, télémétrie mémoire et `controlerIntegrite`). Relevé de référence consigné dans [EXP-01](docs/exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md) (`p95` lecture `641 ms`, `p95` écriture `979 ms`, `558` évictions LRU, `0` écart, `3 209` contrôles / `0` anomalie).
- Aucun changement fonctionnel visible ni de schéma PostgreSQL ; aucun fichier moteur touché.

## Socle — Guides opérationnels Phase 2 (`DEV-01`, `PAR-01`, `EXP-01`) et archivage des documents historiques — 25 décembre 2026

- **Trois guides opérationnels standardisés (Phase 2)** : [Guide du Développeur (`DEV-01`)](docs/developpement/DEV-01-GUIDE-DEVELOPPEUR-SOCLE-ET-APPLICATIONS.md), [Guide de Paramétrage (`PAR-01`)](docs/parametrage/PAR-01-GUIDE-PARAMETRAGE-PLATEFORME.md) et [Guide d'Exploitation (`EXP-01`)](docs/exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md).
- **Archivage propre des 6 documents historiques** de novembre / v4.0 dans `docs/archives/` (`ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md`, `LORE-BPM.md` et les 4 PDF fondateurs) avec bandeaux d'archive et mise à jour de tous les liens relatifs (`0` lien cassé).
- **Indexation complète** : `docs/socle/README.md` (index vers les 3 guides + catalogue du socle §1–12), `docs/socle/Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md` et `README.md`. Documentation seule : aucun code ni aucune table ne change.

## Socle — Parcours front conditionnels A, C et E dans Mon projet de vie — 25 décembre 2026

- **Actifs patrimoniaux interactifs dans Patrimoine MPV (`Évolution A`)** : composant dédié `bpm-patrimoine-assets-panel` (Présentation pure) relié via `BpmPatrimoineOverviewRelais` (Zone Tampon) aux 4 commandes `CHUB.PATRIMOINE.ACTIFS.{CREER,MODIFIER,REEVALUER,CEDER}` (3 modes : patrimoine seul, budget seul ou mixte). Strictement masqué par défaut (`patrimoine.actifsActifs = false`).
- **Étalement multi-cycles dans l'enveloppe projet MPV (`Évolution C`)** : drapeau conditionnel `budget.etalementActif` exposé uniquement lorsque `financement.etalementActif = true`, saisie `spread` (`periods`, `startKey`) dans `bpm-project-envelope-form`, retrait (`spread: null`) et tuile de synthèse « Provisionné (étalement) ». Strictement masqué par défaut.
- **Cadence de cycle multi-fréquences dans Réglages du cycle MPV (`Évolution E`)** : champ conditionnel `cycle.availableFrequencies` exposé uniquement lorsque plusieurs cadences sont autorisées (`cycle.cadencesAutorisees`), sélecteur de cadence verrouillé dès la première clôture et transmis via `CHUB.CYCLE.CONFIGURER`. Strictement masqué par défaut.
- **Zéro changement visible par défaut** : 100 % RJSF Texte (`controle:textes` 0/0), zéro calcul client, zéro couleur hors jeton, fichiers MPV sous 400 lignes (`controle:mpv`). Pas de mise à jour de la base.

## Socle — Zéro calcul métier JS résiduel (`0/0`) et sharding CI API en 3 lots — 25 décembre 2026

- **Zéro calcul métier et zéro contrôle de type en JavaScript (`controle:calculs-js` abaissé à `0` partout)** : `ecartCents` calculé en SQL dans `FUNC_FB_repartition` (`20-famille.sql`), fonctions pures extraites dans `meteo.mjs` (`resumerHorizon`), `famille/vues-cycles.mjs` (`comparerValeursPhoto`), `famille/vues-epargne.mjs` (`simulerObjectif`), comparateurs purs dans `famille/regroupements.mjs` et `famille/vues-projets.mjs`, et `moisDe` centralisé dans `api/src/moteur/m_horloge.mjs`.
- **Sharding CI API (×3 plus rapide)** : `scripts/essais-api.mjs` supporte `SOCLE_TEST_SHARD=k/n` et la sortie LCOV native ; `scripts/api-coverage-threshold.mjs --fusion` fusionne les 3 lots LCOV et vérifie les mêmes planchers globaux (`90 / 84 / 88 %`) ; `.github/workflows/ci.yml` parallélise `api-tests` (3 lots) et `api-controls` sous le même contrôle requis `API (tests, contrôle statique)`.
- Aucun changement fonctionnel visible ; mise à jour mineure de `FUNC_FB_repartition` en base.

## Socle — Alignement intégral de la documentation après livraison des évolutions A à E — 25 décembre 2026

- Suppression des dernières mentions datées (*« propositions en attente / non codées »*) dans [docs/FINANCEMENT-PROJETS.md](docs/FINANCEMENT-PROJETS.md), [Tome 0](docs/socle/Tome0-DOCUMENTATION-CHUB.md) (Annexe 3.2 + variations `frequency`, `spread`, `projectKind`, `consolidated`, `assetsAtHorizonCents`), [Tome 8](docs/socle/Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) (encart §2.1 et Annexe B), [docs/COMPTABILITE-PROJET-DE-VIE.md](docs/COMPTABILITE-PROJET-DE-VIE.md), [docs/socle/README.md](docs/socle/README.md) et [docs/socle/APPLICATIONS-ET-SERVICES.md](docs/socle/APPLICATIONS-ET-SERVICES.md).
- Documentation seule : aucun code ni aucune table ne change. Pas de mise à jour de la base.

## Socle — Évolution métier paramétrable A : actifs patrimoniaux, 3 modes de financement et valorisation par type (Lot 3) — 25 décembre 2026

- **Réglages par application et par type d'actif** : `patrimoine.actifsActifs` (`/admin/Patrimoine`) et `financement.modeInvestissementActif` (`/admin/Financement`), tous deux à `false` par défaut pour préserver intégralement les applications existantes ; méthode par défaut (`patrimoine.methodeValorisationActifs`, `'compound'`) et 7 taux annuels signés standard `patrimoine.tauxActif.<type>` (positif = appréciation, négatif = dépréciation : immobilier `+2 %`, placement financier `+4 %`, objet de valeur `+1 %`, autre `0 %`, équipement de maison `−10 %`, véhicule `−15 %`, matériel informatique `−25 %`), surchargeables par actif.
- **Schéma additif & SQL (`PT_assets`, `PT_asset_valuations`, `M_FUNC_valeur_actif`)** : deux nouvelles tables patrimoniales, colonne optionnelle `MQ_operations.assetId` (FK vers `PT_assets`), colonne `FN_envelope_rules.projectKind` (`'consumption' | 'investment'`, défaut `'consumption'`), primitive SQL `M_FUNC_valeur_actif`, et procédures `PROC_PT_actifs` (`assets`) et `PROC_PT_detail` (`wealthDetail`) séparant explicitement **Liquidités**, **Valeur des actifs** et **Patrimoine total**.
- **Trois modes de financement atomiques, bilans, projection `M10b`, CHUB et UI conditionnelle** : `CHUB.PATRIMOINE.ACTIFS.CREER` gère en une transaction *patrimoine seul* (opération blanche à `t0`), *budget seul* (dépense budgétaire `MQ_operations.assetId` tracée au bilan dans `investments`) et *mixte* (prélèvement `−P` sur liquidités + dépense budgétaire `B` sur l'actif, sans mécanisme parallèle) ; réévaluations manuelles (`CHUB.PATRIMOINE.ACTIFS.REEVALUER`) et cessions (`CHUB.PATRIMOINE.ACTIFS.CEDER`) sans jamais créer de revenu de cycle ; projection duale (liquidités vs patrimoine total) dans `M10b` ; 7 nouvelles demandes `CHUB.PATRIMOINE.{DETAIL,ACTIFS.*}` et carte conditionnelle *Liquidités et actifs* sur la page Patrimoine (masquée quand `patrimoine.actifsActifs = false`).
- Aucun changement de comportement par défaut sur BPM, Budget Famille ou Financement. Mise à jour de la base demandée (`PT_assets`, `PT_asset_valuations`, `MQ_operations.assetId`, `FN_envelope_rules.projectKind`, `M_FUNC_valeur_actif`, `PROC_PT_actifs`, `PROC_PT_detail`, nouveaux réglages dans `M_app_module_params`).

## Socle — Évolution métier paramétrable C : étalement et provisionnement multi-cycles (Lot 2) — 25 décembre 2026

- **Réglage par application** : `financement.etalementActif` (`modulableParApplication: true`, défaut `false` sur BPM, Budget Famille et Financement). Tant qu'il reste à `false`, tout étalement sur `CHUB.PROJET.ENVELOPPE.ALLOUER` est refusé (`FORBIDDEN_BY_RULE`), et les directives comme les clôtures restent strictement inchangées.
- **Schéma additif & moteur de Financement `F_` (`F7`)** : 4 colonnes optionnelles sur `M_envelopes` et `F_envelopes` (`provisionPeriods`, `provisionPerPeriodCents`, `provisionStartKey`, `provisionedCents`, toutes nulles par défaut), 4 formules administrées (`financement.provisionParPeriode`, `financement.epargneAffectee`, `financement.dotationDeLaPeriode`, `financement.provisionCumulee`) et 3 formules dans `f_moteur` (`envelopes.provisionPerPeriod`, `envelopes.earmarked`, `envelopes.periodProvision`), exposées en SQL par `M_EXT_2_enveloppes`, `FUNC_FN_enveloppes` et `F_EXT_4_envelopes` (`earmarkedCents`, `periodProvisionCents`).
- **Directives & clôture (`M_snapshots`)** : une fois `financement.etalementActif` activé sur BPM, `CHUB.PROJET.ENVELOPPE.ALLOUER` accepte `spread: { periods, startKey?, perPeriod? } | null` ; `CHUB.PILOTAGE.DIRECTIVES.LIRE` intègre l'effort périodique des enveloppes actives dans les provisions (`spreadProvisions`) ; la clôture incrémente `provisionedCents` et consigne `epargneAffecteeProjetsCents` et `M_snapshot_items (kind = 'provision')` dans le bilan figé **sans jamais modifier `resultCents` ni `PT_capitalizations`**, l'épargne affectée se libérant automatiquement au fil des règlements réels.
- Aucun changement de comportement par défaut sur les applications existantes. Mise à jour de la base demandée (4 colonnes nullables sur `M_envelopes`, 4 nouvelles formules, réglage `financement.etalementActif` dans `M_app_module_params`).

## Socle — Évolutions métier paramétrables D, B et E (Lot 1) — 25 décembre 2026

- **Consolidation multi-budgets & contrôle `C05` (D)** : nouvelle procédure SQL `PROC_MB_impact_consolidation` (`impactConsolidation`) gouvernée par `budget.consolidationActive` (`false` par défaut). Une fois activée pour une application, `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` publie deux consolidations explicites (`bankTreasury` à `realizedDate` et `cycleAccounting` à `accountingDate` avec `patrimoineWithdrawnCents` et le périmètre `excluded` isolés), et `C05` en vérifie la cohérence.
- **Réservation prévisionnelle d'enveloppe (B)** : nouveau réglage `financement.reserverEnveloppeSurPrevu` (`false` par défaut), nouvelle variable `projets.enveloppesReserveesCycle` et métrique `bpm.enveloppesReservees` calculées en SQL (`PROC_MB_sommes_periodes`, zéro double comptage entre enveloppe, reste à payer de période et payé ; aucun impact sur le résultat réalisé ni sur la clôture). Les métriques évaluées par une application N3 s'exécutent désormais sous sa signature (`api/src/moteur/m_portee.mjs`).
- **Cadences de cycle multi-fréquences & `MB_charge_categories` (E)** : arithmétique `M7` SQL (`M_FUNC_periode_*`, `M_FUNC_cle_rang`, `M_FUNC_id_cycle`) et JS (`m_periodes.mjs`) étendue à `monthly`, `quarterly`, `weekly` et `biweekly`, gouvernée par `cycle.cadenceCycleDefaut` / `cycle.cadencesAutorisees` (`'monthly'` par défaut) avec gel dès la première clôture ; `MB_charge_categories` conservée et gouvernée par `budget.categoriesChargesActives` (`false` par défaut).
- Aucun changement de comportement sur BPM, Budget Famille ou Financement tant que les options restent par défaut. Mise à jour de la base demandée (`PROC_MB_impact_consolidation`, `M_FUNC_periode_*`, nouveaux réglages dans `M_app_module_params`).

## Socle — Relais Financement N2, application Financement N3 et Tome 11 — 25 décembre 2026

- Une prise générique d'Object Management (`api/src/moteur/m_objets/m_hote.mjs`) permet à un moteur externe de se brancher sur la base et les lectures de Forecast, sans nommer ni le moteur ni aucune application.
- L'ancien module Financement (niveau 2) est remplacé par un relais sans règle métier ni contrôle dupliqué (`api/src/modules/financement/`, de 1 691 à 438 lignes) qui branche le moteur de Financement `F_` (`f_moteur/`) pour BPM, Budget, Budget Famille et la nouvelle application.
- Nouvelle application de niveau 3 « Financement » inscrite par sa seule fiche (`shared/applications/financer.json`, interface `4` `/financement`, 3 demandes `CHUB.FINANCER.*`, paquet de textes propre de 258 Ko au démarrage) : vitrine minimale des deux parties du moteur, de ses 10 organes, de leurs pistons et des enveloppes du compte.
- Documentation complète du moteur de Financement dans [Tome 11](docs/socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md), sur le modèle du Tome 5 ; [relevés complets](docs/archives/releves/socle-relais-et-application-financement-2026-12-25.md). Mise à jour de la base demandée (nouvelle interface `4`, signature `sig:app:financer` et profil sur Financement ; aucune donnée existante modifiée).

## Socle — Le moteur de Financement est construit — 25 décembre 2026

- Le financement devient un moteur à part, bâti sur les règles du moteur du site : préfixe `F_`, pistons `F_EXT_`, dix organes en deux parties. Le moteur général porte les fonctions de base ; le moteur orienté Forecast porte les enveloppes et tout ce qui vit autour d'elles.
- Il tient dans un seul dossier, `f_moteur/`, et sa base vit dans son propre schéma, `Financement`. Copié ailleurs, il s'installe et sert seul : un essai le vérifie à chaque changement.
- Aucun autre nom du dépôt ne peut commencer par `F_` : `npm run controle:moteur` le vérifie, comme pour `M_`.
- Il rend les mêmes chiffres que le module Financement, environ cinq fois plus vite sur un gros volume ([relevés](docs/archives/releves/socle-moteur-financement-2026-12-25.md)).
- Rien ne l'emploie encore : le module Financement reste en place jusqu'à l'étape suivante. Aucun écran ni aucun chiffre ne change. Pas de mise à jour de la base.

## Socle — L'image du moteur et de sa cartographie — 25 décembre 2026

- La référence du moteur développe l'image du moteur programmé par ses tables : les pièces portent `M_`, le programme ne le porte pas. Elle dit aussi où ranger une future table ([l'image](docs/socle/MOTEUR-M-EXT.md#limage--un-moteur-et-sa-cartographie)).
- Documentation seule : aucun code ni aucune table ne change. Pas de mise à jour de la base.

## Socle — Le vocabulaire du moteur est fixé — 25 décembre 2026

- « Le Moteur » a deux couches : la partie de la base préfixée `M_`, et le « m_shell », la couche JavaScript qui l'entoure et permet de l'actionner. En base, il a deux parties : le Moteur Général, adaptable à toute application, et le Moteur Forecast, fait pour la prévision. Les cinq tables `REG_` et `SY_creation_requests` en sont le programme : elles enregistrent le comportement qu'il doit avoir. Les autres tables n'en font pas partie ([vocabulaire](docs/socle/MOTEUR-M-EXT.md#vocabulaire--le-moteur-ses-deux-parties-et-le-m_shell)).
- Les tomes 0, 5, 9 et 10 suivent ces mots. Documentation seule : aucun code, aucun nom de table ni de fichier ne change. Pas de mise à jour de la base.

## Socle — La configuration du moteur est documentée — 25 décembre 2026

- La référence du moteur explique, dans une nouvelle section, les tables qui gardent sa configuration : le rôle de chacune, l'ordre de lecture (profil, site, valeur d'origine) et ce qui se passe sans elles ([Configuration du moteur](docs/socle/MOTEUR-M-EXT.md#7-configuration-du-moteur--ce-quil-lit-pour-savoir-comment-se-comporter)).
- Documentation seule : aucun code ni aucune table ne change. Pas de mise à jour de la base.

## Socle — Chaque interface ne charge que ses propres textes — 24 décembre 2026

- À l'ouverture, le site ne reçoit plus que les textes communs et ceux de l'interface ouverte. La première réponse du serveur est plus légère de 20 % pour BPM-Astra, de 30 % pour Mon projet de vie et de 41 % pour Budget Famille.
- Quand tu passes à une autre interface, ses textes arrivent avant la page, une seule fois. Si cette lecture échoue, la page s'ouvre avec les textes d'origine.
- Aucun texte affiché ne change : 121 pages comparées ([relevés](docs/archives/releves/socle-textes-par-interface-2026-12-24.md)). Pas de mise à jour de la base.
- Connexion exigée : si ta session expire pendant qu'une page s'ouvre, la connexion te ramène à cette page, plus à celle que tu quittais.
- Pour qui code : un texte employé dans une nouvelle page demande `npm run textes:site` ([fonctionnement](docs/socle/rjsf-texte-management.md#ce-que-chaque-interface-charge)).

## Socle — Une application s'inscrit à un seul endroit — 24 décembre 2026

- Une application tient dans une fiche, `shared/applications/<app>.json`. Le serveur, la base, le CHUB, les contrôles, les essais et le site la lisent : plus aucune liste à compléter à la main ([mode d'emploi](docs/APPLICATIONS.md)).
- BPM et Budget Famille ont chacun leur fiche. Une fiche incomplète, ou qui prend le numéro ou le préfixe d'une autre, est refusée avec un message clair.
- Preuve : un « Carnet de santé » d'essai, avec sa table, ses états, son calcul et ses demandes, s'ajoute par sa seule fiche. Les tests qui recensaient les applications suivent les fiches.
- Corrigé au passage : les calculs en JavaScript de Budget Famille n'étaient pas surveillés (7 fonctions et 12 contrôles de type, qui ne peuvent plus que baisser), et changer ses calculs ou ses états ne demandait pas de mise à jour de la base.
- Aucun chiffre ne change ([relevés](docs/archives/releves/socle-inscription-des-applications-2026-12-24.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Socle — Budget Famille : les montants cachés le sont dès le serveur — 24 décembre 2026

- Un enfant ou un observateur sans le budget complet ne reçoit plus aucun montant du projet : enveloppe, lots, dépassements, reste après un vote. L'écran les cachait, mais ils étaient dans la réponse.
- Il ne voit plus que ses propres mouvements, dans la liste, le calendrier et l'accueil. Participer à un projet n'ouvre plus les dépenses des autres.
- Quand il ajoute une dépense, l'aperçu ne lui montre que le solde prévu du mois.
- Il garde le solde prévu du mois, ses comptes, l'avancement des projets et le prix des propositions, pour voter.
- Rien ne change pour les parents ni pour un membre qui a le budget complet ([relevés](docs/archives/releves/socle-famille-montants-caches-2026-12-24.md)). Pas de mise à jour de la base.

## Socle — Les projets de Budget Famille passent par le Financement commun — 24 décembre 2026

- L'enveloppe d'un projet de famille, ses sources et ses dépassements sont tenus par le module Financement, comme pour BPM. La table des dépassements propre à Budget Famille disparaît ; les données sont reprises.
- Une enveloppe peut réunir plusieurs sources (cycle, patrimoine, cagnotte) et être libérée, puis reprise.
- Les six réglages du Financement ont maintenant un effet, dans BPM comme dans Budget Famille, sur les enveloppes créées ensuite.
- Un nouveau geste dans le contrat : `CHUB.FINANCEMENT.ENVELOPPES.LIBERER`.
- Aucun chiffre ne change ([relevés](docs/archives/releves/socle-financement-partage-2026-12-24.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Socle — Chaque module a ses réglages — 24 décembre 2026

- Les 13 modules ont maintenant au moins un réglage, et chacun a un effet réel.
- Cycle : une application peut se passer de la clôture. Budget Famille et BPM le règlent chacun pour soi.
- Budget Famille : répartition proposée à un nouveau foyer, à parts égales ou selon les revenus.
- Noyau : statut d'une tâche notée sans en choisir un. Patrimoine : rythme de versement proposé. Object Management : longueur du journal affiché. Applications autonomes : les ouvrir ou les fermer.
- Avec les valeurs livrées, rien ne change ([relevés](docs/archives/releves/socle-reglages-de-chaque-module-2026-12-24.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Socle — Une page de réglage par module, et des réglages propres à chaque application — 24 décembre 2026

- Dans Administration, chaque module s'ouvre sur sa page : ses réglages avec un éditeur adapté (choix, oui ou non, nombre), leur historique, le retour à la valeur livrée.
- Un module qui sert plusieurs applications montre ce que chacune attend de lui. Un réglage fait pour Budget Famille ne change rien pour BPM.
- Nouvelle page « Interfaces Forecast » : choisir l'application qu'ouvre « RJS Forecast » depuis l'accueil.
- Financement annonce six réglages (dépassements, enveloppe à 0 €, réserve des tâches, argent d'un projet arrêté). Ils n'ont pas encore d'effet : le moteur les suivra au lot suivant.
- Dessous : chaque appel d'une application porte sa signature et le socle vérifie qu'elle y a droit. Deux applications ne s'appellent que si elles partagent un groupe ([fonctionnement](docs/socle/APPLICATIONS-ET-SERVICES.md)).
- Aucun chiffre ne change ([relevés](docs/archives/releves/socle-reglages-par-application-2026-12-24.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Budget Famille — Un conseil de famille, et des pages au niveau des deux autres applications — 24 décembre 2026

- Nouveau : le « Conseil de famille ». Une réunion guidée en six moments (notre mois, nos comptes, nos décisions, nos projets, qui fait quoi, ce qu'on retient), chacun présenté par un membre, enfants compris. Les votes s'y décident côte à côte, et ce qui est retenu se relit au conseil suivant.
- Accueil : le mois pas à pas, ce qu'on attend de toi, les règlements proches, les projets en « dodos ». Chaque membre a son visage et sa couleur.
- Budget, Plafonds, Mouvements et Récapitulatif : l'argent se lit par poste, personne, projet, date ou nature, à côté du cycle d'avant. Une priorité dit quoi faire en premier.
- Projets : tableau par statut, tâches, votes et finances d'un projet refaits. Épargne : objectifs avec leur rythme, simulation d'un ajout. Clôture en cinq étapes, bilans et album de photos à comparer.
- Un enfant ou un membre sans accès au budget complet voit des pages faites pour lui, pas des pages vides.
- Aucun chiffre existant ne change ([argent](docs/archives/releves/famille-interface-argent-2026-12-24.md), [projets](docs/archives/releves/famille-interface-projets-2026-12-24.md), [épargne](docs/archives/releves/famille-interface-epargne-2026-12-24.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Socle — La nuit vérifie toujours les calculs gardés — 24 décembre 2026

- Quand la base vient d'être réinstallée, elle n'a plus aucun résultat gardé : le travail de la nuit n'avait alors rien à recalculer et notait quand même « ok » (vu dans la nuit du 24 décembre). Il prépare maintenant ces résultats sur la copie restaurée avant de les contrôler. S'il n'y en a toujours aucun alors que des profils existent, le bilan le signale comme une anomalie.
- La base du site n'est toujours que lue pendant ce contrôle.

## Budget Famille — Des pages au modèle de BPM-Astra — 23 décembre 2026

- Toutes les pages sont refaites sur le modèle de BPM-Astra : bandeau, onglets, tuiles de chiffres, cartes, colonne d'outils à droite.
- Une page Plafonds : total du cycle, jauge de chaque poste, curseur pour fixer un plafond et voir son effet avant d'enregistrer.
- Les projets et les tâches se rangent par statut. Une carte se glisse d'une colonne à l'autre, ou change de statut par son menu.
- La fiche d'un projet s'ouvre sur ses tâches, avec un ajout en une ligne, puis Finances, Avis et votes, Programme.
- Deux pages réunissent les tâches et les votes de tous les projets.
- Les fenêtres de saisie avancent par étapes numérotées, avec des choix visibles d'un coup d'œil.
- Aucun chiffre existant ne change : 6 294 réponses comparées ([relevés](docs/archives/releves/famille-interface-2026-12-23.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Socle — Un geste, une donnée, pour BPM et Budget Famille — 23 décembre 2026

- Budget et Patrimoine n'ont plus deux versions du même geste. Saisir, modifier, régler, annuler, écarter, rétablir, plafonner, capitaliser ou clore passe par le même code pour les deux applications ; ce qui les distingue est une option du geste.
- Une information n'a plus qu'une place. Cadre des cycles, clôtures, plafonds et source d'un paiement du foyer rejoignent les tables et les colonnes communes : une table de moins, 17 colonnes retirées et 4 ajoutées.
- Échéances attendues, retards, plafonds, cadre du cycle, solde, marge et dépassement sont calculés par les mêmes fonctions.
- Un budget à plusieurs s'installe et se clôt sans BPM. Une anomalie sur un budget à plusieurs ne bloque plus la clôture d'une personne.
- Écrans et chiffres identiques : 6 294 réponses du foyer, 1 212 de BPM et 354 après reprise d'une base 1.2 ou 1.3, aucun écart ([relevés](docs/archives/releves/socle-gestes-uniques-2026-12-23.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Version 1.3.0 — Budget Famille sur les briques communes — 23 décembre 2026

- Budget Famille tient son budget et son épargne avec les middlewares Budget et Patrimoine, comme BPM. Ses copies sont supprimées : 8 tables `FB_`, 7 procédures et cinq fichiers de code.
- La mise à jour de la base range les données du foyer dans les tables communes (`npm run base:mettre-a-jour`), sans perte ni changement de valeur.
- Écrans, chiffres et droits identiques à la 1.2.0 : 6 294 réponses du foyer, 354 après reprise d'une base 1.2.0 et 1 194 de BPM comparées ([relevés](docs/archives/releves/v1-3-budget-patrimoine-partages-2026-12-23.md)).
- [Ce que la version 1.3 apporte](docs/archives/versions/VERSION-1.3.md).

## Socle — Un budget et une épargne à plusieurs — 23 décembre 2026

- Le middleware Budget tient aussi le budget d'un groupe (`budget.ouvrirPartage`) : participants, clés de répartition, comptes entre participants, cycle ancré, clôture. Patrimoine tient son épargne et ses objectifs (`patrimoine.ouvrirPartage`). L'application apporte ses droits.
- Mêmes tables que le budget d'une personne ; les lignes partagées portent `shared`. Une nature peut réserver ses lignes (`reserve`) : les services et le calendrier de l'autre budget ne les trouvent pas.
- Après une écriture, seules les lectures du budget touché sont relues.
- Aucun changement pour BPM ni Budget Famille ([relevés](docs/archives/releves/socle-budget-patrimoine-partages-2026-12-23.md)). Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Version 1.2.0 — Budget Famille — 23 décembre 2026

- Nouvelle application de niveau 3, [Budget Famille](docs/applications/budget-famille.md), à côté de BPM : module `famille`, 20 tables `FB_*`, 15 procédures `PROC_FB_*`, 62 demandes `CHUB.FAMILLE.*`, interface n° 3 à l'adresse `/famille`.
- Treize écrans : cockpit, membres, budget, mouvements, récapitulatif, projets, fiche projet, clôture, bilans, patrimoine, objectifs, calendrier, réglages.
- Cas témoin permanent « Voyage au Japon en famille » : quatre fenêtres, vote simultané, arbitrage, règlement compté une fois, aucun appel hors CHUB (`npm run e2e:famille`).
- BPM-Astra et Mon projet de vie ne changent pas : 423 lectures comparées avant et après, aucun écart ([relevés](docs/archives/releves/v1-2-budget-famille-2026-12-23.md)).
- Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`) : des tables s'ajoutent, aucune donnée existante ne change.
- [Ce que la version 1.2 apporte](docs/archives/versions/VERSION-1.2.md).

## Socle — Une application à plusieurs comptes — 23 décembre 2026

- Un module de niveau 3 peut ouvrir ses données à plusieurs comptes : elles restent dans l'espace du compte qui crée le groupe, et chaque membre actif y accède pour ce module seulement. L'invitation par code est prévue. Rien ne change pour les modules qui ne le déclarent pas.
- Les annonces en direct d'un tel module arrivent à tous ses membres, sur un ou plusieurs serveurs. Celles des autres modules restent privées.
- `socle.lectureAu` calcule une lecture nommée à une autre date que le jour, par la même procédure.
- Cadence trimestrielle dans le générateur d'occurrences, côté base et côté serveur. Les formulaires actuels ne la proposent pas.
- Dossier de cadrage de la prochaine application, [Budget Famille](docs/applications/budget-famille.md).
- Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`) : une fonction du moteur change, aucune table ni aucune donnée.

## Version 1.1.0 — 23 décembre 2026

- La Bible est comparée au code jusque dans ses explications : les champs que chaque fiche du Tome 0 dit recevoir, et les noms de procédures, de tables et de champs cités dans les tomes. `npm run bible:chiffres` le vérifie à chaque PR.
- Ce contrôle a trouvé 36 fiches qui décrivaient mal la réponse (champs renommés, déplacés ou jamais rendus) et une vingtaine de noms disparus. Tous sont corrigés.
- [Ce que la version 1.1 apporte](docs/archives/versions/VERSION-1.1.md).

## Socle — Modules plus libres, Clôture sur téléphone, tests du site — 23 décembre 2026

- Une nouvelle application de niveau 3 se déclare à un seul endroit : la carte de l'architecture, le menu de Réglages, les fiches d'interface et les préfixes de liens suivent la déclaration. `controle:chub` compte les routes de chaque application, sans cas particulier pour BPM. Un test inscrit une application fictive de bout en bout (Tome 8, § 1.3).
- Clôture sur téléphone : chaque groupe montre d'abord 5 points ouverts, puis « Afficher les N points ouverts ». Les cartes tiennent dans la largeur ; sur un profil à 20 points en retard, la page passe de 9 019 à 5 820 pixels.
- Zone tampon : les deux derniers relais qui géraient leur attente et leurs erreurs à la main (fiche d'échéance, budget type) passent par les fabriques communes. Nouvelle fabrique `creerEcritureParLigne` pour un tableau dont chaque ligne s'enregistre seule.
- Tests du site : coquille et raccourcis, cadre de Mon projet de vie, palette, onglets de page, tableau des tâches, formulaire de projet, éditeur de formule. 771 tests, 85 % des lignes couvertes (79 % avant) ; les planchers de la CI montent à 84 % des lignes et 72 % des branches.

## Socle — Travail de la nuit et plusieurs fenêtres à la fois — 23 décembre 2026

- `npm run nuit` : sauvegarde la base, la restaure dans une base jetable, compare toutes les tables, refait tous les calculs gardés, passe les contrôles d'intégrité de tous les profils sur la copie, puis prépare les calculs du jour. Il garde ses 30 dernières sauvegardes et ne touche à aucune autre.
- `npm run mac:automatismes -- --installer` : sur le Mac, ouvre le site à l'ouverture de session et lance ce travail à 3 h 30. `--verifier` et `--retirer` complètent la commande. Les deux modèles `launchd` de `deploy/`, à chemins écrits à la main, sont retirés.
- Réglages › État du site : le bilan des dernières nuits. Une nuit manquée, en échec ou avec une anomalie s'affiche aussi sur la Vue d'ensemble, et le Mac envoie une notification. `GET /api/admin/nuits` (`CHUB.ADMIN.NUITS.LIRE`), 218ᵉ demande du catalogue, réservée à l'administrateur.
- Deux serveurs ou deux fenêtres sur le même profil : une lecture faite pendant une écriture pouvait échouer (erreur 500), et une écriture être refusée (503). Une lecture garde maintenant le même état du début à la fin et relit si la base vient de changer ; une écriture repart du nouvel état.
- `npm run charge` : 10 profils ouverts chacun dans deux fenêtres, sur deux serveurs, avec doubles envois. `-- --verifier` tourne sur GitHub et échoue à la première erreur, écriture perdue ou donnée incohérente.

## Socle — Toutes les lectures passent par une procédure — 23 décembre 2026

- Les 12 lectures qui interrogeaient la base sans procédure ont chacune la leur. Les 22 vues des sections sont retirées : 18 deviennent des procédures, 4 des fonctions communes à plusieurs calculs. Les 39 lectures du site passent donc par le même mécanisme (`M_procedures`, dépendances, empreinte, ouverture groupée).
- `M_PROC_declarer_procedure` accepte `p_enregistrer => false` pour une lecture simple : la procédure relit ses lignes à chaque appel, sans table de résultat ni verrou. Aucune table n'est ajoutée.
- Plafonds de `controle:procedures` à zéro : une vue métier ou une lecture hors procédure est refusée.
- Aucune valeur ne change sur 468 lectures comparées ; toutes les lectures d'un profil de 622 mouvements : 130 ms avant, 104 ms après ([relevés](docs/archives/releves/v1-1-sql-procedures-2026-12-23.md)).
- Mise à jour de la base nécessaire (`npm run base:mettre-a-jour`).

## Socle — Champs obligatoires réglables — 23 décembre 2026

- Nouvelle page Réglages › Règles et paramètres › Champs obligatoires : les 10 formulaires du site et leurs champs. Ceux que le système exige et ceux qu'il remplit seul se lisent ; un champ facultatif devient obligatoire d'une case.
- Le contrôle se fait à l'entrée de CHUB, donc pour toutes les pages : un champ manquant est refusé avec son nom et celui du formulaire. En modification, seul un champ envoyé vide est refusé : une fiche ancienne reste utilisable.
- Les formulaires de Mon projet de vie écrivent « obligatoire » à côté des champs choisis. Rien ne change tant qu'aucune case n'est cochée.
- `GET /api/reglages/champs-obligatoires` (`CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE`), 217ᵉ demande du catalogue ; réglage `chub.champsObligatoires`, avec historique et retour arrière comme les autres.
- Catalogue CHUB : six demandes déjà employées par Mon projet de vie portaient encore l'étiquette BPM-Astra ou back-office ; elles portent `mpv+astra`.

## Socle — Une version se publie à la fusion — 23 décembre 2026

- Changer le numéro de version dans une PR, avec ses notes dans `docs/VERSION-<version>.md`, suffit pour la publier : après la fusion et les contrôles verts, GitHub crée l'étiquette et la page de la version (`npm run livrer:version`). Une version sans notes fait échouer la PR. Une version déjà publiée n'est jamais modifiée.

## Socle — Bible à jour, guide de retour arrière, version 1.0.0 — 23 décembre 2026

- Tomes 0 et 10 corrigés : ils décrivaient encore le site d'avant CHUB (accès directs, 66 lectures à relier, corrections proposées et déjà faites). Les autres tomes suivent.
- Les chiffres de la Bible viennent du code : 57 chiffres sont [calculés](docs/socle/CHIFFRES-DE-LA-BIBLE.md) depuis les sources et une base neuve. `npm run bible:chiffres -- --verifier` échoue sur GitHub si un tome écrit un autre chiffre, si une liste (demandes, erreurs, métriques, variables) est incomplète ou si un fichier cité n'existe plus. `-- --maj` corrige les chiffres.
- [Guide de sauvegarde, de restauration et de retour arrière](docs/SAUVEGARDE-ET-RETOUR-ARRIERE.md), essayé commande par commande sur une base d'essai.
- Restauration : une sauvegarde d'une autre version est restaurée, puis le script dit quoi lancer. Avant, il s'arrêtait sans explication.
- Mise en ligne derrière nginx : la règle du temps réel visait une adresse fermée (`/api/changes`), elle vise `/api/chub/flux`.
- [`docs/socle/README.md`](docs/socle/README.md) devient la porte d'entrée de la Bible. `docs/ARCHITECTURE.md` et l'étude du 19 décembre sont signalées comme des photos datées.
- [Version 1.0.0](docs/archives/versions/VERSION-1.0.md).

## Socle — Clôture lisible sur téléphone, styles du calendrier découpés — 23 décembre 2026

- Clôture du cycle sur téléphone : deux encadrés par ligne, « Déplier » à côté du titre, contrôles de cohérence lisibles sur deux rangs, actions d'un élément sur une ligne.
- Points clos : les cinq plus récents d'abord (et tous ceux clos depuis la dernière visite), puis tous avec « Afficher les … points clos ». Même règle sur ordinateur.
- Calendrier commun : les trois plus grandes feuilles de style (675 à 868 lignes) sont découpées par thème, 238 lignes au plus. Le CSS produit est identique, octet pour octet.

## Socle — Revue du SQL, du moteur et des modules — 23 décembre 2026

- Lecture protégée : quand plus de profils sont lus en même temps que le cache n'en garde, aucune lecture n'est refusée. Avant, 7 lectures sur 8 l'étaient (cache de 2, 8 lecteurs). Une écriture sur tout le site est protégée de la même façon.
- Mémoire bornée : 64 profils gardés au plus par défaut, au lieu de 2 000 (2,5 à 4 Mo chacun). La vue complète ne retient plus un profil sorti du cache.
- Mise à jour de la base : l'installateur calcule les statistiques des tables rechargées. Avant, tous les calculs d'un profil de 800 mouvements prenaient 572 ms au lieu de 188 ms après une mise à jour, tant que PostgreSQL ne l'avait pas fait lui-même.
- SQL retiré : trois index déjà couverts par un autre et cinq fonctions ou procédures que rien n'appelait. Deux conditions recopiées passent par leur filtre standard. Les 39 lectures rendent les mêmes valeurs ([relevés](docs/archives/releves/lot-6-sql-2026-12-23.md)).
- Décisions écrites, y compris ce qui ne change pas : [registre](docs/REGISTRE-DECISIONS-ARCHITECTURE.md), section F.

## Socle — Mise en page des Tâches et des Projets de la vie — 23 décembre 2026

- Tableaux par statut : sur grand écran, quatre colonnes de même largeur, chacune à la hauteur de ses cartes. Sur un écran plus étroit, une colonne vide reste réduite à son titre.
- Carte de tâche : « Déplacer vers » et « Modifier la tâche » tiennent sur une ligne. Carte de projet : l'état est à côté du nom. Les listes de choix ont la même hauteur que les autres champs.
- Barre du haut : un nom de tâche trop long finit par « … » au lieu d'être coupé des deux côtés ; le nom entier se lit au survol.
- Le message de confirmation ne s'affiche plus qu'une fois, au-dessus du tableau. La synthèse des tâches est plus basse et alignée.

## Socle — Réglages, choix du profil et contrôle visuel des écrans — 23 décembre 2026

- Choix du profil : la page a retrouvé sa mise en forme (sa feuille de style n'était pas chargée) et tient sur une colonne sur téléphone.
- Réglages › Vue d'ensemble montre une interface à la fois, celle du site par défaut ; la recherche porte sur toutes. Contenus des interfaces montre 30 lignes d'abord. Sur téléphone, ces pages passent de 8 867 à 2 676 et de 41 358 à 7 176 pixels de haut.
- Les textes s'accordent : « 3 échéances à régler », et non plus « 3 échéance(s) ».
- Budget récurrent sur téléphone : chaque ligne du budget type tient sur trois rangs au lieu de colonnes qui se recouvraient. L'action de la page se lit en entier, un titre de colonne n'est plus coupé au milieu d'un mot.
- Zone tampon : l'explication d'un chiffre, le règlement rapide et l'édition d'une opération passent par les fabriques communes. Le détail d'une ligne et le budget type gardent leur relais : leurs états partagés n'y gagneraient rien.
- Contrôle visuel en CI (`npm run e2e:ecrans`) : 20 écrans, ordinateur et téléphone. Il échoue si un titre manque, si une page déborde ou devient trop haute, si un texte est coupé ou technique.
- Gestes courants en CI (`npm run e2e:gestes`) : dépense, règlement, tâche, projet, météo et clôture, refaits sur ordinateur et sur téléphone.

## Socle — Météo, trésorerie à venir et directives d'épargne dans Mon projet de vie — 23 décembre 2026

- Nouvelle page « Météo et prévisions », dans Mon quotidien : les signaux à regarder d'abord, chacun avec le lien vers l'écran où agir ; le résultat prévu et le patrimoine estimé des 3, 6 ou 12 prochains cycles, avec leur détail ; les directives d'épargne et ce sur quoi elles reposent. Une dépense de projet sans enveloppe est signalée et n'est pas comptée.
- Mon quotidien affiche le temps du jour et mène à cette page. Les liens « météo » du site y arrivent aussi.
- Les calculs et l'API ne changent pas : la page lit ce que BPM-Astra lisait déjà.

## Socle — Calendrier, Tâches et Projets lisibles sur ordinateur et mobile — 23 décembre 2026

- Calendrier, vue Mois : le total du jour tient sur la ligne du numéro et ne passe plus sous le premier événement. Il est arrondi à l'euro ; le montant exact est au survol et dans la liste. Sur téléphone, chaque événement devient un trait à sa couleur sous le total.
- Tâches et Projets de la vie : une colonne vide se réduit à son titre et laisse sa place aux autres, « Déplacer vers » montre son choix en entier, une description absente ne réserve plus de place. La colonne « Terminée » montre trois cartes et ouvre la suite à la demande ; un projet ou une tâche en dépassement y passe devant et reste toujours visible. Sur le foyer d'essai, la page Tâches passe de 9 418 à 1 678 pixels de haut sur ordinateur et de 9 074 à 4 052 sur téléphone.
- Sur téléphone, l'en-tête de Mon projet de vie passe de 341 à 237 pixels : le bandeau des étapes laisse sa place, la période et « Nouveau » tiennent sur une ligne.
- L'aide d'une page dit sa première phrase en entier au lieu d'être coupée ; le reste est au survol. La colonne de droite n'affiche plus de cadre vide.
- L'explication d'un chiffre commence par le résultat et les montants qui le composent, avec leur signe, jusqu'aux opérations. La formule et les noms techniques sont repliés.

## Socle — « À payer » sans les projets sans enveloppe, retour à la page demandée — 23 décembre 2026

- Une dépense pas encore payée d'un projet sans enveloppe reste listée, avec la mention « attend son enveloppe », mais n'entre plus dans les totaux : Mouvements (synthèse et groupes), flux des projets, Calendrier (jour, période, indicateurs), prévisions de la Météo et règlements prévus au cycle suivant. Mouvements dit à part le montant qui n'est pas compté. Dès que l'enveloppe est attribuée, la dépense compte. Une entrée de projet compte toujours. C'est la règle déjà suivie par le solde prévu à la clôture.
- L'API ajoute `awaitingEnvelope` sur les lignes, `awaitingEnvelopeCents` dans les totaux et les groupes, et `outOfTotals` sur les événements du calendrier. Une configuration de calendrier peut mettre un élément hors totaux avec la condition `horsTotaux`.
- Ouvrir une page sans être connecté ramène à cette page après la connexion, et non plus à l'accueil. Un compte qui n'est pas administrateur, renvoyé des Réglages, arrive sur l'accueil du site choisi dans Réglages.

## Socle — Écrans de Mon projet de vie en morceaux courts — 23 décembre 2026

- La fiche projet, le calendrier, Mouvements, Tâches et le budget type sont découpés en composants et en classes d'état. Plus aucun fichier de Mon projet de vie ne dépasse 400 lignes, tests compris (jusqu'à 829 avant), ni aucun fichier TypeScript ou gabarit du calendrier commun, et `npm run controle:mpv` n'admet plus d'exception. Trois feuilles de style du calendrier commun restent plus longues (675 à 868 lignes). Les pages affichées sont identiques.
- Zone tampon : `creerEcriture` (une écriture à la fois, son attente et son erreur) et `creerDerniereLecture` (une réponse dépassée est ignorée) remplacent le même code répété dans dix relais et contrôleurs.
- L'archive BPM-Astra ne change pas. Son calendrier est le calendrier commun, donc découpé lui aussi, à l'identique.

## Socle — Mon projet de vie sans code inutilisé — 23 décembre 2026

- Mon projet de vie garde seulement ce qu'il affiche : 16 fichiers, 46 fonctions ou membres et 146 règles de style hérités de la copie de BPM-Astra et jamais employés sont retirés. Trois textes qu’aucun écran n’affichait plus partent avec eux. Les pages affichées sont identiques. L'archive BPM-Astra ne change pas.
- 9 fichiers de tests étaient en double, une fois sur l'écran copié et une fois sur la page de Mon projet de vie : il reste ceux de la page réellement ouverte.
- `npm run controle:mpv` refuse désormais, dans les contrôles GitHub, un fichier jamais chargé, un membre ou un style inemployé, et un fichier de plus de 400 lignes. Les 12 fichiers déjà plus longs ne peuvent que diminuer.

## Socle — Champs envoyés et reçus décrits pour les 216 demandes — 22 décembre 2026

- Chaque demande CHUB a sa description : champs à envoyer et champs reçus, avec leur type. Elle est relevée en appelant réellement les 216 demandes sur une base d'essai, à une date fixe (`api/scripts/champs-chub.mjs`), et se lit dans `docs/socle/CHAMPS-DES-DEMANDES.md`. Avant, 51 écritures seulement étaient décrites, sans types.
- `npm run contrat` refuse désormais tout champ retiré ou renommé dans une demande, lecture comprise. `controle:chub` signale une demande ajoutée au catalogue sans description.

## Socle — Réponses allégées et écritures plus rapides — 22 décembre 2026

- Une écriture ne ralentit presque plus avec le nombre de mouvements du mois : 189 → 87 ms avec 300 mouvements. Deux réglages (libellés des postes standard et charges indispensables) étaient relus et décodés à chaque ligne des bilans et de la clôture ; ils sont lus une fois par requête. Aucune valeur ne change.
- Le site ne reçoit plus les mêmes données deux fois : il demande une enveloppe CHUB compacte (`x-chub-enveloppe: compacte`). Les réglages de démarrage passent de 963 à 481 Ko. Un client qui n'envoie pas cet en-tête reçoit l'enveloppe complète, inchangée.
- Les réponses JSON d'au moins 1 Ko sont compressées en brotli ou gzip selon ce que le navigateur accepte : 125 Ko pour les réglages de démarrage.
- `chub:bench` s'arrête quand une demande de son jeu d'essai est refusée (il mesurait une base presque vide), mesure aussi le poids compressé et le coût d'une écriture, et vérifie des limites dans les contrôles GitHub.

## Socle — Achats de projet dans le solde prévu à la clôture — 22 décembre 2026

- Le solde prévu compte les achats et entrées de projet déjà saisis, financés par le cycle et pas encore réglés, dans le cycle de leur date prévue. Avant, un achat saisi n'y entrait qu'une fois payé. Les achats financés par le patrimoine, ceux d'un projet sans enveloppe et les enveloppes n'y entrent pas.
- Deux chiffres nouveaux, « Projets de la vie · à payer » et « Projets de la vie · à recevoir », calculés par `PROC_MB_sommes_periodes` et détaillés dans l'explication du solde. « À payer » et « À recevoir » restent ceux du budget de vie.
- Le résultat du cycle, la clôture et les bilans enregistrés ne changent pas. Le solde du cycle est désormais le même que dans les perspectives de trésorerie, qui ne projettent plus les achats d'un projet sans enveloppe (ils restent listés).

## Socle — Sauvegardes hors du poste et restauration éprouvée — 22 décembre 2026

- Un seul format de sauvegarde : `base:sauvegarder` et `base:mettre-a-jour` écrivent un `.dump` compressé avec son empreinte SHA-256, relu par `deploy/restore-pg.sh` (qui refusait les anciens `.sql`).
- Copier chaque sauvegarde sur un disque externe chiffré (`SOCLE_SAUVEGARDE_EXTERNE`), contrôler l'empreinte de la copie et rattraper les copies manquées (`base:copier`). Refuser le disque du poste ou un disque non chiffré ; un disque débranché ne bloque pas la sauvegarde.
- `base:eprouver` : restaurer la copie dans une base jetable et comparer toutes les tables à l'original.

## Socle — Outils de développement sans alerte de sécurité — 22 décembre 2026

- Mettre à jour les outils de construction du site (Vite 8.3.8, Angular CLI et build 22.3.2 et leurs dépendances) : `npm audit` passe de 8 alertes, dont 3 critiques, à 0. Aucune dépendance de production n'était touchée.

## Socle — Intégrité des suppressions et lisibilité des réglages — 21 décembre 2026

- Limiter le retrait des métadonnées aux objets supprimés dans la partition demandée. Annuler tout le lot si un objet manque ou appartient à un autre profil. Couvrir le refus et la conservation des deux profils par un test PostgreSQL.
- Contenir le défilement des tableaux dans leur cadre, tester quatre pages de réglages à 390 px et restituer les titres traduits dans le dictionnaire des champs et le contrôle des écrans.

## Socle — Contrôle après S5 et alignement de Mon projet de vie — 20 décembre 2026

- Rétablir les espacements des pages imbriquées, aligner le bandeau de clôture et séparer les dates des barres de versement. Adapter les bilans à la largeur disponible et les commandes de tâches et de calendrier aux écrans étroits.
- Vérifier sous Chromium la séparation des cadres Patrimoine et Objectif et projection à 390, 1 024 et 1 440 px.
- Refuser les recherches uniques ambiguës et les descriptions de détail incomplètes. Préciser les types du socle et ramener à zéro le seuil des diagnostics TS2339 et TS2345.

## Socle — Direction assistée du cœur BDD ↔ JS (Points B.1, B.3, B.4, B.5, B.6) — 21 décembre 2026

- **B.1 · Sens unique P1 sur les lectures nommées** (`lectures.mjs`, `runtime-context.mjs`, `scope.mjs`, `inspect.mjs`, `socle/index.mjs`) : suppression des 62 routes montantes `/api/bpm/*` dans les déclarations `lectures.mjs` des couches N1/N2 (`core`, `financement`, `budget`, `patrimoine`), remplacées par des `consommationsLectures` déclarées par les couches consommatrices (`budget`, `bpm`) et validées contre P1 ; fermeture du contournement P1 dans `lectureEnVigueur` via `AsyncLocalStorage` (`MODULE_SCOPE`).
- **B.3 · Source unique des clés étrangères et installateur SQL modulaire** (`declarations.mjs`, `entites.mjs`, `budget/index.mjs`, `08-procedures.sql`, `08b-cycles-procedures.sql`, `installer.mjs`) : dérivation des 37 clés étrangères intra-couche directement depuis `kindDef.references` (une seule exception transverse `CROSS_LAYER_FOREIGN_KEYS`), séparation des procédures de cycle dans `08b-cycles-procedures.sql`, et installation SQL fichier par fichier permettant à un socle N1+N2 sans `bpm` d'installer tout son cœur SQL et Financement (`FN_`).
- **B.4 · Zéro état en dur et accesseurs canoniques transverses** (`shared/etats.mjs`, `shared/listes.mjs`, `{core,budget,financement,patrimoine}/api.mjs`, `scripts/controle-etats.mjs`) : migration complète de `api/src/modules/` vers `ETATS.*`, `PREDICATS_ETATS.*` et `CODES_LISTES`, centralisation des accesseurs transverses (`openingStockCentsOf`, `projectEnvelopeIdOf`, `taskFinancialMirrorOf`, `costCenterRefOf`, `operationAccountingDateOf`, etc.), et ajout du garde-fou CI `npm run controle:etats` verrouillé au plafond `0`.
- **B.5 · Unification des catalogues en base à l'installation** (`PARAM_formules`, `PARAM_reglages`, `PARAM_listes`, `shared/listes.mjs`, `09-reglages.sql`, `calculs-serveur.mjs`, `installer.mjs`) : bascule des 36 métriques `MetricEngine` dans `PARAM_formules` (140 origines : 104 calculs + 36 métriques, éditables en SQL via `outils."FUNC_formule_sql"`), création de la table `PARAM_listes` avec clé étrangère native vers `PARAM_etats`, peuplement complet à l'installation sans écriture au démarrage Node (`aLOuverture` supprimé).
- **B.6 · Pilotage effectif `BDD → JS` à l'ouverture** (`catalogues-base.mjs`, `sgbd.mjs`, `shared/{etats,diagnostics}.mjs`, `parameters.mjs`, `listes-systeme.mjs`, `calculs-serveur.mjs`, `metrics.mjs`, `relecture.mjs`) : chargement transactionnel unique de tous les catalogues `PARAM_*` et du graphe vivant `PARAM_lectures` depuis PostgreSQL à `sgbd.open()`, pilotant les prédicats d'états, transitions, diagnostics, formules, métriques, réglages, listes système et la relecture sélective.

## Application Mes cycles — 21 décembre 2026

- Sur écran étroit, faire défiler le tableau dans sa carte au clavier ou au toucher en gardant la page alignée.

## Socle — S5a, entités et relations — 20 décembre 2026

- Générer les clés étrangères et la vue des liens cassés à partir des mêmes entités et relations. Les tables parentes sont déduites du plan.
- Rendre obligatoires les profils des lignes porteuses de liens et neuf références métier. En cas de lacune historique, conserver la ligne et interdire les nouveaux manques.

## Socle — Revue S3 et S4, modèles de calcul et présentation — 20 décembre 2026

- Graphe vérifiable des 39 lectures, y compris les réglages et formules utilisés indirectement. Les filtres SQL découlent des groupes d’états.
- Diagnostics et transitions contrôlés à partir des catalogues. Trois calculs de budget et patrimoine rejoignent le registre des formules.
- Projection des réponses imbriquées et relais commun pour les lectures, écritures, erreurs, conflits et changements de profil de plusieurs écrans MPV.

## Socle — Revue S1 et S2, installation et livraison — 20 décembre 2026

- Lancement commun des essais et de la couverture, nettoyage limité au pool courant et fermeture des connexions après un échec.
- Reprise par lots sans conversion des grands entiers en nombres JavaScript. Une table imprévue contenant des données interrompt la migration.
- Certification du paquet installé en environnement isolé, contrôle de l’attestation et refus des audits incomplets.

## Socle — Lot S3a : `PARAM_procedures`, `PARAM_familles_entrees` et cadre unique d'exécution — 20 décembre 2026

- **Généralisation du modèle `PARAM_formules` aux 27 procédures de calcul** (`base-de-donnees/objets/08-procedures.sql`, `10`–`18`) :
  - Ajout des catalogues `PARAM_familles_entrees` (12 familles mémoïsées, 1 déclaration chacune) et `PARAM_procedures` (27 procédures, colonnes introspectées depuis `pg_attribute`, 7 requêtes SQL pré-compilées à l'installation, matrice de dépendances `tablesLues` / `formulesLues` auto-calculée par `outils."FUNC_dependances_sql"`).
  - Un seul cadre invariant d'exécution `outils."PROC_executer_traitement"` (modes `'entrees'`, `'total'`, `'enregistrer'`) et un seul cadre de lot `outils."PROC_executer_lot"` (pour `PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`).
  - **−1 403 lignes nettes de plomberie PL/pgSQL supprimées** (`+457 / −1 860`) sur les 10 fichiers SQL.
  - **0 écart bit-à-bit** prouvé sur les 18 profils réels (`972/972` comparaisons SHA-256 chaud + froid) à latence quasi identique (`12,01 ms/profil`).
- **Garde-fous, dictionnaire & tests** : adaptation de `scripts/controle-procedures.mjs` (contrôle du cadre unique + déclaration `PARAM_procedures`), `base-essai.mjs` / `recharger.mjs`, régénération `docs/FORECAST-CHAMPS.csv`, requête de contrôle ajoutée à `docs/FORECAST-CONTROLES.sql` et nouvelle suite `api/test/param-procedures.test.mjs`.

## Socle — Lot S2b : déploiement unifié (`livrer:deployer`), supervision cache SQL et exploitation — 20 décembre 2026

- **Déploiement unifié, sécurisé et réversible `npm run livrer:deployer`** (`scripts/livraison/deployer.mjs`) : déploie indifféremment depuis le paquet local certifié (`--source local`, vérification cryptographique SHA-256 de `attestation-livraison.json` + `.tar.gz`) ou depuis GitHub (`--source github`), vers le Mac (`--cible mac`) ou tout serveur Linux `systemd` + PostgreSQL 16+ (`--cible serveur`, avec `--a-blanc`). Inclut `preflight` (Node ≥ 22.22, PostgreSQL ≥ 16, `pg_dump`, `psql`, espace disque, `site.env`), sauvegarde horodatée, `base:mettre-a-jour` conditionnel (en conservant `<base>_avant_<date>`), `base:verifier`, `base:preparer`, sondes `/healthz` + `/api/health` + `/`, et rollback automatique en cas d'échec.
- **Supervision du cache SQL sur `GET /api/admin/runtime`** : ajout de `SgbdEngine.cacheStats()` (`api/src/socle/data/engines/sgbd.mjs`) et exposition du bloc additif `cacheSql` (`empreintes`, `lancements`, `tuplesMorts`, `tailleOctets`) dans `api/src/http.mjs`.
- **Planification nocturne & fiabilisation restauration** : modèles `deploy/rjs-forecast-preparer-nuit.{service,timer}` (`systemd`), `deploy/com.rjsconseil.rjs-forecast.{preparer-nuit,site}.plist` (`launchd` macOS) ; correctif `deploy/restore-pg.sh` (`PARAM_tables`/`PARAM_partitions`, contrôle SHA-256 indépendant du dossier, `base:verifier`) couvert par un test automatisé complet de `backup-pg.sh` + `restore-pg.sh` dans `api/test/livraison-deployer.test.mjs`.

## Socle — Lot S2a : certification boîte noire (*clean-room*), migrations déclaratives et pool de schémas — 20 décembre 2026

- **Certification boîte noire `npm run livrer:certifier-installation`** (`scripts/livraison/certifier-installation.mjs`, `scripts/livraison/attestation.mjs`, branchée dans `livrer:certifier -- --clean-room` et sur un nouveau job CI `clean-room`) : export strict `git archive` (0 reliquat local) → `npm ci` + `npm ci --prefix web` → installation base PG vierge (`base:installer`, `base:verifier`, `base:champs -- --verifier`) → répétition de migration `rechargerDepuis` sur base témoin peuplée → `npm run build` + `deploy:check` → démarrage réel `npm run start:production` (`SOCLE_AUTH=required`, `SOCLE_USE_MANIFEST=1`) et 12 sondes HTTP (+ `e2e:auth`) → émission de `attestation-livraison.json` scellée SHA-256 (archive, commit, `@installation`, manifeste).
- **Modularisation de `base-de-donnees/installation/recharger.mjs` (1 061 → 105 L)** : extraction en cadre invariant + registre déclaratif sous `base-de-donnees/installation/migrations/` (`introspection.mjs`, `financement-fn.mjs`, `normalisation-jsonb.mjs`, `index.mjs`), vérifié à 0 écart sur copie réelle de `rjs_forecast`.
- **Pool de schémas pré-installés (`SOCLE_ESSAI_POOL`) dans `base-de-donnees/installation/base-essai.mjs`** : réutilisation inter-processus sécurisée avec réinitialisation sélective `TRUNCATE` des seules tables non vides, pile `beforeEach`/`afterEach` dans `api/test/helpers.mjs`, purge finale dans `test-api.mjs` / `api-coverage-threshold.mjs` et réglages PG CI non-durables dans `.github/workflows/ci.yml`.
- **Tests dédiés** : `api/test/livraison-cleanroom.test.mjs` (scellage/altération attestation, propreté archive, registre migrations, pool + purge).

## Socle — Lot S1b : assainissement documentation, exploitation et garde-fou liens cassés — 20 décembre 2026

- **Correction de `docs/DEPLOIEMENT.md` et `deploy/preparer-nuit.sh`** : suppression de la contradiction sur la création des tables au démarrage (`npm run base:installer` obligatoire), ajout des variables d'exploitation manquantes (`SOCLE_AUTH_SECRET_PREVIOUS`, `SOCLE_PG_URL_ESSAIS`, `SOCLE_PARTITION_CACHE`, `SOCLE_LOG_LEVEL`, `SOCLE_METRICS_TOKEN`), documentation de `deploy/preparer-nuit.sh` (avec `PROC_FN_lot`) et de `npm run livrer:certifier`.
- **Zéro lien local cassé + garde-fou CI** : correction de `docs/ARCHITECTURE.md`, `docs/REGISTRE-DECISIONS-ARCHITECTURE.md`, `docs/MON-PROJET-DE-VIE.md`, `docs/calendar/INSTANCES.md`, `docs/sections/_gabarit.md`, `docs/socle/integrite-des-commandes.md` ; ajout de `verifierLiensDocs()` dans `scripts/livraison/certifier.mjs` (`--securite` en CI) et `api/test/livraison-certifier.test.mjs`.
- **Refonte `README.md` et `web/README.md` + archivage** : alignement complet sur l'état PostgreSQL / 12 modules / `livrer:certifier` et archivage sans perte des 18 notes historiques de novembre 2026 dans `docs/archives/historique-2026-11/`.

## Socle — Lot S1a : vélocité tests/CI, contrats Financement (`FN_`), cliquets & `livrer:certifier` — 20 décembre 2026

- **Accélération massive des tests API & de la persistance** : fermeture automatique des socles et schémas d'essai (`after()` dans `api/test/helpers.mjs` + `SOCLE_PG_IDLE_TIMEOUT_MS=500` dans les lanceurs, éliminant les 30 s d'attente fantôme en fin de fichier), écriture groupée `jsonb_to_recordset` pour `PARAM_lancements` (`pg-screens.mjs`) et `PARAM_formules` (`calculs-serveur.mjs`), et mémoïsation intra-processus de `champs-saisis.mjs`.
- **Contrat exécutable `POST`/`PUT` étendu aux 12 écritures `/api/financement/*`** (`api/scripts/ecritures-contrat.mjs`, `api/test/contrat/ecritures-api.json` : 39 → **51** routes critiques ; plancher `contrat-additif.test.mjs` porté à ≥ 50 + 12/12 `FN_`).
- **Serrage des cliquets** : `controle:textes` `phrasesCoupees` 145 → **110**, `controle:acces` `indexDirect` 112 → **110**, `api:check` `SOCLE_TYPE_CEILING` 123 → **75** (réel **72**), couverture Web `70/66/62/60 %` → **74/71/65/64 %**.
- **Socle du pipeline de certification `npm run livrer:certifier`** (`scripts/livraison/certifier.mjs`, `api/test/livraison-certifier.test.mjs`, branché sur le job CI `api` en mode `--securite`) : porte sécurité (garde `site.env`, 0 secret suivi dans Git, `npm audit --omit=dev`, intégrité `deploy-check.mjs`), garde-fous statiques, base vierge, tests API/Web, build, seeds et E2E.

## Socle — dictionnaire SQL auto-généré et maintenable (`base:champs`, clôture E14) — 20 décembre 2026

- **Générateur déterministe `npm run base:champs`** (`base-de-donnees/scripts/champs.mjs`) : régénère `docs/FORECAST-CHAMPS.csv` directement depuis une installation vierge de `base-de-donnees/` (139 objets catégorisés : 49 collections, 12 tables techniques `PARAM_`, 27 tables d'entrées et 27 tables de résultats de procédures, 24 vues `VIEW_` ; 1 992 champs).
- **Verrouillage anti-dérive en CI** : vérification `npm run base:champs -- --verifier` dans le job `api` de `.github/workflows/ci.yml` (sur la base `socle_installation`) et dans `api/test/champs-base.test.mjs`, qui exécute également toutes les requêtes de contrôle de `docs/FORECAST-CONTROLES.sql`.
- **Documentation alignée (clôture E14)** : mise à jour de `docs/FORECAST-SQL.md`, `docs/FORECAST-CONTROLES.sql` (`VIEW_`), `base-de-donnees/README.md`, `docs/ARCHITECTURE.md` et `docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md`.

## Socle — connecteur partagé (3c)

- La connexion MPV, les modèles et les brouillons vivent dans `platform/connexion`. Les tests API vérifient les verbes et les chemins publiés. Les tests Angular vérifient le contrat d’erreur commun dans les deux sens.

## Socle — élagage de la copie MPV (3b)

- Suppression de 16 composants sans consommateur. Le catalogue conserve ses métadonnées et chaque destination native fait l’objet d’un test de chargement. Voir [l’audit](docs/MPV-AUDIT-COMPOSANTS.md).

## Socle — séparation de la présentation MPV (3a)

- Deux points d’entrée explicites, connexion et composants. Les cinq pages natives et le cadre délèguent les accès à BpmApi à des contrôleurs sans rendu.

## Applications autonomes — migration du cadre (E9, 2b)

- Les cinq sections et le registre passent par `platform/cadre`. La palette de Mon projet de vie ouvre Mes projets (PRINCE2) sur `/mes-projets`.

## Socle — cadre des applications autonomes (E9, 2a)

- Le contexte, les lectures et les inscriptions passent dans `platform/cadre`. Les anciens imports restent compatibles.
- Un espace autonome peut déclarer un raccourci dans la palette de Mon projet de vie.

## Grand noyau (socle) : optimisations des procédures, lots, observabilité et cache — 18 décembre 2026

- **Empreinte commune mémoïsée par famille** (`08-procedures.sql`, `10-financement.sql` à `17-perspectives.sql`) :
  `outils."FUNC_entrees_famille"`, `outils."FUNC_jeton_memoisation"` et `outils."FUNC_figer_entrees"` mémorisent
  l'agrégat md5 des entrées communes dans un GUC transactionnel `rjs_entrees.<famille>` (isolé par schéma, profil et
  jeton de lot) en lecture seule et dans les lots figés (`PROC_{CL,MB,MP}_lot`, relecture avant `COMMIT`, enregistrement
  groupé), sans jamais mémoïser en transaction d'écriture libre. Sur la copie réelle de la base (972 combinaisons,
  3 376 lignes, 0 écart) : 27 procédures à chaud **12,79 ms → 8,04 ms (-37,1 %)**, à froid **45,66 ms → 38,31 ms (-16,1 %)** ;
  `EXPLAIN (ANALYZE, BUFFERS)` : 1er appel `7,78 ms` (`1 717` blocs) → 2e appel `0,08 ms` (`19` blocs).
- **Relectures ciblées sur brouillon** (`data-manager.mjs`, `screen-data.mjs`, `lectures.mjs`, `sgbd.mjs`) :
  `#apercuDe` ne relit plus que le lot demandé `[nom]` au lieu des 39 lors d'un aperçu de brouillon (`stats.relecturesBrouillon`
  et `stats.lotsRelusBrouillon`).
- **Enregistrement en arrière-plan groupé et dédupliqué** (`pg-screens.mjs`, `sgbd.mjs`) : les lancements d'un même
  profil après écriture ou lecture sont regroupés en une seule transaction `REPEATABLE READ` (avec jeton figé) et
  dédupliqués par `(userId, day, procedure, empreinte)`.
- **Préparation de nuit** (`base-de-donnees/installation/preparer.mjs`, `npm run base:preparer`, `deploy/preparer-nuit.sh`) :
  exécute `PROC_{CL,MB,MP}_lot` en mode `'enregistrer'` à chaud pour pré-remplir les tables de résultats avant le
  changement de jour (1,31 s pour 18 profils / 486 empreintes ; 27/27 réutilisées dès la première lecture du matin).
- **Observabilité complète** (`pg-screens.mjs`, `sgbd.mjs`) : `PARAM_lancements` trace désormais aussi le mode
  `'enregistrer'` (durée, issue, lignes), et `poolStats()` expose `enArrierePlan`.
- **Préfixes de pages resserrés** (`bpm/lectures.mjs`, `budget/lectures.mjs`) : remplacement du préfixe large `/api/bpm`
  sur les 13 lectures concernées par les routes exactes qui les consomment (0 lot sur `/api/bpm/cost-centers`).
- **Maintenance du cache** (`outils."PROC_nettoyer_cache"`, `npm run base:nettoyer`, autovacuum dédié dans `installer.mjs`,
  métriques `cache` dans `base:verifier`) : purge du journal `PARAM_lancements` au-delà de la rétention et suppression
  des lignes orphelines dans `PARAM_empreintes` et `<SEC>_{ent,res}_*`.

## Grand noyau (socle) : fin de la famille BPM, règlements par cycle calculés par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, partie 7f : garde-fou bpm 8 → 0 (total 9 → 1 : reste
  l'horizon de la météo, gardé en JavaScript).
- `18-reglements-cycles.sql` : `FUNC_MP_reglements_cycles` / `PROC_MP_reglements_cycles` (réglé de chaque projet par
  source de financement et par période du cycle), lecture `reglementsCycles`, appelée par `PROC_MP_lot`.
- Registre, flux des projets, perspectives financières, actions du cycle et attendu après clôture : les totaux des
  lignes déjà lues deviennent des fonctions pures (`totauxDuRegistre`, `groupesDuRegistre`, `totauxDesFlux`,
  `cycleDeTresorerie`, `resumeDesActions`, `regrouperLesActions`, `attenduApresCloture`…).

## Grand noyau (socle) : perspectives du budget calculées par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, partie 7e : les perspectives
  (`bpm/reads-outlook.mjs` : impact par budget, échéances, repères de dépense, budget type, projection) ne calculent
  plus rien sur les données elles-mêmes (garde-fou bpm 16 → 8).
- `17-perspectives.sql` : `FUNC_MB_impact` / `PROC_MB_impact` (par période et par budget : reçu, dépensé, net, à
  recevoir, à payer, net attendu) et `FUNC_MB_perspectives` / `PROC_MB_perspectives` (somme des plafonds du budget de
  vie, solde prévu des échéances, non réalisé, cibles des objectifs datés). Lectures `impactBudgets` et `perspectives`,
  appelées par `PROC_MB_lot`. La vue des bilans donne aussi la moyenne des résultats des cycles clos (`averageCents`,
  lecture `cycles`).
- Repères de dépense, jalons de la projection, apport proposé, écarts et estimation du stock deviennent des fonctions
  pures.
- Relevés sur la copie de la base et sur un foyer d'essai (2 dates, 0 écart) : `releves-perspectives-en-base.md`.

## Grand noyau (socle) : postes et plafonds du budget de vie calculés par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, partie 7d : les pages Postes, Entrées, détail d'un
  poste, Plafonds et revue des plafonds ne calculent plus rien elles-mêmes (garde-fou bpm 25 → 16).
- `16-postes.sql` : `FUNC_MB_postes` / `PROC_MB_postes` (chaque poste de chaque période lisible : payé, reste à payer,
  non réalisé, prévu, engagé, plafond du budget et plafond de la période — figé par la clôture —, marges, consommation,
  part du poste ; postes retirés encore portés par une ligne) et `FUNC_MB_postes_totaux` / `PROC_MB_postes_totaux`
  (base des parts, reste non dépensé et sa part, sommes par sens, postes plafonnés, à compenser, marge restante).
  Lectures `postes` et `postesTotaux`, appelées par `PROC_MB_lot`.
- Les faits d'une charge récurrente (rang, montant par an, moyenne mensuelle) et les mois écoulés deviennent des
  fonctions pures (`faitsDeRecurrence`, `moisEcoules`).
- Relevés sur la copie de la base et sur un foyer d'essai (2 dates, 0 écart) : `releves-postes-en-base.md`.

## Grand noyau (socle) : synthèse et financement des projets de la vie calculés par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, partie 7c : la page des projets (`bpm/projects.mjs`)
  ne calcule plus rien elle-même (garde-fou bpm 30 → 25).
- `15-projets-finances.sql` : `FUNC_MP_vie_synthese` / `PROC_MP_vie_synthese` (une ligne par budget du projet de vie :
  projets, financés, en déficit, attribué, réglé, dépassements autorisés et facturés, parts, disponible, reste, réglé
  sur la période, facturable, demandes en attente) et `FUNC_MP_vie_financement` / `PROC_MP_vie_financement` (financement
  de chaque projet par période sur les 12 dernières périodes, et total par période). Lectures `vieSynthese` et
  `vieFinancement`, appelées par `PROC_MP_lot`.
- Budget du projet de vie : engagé, reste, non engagé et charges hors parts deviennent les métriques
  `bpm.engageBudgetVie`, `bpm.resteBudgetVie`, `bpm.nonEngageBudgetVie`, `bpm.chargesHorsParts` (retirées du catalogue
  `projets.*`).
- Relevés sur la copie de la base (2 dates, 0 écart) et sur un foyer d'essai avec dépassements (0 écart) :
  `releves-projets-finances-en-base.md`.

## Grand noyau (socle) : résultats des cycles, plan d'excédent et projets financés calculés par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, partie 7b bis : la page projet de vie ne calcule
  plus rien elle-même (24 calculs → 1).
- `14-projet-de-vie.sql` : `FUNC_CL_vie_resultats` / `PROC_CL_vie_resultats` (épargne visée de chaque clôture — objectif
  d'excédent, sinon épargne figée à la clôture ou dans son bilan, sinon celle du budget —, atteinte selon
  `seuil.epargne.atteinte`, nombre, atteints, total et moyenne par liaison) et `FUNC_CL_vie_projets` /
  `PROC_CL_vie_projets` (réglé de chaque projet par période, pris sur le patrimoine). Lectures `vieResultats`,
  `vieProjets`, lancées par `PROC_CL_lot`.
- `11-budget.sql` : `FUNC_MB_progression_excedent` rend aussi le plan de l'objectif d'excédent (objectif à date, écart,
  en avance, cycles restants, reste à constituer, requis par période, période de fin, atteint) avec les formules de
  Réglages ; la page des directives garde sa forme.
- L'écart au budget initial lit la métrique `bpm.ecartResultat` (même formule, enregistrée à chaque clôture) ; le
  calcul en double `cycle.ecartAuBudgetInitial` est retiré du catalogue. Le seuil « solde sous le budget initial » et
  l'atteinte du cycle en cours passent par deux fonctions pures (`manqueSurLeBudgetInitial`, `atteint`).
- Reste 1 calcul : « attendu après la clôture » additionne deux chiffres figés à la clôture d'une période close ; il
  passera en base avec les chiffres enregistrés des clôtures.
- Relevés sur la copie : 56 693 valeurs, 0 écart (et 56 791 avec un objectif d'excédent ajouté) ;
  `/mnt/project-files/revue-modele/releves-resultats-cycles-en-base.md`. Garde-fou : bpm 31 → 30.

## Grand noyau (socle) : page projet de vie calculée par la base (cycle, charges, échéances) — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, partie 7b : `base-de-donnees/objets/14-projet-de-vie.sql`
  calcule le cycle de chaque période lisible (entrées prévues, reçues, d'avance, écart des reçues, échéances non
  réalisées, entrées en retard, périodes à clore), les charges indispensables et courantes par poste (réglé, reste,
  prévu, plafond, marge, dépassement, retards) avec le total de chaque nature et sa moyenne mensuelle, et les
  échéances à traiter. Procédures `PROC_CL_vie_cycle`, `PROC_CL_vie_natures`, `PROC_CL_vie_a_traiter` (dans
  `PROC_CL_lot`), lectures `vieCycle`, `vieNatures`, `vieATraiter`. `life.mjs` présente ces lignes.
- Les jours de la période passent par la fonction pure `joursDeLaPeriode`.
- Correction : quand seule la partition système change, les lots de la base d'un compte ne sont plus repris si les
  réglages ont changé (les procédures les lisent) ; un réglage modifié est donc pris en compte à la lecture suivante.
- Calculs JavaScript : bpm 34 → 31 (total 35 → 32) ; `lifeManagement` 37 → 24, `natureBlock`, `gapOf`,
  `unrealizedText` retirés. Copie de la base : 56 693 valeurs, 0 écart.

## Grand noyau (socle) : contrôles de type et petites conversions du BPM hors JavaScript métier — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **BPM**, première partie (PR 7a) : les contrôles de type
  restants passent par la validation commune (`socle/validation.mjs` : `entierBorne`, `entierBorneArrondi`,
  `entierDAdresse`, `nombreSaisi`, `nombreOuNull`, `nombreDeLigne`) ; une enveloppe attribuée se lit sur la colonne
  typée (`allocationCents` non nul), plus par `Number.isInteger`.
- Petites conversions : centimes ↔ euros par `cents` / `euros`, jours restants du cycle par la fonction pure
  `joursRestants` (`socle/clock.mjs`), année d'une date par `anneeDe`.
- Calculs JavaScript : bpm 44 → 34 (total 45 → 35) ; contrôles de type bpm 20 → 0, réglages 3 → 0 (total 23 → 0).

## Grand noyau (socle) : patrimoine sans calcul métier en JavaScript, calendrier hors programme — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **Patrimoine** : les conversions centimes → euros passent par
  la fonction pure `euros` (`socle/clock.mjs`), l'année d'une date par `anneeDe`, le pourcentage saisi par la
  validation commune `percent` (`socle/validation.mjs`), le montant d'une capitalisation par `integer`. Les chiffres du
  patrimoine viennent des lectures `wealth` et `running` (base) ; la projection reste une simulation pure (formules de
  Réglages).
- Garde-fou `controle:calculs-js` : le calendrier est un module d'affichage des flux (décision du 18/12) ; il sort du
  programme et se compte à part (« affichage »), sans plafond.
- Calculs JavaScript : patrimoine 4 → 0 (total 52 → 45, calendrier 3 sorti) ; contrôles de type du patrimoine 11 → 0
  (total 56 → 23, calendrier 22 sorti).

## Grand noyau (socle) : clôture du cycle et météo calculées par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **Cycle**, seconde partie (clôture et météo) :
  `base-de-donnees/objets/13-cloture.sql` choisit les points du cycle à clore (échéances prévues du budget de vie et des
  projets financés par le cycle, échéances écartées, décisions de financement), leur état, leur report et leur écart au
  prévu ; il compte les points par état et par groupe, la part traitée, les règlements différents du prévu ou faits
  après le dernier jour, les mouvements sans poste, les jours de la période et les cycles de report ; il calcule ce que
  la clôture laisse au cycle suivant (échéances récurrentes, ponctuelles, des projets, points reportés, total et solde
  selon les formules de Réglages). Trois procédures au mécanisme commun (`PROC_CL_cloture_points`, `PROC_CL_cloture`,
  `PROC_CL_cloture_impacts`, ajoutées à `PROC_CL_lot`), lectures nommées `cloturePoints`, `cloture`, `clotureImpacts`.
- La page « Clôture du cycle » présente ces lignes (libellés, dates d'ouverture et de clôture, explications) sans rien
  choisir, compter ni additionner ; les décisions de report et la finalisation lisent les mêmes lignes (brouillon relu
  par la base). Le contrat de clôture et la météo passent par des fonctions pures (centimes, stock après versement,
  flux signés, reste vers le cap).
- Calculs JavaScript : cycle 9 → 1 (total 60 → 52) ; contrôles de type du cycle 1 → 0 (total 57 → 56). Reste pour la
  famille Cycle : les horizons des prévisions de la météo, qui additionnent les évènements du moteur de calendrier
  (PR 6, famille Calendrier).

## Grand noyau (socle) : bilans des cycles et périodes calculés par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **Cycle**, première partie (périodes et bilans) :
  `base-de-donnees/objets/12-bilans.sql` calcule chaque bilan de cycle qui n'est pas enregistré à la clôture (flux,
  dépenses par nature, projets de la vie par source de financement, postes qui ont le plus dépensé, postes des projets,
  plafonds dépassés, échéances non réalisées et ouvertes, plus grosse dépense, décisions de financement, projets dotés,
  résultats des autres cycles clos), les totaux des bilans, le réglé de chaque projet sur les cycles clos et ouverts et
  la tendance des résultats de la météo. Cinq procédures au mécanisme commun (`PROC_CL_bilans`, `_projets`, `_postes`,
  `_totaux`, `_registre`, ajoutées à `PROC_CL_lot`), lectures nommées `bilans`, `bilansProjets`, `bilansPostes`,
  `bilansTotaux`, `bilansRegistre`. Deux fonctions communes de la section Budget, `FUNC_MB_lignes_reglees` et
  `FUNC_MB_lignes_prevues`, rendent les lignes du registre (poste, nature, statut) ; elles serviront aux familles suivantes.
- Le site compose les bilans et leurs faits marquants à partir de ces lignes et des métriques administrées du cycle ;
  il n'additionne plus rien. Les formules de Réglages (patrimoine.*, projets.*, budget.*) sont appliquées en base.
- Périodes du cycle : bornes, période suivante et numéros des cycles enregistrés passent par des fonctions pures
  (`periodOfRank`, `periodAfterKey`, `periodsBetween`) ; l'interface d'essai du middleware Cycle valide ses entrées avec
  les validations communes (`isCalendarDate`, `entierPositif`, `nombreDAdresse`).
- Réglages de type liste (postes standard, charges indispensables) lisibles en SQL (`outils."FUNC_reglage"`) ; les
  lectures nommées acceptent les colonnes `text[]`.
- Calculs JavaScript : cycle 18 → 9 (total 69 → 60) ; contrôles de type du cycle 9 → 1 (total 65 → 57). Accès directs
  à l'état 140 → 138. Restent pour la famille Cycle : clôture et météo (PR 5b).

## Grand noyau (socle) : sommes du budget et contrôles de règlement calculés par la base — 18 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **Budget** : `base-de-donnees/objets/11-budget.sql` calcule, pour chaque budget et chaque période de cycle (jusqu'à la fin de la fenêtre des échéances, jour + 3 ans, pour les périodes à venir), les entrées et charges réglées, prévues, restantes et réglées d'avance, les flux des projets imputés au cycle, le prélevé sur le patrimoine, le réglé d'un projet et ses mouvements sans tâche (`PROC_MB_sommes_periodes`, lecture `sommesPeriodes`), et la progression de l'objectif d'excédent (`PROC_MB_progression_excedent`, lecture `progressionExcedent`) ; lot de section `PROC_MB_lot`.
- Contrôles d'un règlement (`settlementGuard`, `fundSettlement`) : ils s'appliquent désormais **juste après l'écriture du règlement** dans le brouillon ; la base relit les chiffres du projet avec ce règlement (`PROC_MP_financement_reglements`, lecture `financementReglements` : réglé de la tâche et du projet, part nécessaire, dépassements). Le financement rend aussi l'écart plafond − parts, ce qu'il faut garder ou rendre à l'abandon et « toutes les tâches terminées ».
- Calculs JavaScript : budget 9 → 0, financement 2 → 0 (total 80 → 69) ; contrôles de type du budget 2 → 0 (total 67 → 65). Accès directs à l'état 144 → 140.
- Seule différence de détail : pour un règlement **déjà validé** que l'on revalide (tâche ou sens changé), le « déjà réglé » montré dans le message de dépassement exclut maintenant ce règlement ; pour un nouveau règlement rien ne change.
- `FUNC_MB_sommes_periodes` tourne sans compilation JIT (elle coûtait ~100 ms pour ~6 ms de calcul). Les périodes de `PROC_CL_periodes` sont rendues dans un ordre fixe.
- Résultats enregistrés des procédures : le mode « enregistrer » (arrière-plan) s'exécute dans une seule photo de la base (REPEATABLE READ). Avant, une écriture validée entre la lecture des entrées et le calcul pouvait ranger un résultat sous l'empreinte d'un autre état, réutilisé à tort quand cet état revenait (vu en CI : tâche terminée, rouverte puis terminée, « part entièrement consommée »).
- Test d'interface « Projets de la vie » : après « autoriser le dépassement », la part est rejouée par une seconde écriture ; le test attend (5 s au plus) que l'API la voie avant de juger. Depuis la PR du financement (commandes relues par la base, un peu plus longues), il la lisait parfois trop tôt : l'interface de main était en échec.
- Copie de la base de Roosevelt : 728 valeurs (chiffres BPM de chaque période, registre, fiche du projet, contrôles) identiques avant/après, 24 vues identiques ; relevés dans `revue-modele/releves-budget-en-base.md`.

## Grand noyau (socle) : financement des projets calculé par la base — 17 décembre 2026

- Programme « zéro calcul métier en JavaScript », famille **Financement** : les chiffres de l'enveloppe d'un projet de la vie (plafond, parts, engagé, réglé, reste, dépassements, état, déficit), ceux de chaque tâche (part, consommé, reste selon le temps ou les achats, part inutilisée) et le plan d'abandon d'un projet sont calculés par la base : procédures `PROC_MP_financement`, `PROC_MP_financement_taches`, `PROC_MP_financement_abandon` et lot `PROC_MP_lot` (`base-de-donnees/objets/10-financement.sql`), formules réglables de Réglages appliquées en SQL.
- Les commandes (enveloppe, part d'une tâche, dépassement, facturation, abandon) lisent les chiffres relus par la base **au point de la commande** : un brouillon modifié est écrit puis annulé pour que la base calcule ses lots, et la commande est rejouée avec eux (mêmes identifiants). Les garde-fous des commandes (parts au-delà du plafond, enveloppe minimale) sont des colonnes calculées par la base.
- Calculs JavaScript du financement : 13 → 2 fonctions (`fundSettlement` et `settlementGuard` restent jusqu'à la PR Budget, qui porte l'écriture des mouvements) ; contrôles de type 3 → 0. Accès directs à l'état 147 → 144.
- Contrôles d'intégrité : le contrôle « parts dans le budget autorisé » se fait dans la vue d'un user ; sur la vue complète il est noté « non exécuté ».
- Copie de la base de Roosevelt : 461 valeurs de financement identiques avant/après, 24 vues identiques ; relevés dans `revue-modele/releves-financement-en-base.md`.

## Grand noyau (socle) : test « Projets de la vie » stabilisé — 17 décembre 2026

- `e2e/projets.e2e.mjs` jugeait parfois un règlement « non enregistré » alors que l'API l'avait écrit : « réseau au repos » arrivait avant l'écriture. Le test attend désormais (5 s au plus) que l'API voie la ligne réglée avant de juger. Constaté aussi sur `main` (1 lancement sur 4) ; avec la correction, les lancements passent.

## Grand noyau (socle) : réglages et formules de Réglages lus en base — 17 décembre 2026

- Fondation du programme « zéro calcul métier en JavaScript » : les procédures de calcul en base lisent elles-mêmes les réglages et appliquent les formules réglables de Réglages, avec le même résultat que le JavaScript.
- Formules : `shared/calc/formula-sql.mjs` traduit une formule (langage de `formula.mjs`) en expression SQL numeric, mêmes règles (valeur inconnue qui se propage, division par zéro inconnue, comparaisons à 1 ou 0, arrondi comme `Math.round`). Catalogue `PARAM_formules` (table de base) : traductions d'origine écrites par le site à l'ouverture, celle d'une formule réglée dans la transaction qui l'enregistre (écritures dérivées du moteur `sgbd`). Fonctions `outils."FUNC_formule_sql"`, `"FUNC_formule_appliquee"`, `"FUNC_calcul"`, `"FUNC_arrondi"` (base-de-donnees/objets/09-reglages.sql).
- Réglages : `PARAM_reglages` (origines des réglages simples, écrites à l'ouverture) ; `outils."FUNC_reglage"` et ses versions typées `_entier`, `_nombre`, `_texte`, `_booleen` (valeur du profil, sinon du site, sinon d'origine), type forcé à la lecture.
- Tests : concordance JavaScript ↔ SQL sur les 99 formules déclarées (valeurs d'exemple, inconnues, zéros, tirages, cas limites) ; formule réglée et remise à l'origine ; réglages du site et du profil.
- Copie de la base de Roosevelt (réinstaller puis recharger) : 24 vues identiques (lignes et valeurs), tables identiques ; 107 formules et 459 réglages écrits à l'ouverture. Relevés : `revue-modele/releves-reglages-en-base.md`.

## Grand noyau (socle) : garde-fou « aucun calcul métier en JavaScript » — 17 décembre 2026

- Demande de Roosevelt : zéro calcul métier en JavaScript, famille par famille. `npm run controle:calculs-js` lit l'arbre syntaxique du code du site (`api/src`) et compte, par famille (budget, financement, cycle, calendrier, patrimoine, noyau, BPM, formules de Réglages), les fonctions qui calculent encore : opérations sur des valeurs, cumuls, arrondis, totaux, calculs de dates. Les fichiers techniques (validation, formats, HTTP, sécurité, supervision, outils de contrôle) sont comptés à part.
- Règle de Roosevelt : une fonction JavaScript pure et performante (dates, conversions, arrondis, petites formules à partir de ses seuls paramètres) reste en JavaScript ; seules les fonctions qui calculent à partir des données (état, brouillon, collections, lectures) doivent passer en base. Relevé de départ (types déduits par TypeScript : une concaténation de textes, un tri ou l’appel d’une fonction pure ne sont pas des calculs ; totaux et formules réglables appliqués aux données en sont) : 91 fonctions sur les données (71 fonctions pures gardées) et 70 contrôles de type (à remplacer par un type forcé dans le SQL qui renvoie la donnée). Plafond par famille dans `scripts/controle-calculs-js-plafond.json`, vérifié en CI et par `npm run check` : il ne peut que baisser (`-- --abaisser`), jusqu'à 0.

## Grand noyau (socle) : installation de la base à part, noms des objets par sorte et section — 17 décembre 2026

- Demande de Roosevelt : tout ce qui installe et met en place la base (objets SQL, déclaration du schéma, installateur, sauvegardes) quitte le code du site et vit dans le dossier racine `base-de-donnees/` : `objets/` (les 10 fichiers SQL), `schema/` (tables et colonnes déclarées), `installation/` (installateur, rechargement, version, bases d'essai), `scripts/base.mjs`, `sauvegardes/` (hors Git). Voir `base-de-donnees/README.md`.
- Le site (`api/`) ne fait plus aucune DDL : il vérifie à l'ouverture que la base a été installée par les scripts à jour (empreinte de `base-de-donnees/` dans `PARAM_store`), sinon il refuse de démarrer (`BASE_NON_INSTALLEE`). Une écriture avec un champ sans colonne installée est refusée. Garde-fou : `npm run controle:procedures` compte les DDL du site (0).
- Mise à jour d'une base existante = réinstaller puis recharger (choix de Roosevelt) : `npm run base:mettre-a-jour` sauvegarde la base, en installe une neuve avec les scripts à jour, y recharge les données table par table (lignes + md5 comparés), vérifie, puis échange les deux bases ; l'ancienne est gardée sous `<nom>_avant_<date>`. Autres commandes : `base:installer`, `base:sauvegarder`, `base:verifier`.
- Les tests, jeux d'essai et e2e travaillent sur des bases installées par les mêmes scripts ; la CI installe en plus une base vide de bout en bout et la vérifie.
- Règle de nommage des objets en base : la sorte, puis la section — `PROC_<SEC>_…`, `FUNC_<SEC>_…`, `VIEW_<SEC>_…`, `TRIG_PRE_/TRIG_AFT_/TRIG_UPD_<SEC>_…` ; boîte à outils `outils."FUNC_…"`. Les 73 objets `forecast_*` / `CL_*` sont renommés (ex. `forecast_mouvements` → `VIEW_MQ_mouvements`, `CL_periodes` → `PROC_CL_periodes`). Inscrite dans CLAUDE.md, docs/PROCEDURES.md et vérifiée par `controle:procedures`.
- Copie de la base réelle : 24 vues avec les mêmes lignes et les mêmes valeurs, toutes les tables rechargées à l'identique, 11 856 valeurs d'écrans identiques (hors horodatages des écritures du relevé). Les tables d'essai `SY_essai_*` ne sont pas reprises (elles restent dans l'ancienne base et la sauvegarde).
- Corrigé au passage : l'aperçu des plafonds pour le règlement d'une échéance ne recopie plus les champs propres de la récurrence (cadence, première et dernière date) dans l'opération.

## Grand noyau (socle) : chiffres toujours calculés par la base, jumeaux JavaScript supprimés — 17 décembre 2026

- Demande de Roosevelt : les calculs passent par la base, donc le JavaScript qui refaisait le même calcul et les filtres JS jumeaux des filtres SQL sont supprimés. Retirés : les calculs « sur brouillon » des 13 lectures nommées (`cles`/`ligne` des `lectures.mjs` de budget, bpm, core et patrimoine), `socle/data/filtres.mjs` et `socle/data/lectures-regles.mjs`.
- Après chaque écriture, la base relit les lots des profils écrits dans la même transaction, avant le COMMIT, et la vue publiée les reçoit (`sgbd.commit({ lots })`). Hors GET, toutes les lectures du profil sont préparées.
- Une commande qui lit un chiffre sur son brouillon déjà modifié : la base écrit le brouillon dans une transaction annulée (ROLLBACK), relit ses lots, puis la commande est recalculée avec eux et les mêmes identifiants (`rejeu-ids.mjs`). Les aperçus (`om.simulate`, aperçu d'une saisie, aperçu des plafonds) passent par la même écriture annulée (`store.apercu`) et deviennent asynchrones.
- Vue complète (administration, exports, scripts) : les lots de chaque user sont réunis. Un lot absent est une erreur explicite (`LOTS_ABSENTS`), il n'y a plus de calcul de secours. Les tâches d'arrière-plan des procédures passent l'une après l'autre (une connexion).
- Copie de la base réelle : 11 856 valeurs identiques entre main et cette PR (14 écrans, aperçu d'une saisie, aperçu des plafonds, deux écritures puis les mêmes écrans) ; seuls les horodatages de création diffèrent. Le SQL ne change pas (commentaires seulement).
- Reste en JavaScript, pour une prochaine étape : les dates d'échéance hors de la fenêtre de ±3 ans (`occurrenceDates`) et les périodes de cycle calculées hors de la lecture `periodes` (`cycle/periods.mjs`).

## Grand noyau (socle) : PostgreSQL, seul moteur de données — 17 décembre 2026

- Décision de Roosevelt : à partir de ce point, PostgreSQL est le seul moteur, sur le poste comme en ligne. Retirés : le moteur SQLite (`engines/sqlite.mjs`), le moteur de fichiers JSON (`engines/json-files.mjs`) et son verrou (`lock.mjs`), la reprise SQLite → PostgreSQL (`sqlite-to-pg.mjs`), l'import historique du site de référence (`import-rjs-forecast.mjs`, fait le 4 novembre, il écrivait dans le fichier JSON), les réglages `SOCLE_DATA_ENGINE` et `J1_DATA_FILE`.
- Bases d'essai (`api/src/socle/data/base-essai.mjs`) : tests, jeux d'essai, e2e, recette 30 cas, mesure de charge et poste de travail d'application ouvrent chacun un schéma jetable `essai_…` dans la base de test `SOCLE_PG_URL_ESSAIS`, effacé à la fin. La base du site (`api/data/site.env`) est toujours refusée, comme la remise à zéro de recette sur elle. Les scripts d'assemblage (manifeste, contrat, carte, pilotage) n'ouvrent plus de base (`createSocle({ sansBase: true })`).
- Gardés : les calculs JS des lectures nommées, renommés « calculs sur brouillon » (ex-« calculs de secours ») : ils servent au brouillon d'une commande, que la base n'a pas encore vu. Les commentaires SQL qui les nomment changent, d'où une réinstallation des vues au premier démarrage (sans effet sur les données).
- Connexion exigée : `SOCLE_AUTH_SECRET` est obligatoire (avant : seulement avec PostgreSQL) ; en mode local, un secret tiré au hasard à chaque démarrage remplace le fichier de secret posé à côté des données.
- Tests propres à SQLite ou aux fichiers JSON retirés (un seul écrivain SQLite, migrations depuis les fichiers 0.2 et 0.5, import JSON, instantané de fichier) ; ceux qui valaient pour les deux moteurs tournent sur PostgreSQL (écrivain étranger, révisions par opération, rechargement à l'identique). CI : PostgreSQL pour l'API et pour les tests d'interface.

## Grand noyau (socle) : domaine PARAM_ pour la technique du site — 17 décembre 2026

- Les tables techniques passent de SY_ à PARAM_ : `PARAM_store`, `PARAM_tables`, `PARAM_journal`, `PARAM_limites` (ex-SY_throttle), `PARAM_partitions`, `PARAM_colonnes` (ex-SY_payload_columns). SY_ ne garde que les comptes, REG_ les réglages. À l'ouverture, une base aux anciens noms est renommée (tables, index, séquences, catalogue des colonnes), rien n'est copié ni effacé, dans les deux moteurs (`tables-techniques.mjs`).
- Nouveaux catalogues : `PARAM_objets_sql` (vues, fonctions, procédures, tables et index installés, avec leur fichier et la version du code) et `PARAM_lectures` (lectures nommées, procédure appelée, paramètres, texte SQL).
- Copie de la base réelle : les 6 tables gardent leurs lignes et leurs valeurs (empreintes md5 identiques, sauf les 7 lignes du catalogue des colonnes qui nomment désormais PARAM_journal) ; 13 lectures d'écran identiques ; 73 objets SQL et 13 lectures catalogués.

## Grand noyau (socle) : procédures de calcul en base, au mécanisme commun — 17 décembre 2026

- Règle de Roosevelt : tout calcul en base est une procédure préfixée par sa section, appelée `(profil, jour, mode, input_…, resultat, issue, empreinte)`. Le mode vaut `entrees` (entrées seulement), `total` (entrées puis traitement) ou `enregistrer`. Les fonctions ne servent que de compléments.
- Nouveau fichier `08-procedures.sql` : boîte à outils commune (schéma `outils` : empreinte avec la version du code, résultat à jour, verrou, notes, journal), tables `PARAM_empreintes` et `PARAM_lancements`, première procédure `CL_periodes` (entrées `CL_ent_periodes`, résultat `CL_res_periodes`) et lot `CL_lot`.
- Une lecture nommée peut appeler une procédure : si les entrées n'ont pas changé, l'écran reçoit le résultat enregistré ; sinon il reçoit le calcul tout de suite et le site l'enregistre en arrière-plan. La lecture `periodes` passe par `CL_periodes`.
- Garde-fou `npm run controle:procedures` (CI et `npm run check`) : forme des procédures, boîte à outils, tables d'entrées et de résultats, lot par section ; les vues de calcul (24) et les lectures en SELECT (12) ne peuvent que diminuer. Règles du dépôt dans `CLAUDE.md`, marche à suivre dans `docs/PROCEDURES.md`.

## Grand noyau (socle) : cycles calculés par la base et vrais entiers — 17 décembre 2026

- Nouveau fichier `07-cycles.sql` : rang, bornes, clé et identifiant (MMMAA_NNNNN) d'une période de cycle, et `forecast_periodes(profil, jour)` qui liste les périodes de chaque cycle actif jusqu'au jour donné. Mêmes règles que `cycle/periods.mjs`, vérifiées par un test de concordance sur les 28 jours d'ancrage.
- Nouvelle lecture nommée `periodes` (calcul de secours du même nom) : l'état du cycle de BPM (`cycleState`) y prend l'identifiant et l'ouverture des périodes quand la base l'a préparée.
- Vrais entiers : `anchorDay`, `dayOfMonth`, `rank`, `order` et `horizonYears` passent en `integer` (conversion au démarrage après contrôle de chaque valeur). Une ligne lue par la base est rangée par son champ `id` quand elle en a un.
- Copie de la base réelle : 24 vues, mêmes lignes et mêmes empreintes avant et après ; 12 lectures d'écran (dont tableau de bord, historique des périodes et horloge du cycle) rendent un JSON identique ; `forecast_periodes` rend NOV26_00001 et DEC26_00002 comme `CL_cycles`.

## Grand noyau (socle) : les écrans lisent les échéances calculées par la base — 17 décembre 2026

- Nouvelle lecture nommée `echeances` : les occurrences attendues des récurrences, pas encore devenues un mouvement, calculées par `forecast_echeances` sur une fenêtre de trois ans avant et après le jour de lecture (`forecast_fenetre_debut` / `forecast_fenetre_fin`). Calcul de secours du même nom dans `modules/budget/lectures.mjs`.
- `budgetLines` du service Budget (mouvements, calendrier, projection, clôture, plafonds, projets, pilotage) prend ses occurrences dans ce lot quand la base l'a préparé et que la période y tient ; sinon il les calcule comme avant. Une lecture nommée connaît désormais son jour (`jour`), et le calcul de secours le reçoit (`cles(state, jour)`).
- Copie de la base réelle : neuf lectures d'écran (budget type, mouvements, impact, pilotage, projets, patrimoine, bilans, projets de la vie, flux) rendent un JSON identique avant et après ; 360 occurrences préparées en 1 ms.

## Grand noyau (socle) : filtres standard et échéances en base — 17 décembre 2026

- Nouveau `sql/00-filtres.sql` : chaque condition qui choisit des lignes (mouvement qui compte, réglé, budget de projet, dans la période, récurrence annulée ou active, échéance dépassée, mouvement validé d'un projet, tâche terminée, états d'un dépassement, objectif visible) est une fonction SQL nommée, écrite une fois et appelée par toutes les vues et lectures. Le calcul de secours a les mêmes filtres sous les mêmes noms (`socle/data/filtres.mjs`) ; le test de concordance compare les deux sur toutes les combinaisons utiles.
- Vues et lectures réécrites : un bloc de commentaire fonctionnel au-dessus de chacune, champs listés, paramètres typés (`$1::text`, `$2::date`), en-tête `-- lecture <nom>`. Jointures revues une à une : ouvertes là où la ligne de départ doit rester sans correspondance, internes là où la ligne n'a de sens qu'avec les deux côtés. Flux du jour et calendrier lisent directement les tables (2 à 3 fois plus rapides sur la copie).
- Nouveau `sql/06-echeances.sql` : `forecast_occurrences` (dates d'une récurrence dans une fenêtre, fins de mois et 29 février compris) et `forecast_echeances` (échéances d'un profil par date prévue, mouvements et occurrences attendues, marque « dépassée »), identiques au calcul JS (`occurrenceDates`, `budgetLines`).
- Copie de la base réelle : 24 vues, mêmes lignes et mêmes valeurs avant/après (empreinte identique), 0 lien cassé, 22 garanties validées.

## Grand noyau (socle) : vrais types en base, archive data_obsolete et doublons supprimés — 17 décembre 2026

- Vrais types PostgreSQL pour chaque champ (`typeMetier` dans `pg-schema.mjs`) : `date` pour les jours, `timestamptz` pour les horodatages, `bigint` pour les centimes et les révisions. Les fonctions de date s'appliquent directement en SQL ; une date inexistante ou des centimes non entiers sont refusés (`VALIDATION`). Le moteur relit les jours en `AAAA-MM-JJ` et les horodatages au format ISO de JavaScript.
- Conversion au démarrage d'une base existante, après contrôle de chaque valeur (arrêt nommant les colonnes en cas de perte possible) ; les vues sont réinstallées, les fonctions de règles passent en `date` / `bigint`, les garanties « date » et « entier » sont remplacées par le type lui-même.
- Une clé primaire sur chaque table : le compteur anti-tentatives `SY_throttle` reçoit un identifiant technique (les 52 autres tables en avaient déjà une).
- Toutes les colonnes réellement portées par les objets sont déclarées avec leur type (opérations, cycles, postes, catégories, patrimoines, objectifs, clôtures…), même celles qui ne sont pas encore lues.
- PostgreSQL : au démarrage, la colonne `data_obsolete` (JSON gardé lors de la bascule vers les colonnes métier) est supprimée de chaque table, après contrôle : chaque clé a sa colonne, et chaque ligne a la même valeur en colonne ou une révision plus récente. Une table qui ne passe pas le contrôle garde son archive et est signalée (`pg.data_obsolete.gardee`).
- Une base encore au format historique (`data`) passe directement aux colonnes métier : `data` est supprimée après vérification, sans archive.
- Doublons retirés du modèle (`CHAMPS_RETIRES` dans `pg-schema.mjs`), jamais écrits par le code : `estimatedHours` des tâches (on garde `plannedHours`), `frequency` et `active` des récurrences (on garde `cadence`, `cancelledAt` et `endDate`). Leur colonne est supprimée au démarrage si elle est vide, gardée et signalée sinon (`pg.champ_retire.garde`).
- Essai sur une copie de la base réelle : 194 colonnes converties (2 513 valeurs relues identiques), 44 archives et 3 colonnes de doublons supprimées, 22 garanties validées (les autres sont portées par les types), 0 lien cassé, 24 vues réinstallées.

## Grand noyau (socle) : plus aucun parcours direct de l'état dans les modules — 17 décembre 2026

- Nouveau `tous(collection)` dans `socle/indexes.mjs` : tous les objets d'une collection, dans l'ordre, mémorisés tant que la partition ne change pas (liste partagée et figée).
- Les 47 parcours directs restants (contrôles d'inspection, exports, migrations, journal et points de restauration des réglages, clôture, bilans, dépassements) passent par `tous`. Mêmes objets, même ordre. Plafond `controle:acces` : 0 parcours (147 accès indexés restent pour la vague suivante).

## Grand noyau (socle) : standard d'accès dans les modules et garde-fou controle:acces — 17 décembre 2026

- Nouveau `npm run controle:acces` (CI et `npm run check`) : compte, dans `api/src/modules`, les parcours directs de l'état (`Object.values(state.<collection>)`) et les accès indexés directs (`tx.draft.<collection>[id]`). Plafonds dans `scripts/controle-acces-plafond.json`, qui ne peuvent que baisser.
- 26 parcours sur 73 remplacés par l'index mémorisé du socle (`objectsWith`) : composition, liaison et clôtures de cycle, préparation BPM, projets de la vie d'un budget, demandes et dépassements d'un budget, tâches d'un projet, patrimoines d'un utilisateur. Même ordre, mêmes objets ; l'index n'est recalculé que quand la partition change. Plafonds : 47 parcours, 147 accès indexés.

## Grand noyau (socle) : garanties en base (contrôles CHECK) — 17 décembre 2026

- Le moteur PostgreSQL pose des contrôles `CHECK` sur les collections du grand noyau : centimes entiers, dates `AAAA-MM-JJ`, listes fermées (sens, statuts des mouvements, tâches, dépassements et demandes, cadence, source de financement, rôle du budget) et montants positifs. 72 garanties sur une base réelle.
- Chaque garantie est posée `NOT VALID` puis validée si les données existantes la respectent ; sinon elle reste visible dans la nouvelle vue `forecast_garanties` (`validee = false`), sans bloquer le démarrage, et elle est retentée à chaque ouverture.
- Une écriture refusée par une garantie remonte comme une erreur `VALIDATION`.
- Tests : `garanties` (listes de la base = listes du code), `sgbd` (toutes validées après la recette, valeurs hors règle refusées, garantie NOT VALID sur données anciennes puis validée après correction). Essai sur une copie de la base réelle : 72 garanties validées, 0 lien cassé.

## Grand noyau (socle) : règles de gestion dans la base, liens indexés et contrôle des liens cassés — 17 décembre 2026

- Nouveau `00-regles.sql` : 8 fonctions SQL (`forecast_date_imputation`, `forecast_montant_affiche`, `forecast_ecart`, `forecast_tresorerie`, `forecast_cout_projet`, `forecast_moyenne_mensuelle`, `forecast_source_financement`, `forecast_ref_poste`). Les vues `forecast_mouvements`, `forecast_recurrences` et `forecast_imputations` s'appuient dessus au lieu de répéter leurs `CASE`. Mêmes colonnes, mêmes valeurs.
- Index `(user_id, champ)` sur les 16 liens joints par les vues (mouvements, récurrences, tâches, budgets, capitalisations, objectifs, cycles, clôtures, dépassements, demandes), créés à l'ouverture du moteur.
- Nouvelle vue `forecast_orphelins` : chaque lien renseigné qui ne désigne aucun objet du même utilisateur. Le test `sgbd · lectures nommées` vérifie qu'une recette BPM complète n'en laisse aucun et qu'un lien cassé est relevé.

## Grand noyau (socle) : lectures nommées, un seul point d'accès aux données préparées par la base — 17 décembre 2026

- Nouveau `socle.lecture(state, nom)` (`api/src/socle/data/lectures.mjs`) : `.get(clé)`, `.par(champ, valeur)`, `.toutes()`. Il rend le lot préparé par PostgreSQL pour la révision lue, sinon son calcul de secours. Les modules ne lisent plus `screenData` ni ses dérivés (`postingsByBudget`, `recurring`).
- Chaque module déclare ses lectures dans `modules/<module>/lectures.mjs` (Budget : `operations`, `postings`, `monthly`, `overruns` ; Projets : `projects`, `tasks` ; Patrimoine : `wealth`, `running` ; BPM : `cycles`, `allocations`, `payments`), avec les pages qui en ont besoin. Les lots d'une requête ne sont plus déduits de l'adresse dans `screen-data.mjs`.
- Les 12 endroits qui faisaient « lot SQL, sinon le même calcul refait sur place » passent par la lecture nommée. Seules les lignes virtuelles (échéances pas encore enregistrées) gardent leur calcul sur la ligne.
- Sens unique : un module ne lit que ses lectures et celles de ses dépendances (`LAYER_VIOLATION` sinon).
- Test `sgbd · lectures nommées` : sur la recette BPM complète, chaque lot SQL rend exactement les lignes de son calcul de secours (11 lectures, 257 lignes). Plafond de typage du socle : 129 → 123.
- [Revue du modèle relationnel](docs/FORECAST-SQL.md#étendre-les-lectures) : première des cinq PR du plan.

## Mes projets (section) : le registre du projet se recharge quand les données changent — 16 décembre 2026

- Le registre (risques, problèmes, décisions…) suit `DataChanges.remoteVersion()` : une écriture faite ailleurs le recharge. Une réponse arrivée en retard n'écrase plus une lecture plus récente. Repris des travaux locaux du Mac (14–16/12).

## Grand noyau (socle) : Mon projet de vie a sa propre copie de BPM, BPM-Astra devient l'archive — 16 décembre 2026

- Réunit les travaux locaux du 14 au 16 décembre et la copie de BPM (PR #167).
- `web/src/app/bpm/` est copié dans `web/src/app/mon-projet-de-vie/bpm/` (connexion au back office, écrans, modèles, tests). Les pages, le cadre et la déclaration de Mon projet de vie n'importent plus que cette copie : ni `bpm/`, ni `astra/`. Origine notée : `origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }`.
- Le seul lien entre les fronts est l'API HTTP, qui ne fait qu'ajouter. Le test `application-isolation` le vérifie : une interface spécifique ne lit que sa propre copie (imports, feuilles de style et gabarits), et seule sa copie `bpm/` parle HTTP.
- BPM-Astra est l'archive : elle reste dans le site telle quelle, mais elle n'est plus testée. Les tests du site excluent `bpm/**/*.spec.ts` et `astra/*.spec.ts` (Réglages, transverse, restent testés), et la couverture exclut ces dossiers. L'e2e ne lance plus `astra.e2e` ni `bpm-navigation.e2e`. Le scénario des projets de la vie parcourt `/mon-projet-de-vie`.
- `docs/ARCHITECTURE.md` § 9 : « Fronts spécialisés » et « Mon projet de vie, premier front spécialisé ».
- `npm run mode` ne garde plus la règle « seule l'interface standard fait évoluer `bpm/contrat-interface/` » : le contrat est l'API HTTP. Le rafraîchissement du registre des projets (Mes projets) suit dans une PR de section à part.

## Mon projet de vie — 15 décembre 2026

- Le menu regroupe dix entrées sous Quotidien, Mes projets et Cycles. Les écrans et leurs onglets suivent la nouvelle hiérarchie.
- Le registre, les plafonds, les postes et leurs sources se gèrent dans Mouvements. Une nouvelle charge récurrente initialise le plafond de son poste à hauteur des entrées récurrentes.
- Réglages et RJSF TM disposent de leur propre zone. La présentation est partagée et le catalogue complet d'origine est chargé à la demande.
- [Règles de gestion, compatibilité et vérifications](docs/MON-PROJET-DE-VIE.md).

- « Enregistrer ce cap » transmet ensemble les valeurs modifiées. Un horizon fractionnaire ou une valeur hors des limites du site bloque la saisie. Effacer le rendement transmet une valeur nulle.
- Le parcours Chromium vérifie qu’un clic génère un seul enregistrement et que les trois valeurs du scénario sont restituées après rechargement.

## Intégrité des commandes et isolation des modules — 15 décembre 2026

- Le registre valide les déclarations avant publication. Les diagnostics suivent les dépendances de chaque module.
- Object Management vérifie les écritures réellement destinées au stockage et protège les champs techniques.
- Les deux chemins de clôture recalculent le bilan à chaque tentative. Un calcul en échec laisse le cycle ouvert.
- Le journal général départage les commandes à la même milliseconde par la séquence SQL sous SQLite et PostgreSQL.
- L’API de vision accepte une cible patrimoniale facultative. Le service partagé `BpmApi.saveCap` enregistre les changements en une commande.
- Les tests vérifient les dépendances entre couches, les conflits d’écriture et la relecture après redémarrage. Les essais PostgreSQL utilisent un schéma temporaire dédié.

Voir la [passation technique](docs/socle/integrite-des-commandes.md).

## Grand noyau (socle) : les messages des écrans BPM passent par le contenu commun — 11 décembre 2026

- Les messages écrits en dur dans le code TypeScript de `web/src/app/bpm/` (notices, titres d'état, compteurs, libellés des tables) passent par une clé du contenu standard : `texteDuSite('libelle.bpm.<fichier>.…')`, famille « Textes des écrans : budget, projets et clôture » (~900 textes). Préalable à la copie de BPM dans Mon projet de vie : la copie arrivera sans aucun texte en dur.
- Phrases à trous avec un vrai accord (`{nombre} {accord:nombre|ligne|lignes}`) à la place de « ligne(s) », y compris les participes et les verbes.
- Tables déclarées au chargement du module (routes et sous-pages de `bpm.screens.ts`, repères de la boussole, sources de la météo, volets, financement…) : elles gardent la clé, et `textesALaLecture(table)` (core/rjsf-texte/textes.ts) rend le texte en vigueur à chaque lecture (réglages et interface ouverte pris en compte).
- Noms de trous en lettres seules (le moteur ne lit pas `{montant2}`) : `{montantB}`, `{libelleB}`…
- Mon projet de vie : 205 textes de son fork recopiaient mot pour mot un nouveau texte standard ; ils emploient désormais la clé standard (règle « un fork ne garde que ses différences »).
- Garde-fou : le test `contenus-des-interfaces` refuse tout message en dur dans `bpm/` (hors nom de jeton d'injection et règles du lexique des développeurs).
- Photo du contrat mise à jour (`FUNDING`, `FUNDING_ACTIONS`, `chargeState` : même usage, valeurs lues dans le contenu).

## Grand noyau (socle) : l'API ne fait qu'ajouter, chaque copie note son origine — 11 décembre 2026

Première étape de la séparation des fronts (règles validées par Roosevelt le 11/12) : BPM-Astra devient une archive dont on repart, chaque front se spécialise sur le même back office.
- **L'API ne fait qu'ajouter** : `npm run contrat` (et `-- --maj`) refuse une route retirée ou renommée ; `npm run fixtures:web` refuse un champ retiré des réponses de recette (`api/scripts/contrat-additif.mjs`, test `contrat-additif`).
- **Origine des copies** : `ApplicationDeclaration.origine` (`{ interface, commit }`) ; Mon projet de vie part de BPM-Astra au commit `497f8fc4d54b` ; `platform/interfaces.spec.ts` l'exige de chaque interface spécifique.
- `docs/ARCHITECTURE.md` § 20 bis : les trois règles.
## Grand noyau (socle) : les messages de Mon projet de vie passent par son contenu — 11 décembre 2026

- Les ~250 messages écrits en dur dans le code TypeScript des écrans de Mon projet de vie (notices, titres d'état, compteurs, aides des tuiles) passent par une clé de texte : `texteDuSite('libelle.mpv.<étape>.<page>.…')`, rangée dans son fork `contenus/mon-projet-de-vie/textes-du-site.json` (237 textes ajoutés). Ils se règlent donc dans Réglages comme les autres textes.
- Phrases à trous avec un vrai accord : `{nombre} {accord:nombre|tâche|tâches}` remplace « tâche(s) », y compris les verbes (« a / ont », « attend / attendent »).
- Les tables de textes au niveau du module (`SOURCE_HINT`, `STEP_TEXT`) gardent la clé et l'écrivent à l'affichage (pipe `texte`).
- Garde-fou : `scripts/messages-en-dur.mjs` et le test `contenus-des-interfaces` refusent tout message en dur dans `mon-projet-de-vie/pages` et `cadre`.
- Le standard (BPM, Astra) garde ses ~1 260 messages en dur dans le code : chantier à part.

## Grand noyau (socle) : chaque interface demande sa navigation au Navigation system — 11 décembre 2026

- `NavigationSystem.navigationOf(id, connecte)` sert la navigation d'UNE interface (sections, pages, pages secondaires), calculée par le moteur du Navigation system (`plan/application-navigation.ts`, branché dans `SITE_NAVIGATION.navigationOf`).
- La coquille (`app.ts`, `app.html`) ne lit plus le plan pour le menu d'une interface (BPM-Astra, Mon projet de vie) : elle affiche `interfaceNavigation()`, demandée au Navigation system pour l'interface ouverte. Même rendu qu'avant.
- Spec `plan/navigation-adapter.spec.ts` : chaque interface reçoit sa navigation, identique au plan, pour un public connecté ou visiteur.

## Grand noyau (socle) : le contrat d'interface, que seule l'interface standard fait évoluer — 11 décembre 2026

- Chaque application déclare son rôle (`role` dans `platform/application.ts`) : BPM-Astra est l'**interface standard** (une seule), Mon projet de vie une **interface spécifique**.
- Nouveau **contrat d'interface** `web/src/app/bpm/contrat-interface/` (`declaration.ts`, chargé tôt, et `ecrans.ts`) : la façon standard d'utiliser le back office (écrans métier, lectures et commandes `BpmApi`, modèles, briques d'écran), telle que l'interface standard la donne. Mon projet de vie n'importe plus rien de `bpm/` en profondeur : 20 fichiers passent par le contrat.
- Le contrat entre dans la photo figée du grand noyau (`npm run contrat`, 308 exports côté site).
- Garde-fous : `api/test/application-isolation.test.mjs` refuse qu'une interface spécifique lise `bpm/` hors du contrat ou appelle l'API elle-même ; `scripts/mode-pr.mjs` refuse une PR qui modifie le contrat et touche aussi une interface spécifique (code ou contenu). Seule l'interface standard fait évoluer le contrat, dans sa PR à part.
- Spec `platform/interfaces.spec.ts` : une seule interface standard, chaque interface spécifique bâtie sur les mêmes écrans, et un fork de contenu pour chaque interface spécifique (et seulement elles).

## Grand noyau (socle) : les textes de Mon projet de vie rangés dans son fork — 11 décembre 2026

- Les 290 textes propres à Mon projet de vie (`libelle.mpv.*`) quittent le contenu standard pour son fork, `api/src/socle/rjsf-texte/contenus/mon-projet-de-vie/textes-du-site.json` (famille « Textes des écrans : Mon projet de vie »).
- 39 textes `libelle.mpv.*` qui recopiaient mot pour mot un texte standard (« Mouvements », « Chargement… », « Créer », « Règlements par cycle »…) sont retirés : l'interface emploie la clé standard, et la réécrit au besoin dans son fork (Réglages › RJSF TM › Contenus des interfaces). Le test `contenus-des-interfaces` refuse désormais un texte propre identique à un texte standard.
- Contrôles (clés employées, carte des réglages, sources du contenu, termes employés) et site (repères des textes, Sources du contenu) lisent tous les textes du site : le standard, puis les textes propres de chaque interface (`TEXTES_DE_TOUT_LE_SITE`).

## Grand noyau (socle) : un contenu standard et un fork de contenu par interface — 11 décembre 2026

- Le contenu de RJSF TM est rangé par interface : `api/src/socle/rjsf-texte/contenus/standard/` (contenu standard, celui de BPM-Astra : `textes-du-site.json`, `dictionnaire-du-socle.json`, `ambiguites.json`, déplacés sans changement) et un dossier par interface spécifique avec les mêmes fichiers (`contenus/mon-projet-de-vie/`, vide au départ).
- Un fork part de tout le contenu standard et ne garde que ses différences (textes propres, textes et termes `TS_` réécrits) ; le reste suit le standard en vigueur. Le moteur reste unique : il compose avec le fork de l'interface ouverte, puis le standard (`contenus.mjs`, `catalogue.mjs`, site `core/rjsf-texte/textes.ts`).
- Interface ouverte : côté site, celle de la zone de l'adresse, choisie avant chaque page (`plan/interface-du-contenu.ts`) ; chaque appel à l'API porte l'en-tête `x-interface`, et les phrases écrites par le serveur prennent le même fork.
- Réglages › RJSF TM › Contenus des interfaces (`/bpm-astra/reglages/rjsf-interfaces`) : tout le contenu d'une interface (hérité, réécrit, propre), textes et mots du dictionnaire, « Revenir au standard ». Paramètres `rjsf.interface.<id>.textes` et `rjsf.interface.<id>.mots` (famille Vocabulaire). `GET /api/reglages/textes` rend aussi les forks en vigueur.
- Contrat du grand noyau mis à jour (types `ContenusDesInterfaces`, `ContenuDUneInterface`, `ReglageDuFork`). Test `api/test/contenus-des-interfaces.test.mjs` : dossiers, fork sans copie du standard, composition par interface, validation.
## Mon projet de vie : la page principale « Mon quotidien » — 11 décembre 2026

- `/mon-projet-de-vie` devient le centre du parcours (`mon-projet-de-vie/pages/quotidien/`) : « Où j'en suis » (période, ID du cycle, dates, jours restants, solde prévu), « Mon parcours » (les cinq étapes avec leur état et la phrase du serveur, la prochaine mise en avant ; la barre d'outils y mène), trois chiffres clés du registre (`bpm.resultatPrevu`, `bpm.patrimoineDisponible`, `bpm.resteObjectif` et `bpm.progressionObjectif`) et les règlements à traiter, réglables sur place. Tout est lu dans le bloc `parcours` de la gestion du projet de vie : aucun état ni calcul à l'écran.
- Les cartes « Mes projets dans ce cycle » et « Dépenses du quotidien » de l'accueil d'Astra restent dans leurs étapes (3 et 2) ; textes `libelle.mpv.quotidien.*` ajustés (8 retirés, 13 ajoutés), style propre de la page (`mpv-quotidien.page.scss`), test de la page sur les réponses réelles du serveur.

## Grand noyau (socle) : Mon projet de vie, étape 5 « Faire grandir mon patrimoine » — 11 décembre 2026

- Objectifs datés (`/mon-projet-de-vie/objectif/echeances`) : copie de l'écran BPM « Patrimoine et objectifs » (`bpm/objectives`) dans `pages/patrimoine/mpv-objectifs-dates.page.*`, réduite au suivi des objectifs datés (recherche, filtres, synthèse, fiches, report d'un an, retrait confirmé, éditeur partagé). L'épargne visée, le patrimoine visé et les hypothèses se règlent sur une seule page, Objectif et projection : chaque geste qui en dépend y mène (adresse métier `/vision/projection`, traduite par `BPM_PAGE_PATH`). La projection suit toujours l'épargne visée par cycle.
- Deux phrases coupées du gabarit copié deviennent des phrases entières à trous (`libelle.mpv.patrimoine.objectifs-affiches`, `libelle.mpv.patrimoine.objectif-sera-retire`) : le plafond des phrases coupées ne bouge pas (346).
- Patrimoine et Objectif et projection (copies posées par la fondation) : tests ajoutés (liens du parcours, composition, versements des cycles par ID, essai puis enregistrement séparé de l'épargne visée et du patrimoine visé).
- Rien de partagé n'est modifié : `bpm/`, `astra/`, la coquille et les autres étapes restent tels quels.

## Grand noyau (socle) : Mon projet de vie, étape 4 « Clôturer le cycle » — 11 décembre 2026

- Les trois pages de l'étape ont leur écran propre dans `web/src/app/mon-projet-de-vie/pages/cloturer/` (lot E), déclaré par `ecran` dans `parcours/cloturer.ts` (la `source` BPM reste pour le nom de la vue et ses données de route).
- Clôture du cycle (`mpv-cloture.page.*`) : copie de `bpm/life/closing.page.*` ; encadrés, tableau, résolution et fenêtres restent PARTAGÉS avec BPM-Astra. Journal des actions copié (`mpv-cloture-journal.ts`) : ses liens Objectif et Patrimoine mènent à l'interface (plus d'adresse /bpm-astra écrite en dur), « Décisions des projets » mène à Règlements par cycle.
- Réglages du cycle (`mpv-cycle-reglages.page.*`) : seulement la vue « cycle » des réglages de BPM (jour d'ancrage, date de début, historique des clôtures), sans patrimoine ni postes.
- Bilans (`mpv-bilans.page.*`) : copie de `bpm/life/bilans.page.*`.
- Textes : 102 clés `libelle.mpv.cloturer.{cloture,journal,reglages,bilans}.*` avec les termes standard. Les 41 phrases coupées des gabarits copiés sont réécrites en phrases entières à trous, et les textes écrits dans les gabarits (« Déplier », « Sections repliées… ») passent par des clés. Plafond des phrases coupées inchangé (346).
- Test de la carte des réglages : Bilans a désormais son écran propre ; une page encore sans copie doit montrer un écran partagé avec BPM-Astra.

## Grand noyau (socle) : le parcours du cycle en cinq étapes — 11 décembre 2026

- La gestion du projet de vie (`GET /api/bpm/life-management`) rend un bloc `parcours` (`api/src/modules/bpm/parcours.mjs`) : les cinq étapes du cycle (préparer, vivre, mener ses projets, clôturer, faire grandir le patrimoine), chacune avec son état (`a-faire`, `a-surveiller`, `a-jour`), sa phrase et son nombre, puis la `prochaine` étape à faire (priorité : clôturer, préparer, vivre, projets, patrimoine ; sinon vivre). Lu tel quel par les écrans : aucun état ni aucune priorité ne se calcule à l'écran. Fondation de la page principale « Mon quotidien » de l'interface Mon projet de vie, utilisable par BPM-Astra.
- Phrases dans RJSF TM, nouvelle famille « Messages : parcours du cycle » (`message.parcours.<étape>.<cas>`, termes TS_), inventoriées dans les situations (`parcours.<étape>`).
- Nouveau seuil `seuil.parcours.clotureProche` (3 jours d'origine) : Réglages › Paramètres du site › Horizons et retards.

## Grand noyau (socle) : Mon projet de vie, étape 2 « Vivre le cycle » — 11 décembre 2026

- Mouvements (`/mon-projet-de-vie/mouvements`) : l'écran de registre de BPM (`bpm/pages/expenses.*`) est copié dans `mon-projet-de-vie/pages/vivre/mpv-mouvements.page.*`, avec ses tests. Il garde les fonctions partagées de `bpm/` (lectures, saisie, règlement rapide, fiche de ligne) et le registre des quotidiens et projets de la vie (`registerScope: 'life-with-projects'`). Les 13 phrases coupées autour d'une valeur sont réécrites en phrases à trous (`libelle.mpv.vivre.*`, termes `TS_`) : le plafond des phrases coupées ne bouge pas (346).
- Calendrier (`/mon-projet-de-vie/calendrier`) : copie de l'habillage BPM du calendrier (`mpv-calendrier.page.ts`). Le moteur du calendrier reste partagé (fonctionnalité transverse) ; la boussole de BPM n'est pas reprise, le parcours mène déjà à l'étape suivante.
- `parcours/vivre.ts` : les deux pages ouvrent leur copie (`ecran`) et gardent leur source (nom, données de route).

## Grand noyau (socle) : Mon projet de vie, étape 3 « Mener mes projets » — 11 décembre 2026

- Copies propres à l'interface dans `web/src/app/mon-projet-de-vie/pages/projets/` : Projets de la vie (`mpv-projets.page`), fiche du projet avec ses vues Budget et Tâches (`mpv-projet.page`, un seul écran comme dans BPM) et Tâches (`mpv-taches.page`). `parcours/projets.ts` les branche par `ecran` en gardant `source`. Les briques partagées de `bpm/projects` (éditeurs, fenêtre de tâche, cockpit, financement) restent communes avec BPM-Astra.
- Liens : les copies écrivent toujours les adresses métier, traduites par `mpvPagePath` vers `/mon-projet-de-vie/projets/…` (test dédié : aucune adresse `/app` ni `/bpm-astra` dans le parcours).
- Textes : 21 phrases coupées autour d'une valeur et une cinquantaine de textes écrits en dur dans les gabarits copiés deviennent des phrases à trous (`libelle.mpv.projets.*`, termes `TS_`). Le plafond des phrases coupées reste inchangé.
- Règlements par cycle : la colonne du projet garde une largeur lisible (le nom passe à la ligne au lieu d'être coupé) et le tableau défile en entier, colonne Reste comprise (`mpv-reglements.page.scss`).
- Specs copiées (navigation, cockpit, barre d'outils, contrat, financement des tâches) : 63 tests.

## Grand noyau (socle) : Mon projet de vie, étape 1 « Préparer le cycle » — 11 décembre 2026

- Les quatre pages de l'étape ont leur écran propre, copié de BPM puis réduit au travail de l'étape (`web/src/app/mon-projet-de-vie/pages/preparer/`, branché dans `parcours/preparer.ts` en gardant `source`) : Budget récurrent (la seule vue « Budget type » de la gestion du projet de vie, panneau partagé `bpm/pages/act-budget-type`), Plafonds (copie de `bpm/pages/caps`), Postes (le seul bloc « Postes et revenus » des réglages, sans cycle ni patrimoine, brouillon propre `mpv-postes`) et Détail du poste (copie de `bpm/pages/center`). Lectures et commandes inchangées, partagées avec BPM-Astra.
- Liens : les écrans gardent les adresses métier traduites par `mpvPagePath`. Le retour du détail d'un poste remonte aux Plafonds de l'interface (ou aux Mouvements, ou à Mon quotidien, selon `?from=`), nommé comme dans le menu.
- Textes : 8 clés `libelle.mpv.preparer.*` (termes TS_) remplacent les phrases coupées des copies ; aucune phrase coupée ajoutée (plafond 346).

## Grand noyau (socle) : le site n'embarque que clé → texte — 11 décembre 2026

- Le site charge le catalogue des textes dès l'ouverture, mais n'en lit que la clé et le texte. Il embarque maintenant `web/src/app/core/rjsf-texte/textes-du-site.site.json` (clé → texte, sans le nom de famille répété sur chacun des 3 372 textes ni les commentaires). La source reste unique : `api/src/socle/rjsf-texte/textes-du-site.json`, que le serveur et Réglages lisent en entier.
- `npm run textes:site` régénère le fichier du site ; `rjsf:termes -- --convertir` et `rjsf:renommer-cle` le font d'eux-mêmes ; le test `catalogue-du-site` échoue s'il n'est pas à jour.
- Paquet initial : 1,69 Mo → 1,47 Mo (limite d'erreur inchangée à 1,7 Mo), soit environ 230 ko de place pour les pages copiées de Mon projet de vie.

## Grand noyau (socle) : interface « Mon projet de vie », fondation — 11 décembre 2026

- Nouvelle interface de BPM-Astra, `web/src/app/mon-projet-de-vie/` : application sœur d'Astra (`builtOn: 'bpm'`, jamais l'une dans l'autre), inscrite après elle dans `platform/applications.ts`, à l'adresse `/mon-projet-de-vie` et sur `/modules`. Toutes ses pages sont dans une seule section, « Mon quotidien », et suivent un parcours de bout en bout : la page principale Mon quotidien, puis 1. Préparer le cycle (budget récurrent, plafonds, postes), 2. Vivre le cycle (mouvements, calendrier), 3. Mener mes projets (projets, fiche, tâches, règlements par cycle), 4. Clôturer le cycle (clôture, réglages du cycle, bilans), 5. Faire grandir mon patrimoine (patrimoine, objectif, objectifs datés), et retour à Mon quotidien.
- Une déclaration par étape (`parcours/<etape>.ts`) : pages, écrans secondaires et fiches, chacun nommé et expliqué par une clé de texte. Au départ, chaque page montre l'écran métier PARTAGÉ de BPM (`source`) ; une copie réorganisée (`ecran`, rangée dans `pages/<etape>/`) le remplace page par page. Pages propres d'Astra déjà copiées : Mon quotidien, Patrimoine, Objectif et projection, Règlements par cycle (phrases coupées réécrites en phrases à trous).
- Cadre du parcours (`cadre/mpv-cadre.ts`, copie du cadre d'Astra) : bandeau des étapes, onglets de l'étape, précédent / suivant qui lisent tout le parcours puis reviennent à Mon quotidien, création en fenêtre, ponts chiffrés vers les autres étapes, suivi de clôture. `mpvPagePath` traduit les adresses métier de BPM vers l'interface : aucun lien d'un écran partagé n'en sort.
- Réglages et Fonctionnalités transverses ne sont pas recréés : le menu latéral y mène, comme dans BPM-Astra.
- Coquille : une application déclare sa couche de présentation (`presentation: 'astra'` : menu par groupes, Réglages, icônes et styles d'Astra, attribut `data-presentation`) et sa marque (`marque` : nom et aide, pied de page). Les pages d'une section menée en parcours portent le nom de leur étape (`step`), titre de groupe dans le menu. `/modules` accorde le nombre de sections.
- Textes : 124 clés `libelle.mpv.*` (famille « Textes des écrans : Mon projet de vie »), avec les termes standard (`{terme:TS_Cycle}`…), réglables dans Réglages › Écriture. Le contrôle « chaque libellé déclaré est affiché » reconnaît aussi une clé nommée comme donnée ou passée à `texteDuSite`. Plafond des phrases coupées abaissé à 346.
- Carte des réglages : les 19 pages de Mon projet de vie (section `mon-projet-de-vie`, nom composé par RJSF TM) ; Vue d'ensemble et « Réglages de cette page » les reconnaissent.
- RJSF TM › Sources du contenu : un texte à valeurs est aussi trouvé quand le code du site l'appelle (`texteDuSite('clé', {…})` et ses alias, comme `const t = texteDuSite`) et quand un gabarit choisit sa clé selon l'état (`(cond ? 'a' : 'b') | texte: {…}`) ; chaque clé nommée reçoit l'appel, avec son fichier et sa ligne.
- Navigation system : le contexte d'une adresse (module, page modèle) est mémorisé par adresse et les entrées du catalogue sont indexées par clé et par lien. Les libellés du menu (pipe `navigationLabel`, relu à chaque rendu) ne parcourent plus tout le plan : avec une deuxième application, le temps de calcul d'un écran d'Astra est 4 fois plus bas qu'avant la fondation (mesuré : ouverture et fermeture de la fenêtre d'une tâche).

## Grand noyau (socle) : finitions de la page Patrimoine — 10 décembre 2026

- Barre de composition du patrimoine à date : départ et versements des cycles, plus la part prélevée par les projets financés par le patrimoine (hachurée). Nouveau champ `patrimoine.wealthChargeCents` de la gestion du projet de vie (entrée `projets.prelevementsCumules` du patrimoine à date).
- Versements des cycles : chaque clôture affiche son ID_CYCLE (`results.rows[].idCycle`).
- Patrimoine négatif : une simple information (signal « à surveiller »), plus une alerte, dans le volet Patrimoine et la météo. Message `message.sante.patrimoine.negatif` reformulé.
- Textes de la page sans mots en dur restants dans la barre (libellé lu, pluriel des cycles clôturés) ; plafond des phrases coupées abaissé à 348.

## Grand noyau (socle) : Règlements par cycle, projets × cycles séparés budget / patrimoine — 10 décembre 2026

- Nouvelle lecture `GET /api/bpm/reglements-par-cycle?cycles=3` (`api/src/modules/bpm/reglements-par-cycle.mjs`) : pour chaque projet de la vie, attribué, réglé à chacun des derniers cycles (1 à 12, par ID_CYCLE, état clos / à clôturer / en cours), échéances planifiées au cycle suivant, réglé et reste ; deux groupes selon la source de financement (budget du cycle / patrimoine). Les postes n'y figurent jamais. Montants par le registre (`projets.depenseNette`, `budget.chargesDesLignes`, `projets.sommeDesEnveloppes`), aucune écriture.
- `/bpm-astra/financement/enveloppes` devient la page propre « Règlements par cycle » (`astra/astra-reglements.page.*`), comme la maquette validée : 4 chiffres (attribué, réglé ce cycle sur le budget, réglé ce cycle sur le patrimoine, reste à régler avec le dépassement), deux tableaux projets × cycles (cycle en cours surligné, cycle prévu en italique), choix 3 / 6 / 12 cycles. Textes `libelle.astra.astra-reglements.*` (termes TS_), aucun calcul à l'écran.
- `ASTRA_SECONDARY` accepte un écran propre (`own`) : la vue métier d'origine garde seulement le nom et la place dans le fil d'Ariane.

## Grand noyau (socle) : Patrimoine en tête de sa section, Échéances et Agenda retirés — 10 décembre 2026

- Menu de la section Patrimoine : « Patrimoine » au-dessus d'« Objectif et projection » (il devient l'entrée de la section).
- Pages retirées : `/bpm-astra/mouvements/echeances` et `/bpm-astra/calendrier/agenda`. Leurs adresses (et les anciennes `/projet-de-vie/echeances`, `/calendrier-budget/agenda`) mènent à Mouvements et au Calendrier, avec leurs paramètres (`?ligne=` ouvre la ligne). Mouvements règle chaque ligne, échéances récurrentes comprises (« Régler les retards » ouvre Mouvements filtré sur « En retard ») ; le Calendrier garde sa liste des événements de la période, avec la replanification.
- Calendrier : le geste « Ouvrir l'agenda » devient « Régler les échéances » (vers Mouvements). Liens du calendrier (`lien` des éléments) : toujours `/bpm-astra/mouvements?ligne={id}`.
- Listes système : une liste réglée est alignée sur les valeurs du code à la lecture (`alignerSurLOrigine`) : une valeur retirée du code disparaît même si un réglage l'avait gardée, une valeur ajoutée prend son libellé d'origine. Onglets de BPM-Astra sans Échéances ni Agenda.

## Grand noyau (socle) : point d'arrivée en face du point de départ sur Objectif — 10 décembre 2026

- Objectif et projection : la carte « Point d'arrivée : patrimoine visé » vient juste après « Point de départ du cycle <ID_CYCLE> », avant l'épargne visée par cycle. Elle dit l'écart entre les deux : « Reste à constituer » et « Part du patrimoine visé », lus dans le registre des calculs (`bpm.resteObjectif`, `bpm.progressionObjectif`, depuis le patrimoine à date). L'écart est masqué pendant un essai non enregistré.
- Textes par RJSF TM : `libelle.astra.astra-goal.point-d-arrivee` et `…ecart-depart-arrivee` (trous `{nom:…}`, `{reste|montant-carte}`, `{part|pourcentage}`).
- RJSF TM : un `{nom:…}` déjà présent dans le texte d'origine n'est plus revérifié à chaque réglage ; un nouvel essai vérifie au démarrage que chaque `{nom:}` d'origine nomme bien un champ, un calcul ou une saisie.

## Grand noyau (socle) : chaque élément du budget dans sa case — 10 décembre 2026

- Modèle de Roosevelt : les cases du budget forment ensemble tout le budget (un partage complet, pas un ratio à atteindre), pour pouvoir agir plus tard sur une partie des éléments selon leur case. Chaque élément tombe dans une case, et une seule.
- `api/src/modules/bpm/familles.mjs` : revenus en « base récurrente » (une échéance récurrente) ou « ponctuels » ; dépenses en 4 familles, récurrente ou non (elle vient d'une échéance récurrente, ou non) × essentielle ou non (poste indispensable de `bpm.chargesIndispensables`, ou projet de la vie marqué essentiel).
- Projet de la vie : choix « essentiel » (non essentiel par défaut), à la création (`essential`) et dans les réglages du projet (`PUT …/task-cost`, avec le taux horaire), lu dans le budget du projet (`essential`). Formulaire du projet : une case à cocher.
- Registre (Mouvements) : chaque ligne porte sa case (`famille`), filtre `famille`, regroupement « Par case du budget » dans le choix existant. Libellés des cases réglables dans Réglages › Formats et listes (liste système `budget.famille`, « Cases du budget »).
- Essais : complétude (chaque ligne dans une case connue, les groupes reprennent toutes les lignes une fois), cas de chaque case, projet essentiel.

## Grand noyau (socle) : point de départ du patrimoine obligatoire à la création, puis figé — 10 décembre 2026

- Règle de Roosevelt (modèle budget et patrimoine) : le point de départ du patrimoine se pose à la création du compte (0 si l'on part de rien, négatif en cas de dettes), puis ne se modifie plus ; seule l'administration le corrige (Réglages › Calculs › Champs saisis, chantier précédent).
- Serveur : la création d'un utilisateur refuse un point de départ absent (`VALIDATION`). Les anciens comptes au point de départ encore inconnu restent lus comme avant (« à renseigner », jamais 0) et le posent une fois.
- Site : le formulaire de création rend le montant obligatoire (aide « Obligatoire, posé une fois pour toutes… »). BPM-Astra retire la page « Point de départ » (`/bpm-astra/patrimoine/reglages` et l'ancienne `/app/reglages/patrimoine` mènent à la page Patrimoine), le bouton « Corriger le point de départ » et son action rapide ; le geste de la page Patrimoine devient « Régler mon objectif ». Liste « Onglets de BPM-Astra » mise à jour (site et serveur).
- Essais : `makeUser` pose 0 par défaut ; `sansPointDeDepart` rejoue un ancien compte pour garder les essais « stock inconnu ». Jeux d'essai (seed, recette-30, parcours e2e) avec un point de départ.

## Grand noyau (socle) : champs figés et correction par l'administration — 10 décembre 2026

- Règle de Roosevelt (modèle budget et patrimoine) : une saisie de fondation se pose une fois, puis ne bouge plus côté utilisateur ; seule l'administration la corrige, dans Réglages › Calculs › Champs saisis.
- Fondation générique `api/src/socle/champs-figes.mjs` : chaque module déclare ses champs figés par l'extension `champsFiges` (champ, nature, champ enregistré, type, contrôle, écriture par le module propriétaire) ; `garderFige` refuse une autre valeur une fois le champ rempli (erreur `FROZEN_FIELD`, 409) ; un champ vide se remplit librement et la même valeur renvoyée passe.
- Correction : `POST /api/admin/champs-figes/:champ/corriger` (`userId`, `valeur`, `motif` obligatoire, `expectedRevision`), réservée à l'administration ; la valeur passe les mêmes contrôles qu'à la création ; l'objet garde la trace (`corrections` : ancienne et nouvelle valeur, motif, auteur, date) et le journal des écritures la commande `corrigerChampFige`. Lecture : `GET /api/admin/champs-figes` (valeur chez chaque compte et corrections passées).
- Premier champ figé : le point de départ du patrimoine, montant (`openingStock`) et date (`openingDate`). Le patrimoine visé reste libre.
- Réglages › Calculs › Champs saisis : mention « Champ figé » et bloc « Corriger la valeur » (compte, valeur en vigueur, nouvelle valeur, motif, corrections passées), visibles par l'administration seule. Textes par clés RJSF TM, valeurs par les trous `{v|euros}` et `{v|date}`.

## Grand noyau (socle) : les bons noms des chiffres du patrimoine — 10 décembre 2026

- Modèle de Roosevelt. `bpm.patrimoineConstitue` s'appelle **« Point de départ du cycle »** : le patrimoine au dernier jour du cycle précédent, après sa clôture, avant tout impact du cycle lu. `bpm.patrimoineDisponible` s'appelle **« Patrimoine à date »** : le point de départ du cycle moins les dépenses validées des projets financés par le patrimoine pendant le cycle, jamais le résultat du cycle en cours. Les formules ne changent pas.
- **% du patrimoine visé** et **reste à constituer** partent désormais du patrimoine à date (décision de Roosevelt), comme le grand chiffre de la page Patrimoine. Ce grand chiffre porte enfin son propre nom (il montrait le patrimoine à date sous le nom de l'autre chiffre).
- **Objectif** : la carte de départ s'intitule « Point de départ du cycle <ID_CYCLE> » (texte `libelle.astra.astra-goal.point-de-depart-du-cycle`, terme `TS_Cycle`). La projection part du chiffre `bpm.patrimoineConstitue` du cycle qui suit le dernier cycle clos, au lieu d'un calcul à part. Elle renvoie `startIdCycle`. La phrase sous la carte est une phrase entière à trous.
- Tableau de bord par défaut : la section Patrimoine montre les deux chiffres. Météo et catalogue des calculs : « Patrimoine disponible » devient « Patrimoine à date ».

## Grand noyau (socle) : RJSF TM, le moteur des phrases branché sur les réglages — 10 décembre 2026

- Suite de la demande de Roosevelt (RJSF TM s'appuie sur tous les réglages qui définissent le contenu). Trois nouveaux trous dans les phrases, réglés ailleurs dans Réglages : **format** `{reste|montant}` (Formats et listes : montant, montant-carte, euros, pourcentage, nombre, date, heure), **nom** `{nom:champ.paidCents}` / `{Nom:…}` (le nom réglé d'un calcul, d'un champ ou d'une saisie dans Calculs) et **liste** `{liste:recurrences.cadence|cadence}` (le libellé réglé d'une valeur de liste).
- Le moteur reste pur (`composer(…, outils)`) : le site et le serveur lui passent leurs formats, noms et libellés en vigueur ; changer un réglage change la phrase. Un texte réglé ne peut demander qu'un format, une liste ou un nom connus. Les noms des saisies (`saisie.<champ>`) sont servis avec les noms des chiffres.
- Sources du contenu reconnaît ces trous (format, liste, noms) ; la page RJSF TM les décrit. Premier emploi : les 3 messages de santé du solde passent la valeur brute et demandent `{…|montant}`.

## Grand noyau (socle) : identifiant des cycles ID_CYCLE — 10 décembre 2026

- Règle de Roosevelt (modèle budget et patrimoine). Chaque cycle ouvert reçoit **une fois** un identifiant `MMMAA_NNNNN` : le mois où il commence (JAN, FEV, MAR, AVR, MAI, JUN, JUL, AOU, SEP, OCT, NOV, DEC), l'année sur deux chiffres, puis son rang depuis le premier cycle de l'utilisateur sur cinq chiffres (NOV26_00001, DEC26_00002, JAN27_00003). Le format est défini une seule fois dans le middleware Cycle (`cycleIdOf`, api/src/modules/cycle/periods.mjs).
- Nouvelle table **CL_cycles** (section Cycles, nature `cyclePeriod`) : une ligne par cycle ouvert (clé de période, dates, rang, `idCycle`, date d'ouverture). Un cycle s'enregistre à la création de l'utilisateur, à la configuration du cycle, quand une clôture lance le suivant, et quand le temps l'a ouvert : le cadre de BPM-Astra le demande alors (`POST /api/bpm/cycle/open`, sans écriture si tout est enregistré). Les cycles déjà passés sont numérotés à leur première ouverture. Avant toute clôture, un cycle reconfiguré renumérote ses cycles ; après, l'identifiant est figé.
- La clôture garde l'`idCycle` du cycle clos. L'ID est lu partout : périodes du cycle (`cycleState`), horloge des sections, contexte des lectures, clôtures. Affiché à côté du nom du cycle dans la barre de titre (texte `libelle.astra.astra-part.id-cycle`, terme `TS_Cycle`).

## Grand noyau (socle) : RJSF TM, sources du contenu reliées aux réglages — 10 décembre 2026

- À la demande de Roosevelt, une seule classification de ce que le site affiche, tirée du dépôt à chaque lecture (api/src/socle/rjsf-texte/sources.mjs) : **texte statique, terme standard, valeur saisie, lue en base, calculée, comptée par l'écran, liste, format, accord**. Chaque source mène à la page de Réglages qui la pilote (Textes des pages, Vocabulaire, Champs saisis, Champs calculés, Formules, Contrôle des écrans, Formats et listes, Génération de texte).
- Nouvelle sous-page **RJSF TM › Sources du contenu** : la chaîne source → réglage → texte → page, puis chaque texte à trous avec ses valeurs, leur source, leur format, l'appel qui les donne (fichier:ligne) et les pages qui l'affichent. Recherche, filtre par source, `?cle=`.
- **Textes des pages** montre les sources de chaque texte, avec un lien « Voir les sources ».
- GET /api/admin/reglages/sources (contrat mis à jour). Notice RJSF TM : section « Sources du contenu ».

## Grand noyau (socle) : RJSF TM, clés génériques TS_ des termes standard et texte géré selon sa source — 10 décembre 2026

- Décision de Roosevelt. Chaque terme standard du dictionnaire a une **clé générique** figée, préfixée `TS_` et tirée au départ du mot : `TS_Cycle` vaut « Cycle ». Les 29 termes et les 911 trous du catalogue passent de `{terme:cycle}` à `{terme:TS_Cycle}`. Dans Vocabulaire, chaque mot montre sa clé générique, et on règle sa **valeur** : `TS_Cycle` → « Révolution » change toutes les phrases qui emploient la clé.
- **Langue courante** : un mot écrit en clair dans un texte n'est jamais remplacé, même s'il s'écrit comme un terme standard. `npm run rjsf:termes` ne force plus : il liste les mots en clair et ne convertit que les textes désignés (`-- --convertir=<clé>`). En CI, `-- --verifier` refuse seulement un trou qui ne nomme pas une clé générique. La règle de choix (standard ou courant) est écrite dans la notice RJSF TM, pour Roosevelt comme pour qui code. Premier emploi : « des accords selon un nombre » (accord grammatical) repasse en clair.
- **Version majeure** : `npm run rjsf:renommer-cle -- TS_Cycle TS_Revolution` renomme une clé partout (dictionnaire, catalogue, Débug) et la note dans `clesRenommees`. Les réglages déjà enregistrés suivent la nouvelle clé à la lecture : mots, textes réglés et points de restauration, y compris ceux qui portent les anciennes clés (`cycle`, `poste`…). `terme('poste')` reste lu.

## Grand noyau (socle) : Calculs › Champs saisis, les entrées demandées à l'utilisateur — 10 décembre 2026

- À la demande de Roosevelt, nouvelle sous-page **Champs saisis** (3e partie de Calculs) : l'équivalent du dictionnaire des champs pour ce que le site demande au lieu de le calculer. Tirée du dépôt à chaque lecture (api/src/socle/calc/champs-saisis.mjs) : chaque contrôle d'entrée du serveur (texte, date, montant, entier, choix, heures) donne l'entrée, ses valeurs possibles en clair (« Texte de 120 caractères au plus », « Nombre entier de 1 à 28 », « Un choix parmi : … ») et ses lignes de contrôle ; les écrans qui l'envoient donnent les pages du site et le bloc (dernier intitulé avant la saisie).
- Nom et description réglables (`saisie-label.<champ>`, `saisie-description.<champ>`). Un nombre saisi qui sert de source à un calcul n'a qu'un nom : celui du champ calculé (`metric-label.champ.<champ>`), si bien que le renommer ici le renomme aussi dans Champs calculés et partout où le site le montre. Lien vers le champ calculé, `?cle=<champ>`, Historique et Droits (famille Calculs).
- GET /api/admin/reglages/saisies (contrat mis à jour).

## Grand noyau (socle) : Calculs en sous-pages, une seule notion découpée en parties — 10 décembre 2026

- À la demande de Roosevelt, l'onglet **Calculs** de Réglages est découpé en sous-pages : **Formules** (la page des calculs, adresse inchangée), **Champs calculés** (le dictionnaire des champs, sorti du bas de page) et **Contrôle des écrans**. Chacune s'ouvre sur la bande « Calculs : une seule notion, découpée en N parties », parties numérotées, la partie ouverte marquée : on change d'angle, pas de sujet.
- Chaque sous-page a sa bande de chiffres et sa recherche dans la colonne d'outils ; un champ du dictionnaire se vise par `?cle=<champ>` ; l'Historique mène un nom de champ réglé (`metric-label.champ.*`) à Champs calculés.
- Plafond des phrases coupées abaissé à 350.

## Grand noyau (socle) : repérage des textes réglables sur les pages, ancienne page Réglage du site retirée — 10 décembre 2026

- PR 8, dernière de la réorganisation de Réglages. **Repérage des textes** : une page du site ouverte avec `?reperes=textes` (boutons « Repérer ses textes sur la page » de la Vue d'ensemble, « Ouvrir la page » de Textes des pages) entoure chaque élément qui affiche un texte du catalogue, avec sa clé au survol. Une barre en bas de l'écran compte et liste ces textes, chacun relié à sa fiche dans Textes des pages ; « Quitter le repérage » rend la page telle quelle. Le repérage suit la page quand elle se remplit (core/reperes-des-textes.ts) et ne change ni son contenu ni son comportement. Réservé à qui voit la Vue d'ensemble.
- **Ancienne page Réglage du site retirée**, à la demande de Roosevelt : ses adresses (`/bpm-astra/reglage-du-site`, `/calculs`, `/chiffres`, `/formats`, `/listes`, `/parametres`) mènent aux pages de Réglages qui l'ont reprise ; son lien « Aller vers » et ses 15 textes sont retirés. Les composants qu'elle partageait avec Réglages (calculs, formats, listes, paramètres) restent.
- Plafond des phrases coupées abaissé à 353.

## Grand noyau (socle) : bouton « Réglages de cette page » sur chaque page du site — 10 décembre 2026

- PR 7 de la réorganisation de Réglages. Dans la barre du haut de chaque page du site, un bouton (icône des paramètres) ouvre **Réglages › Vue d'ensemble sur la page affichée** (`?page=<adresse>`) : sa ligne est ouverte, marquée et amenée à l'écran, avec la liste de ses calculs, textes, termes, formats, listes, seuils et paramètres, chacun relié à sa fiche. Un bandeau rappelle la page et propose d'y revenir.
- Le bouton n'apparaît qu'à qui voit la Vue d'ensemble (administration ; ou droits sur au moins une famille), jamais dans Réglages ni dans l'ancienne page Réglage du site.
- Une page à identifiant (fiche d'un projet…) est retrouvée par son modèle d'adresse (`pageDeLAdresse`, core/carte-des-reglages.ts).

## Grand noyau (socle) : Textes des pages rangés par page du site, Historique et Droits reliés aux pages — 10 décembre 2026

- PR 6 de la réorganisation de Réglages. **Textes des pages** range désormais les textes **sous chaque page du site** qui les affiche, d'après la carte des réglages : pages du site d'abord, pages de Réglages ensuite, puis « Sans page détectée » (messages du serveur…). Chaque page a sa section et un lien « Ouvrir la page ». Un texte affiché sur plusieurs pages figure sous chacune et reste le même partout (un seul brouillon, un seul Enregistrer). Le rangement par bloc du fichier reste au choix.
- **Historique** : chaque réglage du journal mène à sa page de Réglages et, quand elle sait le viser (`?cle=`), l'ouvre à l'écran (calculs, formats, listes, paramètres). Noms des pages du filtre mis à jour.
- **Droits** : « Ce que couvre chaque famille » liste les pages de Réglages qu'ouvre chaque famille de droits, en liens.

## Grand noyau (socle) : RJSF TM en une page de présentation et quatre sous-pages — 10 décembre 2026

- PR 5 de la réorganisation de Réglages, à la demande de Roosevelt : la page RJSF TM explique le fonctionnement de la gestion transverse des textes. Elle présente **le chemin d'une phrase** en cinq étapes (la clé, le texte du catalogue, les trous, la phrase écrite, les pages), avec **« Suivre une phrase »** : une clé ou un texte cherché montre son texte réglé et d'origine, ses trous, la phrase composée avec des valeurs d'exemple et les pages qui l'affichent. Le moteur (trous, essai, réglages) reste sur la page.
- Quatre sous-pages dans l'onglet RJSF TM : **Textes et zones** (les 26 zones du catalogue, leur nature, leurs textes à trous et leurs pages), **Dictionnaire et termes** (formes, phrases qui emploient chaque terme, pages, lien vers Vocabulaire), **Génération de texte** (le processus situation → cas → ton → phrase → affichage, les cas à seuil reliés à Règles et paramètres, chaque phrase reliée à Textes des pages) et **Débug** (déplacé).
- Données lues une fois pour la page et ses sous-pages (`astra/reglages/rjsf-donnees.ts`). « Content Management » est renommé « Textes des pages » dans les textes restants.
- Budget du paquet initial porté à 1,7 Mo (erreur) : le catalogue des textes, chargé au démarrage, atteignait 1,6 Mo.

## Grand noyau (socle) : Calculs en liste compacte, la fiche s'ouvre sous la ligne — 10 décembre 2026

- PR 4 sur 8 de la réorganisation de Réglages. Réglages › Calculs montre un tableau par famille, une ligne par calcul : nom et clé, valeur sur la période, source (données saisies ou autres calculs), nombre de pages, nombre de calculs qui le reprennent, état (inconnu, réglé ici). Un clic sur le nom ouvre la fiche complète du calcul (formule, sources, occurrences, nom, modification) sous sa ligne ; une seule à la fois. La page passe d'environ 66 000 à 26 000 pixels de haut.
- `?cle=<calcul>` ouvre directement la fiche du calcul visé et met sa ligne en évidence (liens de la Vue d'ensemble).

## Grand noyau (socle) : « Utilisé sur » sous chaque réglage, et lien direct vers un réglage — 9 décembre 2026

- PR 3 sur 8 de la réorganisation de Réglages. Sous chaque paramètre du site, format, liste système, mot du dictionnaire et texte des pages : **« Utilisé sur N pages »**, avec un lien vers chaque page du site où il agit (d'après la carte des réglages ; les pages de Réglages elles-mêmes ne comptent pas). Les quatre premières, puis « et N autres ».
- **Lien direct vers un réglage** : une adresse de Réglages suivie de `?cle=<clé>` (par exemple depuis la Vue d'ensemble) ouvre la page, déplie le bloc qui contient le réglage, l'amène à l'écran et l'entoure. Dans Textes des pages, la recherche se remplit avec la clé.
- `core/carte-des-reglages.ts` (`CarteDesReglagesService`, lu une fois par visite ; sans carte, les pages restent utilisables) ; `astra/reglages/utilise-sur.ts` ; `astra/reglages/ciblage.ts` (attribut `data-reglage`).

## Grand noyau (socle) : Réglages en 6 onglets et Vue d’ensemble des réglages par page — 9 décembre 2026

- PR 2 sur 8 de la réorganisation de Réglages. Les 9 pages se rangent en 6 onglets (`ONGLETS_REGLAGES`) : **Vue d’ensemble**, **Calculs**, **Écriture** (Formats et listes, Vocabulaire, Textes des pages), **Règles et paramètres**, **Contrôle** (Historique, Droits) et **RJSF TM**, fonctionnalité transverse. Un onglet à plusieurs pages ouvre sa liste ; le menu latéral suit le même ordre.
- Nouvelle page Réglages › Vue d’ensemble (`/bpm-astra/reglages/ensemble`, page d’arrivée de la section) : pour chaque page du site, rangée par section, le nombre de textes, termes, calculs, formats, listes, seuils et paramètres qu’elle emploie, tiré de la carte des réglages ; une ligne se déplie sur la liste de ces réglages, chacun lié à sa page de Réglages, et un lien ouvre la page du site. Elle se lit dès qu’une famille de réglages se voit (`touteLaSection`).
- Content Management devient « Textes des pages », rangé dans Écriture. Le parent/enfant (`parent`) laisse place à l’onglet (`onglet`).
- Corrigé : la liste ouverte sous un onglet s’affichait décalée (la barre de titre, floutée, sert de repère aux éléments fixes) ; sa position se calcule désormais par rapport à cette barre.

## Grand noyau (socle) : carte des réglages, le lien entre chaque réglage et les pages du site — 9 décembre 2026

- Fondation de la réorganisation de Réglages (PR 1 sur 8, rien ne change à l'écran). `api/src/socle/carte-des-reglages.mjs` tire du dépôt, pour chaque page du site (parties de BPM-Astra, écrans secondaires et fiches, pages des applications autonomes inscrites, pages de Réglages), l'écran qui l'affiche, les composants qu'il importe, et les réglages qu'ils emploient : textes du catalogue et termes du dictionnaire qu'ils contiennent, calculs et noms de chiffres, formats de chiffres appelés, listes système, seuils et couleurs, paramètres du site. Et, pour chaque réglage, les pages où il agit.
- `GET /api/admin/reglages/carte` (administration) ; `npm run controle:carte` (relevé par page, `--json` pour la carte entière), joué en CI avec `--verifier` : une page sans écran fait échouer la PR.
- Limite connue : un écran qui sert plusieurs pages (projet de vie, réglages de BPM) leur donne à toutes l'union de ses réglages ; affiné par vue dans les PR suivantes.

## Grand noyau (socle) : Content Management, sous-page de RJSF TM — 4 décembre 2026

- RJSF Texte Management devient « RJSF TM » dans les menus. Nouvelle sous-page Réglages › RJSF TM › Content Management (`/bpm-astra/reglages/contenus`) : tous les contenus écrits du site, un bloc par écran (plus aides, météo, messages), modifiables, et le fichier complet téléchargeable au format de `textes-du-site.json`. L'édition des textes quitte la page RJSF TM pour cette sous-page.
- Sous-pages de Réglages (`parent` dans `REGLAGES_PAGES`) : liste verticale sous l'onglet de la page mère, et sous-menu dans le menu latéral.

## Grand noyau (socle) : RJSF Texte Management, les mots du socle écrits partout par le dictionnaire — 4 décembre 2026

- Les 900 textes du catalogue qui écrivaient un mot du dictionnaire l'écrivent désormais en trou `{terme:…}`, article
  compris (« le poste » → `{terme:poste|le}`) : renommer un mot dans Réglages › Vocabulaire le change partout. Affichage
  identique avec le dictionnaire d'origine.
- Casse explicite : `{Terme:…}` écrit la majuscule initiale, `{terme:…}` la minuscule (plus de majuscule devinée).
- `npm run rjsf:termes` (remplacement et relevé des ambiguïtés) ; un test refuse un mot du dictionnaire laissé en clair.
- Réglages › RJSF Texte Management › Débug : 454 emplois à relire (mots à plusieurs sens, mots qui ne suivent pas le genre).

## Grand noyau (socle) : RJSF Texte Management, la gestion du texte en fonctionnalité transverse — 4 décembre 2026

- **RJSF Texte Management** (RJS Forecast Texte Management) : toute la gestion du texte est regroupée dans `api/src/socle/rjsf-texte/` (serveur) et `web/src/app/core/rjsf-texte/` (site), avec une page dédiée Réglages › RJSF Texte Management, rangée dans une nouvelle catégorie « Fonctionnalités transverses », à part des pages de pilotage. Notice pour qui code : `docs/socle/rjsf-texte-management.md`.
- **Moteur des phrases à trous**, écrit une fois (`moteur.mjs`, pur) et importé tel quel par le site : valeurs `{montant}`, termes du dictionnaire du socle `{terme:poste|le}` (singulier, pluriel, articles selon le genre, élision, accord `#nombre`), accords `{accord:nombre|singulier|pluriel}`, majuscule en début de phrase. Un texte réglé qui emploie un terme ou une forme inconnus est refusé.
- **Dictionnaire du socle transverse** (`dictionnaire-du-socle.json`) : chaque mot du Vocabulaire a une clé stable (renommable sans casser les phrases), un genre et un pluriel facultatif, modifiables dans Réglages › Vocabulaire. Un réglage ancien sans clé la retrouve par son nom.
- **Situations** : inventaire des 12 situations où le site choisit une phrase selon le cas (santé des six volets, météo, contrôles du financement, verrou de la clôture), cas par cas, avec les phrases encore écrites dans le code ; moteur `declarerSituation` / `situation` pour les prochaines.
- **Accords appliqués** : les 93 textes « (s) » qui suivent un nombre s'accordent (« 1 tâche », « 3 tâches ») ; réglage `rjsf.texte.accordZero` (le zéro au singulier par défaut).
- Les textes de l'interface se règlent désormais dans RJSF Texte Management (et non plus dans Vocabulaire) ; la page suit les droits de la famille Vocabulaire.
- Garde-fou : `npm run controle:textes` compte aussi les phrases coupées autour d'une valeur (plafond 354, ne peut que baisser).

## Grand noyau (socle) : tous les textes des écrans dans les textes de l'interface — 4 décembre 2026

- Tous les textes visibles encore écrits dans les écrans du grand noyau passent au catalogue `api/src/socle/textes-du-site.json` : 2 602 occurrences dans 101 écrans (étiquettes, paragraphes, options, cellules, morceaux de phrase autour d'une valeur, attributs `placeholder`, `title`, `alt`, `aria-*`, textes passés aux composants : `title`, `label`, `lead`, `kicker`…). Le catalogue compte 2909 textes ; ils s'affichent par le pipe `texte`, à l'identique, et se règlent dans Réglages › Vocabulaire › Textes de l'interface.
- `npm run controle:textes` compte désormais tout texte visible d'un gabarit, quelle que soit sa balise (sauf `code`, `kbd`, `pre`, `samp`, `svg`) : plafond 0. Tests de ce relevé dans l'API.
- Réglages › Vocabulaire : les familles de textes sont repliées et ne s'affichent qu'une fois dépliées (ou pendant une recherche).
- Budget du paquet initial du site porté de 1,5 à 1,6 Mo (le catalogue des textes y est lu au démarrage).

## Grand noyau (socle) : style « Automatique » et limites de structure dans Réglages — 4 décembre 2026

- Style de l'interface « Automatique (clair ou sombre selon l'appareil) » : le site prend le sombre éditorial quand l'appareil est en mode sombre, sinon le classique, et suit la bascule sans recharger. Réglable pour tout le site (Paramètres du site), par profil (Mon compte) et dans le menu d'apparence.
- Les deux limites de structure gardées dans le code (jour d'ancrage d'un cycle de 1 à 28, 1 à 600 périodes pour un objectif de surplus) ont une seule source (`LIMITES_DE_STRUCTURE`, `api/src/socle/seuils.mjs`), lue par les contrôles de saisie, et s'affichent en lecture seule dans Réglages › Paramètres du site, avec leur raison.
## Grand noyau (socle) : une famille de droits par application autonome — 4 décembre 2026

- Chaque application autonome déclarée a sa famille de droits (`aa.<appli>`, « Application Mon budget »…) : ses paramètres, listes et calculs (`aa.<appli>.*`, `liste.aa.<appli>.*`, `calcul.aa.<appli>.*`) se voient ou se règlent à part, dans Réglages › Droits.
- Sans droit donné, une application suit la famille « Paramètres du site » : les droits déjà donnés gardent le même effet.
- Paramètres du site : un réglage qu'on peut voir sans le régler s'affiche en lecture seule ; la page s'ouvre dès qu'une de ses familles est visible.
## Mon budget et Patrimoine (section) : constantes déclarées dans les réglages des applications — 4 décembre 2026

- Mon budget : la réserve de sécurité (0 € par défaut) et la part investie (100 % par défaut) se règlent dans les réglages de l'application ; l'accueil montre « À investir » = (disponible − réserve) × part investie, calculé par le calcul déclaré `aInvestir`.
- Patrimoine : le nombre de mois pour atteindre l'objectif (60 par défaut, de 1 à 600) se règle ; l'accueil montre l'« Effort mensuel » = reste ÷ mois, calcul déclaré `effortMensuel`.
- Valeurs par défaut identiques à l'existant : rien ne change tant qu'on ne règle rien.

## Grand noyau (socle) : phrases composées par le serveur dans les textes de l'interface — 4 décembre 2026

- 36 phrases que le serveur compose avec des chiffres ou des noms (santé du projet de vie, contrôles du budget de vie, verrou de la clôture : « {nombre} charge(s) courante(s) en retard. », « Dépassement de {montant} à décider pour « {projet} ». »…) passent au catalogue `api/src/socle/textes-du-site.json`, en 3 familles « Messages : … ». Elles se règlent dans Réglages › Vocabulaire › Textes de l'interface ; un texte réglé ne peut employer que les valeurs entre accolades de son texte d'origine.
- Test de l'API : chaque phrase déclarée est écrite par le serveur, et chaque clé que le serveur emploie est déclarée.
- Dictionnaire des champs : « À investir » (`aInvestirCents`), « Effort mensuel » (`effortMensuelCents`), « Réserve de sécurité » (`reserveCents`) et « Part investie » (`partInvestie`), pour les applications Mon budget et Patrimoine.

## Grand noyau (socle) : libellés des boutons, titres et colonnes dans les textes de l'interface — 4 décembre 2026

- 691 libellés écrits en clair dans les écrans du grand noyau (boutons, titres h1 à h4, colonnes de tableau) passent au catalogue `api/src/socle/textes-du-site.json` : 526 textes déclarés, dont les libellés communs (employés par au moins trois écrans, `libelle.commun.*`) et ceux de chaque page (`libelle.<zone>.<page>.*`). Ils s'affichent par le pipe `texte` et se règlent dans Réglages › Vocabulaire › Textes de l'interface, rangés en 7 familles « Libellés : … ».
- `npm run controle:textes` compte aussi un libellé de bouton, de titre ou de colonne écrit en clair (plafond 0). Les libellés accompagnés d'une icône ou d'une valeur calculée ne sont pas comptés.

## Grand noyau (socle) : relecture lente sans perte en mémoire, contrôles des seuils et des textes dans la CI — 4 décembre 2026

- Moteur PostgreSQL : une relecture de partition lancée avant une écriture de la même instance ne remplace plus en mémoire l'état écrit depuis (`#storeIfNewer` dans data-manager.mjs). Avant, l'écriture suivante pouvait partir de cet état ancien en portant la bonne révision : des objets manquaient en mémoire (jamais en base). C'était la cause du test « écritures et lectures par partition » instable en CI. Nouveau test qui reproduit la course à coup sûr.
- CI : `controle:seuils` et `controle:textes` deviennent des étapes visibles (ils passaient déjà par les tests de l'API).

## Mes cycles (application) : constantes réglables, épargne calculée par la formule — 4 décembre 2026

- Deux constantes de l'application Mes cycles se règlent dans Réglages : `cyclesAnalyses` (nombre de cycles analysés, 12 à l'origine, de 1 à 60) et `tauxVise` (taux d'épargne visé, 20 % à l'origine).
- L'accueil de Mes cycles n'analyse que les N derniers cycles, compare chaque taux d'épargne au taux visé (repère « sous le taux visé ») et affiche le taux au format % du site.
- L'épargne d'un cycle passe par un calcul nommé de l'application (`epargne` = reçu − dépensé) avant le taux d'épargne : plus de soustraction à la main.

## Grand noyau (socle) : préférences du profil dans les points de restauration, format des heures — 4 décembre 2026

- Un point de restauration peut garder aussi les préférences du profil qui le prend (case « Garder aussi mes préférences » dans Réglages › Historique). En restaurant, ce profil retrouve ses préférences dans la même écriture (chacune entre au journal de ses préférences) ; pour un autre profil, elles sont laissées de côté et la page le dit. Le point « avant restauration » les garde aussi : la restauration se défait.
- Nouveau format `format.heure.style` (Réglages › Formats et listes, préférence possible par profil) : « 14 h 05 » à l'origine ou « 14:05 ». Le site (`heure(…)` de core/format.ts, journal et écrans de la clôture, dates avec heure) et le serveur (`heure(…)` de format-chiffres.mjs) l'emploient.
- Garde-fou : `npm run controle:formats` compte aussi un `getHours()` écrit hors des formateurs (plafond 0).
- Dictionnaire des champs : deux noms génériques de plus, « Taux d’épargne » (`tauxEpargnePct`) et « Taux d’épargne visé » (`tauxVise`, saisi), pour les écrans qui affichent un taux d’épargne.
## Grand noyau (socle) : style de l'interface et page d'accueil par profil — 4 décembre 2026

- Deux nouveaux paramètres de portée « profil » (`api/src/socle/apparence.mjs`) : le style de l'interface (classique, sombre éditorial, et un nouveau style contrasté aux textes et traits renforcés) et la page d'accueil (un onglet de BPM-Astra à adresse fixe). L'administration règle la valeur du site dans Réglages › Paramètres du site (famille « Apparence ») ; chaque profil choisit la sienne dans Mon compte › Mes préférences, journalisée et restaurable comme les formats.
- Le site lit l'apparence au démarrage et à chaque changement de profil (`GET /api/reglages/apparence`, `ApparenceService`) ; l'adresse racine ouvre la page d'accueil choisie ; le sélecteur de style de la barre latérale enregistre la préférence du profil connecté (le navigateur garde son choix sans profil).
- Les paramètres à choix peuvent donner le libellé de chaque valeur (`choiceLabels`).

## Grand noyau (socle) : source des lignes des agrégats au choix — 4 décembre 2026

- Les formes de ligne des agrégats du serveur ont un nom, un libellé et l'objet qu'elles lisent (ligne de budget, bilan de cycle, projet…). Quand plusieurs formes lisent le même objet, la source d'un agrégat se choisit parmi elles dans Réglages › Calculs de base (paramètre `calcul-source.<clé>`, journalisé et restaurable), sans toucher au code qui passe les lignes.
- 20 agrégats ont ce choix : les 14 agrégats des lignes de budget (« Ligne de budget » ou « Ligne réglée »), les 3 montants d'un bilan de cycle (versé, projets, prélevé) et les 3 chiffres du financement d'un projet (enveloppe, dépassements accordés, facturés). Les autres affichent leur seule source.
- Garde-fou : une source qui n'a pas les valeurs employées par la formule par ligne est refusée, avec la liste de ses valeurs ; une formule invalide pour sa source reprend, avec elle, la règle d'origine.

## Grand noyau (socle) : textes d'aide des écrans reliés aux textes de l'interface — 4 décembre 2026

- Les 32 textes d'aide des écrans (lignes, saisie, objectifs, postes, budget type, simulation, directives, démarrage, dépenses, clôture…) rejoignent les 18 textes de la météo dans Réglages › Vocabulaire › Textes de l’interface, rangés en cinq familles « Aides : … », avec leur texte d’origine en regard.
- Un seul catalogue `api/src/socle/textes-du-site.json`, lu par le serveur et par le site ; lecture `GET /api/reglages/textes` (tout profil connecté) ; pipe `texte` et `texteDuSite(clé, valeurs)` côté site (`web/src/app/core/textes.ts`), chargés au démarrage et rechargés après un enregistrement. Longueur maximale portée à 800 caractères.
- Garde-fou `npm run controle:textes` (plafond 0), joué aussi dans les tests de l'API : un texte d'aide `bpm-help` écrit en dur dans un écran fait échouer la CI ; chaque clé employée est déclarée et chaque aide déclarée est employée.

## Grand noyau (socle) : plus aucun chiffre sans format du site — 4 décembre 2026

- Tableau de bord (progression vers l'objectif de patrimoine) et Réglages › Paramètres du site (seuil vert des jauges) : les pourcentages passent par `percentText` / le pipe `pct`, selon les formats réglés, au lieu d'un « % » écrit à la main.
- Nouveau plafond `sansFormat` (0) dans `scripts/controle-calculs-plafond.json` : `npm run controle:calculs -- --verifier` échoue si un chiffre s'affiche avec un « % » ou un « € » écrit à la main, et nomme l'écran et le chiffre.

## Grand noyau (socle) : textes de l'interface reliés au vocabulaire — 4 décembre 2026

- Nouvelle partie « Textes de l’interface » dans Réglages › Vocabulaire : les 18 phrases que le serveur écrit pour la météo (règle du temps, projet de vie, patrimoine, projets de la vie) se déclarent une fois par une clé (`meteo.*`) et se règlent depuis Réglages, avec leur texte d’origine en regard.
- Paramètre global `vocabulaire.textes` (journalisé, restaurable comme les autres) ; table vivante `texteDuSite(clé, valeurs)` alignée à chaque lecture de l’état (`api/src/socle/textes.mjs`).
- Garde-fous : on ne peut ni ajouter ni retirer un texte, chacun reste non vide (400 caractères au plus) et n’emploie que les valeurs `{nom}` de son texte d’origine.
- La bande d’en-tête du Vocabulaire compte les textes et ceux qui ont été modifiés ; la recherche porte aussi sur les textes.

## Grand noyau (socle) : bornes de saisie et horizons réglables — 4 décembre 2026

- Nouvelles familles dans Réglages › Paramètres du site : « Bornes de saisie » (rendement annuel −50 à 50 %, inflation −20 à 50 %, horizon de projection 1 à 80 ans, horizon et inflation proposés par défaut) et « Horizons du calcul » (report d'un point de clôture sur 24 cycles, engagé d'une récurrence sans fin sur 365 jours, fenêtre du calendrier de 400 jours). Valeurs d'origine inchangées.
- Le serveur (hypothèses du patrimoine, perspectives, clôture, financement des projets, calendrier) et le site (objectifs, Astra) lisent les mêmes bornes, via `seuilEnVigueur(…)` (table vivante alignée à chaque lecture) et `seuils()`.
- Garde-fou `npm run controle:seuils` (plafond 0), joué aussi dans les tests de l'API : une borne chiffrée écrite en dur dans `percent(…)` ou `integer(…)` fait échouer la CI, sauf une « limite de structure » commentée (jour d'ancrage 1 à 28, périodes de l'objectif d'excédent).

## Grand noyau (socle) : règles des agrégats réglables dans Réglages — 4 décembre 2026

- Les 41 agrégats du serveur (sommes sur des lignes de budget, des dépassements, des projets, des cycles…) ne sont plus des règles du code : chacun a une **formule par ligne**, additionnée sur toutes les lignes lues, réglable dans Réglages › Calculs de base (paramètre `calcul.<clé>`), avec aperçu sur une ligne d'exemple, historique et retour à l'origine.
- Chaque ligne se présente à la formule sous une forme nommée (`api/src/socle/calc/catalogue/formes.mjs`) : montants et indicateurs 1/0 (`estRegle`, `estEntree`, `estOuvert`…), à tester avec `si(…)`. Exemple : `si(estOuvert, montantPrevu, 0)`.
- La règle d'origine reste affichée en clair. Résultats identiques à ceux d'avant (tests de non-régression inchangés).

## Grand noyau (socle) : journal et retour arrière des préférences par profil — 4 décembre 2026

- Chaque changement d'une préférence d'affichage entre dans le journal du profil (date, avant → après, note), rangé dans sa propre partition. Rendre une préférence au site garde sa ligne et son journal.
- Mon compte › Mes préférences d'affichage montre « Journal de mes préférences » ; « Revenir à cet état » remet toutes les préférences comme juste après ce changement, et ce retour entre lui-même au journal.
- API : `GET /api/reglages/preferences/journal`, `POST /api/reglages/preferences/restaurer` (`{ at }`).

## Grand noyau (socle) : tous les plafonds des garde-fous à zéro — 4 décembre 2026

- Le plafond du contrôle des formats passe de 1 à 0 : plus aucune écriture de chiffre ou de date hors des formats réglés dans Réglages. Les quatre garde-fous (listes, formats, calculs à l'écran, champs du serveur) sont désormais tous à zéro et ne peuvent plus remonter.

## Grand noyau (socle) : paramètres par profil — 4 décembre 2026

Évolution en **mode socle**, dernière correction du rapport « pilotage par Réglages » v4.
- **Portée « profil »** d'un paramètre (`scope: 'profil'`) : la valeur du site, que chaque profil peut remplacer pour
  lui seul. Les valeurs propres sont rangées dans `REG_profile_parameters`, dans la partition du profil.
- **Les 8 formats des chiffres** (décimales, séparateurs, dates, grands montants) deviennent réglables par profil :
  Mon compte › Mes préférences d'affichage (`GET /api/reglages/preferences`, `PUT /api/reglages/preferences/:clé`,
  `value: null` pour revenir au site). Le site lit les formats de son profil ; Réglages › Formats et le serveur gardent
  ceux du site.

## Grand noyau (socle) : tous les chiffres affichés passent par le registre des calculs — 4 décembre 2026

Évolution en **mode socle**, cinquième correction du rapport « pilotage par Réglages » v4 (plafonds à 0).
- **Calculs du site** (`core/calculs-du-site.ts`) : le site lit au démarrage les formules en vigueur du registre
  (`GET /api/reglages/calculs`) et les évalue avec le même langage que le grand noyau : `calcul('<clé>', entrées)`.
  Une formule modifiée dans Réglages › Calculs de base change aussi les chiffres calculés pendant une saisie.
- **Les 12 calculs faits à l'écran** passent par le registre : provision par période (objectif d'excédent),
  part du patrimoine visé, manque ou dépassement, nouveau total de l'enveloppe (2 écrans), dépassement de la part,
  progression globale des projets ; les totaux des dépassements et les cibles des objectifs datés sont servis
  par le grand noyau (agrégats du registre). Nouvelle fonction de formule `arrondiInf`.
- **Les 11 chiffres du serveur hors registre** : disponible de la période et montant par semaine, provisions et
  somme des plafonds, montants clos et provisoires des bilans, pris sur le patrimoine passent par `calcul()` /
  `agregat()` ; objectif (saisi), résultat clos et solde après clôture (figés à la clôture) ont leur nature déclarée.
- Plafonds `controle:calculs` : calculs à l'écran 12 → 0, chiffres du serveur hors registre 11 → 0.

## Grand noyau (socle) : formes des dates et dernières listes réglables — 4 décembre 2026

Évolution en **mode socle**, quatrième correction du rapport « pilotage par Réglages » v4 (plafonds à 0).
- **Formes des dates** : `dateEnClair(date, forme)` et `plageDeDates(début, fin, forme)` dans `core/format.ts`
  (jourMois, jourMoisAnnee, dateLongue, jourMoisChiffres, mois, moisCourt, moisAnnee, moisCourtAnnee, annee, complete).
  Les 17 écritures de dates hors des formats (calendrier, clôture, tableau de bord, navigation de période) passent
  par elles, même texte à l'écran. Avec le style de date « numérique » réglé, les dates complètes s'écrivent
  « 03/11/2026 ». Plafond `controle:formats` 18 → 1 (le planning de Mes projets, PR section à suivre).
- **Deux listes système de plus** (famille Navigation) : « Onglets de BPM-Astra » et « Groupes de la recherche
  rapide », réglables dans Réglages › Formats et listes. Plafond `controle:listes` 2 → 0.

## Applications autonomes : paramètres et calculs déclarés, réglés dans Réglages — 3 décembre 2026

Évolution en **mode section**, troisième correction du rapport « pilotage par Réglages » v4.
- **Mes projets** déclare 2 paramètres (`aa.projets.echeanceProche` : 7 jours, `aa.projets.tempsDepasse` : 100 %) et
  1 calcul (`aa.projets.ecartTempsAvancement` : `pourcentage(ecoule, duree) - avancement`). La page Pilotage les lit :
  santé des projets, tâches « à échéance sous N jours ».
- **Mon budget** (`aa.budget.disponible`), **Mes cycles** (`aa.cycles.tauxEpargne`) et **Patrimoine**
  (`aa.patrimoine.resteAConstituer`) déclarent leur calcul dans un `donnees.json` ; leurs accueils le font évaluer par
  le serveur (`POST /api/aa/<appli>/calculs`) au lieu de l'écrire dans l'écran.
- Les paramètres se règlent dans Réglages › Paramètres du site, les formules dans Réglages › Calculs de base (famille
  « Applications autonomes »). Sans réponse du serveur, le chiffre reste inconnu plutôt que recalculé à côté.

## Grand noyau (socle) : contrôle des noms stable avec les calculs des applications — 3 décembre 2026

Évolution en **mode socle**, préalable à la déclaration des calculs par les applications autonomes.
- `npm run controle:noms` : les noms d'origine du site (`core/noms-des-chiffres.ts`) ne reprennent que les calculs du
  socle. Les calculs déclarés par une application (`aa.<appli>.…`) en sont exclus : le contrôle ne dépend plus de ce
  qui est chargé dans le processus (test API ajouté).

## Grand noyau (socle) : titres des chiffres par le pipe chiffre, noms réglables pour tous les chiffres — 3 décembre 2026

Évolution en **mode socle**, deuxième correction du rapport « pilotage par Réglages » v4.
- **Noms réglables pour tous les chiffres** : en plus des métriques du moteur, chaque calcul du serveur
  (`metric-label.<clé>`) et chaque champ du dictionnaire (`metric-label.champ.<champ>`) a son nom réglable dans
  Réglages › Calculs de base (carte du calcul, ou colonne « Nom » du dictionnaire des champs).
- `GET /api/reglages/noms-des-chiffres` sert tous ces noms ; le site les lit au démarrage. Pipe `chiffre` :
  `{{ 'champ.paidCents' | chiffre }}`, `{{ 'budget.prevu' | chiffre }}`, `{{ 'bpm.revenus' | chiffre }}`. Noms d'origine
  du site : `core/noms-des-chiffres.ts`, généré (`npm run controle:noms -- --ecrire`).
- Hors sections, les 49 titres de chiffres écrits en dur passent par le pipe (même texte à l'écran).
- **Garde-fou** `npm run controle:noms` (CI) : titre écrit en dur qui reprend le nom d'un chiffre juste avant un chiffre
  affiché ; plafond 13 (les accueils des sections, PR section à suivre). 4 exceptions justifiées dans le script.

## Grand noyau (socle) : plus aucune couleur en dur — 3 décembre 2026

Évolution en **mode socle**, clôture de la correction « couleurs en dur → jetons ».
- Plafond du contrôle des couleurs abaissé de 100 à **0** : toute couleur d'un écran passe par un jeton (palette du
  site, réglable dans Réglages › Paramètres du site › Palette du site). Une nouvelle couleur s'ajoute à la palette.

## Sections (application) : couleurs des écrans par la palette du site — 3 décembre 2026

Évolution en **mode section**, suite de la palette du site (PR socle précédente).
- Les 100 couleurs écrites en dur dans les écrans des sections (Pilotage et gestion de projet de Mes projets, accueils
  de Mon budget, Mes cycles, Patrimoine et Mon quotidien) lisent les jetons `--palette-…` : rendu identique (empreinte
  des styles sur les cinq applications et la page Pilotage), et chaque couleur se règle dans Réglages › Paramètres du
  site › Palette du site.
- Le contrôle des couleurs compte 0 couleur en dur ; le plafond sera abaissé à 0 dans une PR en mode socle.

## Grand noyau (socle) : palette du site, plus de couleurs en dur hors des sections — 3 décembre 2026

Évolution en **mode socle**, première correction du rapport « pilotage par Réglages » v4 (couleurs en dur → jetons).
- **Palette du site** (`web/src/styles/fondations/_palette.scss`) : les 492 couleurs écrites en dur hors des sections
  passent par un jeton nommé `--palette-<famille>-<clarté>[-a<opacité>]` (231 couleurs, valeurs exactes : rendu
  identique, vérifié par l'empreinte des styles sur Astra, le calendrier et les pages du noyau). Une couleur déjà au
  contrat (`--white`…) garde son nom de primitive.
- **Palette réglable** : paramètre `couleur.palette` (Réglages › Paramètres du site › Palette du site), couleur par
  couleur, rangées par famille ; une couleur transparente garde son opacité. Le site pose les couleurs réglées sur
  leurs jetons au démarrage (`feuilleDuSite`, core/seuils.ts).
- Couleurs par défaut de la navigation (champ couleur, préréglage « contrasté ») rangées dans
  `navigation/navigation-couleurs.ts`.
- **Garde-fou** `npm run controle:couleurs` : plafond 592 → 100 (restent les écrans des sections, PR section à suivre) ;
  `-- --palette` réécrit `core/palette.ts` d'après la palette, et `-- --verifier` échoue s'ils divergent.
- Contrôle des listes : plafond 4 → 2 (les tables de Mes projets sont passées par les listes à la PR précédente).

## Mes projets (application) : listes réglables dans Réglages — 3 décembre 2026

Évolution en **mode section**, suite du chantier 5 du plan « pilotage total par Réglages ».
- Le donnees.json de Mes projets déclare 5 listes (`reglages.listes`) : santé d'un projet (page Pilotage), et les
  listes anglaises de l'application (statuts des projets et des tâches, santé, priorités). Elles se règlent dans
  Réglages › Formats et listes, famille « Application My Projects ».
- La page Pilotage lit les priorités et les colonnes du tableau dans les listes système du site : « Haute » devient
  « Élevée », comme partout ailleurs.
- Le contrôle des listes compte 2 tables de libellés en dur de moins (4 → 2).

## Grand noyau (socle) : réglages déclarés par les applications autonomes — 3 décembre 2026

Évolution en **mode socle**, chantier 5 du plan « pilotage total par Réglages ».
- **`reglages` dans le donnees.json d'une application** (`api/src/socle/applications.mjs`), vérifiés au démarrage :
  - `parametres` (nombre, entier, texte, booléen, choix ; bornes, unité) → paramètre `aa.<appli>.<clé>` ;
  - `listes` (valeurs `{ cle, libelle }`) → liste système `aa.<appli>.<clé>`, même mécanisme que les listes du socle ;
  - `calculs` (formule sur des entrées nommées, avec exemple) → calcul du serveur `aa.<appli>.<clé>`, famille
    « Applications autonomes », formule réglable `calcul.aa.<appli>.<clé>`.
- **Une seule table de réglages** (choix de Roosevelt) : tout va dans REG_parameters, avec historique, journal des
  réglages, droits par famille et points de restauration, sans rien de plus à écrire.
- **Réglages** : Paramètres du site ajoute une famille par application (« Application … ») avec un éditeur selon le
  type ; Formats et listes montre ses listes ; Calculs de base ses calculs.
- **Lecture par le site** : `GET /api/reglages/applications` (réglages en vigueur de chaque application, lu au
  démarrage) et `POST /api/aa/<appli>/calculs` (évaluation des calculs de l'application par le serveur). Le contrat
  `platform/grand-noyau.ts` exporte `listeDuSite`, `listeDApplication` et `ReglagesApplicationsService`.

## Grand noyau (socle) : listes restantes déclarées au socle, contrôle des listes — 3 décembre 2026

Évolution en **mode socle**, chantier 4 du plan « pilotage total par Réglages ».
- **10 nouvelles listes système** (19 en tout), libellés et ordre réglables dans Réglages › Formats et listes :
  états du budget des projets, regroupements des dépenses, étapes de la clôture, catégories du suivi de clôture,
  temps de la météo, natures des prévisions, couverture des objectifs datés, repères du calendrier, dispositions des
  événements, formes des graphiques. Même déclaration côté serveur et côté site (le test de concordance les couvre).
- **Lecture** : les écrans (budget des projets, clôture, météo, dépenses, objectifs, calendrier, graphiques) lisent
  `listeDuSite(…)` ; le serveur lit le nom des temps de la météo et des catégories du suivi de clôture dans la liste
  réglée, à chaque emploi.
- **Garde-fou** `npm run controle:listes -- --verifier` (CI) : une constante `…_LABEL(S)` qui reçoit un objet littéral
  de libellés hors des listes système ne peut que baisser (plafond 4 : onglets d'Astra, groupes de la navigation
  rapide, et deux tables de la section Mes projets traitées à part, en mode section).

## Grand noyau (socle) : couleurs des niveaux, des sections et du calendrier réglables, contrôle des couleurs — 3 décembre 2026

Évolution en **mode socle**, chantier 3 du plan « pilotage total par Réglages ».
- **Trois nouvelles palettes** à côté des couleurs des signaux (`api/src/socle/seuils.mjs`, groupe « Couleurs ») :
  `couleur.jauges` (bas, moyen, haut, proche du plafond, dépassé → jetons `--cap-*`), `couleur.sections` (Mon
  quotidien, Mes projets, Mon budget, Patrimoine, Cycles → teinte de section, nuances déduites par `color-mix`, menu,
  jetons `--teinte-*`) et `couleur.calendrier` (positif, négatif, neutre → `--cal-state-*`). Chaque couleur :
  « #rrggbb » ou vide (couleur d'origine du thème).
- **Site** : `core/seuils.ts` décrit les palettes (`PALETTES`, couleurs d'origine, jetons colorés) et pose une seule
  feuille pour tout le site (`feuilleDuSite`) ; Réglages › Paramètres du site montre un éditeur de couleurs par
  palette (deux familles : signaux et jauges, sections et calendrier).
- **Jetons de teinte** `--teinte-<section>` disponibles partout ; le journal de clôture les utilise au lieu de couleurs
  en dur.
- **Garde-fou** `npm run controle:couleurs -- --verifier` (CI) : les couleurs écrites en dur (#rrggbb, rgb(), hsl())
  hors d'une définition de jeton et hors des fichiers de jetons ne peuvent que baisser (plafond 592,
  `scripts/controle-couleurs-plafond.json`, `-- --abaisser`).

## Grand noyau (socle) : droits par famille sur les réglages, journal des réglages en table — 3 décembre 2026

Évolution en **mode socle**, chantier 2 du plan « pilotage total par Réglages ».
- **Droits par famille** (`api/src/socle/droits-reglages.mjs`) : cinq familles (Calculs de base, Formats et listes,
  Paramètres du site, Vocabulaire, Historique), trois niveaux (aucun accès, voir, régler). Un administrateur, ou le
  poste de travail sans compte, règle tout ; un autre compte a les droits donnés par l'administration (aucun par
  défaut), rangés dans la table `REG_settings_rights` (partition commune).
- **Serveur** : chaque route de réglages demande son droit (voir pour lire, régler pour écrire ; un aperçu de formule
  ne demande que voir) ; la liste des paramètres et le journal sont filtrés sur les familles visibles ; les autres
  routes d'administration restent réservées. Nouvelles routes : `GET /api/reglages/mes-droits`,
  `GET /api/admin/reglages/droits` et `PUT /api/admin/reglages/droits/:userId` (administration seule). Le rôle d'un
  compte est lu par l'extension `compteDuUser` du module users (sens unique respecté).
- **Journal des réglages en table** : chaque changement de paramètre écrit une ligne dans `REG_settings_journal`
  (clé, famille, révision, valeur, valeur d'avant, note, auteur, restauration d'origine), gardée même pour un paramètre
  retiré du code ; le journal la lit, puis l'historique des paramètres pour les changements plus anciens (sans doublon).
- **Site** : nouvelle page Réglages › Droits (administration seule) ; le menu et les onglets ne proposent que les pages
  visibles ; une page qu'on peut voir sans la régler s'ouvre en lecture seule (commandes désactivées, mention en tête) ;
  la garde `pageDeReglagesVisible` remplace `administrateurSeulement` sur la section.
- **Mode local** : un profil qui a un compte non administrateur suit aussi ses droits (lecture comprise).

## Grand noyau (socle) : calculs du serveur dans le registre, familles Patrimoine, Mes projets et Cycle — 3 décembre 2026

Évolution en **mode socle**, suite du chantier 1 du plan « pilotage total par Réglages ».
- **Patrimoine** (`catalogue/patrimoine.mjs`) : rendement réel, contribution annuelle, capital après rendement, indice
  des prix, valeur en euros constants, érosion, objectif en euros courants, couvert, couverture et réservé de la
  projection ; coût à venir et provision des objectifs datés ; patrimoine des bilans (avant, après, progression,
  prélevé, retenu par les projets).
- **Mes projets** (`catalogue/projets.mjs`) : enveloppes, parts, dépassements accordés, facturés et facturables,
  demandes en attente, plafond d'un projet, dépassement de la ventilation ; budget restant, temps consommé et
  restant, coût du temps passé, trésorerie restante et part inutilisée d'une tâche ; avancement et consommé sur
  prévu d'un projet ; enveloppe après abandon et libéré.
- **Cycle** (`catalogue/cycle.mjs`) : total et moyenne des résultats, écart au budget initial, objectif d'excédent (à
  date, écart, reste, requis par période), perspectives (en attente de clôture, patrimoine de départ, solde attendu
  du cycle, patrimoine après le cycle).
- Formules : fonction `puissance(x, n)`. Un calcul peut rester non arrondi (taux, indices).
- Dictionnaire des champs : un champ qui recopie un calcul du serveur (la dernière ligne d'une projection) porte ce
  calcul quand la déclaration le nomme et que le code l'appelle ; `fig('…')` est reconnu comme une métrique. Les
  valeurs saisies (enveloppe, part accordée, objectif en euros d'aujourd'hui, contribution et supplément d'une
  simulation) sont rangées comme saisies.
- Garde-fou : plafond `champsServeur` 121 → 11.

## Grand noyau (socle) : calculs du serveur dans le registre, famille Budget — 3 décembre 2026

Évolution en **mode socle**, chantier 1 du plan « pilotage total par Réglages » (critères Calculs et Noms).
- **Fondation** `api/src/socle/calc/calculs-serveur.mjs` : un chiffre que le serveur calcule ligne à ligne (une
  ligne de budget, un poste, un plafond…) se déclare une fois, avec un nom technique, un nom, une famille et sa
  règle, puis le code l'appelle par son nom : `calcul('budget.marge', { plafond, paye, aPayer })` (formule) ou
  `agregat('budget.ouvert', lignes)` (somme des lignes qui respectent une règle).
- Une **formule** est un paramètre administré `calcul.<clé>` : elle se règle dans Réglages › Calculs de base pour
  tout le site, avec un aperçu sur un exemple ; seuls les noms de ses entrées sont admis. Un **agrégat** montre sa
  règle en clair (elle dépend des statuts et sens du code, elle ne se modifie pas).
- Formules : nouvelles fonctions `arrondiSup(x)` et `inconnu()`.
- **Famille Budget** branchée (catalogue `api/src/socle/calc/catalogue/budget.mjs`, 25 calculs) : prévu, réglé,
  ouvert, non réalisé, exceptionnel, soldes, entrées et charges des lignes, consommé, marge et dépassement des
  plafonds, part d'un poste, provision et progression de l'objectif d'excédent. Lus par Mouvements, Postes, Plafonds,
  Clôture, Bilans, Météo, Perspectives et le registre des flux.
- Réglages › Calculs de base : familles « Calculs du serveur · Budget » sous les chiffres de la période, avec les
  écrans qui affichent leurs champs.
- **Garde-fou** : `npm run controle:calculs -- --verifier` refuse désormais d'augmenter le nombre de chiffres
  affichés que le serveur calcule hors du registre (plafond `champsServeur`, 196 → 121). Le dictionnaire des champs
  reconnaît aussi le résultat de la période cité par sa constante.

## Grand noyau (socle) : colonnes des tâches et cadences lues dans les listes système — 3 décembre 2026

Évolution en **mode socle** (critère Listes de l'évaluation « socle piloté par Réglages ») : deux listes recopiées
dans le site lisent désormais la liste système réglable au lieu de garder leurs propres libellés.
- `COLUMNS` (colonnes des tableaux de tâches) : ordre fixé par le code, libellés de `taches.statut`.
- Cadences des retours au budget de vie (fiche projet) : libellés de `recurrences.cadence` (« Ponctuelle »,
  « Mensuelle »… comme partout ailleurs).

## Grand noyau (socle) : couleurs des signaux réglables et contrôle du pilotage — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critères Couleurs et Garde-fous).
- **Couleurs des signaux** : paramètre `couleur.signaux` (succès, attention, danger : « #rrggbb » ou couleur d'origine
  du thème), réglé dans Réglages › Paramètres du site. Le site le lit au démarrage avec les seuils
  (`GET /api/reglages/seuils`) et pose les couleurs choisies sur tout le site (`--status-success`, `--status-warning`,
  `--status-danger`), thèmes clair et sombre compris.
- **Contrôle du pilotage** : `npm run controle:pilotage -- --verifier` (étape de la CI) échoue si un paramètre du grand
  noyau ne se règle dans aucune page de Réglages, ou n'a pas de nom ou de description. Le rangement est lu dans le
  site lui-même (Historique et Paramètres du site). Relevé actuel : 99 paramètres, tous rangés.

## Grand noyau (socle) : journal complet des réglages, export et import — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critère Historique).
- **Journal complet** : chaque paramètre garde tout son historique (plus de coupure à 50 valeurs). Le journal est
  trié de façon stable (date, puis révision, puis clé) et se lit par pages (`offset`). Réglages › Historique lit les
  300 derniers changements, puis tout le journal sur demande.
- **Export** : `GET /api/admin/reglages/export` donne les réglages du site dans un fichier JSON
  (`rjs-forecast-reglages`, version 1), téléchargé depuis Réglages › Historique.
- **Import** : `POST /api/admin/reglages/import` lit un fichier exporté. Il devient un point de restauration marqué
  « importé » : rien n'est appliqué avant la restauration, qui reste tout ou rien. Chaque valeur est vérifiée par les
  règles d'aujourd'hui de son paramètre ; les paramètres que le site ne connaît plus sont ignorés et listés.

## Grand noyau (socle) : Réglages réservé aux administrateurs — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critère Droits) : régler le site
entier est un rôle, plus un simple lien du menu.
- **Site** : `AuthSession.administrateur` (compte au rôle `admin`, ou poste de travail sans compte) et la garde
  `administrateurSeulement` sur toutes les pages de Réglages et l'ancienne page Réglage du site ; un autre compte
  revient à l'accueil de BPM-Astra et ne voit plus la section Réglages dans le menu.
- **API** : les lectures dont tout le site a besoin pour écrire ses chiffres sortent de l'administration :
  `GET /api/reglages/formats` et `GET /api/reglages/noms-des-chiffres` (les routes `/api/admin/*` restent). En mode
  local, un profil dont le compte n'est pas administrateur ne peut plus écrire dans l'administration (`FORBIDDEN`),
  comme en connexion exigée.
- **Tests** : API (lecture ouverte, écriture réservée, rôle donné par `make-admin`, mode local) et site (garde, règle).

## Grand noyau (socle) : un seul jeu de formats pour le site et le serveur, dates et grands montants réglables — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critère Formats) : les formats réglés
dans Réglages › Formats et listes valent désormais aussi pour tout ce que le serveur écrit.
- **Serveur** : `api/src/socle/format-chiffres.mjs` écrit montants, pourcentages, nombres et dates selon les paramètres
  `format.*` (table vivante alignée à chaque lecture de l'état, comme les listes système). Les phrases des bilans, de la
  météo, du projet de vie, des règles de financement, du calendrier et des explications du registre passent par lui.
- **Deux nouveaux formats** : `format.date.style` (« 3 nov. 2026 », « 3 novembre 2026 » ou « 03/11/2026 ») et
  `format.montant.abreger` (axes des graphiques en « 12,3 k€ » ou en entier), avec leur aperçu.
- **Site** : `shortDate`, `dateHeure`, `moisAnnee`, `eurosAbreges` dans `core/format.ts` ; dix écritures locales
  (montants des ponts Astra, objectif, météo, tableau de bord, calendrier, historique des réglages, flux d'un projet,
  trace de calcul…) passent par les formats réglés.
- **Garde-fou CI** : `npm run controle:formats -- --verifier` compte les `toLocaleString` / `Intl.*Format` hors des deux
  formateurs (plafond 18, il ne peut que baisser : surtout des noms de mois et de jours du calendrier).
- Les messages des règles de financement datent désormais comme le reste du site (« 3 nov. 2026 » au lieu de
  « 03/11/2026 », sauf si le format numérique est choisi).

## Grand noyau (socle) : Calculs de base, dictionnaire des champs — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critères Calculs et Noms) : chaque
chiffre que le site affiche a désormais un nom et une source retrouvée dans le code.
- **Dictionnaire des champs** (`api/src/socle/calc/champs.mjs`) : les 163 champs que les écrans affichent tels quels
  portent un nom (« Payé », « Reste », « Enveloppe »…). Leur source est tirée des sources à chaque lecture : un calcul
  de base du registre (`f('bpm.charges')`…), un calcul du serveur (fichier et ligne), une saisie, une fonctionnalité
  du site ou une valeur de l'écran. Rien à recopier quand un calcul change.
- **Réglages › Calculs de base** : le tableau « Champs bruts » devient « Dictionnaire des champs » (nom, source, lignes
  de code, écrans), et la bande de chiffres montre la part des chiffres affichés à source nommée (96,7 %).
- **Garde-fou CI** : `npm run controle:calculs -- --verifier` échoue aussi pour un champ affiché sans nom ou sans source
  (plafond `champsSansNom` = 0).
- Deux calculs faits à l'écran passent au serveur : « Retenu et prélevé sur le patrimoine » (`projectsRetainedCents`
  des totaux des bilans) et « Apport proposé » (`proposedContributionCents` de la simulation). Plafond des calculs à
  l'écran abaissé de 14 à 12.

## Grand noyau (socle) : Listes système, un seul mécanisme pour toutes les listes du code — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critère Listes) : les listes de
valeurs dont le code dépend passent toutes par un seul mécanisme du grand noyau (`api/src/socle/listes-systeme.mjs`),
réglable dans **Réglages › Formats et listes** (colonne de gauche, sous les formats).
- **9 listes système** (paramètres `liste.<clé>`) : statuts des tâches, priorités des projets, statuts des demandes
  de part et de dépassement, statuts des échéances, cadences, natures des charges, sens des postes, états des cycles,
  états des signaux. Clés fixes (on ne peut ni en ajouter ni en retirer : le code en dépend) ; libellé et ordre
  réglables pour tout le site, retour à l'origine liste par liste.
- **Tables vivantes** : chaque module lit `listeSysteme(clé)` (serveur) ou `listeDuSite(clé)` (site), les mêmes
  objets partout, mis à jour en place. Le serveur les aligne à chaque lecture de l'état (`socle.lecteurs`, une
  comparaison de révisions) ; le site les lit au démarrage (`GET /api/reglages/listes`). Une nouvelle liste de code
  s'ajoute en une ligne dans les deux déclarations, qu'un test garde identiques.
- Les huit tables en dur du serveur et les six du site passent par ce mécanisme. Correction au passage : l'état
  « alerte » d'un signal s'écrit partout « En alerte » (il était « À traiter » dans le projet de vie).

## Grand noyau (socle) : Vocabulaire de RJS_Forecast dans Réglages — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critère Vocabulaire à 35 %) :
le vocabulaire propre au site (un mot qui a, dans RJS_Forecast, le sens que le site lui donne) devient un réglage
global du grand noyau (`api/src/socle/vocabulaire.mjs`), avec sa page **Réglages › Vocabulaire**.
- **Mots de RJS_Forecast** (`vocabulaire.mots`) : 29 mots en 5 familles, tirés du lore (docs/LORE-BPM.md) et des
  règles validées le 1/12 : chacun a sa définition et, au besoin, les mots refusés à sa place (« centre de coût »
  pour « Poste »).
- **Verbes des boutons** (`vocabulaire.verbes`) : les 16 verbes du lexique, leur sens et les verbes écartés.
- Page à deux colonnes, chaque mot se lit puis s'ouvre pour être modifié ; recherche ; création et retrait d'un mot ;
  retour aux valeurs d'origine. Lecture ouverte : `GET /api/reglages/vocabulaire`.
- Contrôle en CI : `npm run vocabulaire -- --verifier` cherche les mots refusés (singulier et pluriel) dans les
  textes du site et du serveur, et les verbes écartés au début des boutons, sur tout le site (plus seulement BPM).
- Corrections : « Centre(s) de coût(s) » remplacé par « Poste(s) » dans tous les textes (trace de calcul, page de
  test du middleware Budget, plan du site, messages d'erreur du Budget, survol du calendrier) ; trois boutons
  renommés selon le lexique (« Ouvrir l'aperçu », « Ouvrir les opérations », « Modifier les dates »). La météo
  lit encore l'ancien libellé du survol pour un calendrier réglé avant ce changement.

## Mes projets (section) : le retard d'un projet suit le seuil réglé — 3 décembre 2026

Évolution en **mode section** (application Mes projets), après la fondation « Seuils et règles » du grand noyau :
le portefeuille dit un projet « à surveiller » quand le temps écoulé dépasse l'avancement de plus que le seuil
`seuil.retard.ecart` (Réglages › Paramètres du site › Horizons et retards, 25 points d'origine), lu par
`seuils()` du grand noyau au lieu d'un 25 écrit en dur.

## Grand noyau (socle) : Seuils et règles réglables pour tout le site — 3 décembre 2026

Évolution en **mode socle**, suite de l'évaluation « socle piloté par Réglages » (critère Seuils à 15 %) :
les seuils de décision codés en dur deviennent des paramètres globaux du grand noyau (`api/src/socle/seuils.mjs`),
réglables dans Réglages › Paramètres du site (familles « Seuils et règles » et « Horizons et retards »).
- **Niveaux des jauges** (`seuil.jauges`, 50 / 75 / 90 %) : un seul jeu de niveaux pour les plafonds, la fiche d'un
  poste, les charges du projet de vie (« proche du plafond ») et la clôture. La carte « Dépensé » de la clôture
  (anciennement 60 / 85 / 100 % en dur) suit désormais les mêmes niveaux que les plafonds.
- **Météo** : nombre d'alertes qui fait l'orage (`seuil.meteo.orage`, 2), horizon des prévisions (30 jours) et des
  objectifs (365 jours) ; la règle affichée dans la légende suit le réglage. Correction au passage : avec un seuil
  d'orage au-delà de 2, toute alerte sous ce seuil donne un temps nuageux.
- **Épargne visée atteinte** (`seuil.epargne.atteinte`, 100 %) : Résultats des cycles, Bilans, clôture et tendances
  de la météo jugent un cycle avec la même part.
- **Retard d'un projet** (`seuil.retard.ecart`, 25 points) : déclaré dans le socle ; Mes projets l'adopte dans une PR
  de section à part.
- Lecture ouverte à tout compte connecté : `GET /api/reglages/seuils` ; le site les lit au démarrage
  (`core/seuils.ts`, `SeuilsService`) et les relit après chaque réglage. `min`/`max` des paramètres sont exposés.
- Tests : `api/test/seuils.test.mjs`, spec Réglages, contrôle e2e des niveaux de jauge.

## Grand noyau (socle) : Réglages réorganisé, Formats et listes sur une page, pages en deux colonnes — 3 décembre 2026

Évolution en **mode socle** (section technique Réglages), à la demande de Roosevelt : regrouper en deux colonnes pour
ne pas laisser de vide à droite, en gardant la colonne vertébrale de la section.
- **Formats et listes** (`/bpm-astra/reglages/formats`) : une seule page, les formats des chiffres à gauche, les
  listes du site à droite, et une bande de chiffres commune. L'ancienne adresse `/bpm-astra/reglages/listes` y mène.
- **Paramètres du site** en deux colonnes : profils, cycles et tableau de bord à gauche ; calendriers et navigation
  à droite. La présentation de la navigation (`navigation.presentation`) y figure maintenant, résumée (portées
  réglées, libellés renommés), avec le lien vers son propre réglage.
- Les colonnes passent l'une sous l'autre quand la page est étroite (requête de conteneur) ; dans une colonne, un
  poste tient sur deux lignes (libellé et bouton, puis sens, profils et case « Indispensable »).
- La section compte désormais quatre pages : Calculs de base, Formats et listes, Paramètres du site, Historique.

## Grand noyau (socle) : Réglages › Calculs de base, champs bruts et contrôle des calculs à l'écran — 3 décembre 2026

Évolution en **mode socle** (section technique Réglages).
- **Contrôle des calculs à l'écran** (`api/src/socle/calc/controle-ecrans.mjs`) : il lit les sources du site et range
  chaque chiffre affiché (passé à un format de montant, de %, d'heures, ou suivi d'un « % » / « € » écrit à la main) :
  tiré du **registre** des calculs, **lu tel quel** (champ fourni par le serveur), ou **calculé à l'écran** (opération
  sur un montant dans le gabarit, ou dans le computed / la fonction qui fournit la valeur). Relevé du jour :
  56 écrans, 396 chiffres, 14 calculés à l'écran, conformité 96,5 %.
- **Réglages › Calculs de base**, en bas de page : les **champs bruts** affichés tels quels (nombre d'affichages et
  écrans qui les montrent) et le **contrôle des écrans** (pour chaque page ou bloc : chiffres du registre, lus tels
  quels, calculés à l'écran avec le calcul repéré, chiffres sans format du site, conformité). Deux chiffres de plus
  dans la bande (conformité des écrans, champs bruts) ; la recherche filtre aussi les champs et les écrans.
- API : `GET /api/admin/controle-ecrans` (réservée à l'administration, comme toutes les routes `/api/admin`).
- **Garde-fou** : `npm run controle:calculs -- --verifier` (dans la CI) échoue si le nombre de chiffres calculés à
  l'écran dépasse le plafond (`scripts/controle-calculs-plafond.json`, 14 aujourd'hui) : il ne peut que baisser.
  `npm run controle:calculs` liste les calculs repérés ; `-- --abaisser` abaisse le plafond (PR en mode socle).
- Photo du contrat du grand noyau mise à jour (types `ControleEcrans`, `EcranControle`, `ChampBrut`, `CalculALEcran`, une route).

## Grand noyau (socle) : Réglages › Historique, journal des réglages et points de restauration — 3 décembre 2026

Évolution en **mode socle** (section technique Réglages).
- Nouvelle page **Réglages › Historique** (`/bpm-astra/reglages/historique`) :
  - le **journal des réglages** : chaque valeur prise par chaque paramètre (calculs, formats, listes, paramètres),
    avec la date, l'avant et l'après, l'auteur et la note, filtrable par page et par recherche ;
  - les **points de restauration** : un point garde la valeur de chaque réglage. Il montre ce qui a changé depuis.
    « Restaurer » demande une confirmation, remet tout en une seule écriture (tout ou rien) et prend d'abord un point
    automatique « avant restauration », pour pouvoir revenir en arrière. Un point se supprime aussi, après confirmation ;
  - une bande de chiffres (changements, points, dernier changement) et la colonne d'outils (priorité, affiner).
- API : `GET /api/admin/reglages/journal`, `GET|POST /api/admin/reglages/points`,
  `POST /api/admin/reglages/points/:id/restore`, `POST /api/admin/reglages/points/:id/delete` (réservées à
  l'administration comme toutes les routes `/api/admin`).
- Les points sont rangés dans la table **REG_settings_snapshots** (collection `settingsSnapshots`, section Réglages).
- L'historique d'un paramètre note maintenant son **auteur** (`by` : identifiant et nom au moment du changement) et,
  pour une restauration, le point d'origine (`restoredFrom`). Les entrées plus anciennes n'ont pas d'auteur.
- Photo du contrat du grand noyau mise à jour (types `Settings*`, cinq routes).

## Grand noyau (socle) : les paramètres du site passent dans la section Réglages (REG_parameters) — 3 décembre 2026

Évolution en **mode socle**, décidée par Roosevelt (« Oui, avec sauvegarde avant ») : les réglages du site sont rangés
dans les tables de la section technique Réglages.
- La collection `parameters` passe de la section Système à la section Réglages (`sections.json`) : sa table devient
  `REG_parameters`.
- Fondation générique : à l'ouverture, les moteurs SQLite et PostgreSQL comparent SY_tables au catalogue des sections.
  Une collection qui a changé de section voit sa table **renommée** (index compris) et SY_tables mis à jour, dans une
  seule transaction. Rien n'est copié ni effacé. Si la table d'arrivée existe déjà, rien ne bouge et l'ouverture
  s'arrête avec une erreur claire. Sur PostgreSQL, un verrou fait que deux serveurs ouverts en même temps ne déplacent
  la table qu'une fois. Le déplacement est noté dans la description du moteur (`relocated`).
- Essayé sur une copie de la base réelle : 9 paramètres, contenu identique avant et après (empreinte md5), pages
  Réglages inchangées.

## Grand noyau (socle) : section technique « Réglages » — 3 décembre 2026

Évolution en **mode socle**, à la demande de Roosevelt : le Réglage du site devient une section technique du site,
isolée sous « Tous les modules », au format des autres pages (modèle : Projets de la vie).
- Nouvelle section technique **Réglages** au catalogue (`sections.json`, préfixe de tables `REG_`, hors des flux de
  sections ; plus tard `REG_AA_` pour les applications autonomes). Aucune table n'y est encore déplacée : le passage
  des paramètres vers `REG_parameters` viendra dans une PR à part, avec sauvegarde avant.
- Menu : sous « Tous les modules », un groupe gris **Réglages** avec ses quatre pages, par ordre d'importance :
  **Calculs de base**, **Formats**, **Listes du site** (anciennement « Listes standard »), **Paramètres du site**.
- Chaque page (`/bpm-astra/reglages/<page>`) a le bandeau de la section, la barre de titre, les onglets avec
  page précédente et suivante, une bande de chiffres clés (calculs, repris, formules et noms réglés, inconnus ;
  formats et exemples ; listes ; paramètres) et la colonne d'outils à droite (priorité, autres actions, affiner,
  aller vers).
- L'ancienne page **Réglage du site** (`/bpm-astra/reglage-du-site`) reste en place, en secours : un lien y mène
  depuis la colonne d'outils.
- Icônes ajoutées à la police (calculatrice, pourcentage, liste cochée, curseurs).

## Grand noyau (socle) : Calculs de base, tous les calculs du site avec leurs occurrences — 2 décembre 2026

Évolution en **mode socle** (Réglage du site), à la demande de Roosevelt : la page Calculs de base est la raison
d'être du Réglage du site, elle réunit maintenant tous les calculs.
- **Réglage du site › Calculs de base** montre tous les calculs du site (et non plus seulement ceux repris deux
  fois), rangés par famille. Chacun dit son **nombre d'occurrences** (pages qui l'affichent + calculs qui le
  reprennent), avec en replié la ou les pages et les calculs où il se retrouve, et sa **source** (« données
  saisies » quand la formule ne lit que des données, « autres calculs » quand elle en reprend). Recherche (sans
  accents) et filtre : tous, repris au moins deux fois, par source. La liste des périodes montre la période en cours.
- L'onglet « Chiffres clés » prévu est fondu dans Calculs de base (même contenu) : son adresse y mène.
- API : `GET /api/admin/calculs-de-base` renvoie tous les calculs avec `source`, `occurrences` et `repris` ; un
  calcul impossible à évaluer renvoie une évaluation complète (nom, formule, paramètre) au lieu d'un objet partiel.
- Photo du contrat du grand noyau mise à jour (trois champs du type `CalculDeBase`).

## Grand noyau (socle) : onglet Paramètres du site du Réglage du site — 2 décembre 2026

Évolution en **mode socle** (Réglage du site). Deuxième étape pour réunir tout le paramétrage sur cette page.
- Nouvel onglet **Réglage du site › Paramètres du site** : types de profil (libellés), verrou du cycle suivant,
  titres des sections du tableau de bord (avec les chiffres qu'elles montrent), et pour chaque calendrier sa vue
  d'ouverture et ses éléments affichés ; un lien mène aux réglages de la navigation. Chaque réglage dit s'il est
  d'origine ou réglé ici, s'enregistre seul et peut reprendre sa valeur d'origine.
- Aucun changement d'API : l'onglet écrit les paramètres existants du grand noyau.
- Correction (signalée par Roosevelt) : le bouton « Enregistrer » était invisible sur toutes les pages du Réglage du
  site (texte blanc sur fond transparent : les jetons de couleur des boutons se résolvaient à vide sur la page grise).
  Ils sont maintenant posés sur la page elle-même. Le bouton reste toujours affiché et dit s'il n'y a rien à
  enregistrer ; chaque liste déroulante montre la valeur en place (et non son premier choix).

## Grand noyau (socle) : onglet Listes standard du Réglage du site — 2 décembre 2026

Évolution en **mode socle** (Réglage du site). Première étape pour réunir tout le paramétrage sur cette page.
- Nouvel onglet **Réglage du site › Listes standard** : les postes standard proposés à tous les profils (libellé
  modifiable, sens, profils concernés), l'ajout et le retrait d'un poste, et les postes dont les dépenses sont
  **indispensables** (postes standard et postes personnalisés du profil). « Reprendre les listes d'origine » remet
  les valeurs de départ.
- S'appuie sur les paramètres existants `budget.centresStandards` et `bpm.chargesIndispensables`, écrits dans un
  ordre que le grand noyau accepte (un poste retiré quitte d'abord les indispensables). Le mot montré est « Poste ».

## Grand noyau (socle) : formats des chiffres réglables pour tout le site — 2 décembre 2026

Évolution en **mode socle** (paramètres du grand noyau, Réglage du site, écrans BPM et Astra). Correction n° 5 de
l'inventaire et demande de Roosevelt : tous les formats de chiffres se règlent au même endroit.
- Nouvel onglet **Réglage du site › Formats** : décimales des montants dans les tableaux et saisies (centimes par
  défaut), décimales des grandes cartes et projections (euro arrondi par défaut), décimales des pourcentages (1),
  séparateur décimal, séparateur des milliers, espace avant « % ». Aperçu immédiat, puis « Enregistrer pour tout le
  site » ; « Reprendre les formats d'origine » remet les valeurs de départ.
- Paramètres `format.*` du grand noyau (`api/src/socle/formats.mjs`), lus par `GET /api/admin/formats` au démarrage
  du site ; `euros`, `cents`, `signedCents` et `pct` suivent ces réglages (style « tableau » ou « carte »).
- Correction n° 5 : les grandes cartes (accueil, Patrimoine, objectifs) passent au style « carte », les tableaux et
  légendes gardent les centimes.

## Grand noyau (socle) : un seul format de pourcentage — 1er décembre 2026

Évolution en **mode socle** (chiffres du moteur et écrans BPM, Astra, projets). Corrections n° 3 et 4 de l'inventaire.
- Tous les pourcentages du moteur ont une décimale (Part du patrimoine visé, Charges consommées) : Patrimoine et
  Bilans montrent la même valeur (20,5 %, et non plus 21 % d'un côté et 20.5 % de l'autre).
- Les écrans écrivent leurs pourcentages avec le format commun (`pct` / `percentText`) : virgule, une décimale au
  plus, espace avant %. Fini les « 58.1 % » de Bilans ou « 44.4 % » de l'accueil.
- Reste hors de cette PR (mode section) : Pilotage de Mes projets et l'accueil de Mes cycles.

## Grand noyau (socle) : épargne visée figée à la clôture — 1er décembre 2026

Évolution en **mode socle** (clôture, Résultats des cycles, Bilans, Météo). Correction n° 1 de l'inventaire.
- Un cycle clos se juge partout sur l'épargne visée en vigueur à sa clôture : la clôture la garde
  (`savingsTargetCents`), et pour une clôture plus ancienne on la relit dans son bilan enregistré
  (`frozenSavingsTargetOf`). Changer l'épargne visée ne vaut plus que pour les cycles à venir.
- Résultats des cycles (« Objectif d'épargne tenu / Sous l'objectif »), Bilans et la météo des cycles lisent
  cette valeur figée. Exemple réel : novembre est jugé sur 500 €, plus sur les 300 € réglés depuis.

## Grand noyau (socle) : un seul accord par tâche — 1er décembre 2026

Évolution en **mode socle** (financement des tâches, Bilans, fenêtre de la tâche). Correction n° 2 de l'inventaire.
- Une tâche ne reçoit qu'un seul accord : une nouvelle demande sur une tâche qui a déjà un accord est refusée avec un
  message clair (code `ONE_ACCORD_PER_TASK`), et une demande en attente ne peut plus être accordée si la tâche a reçu
  une part entre-temps. Le bon geste : supprimer l'accord, puis faire une nouvelle demande.
- La fenêtre de la tâche montre l'accord et un bouton « Supprimer l’accord » à la place du formulaire de demande ; le
  bouton de la carte devient « Voir l’accord ». Supprimer un accord reste possible même sans enveloppe.
- Bilans compte chaque tâche accordée une seule fois, pour la part qu'elle garde (même montant que Projets de la vie) :
  deux accords sur une même tâche ne s'additionnent plus.

## Grand noyau (socle) : registre des chiffres clés, étape 2b (chiffres des écrans par le moteur) — 1er décembre 2026

Évolution en **mode socle** (moteur de chiffres, lectures BPM, écrans Budget récurrent et Plafonds).
- Nouvelles données sources du moteur (`bpm/variables.mjs`) : entrées et charges récurrentes par mois, plafonds et
  consommé des postes plafonnés, enveloppes, parts accordées et réglé des projets de la vie. Chacune relit la même
  lecture que la page et montre ses objets sources (opérations récurrentes, postes, projets).
- Nouveaux chiffres du registre : Entrées types par mois, Charges types par mois, Solde type par mois, Total des
  plafonds, Consommé (payé + à payer), Enveloppes attribuées, Accordé aux tâches, À répartir entre les tâches,
  Réglé sur les enveloppes. Mêmes valeurs qu'avant, formules réglables dans Réglage du site.
- Budget récurrent et Plafonds affichent les valeurs et les noms servis par le moteur.

## Grand noyau (socle) : registre des chiffres clés, étape 2a (noms uniques) — 1er décembre 2026

Évolution en **mode socle** (moteur de chiffres, administration, écrans du cadre BPM-Astra).
- Noms uniques validés par Roosevelt dans le moteur : Résultat du cycle (à ce jour), Budget initial du cycle,
  Patrimoine à date, Patrimoine après la clôture, Part du patrimoine visé, Reste à constituer, Taux d’épargne.
- Les pages lisent ces noms au lieu de les écrire en dur (`{{ 'bpm.revenus' | chiffre }}`, `core/figure-labels.ts`,
  lecture ouverte GET /api/admin/metric-labels) : Mouvements, Bilans, Patrimoine, Objectifs datés, fiche du projet
  de vie, saisie d'un mouvement. Un renommage dans Réglage du site › Calculs de base s'y voit aussitôt.
- Test : les noms d'origine du site sont ceux du moteur.

## Grand noyau (socle) : Réglage du site › Calculs de base — 1er décembre 2026

Évolution en **mode socle** (moteur de chiffres, administration, page Réglage du site).
- Nouvel onglet « Calculs de base » (/bpm-astra/reglage-du-site/calculs) : chaque calcul utilisé à l'identique plus
  d'une fois dans le site (affiché sur plusieurs pages ou repris dans d'autres calculs), avec son nom technique, son
  nom affiché, sa valeur sur la période choisie, sa formule, ses données sources, les pages qui l'affichent et les
  calculs qui le reprennent.
- Le nom d'un calcul se change une fois pour tout le site (paramètre `metric-label.<clé>`, retour au nom d'origine
  possible) ; la formule se modifie sur place avec un aperçu, puis se remet à l'origine.
- Moteur : chaque métrique déclare ses `usages` (pages qui l'affichent) ; route GET /api/admin/calculs-de-base.

## Grand noyau (socle) : page Réglage du site, étape 1 — 1er décembre 2026

Évolution en **mode socle** (cadre BPM-Astra), première étape de la page de contrôle du site.
- Le lien du bas du menu latéral « Réglages de navigation » devient « Réglage du site » et ouvre /bpm-astra/reglage-du-site.
- Nouvelle page grise, dans BPM-Astra mais hors des cinq parties : même barre de titre et mêmes onglets que les autres
  pages (le cadre `$frame` couvre désormais `astra-part` et `astra-reglage`). Onglets : Vue d'ensemble, puis
  Chiffres clés et Listes standard (visibles, marqués « à venir »). Les réglages de navigation restent ouverts depuis
  la vue d'ensemble.
- Adresse et onglets déclarés une seule fois (`astra/reglage-du-site/reglage-du-site.ts`) ; test d'interface ajouté.

## Grand noyau (socle) : refonte visuelle de la page Clôture du cycle — 1er décembre 2026

Évolution en **mode socle** (page /bpm-astra/cloture), présentation seulement : mêmes données, mêmes sections.
- Chiffres clés en cartes blanches, comme Mouvements et Plafonds : une pastille donne le niveau ; seul ce qui demande
  de l'attention (jaune, orange, rouge) colore le filet du haut et la valeur. Les montants restent verts ou rouges.
- Tableaux d'étapes et de contrôles sobres (en-têtes sur fond clair, pastille de niveau, plus de cases teintées).
- Numéros de section en pastille pleine, comme l'onglet courant ; bouton unique « Tout déplier / Tout replier ».
- Verdict du résultat, message de clôture et contrôles de cohérence allégés.
- Test API : l'horloge est figée au jour de test pour les actions sans date propre (le test échouait depuis le 1er décembre).

## Grand noyau (socle) : messages de la fiche seulement dans la note en haut à droite — 28 novembre 2026

Évolution en **mode socle** (fiche d'un projet BPM).
- Le résultat d'une action (succès ou erreur) ne s'affiche plus dans un bandeau pleine largeur au-dessus du contenu :
  seulement dans la note en haut à droite de l'en-tête de la fiche.

## Grand noyau (socle) : choix du calcul dans les fenêtres du projet — 28 novembre 2026

Évolution en **mode socle** (création de projet BPM, middleware Budget, fenêtre et fiche du projet).
- « Choix du calcul du budget restant » (selon temps restant / selon temps consommé) passe dans les fenêtres
  « Créer un projet de la vie » et « Modifier le projet de la vie », avec le taux horaire. La fiche du projet ne
  l'affiche plus : elle redevient plus compacte.
- API : `POST /api/bpm/projects` accepte `taskCostMode` (`buildStandardBudget`). En modification, la fenêtre
  enregistre le mode et le taux par `setTaskCost`, seulement s'ils ont changé.

## Grand noyau (socle) : choix du calcul seulement en haut de la fiche — 28 novembre 2026

Évolution en **mode socle** (fiche d'un projet BPM).
- La bascule « restant / consommé » est retirée des cadres des tâches. Le calcul du budget des tâches se règle pour
  tout le projet, par les boutons radio en haut de la boîte des tâches.

## Grand noyau (socle) : taux horaire seulement dans les fenêtres du projet — 28 novembre 2026

Évolution en **mode socle** (fiche d'un projet BPM).
- Le champ « Taux horaire (€/h) » ne figure plus que dans « Créer un projet de la vie » et « Modifier le projet
  de la vie ». Il est retiré du haut de la fiche (choix du calcul) et des cadres des tâches ; les fenêtres des tâches
  n'en ont pas.
- En budget consommé sans taux, la tâche affiche « Taux horaire à fixer », qui ouvre « Modifier le projet ».

## Grand noyau (socle) : taux horaire du projet dans la création et la modification d'un projet — 28 novembre 2026

Évolution en **mode socle** (création de projet BPM, middleware Budget, fenêtre du projet).
- Les fenêtres « Créer un projet de la vie » et « Modifier le projet de la vie » ont un champ « Taux horaire du projet
  (€/h), facultatif ». Ce taux sert au budget consommé des tâches (taux × heures passées).
- API : `POST /api/bpm/projects` accepte `hourlyRate`, enregistré dans le budget du projet à sa création
  (`buildStandardBudget`). En modification, la fenêtre l'enregistre par `setTaskCost`, seulement s'il a changé.

## Grand noyau (socle) : libellé « Budget restant » ou « Budget consommé » sur chaque tâche — 28 novembre 2026

Évolution en **mode socle** (fiche projet de BPM-Astra).
- Le libellé du budget d'une tâche suit le calcul choisi : « Budget restant » (part × temps restant / temps prévu)
  ou « Budget consommé » (taux horaire × heures passées). Il remplace « Budget restant selon le temps » et sa légende.

## Grand noyau (socle) : bascule du budget restant et taux horaire sur chaque tâche — 28 novembre 2026

Évolution en **mode socle** (fiche projet de BPM-Astra).
- Sur chaque tâche (carte du tableau et fenêtre de la tâche), sous « Budget restant selon le temps » :
  - une bascule « restant / consommé » ;
  - en mode consommé, le champ « Taux horaire (€/h) ».
  Les deux règlent le projet entier (même commande `setTaskCost`) : toutes ses tâches suivent.
- Le choix au-dessus des colonnes reste en place.

## Grand noyau (socle) : fiche projet, la boîte des tâches sans titre et remontée — 28 novembre 2026

Évolution en **mode socle** (fiche projet de BPM-Astra).
- Le titre « Le travail du projet · Ses tâches » et son compteur sont retirés. La boîte des tâches garde son ancre
  (`shares-title`) et le choix du calcul du budget restant, aligné à droite.
- La boîte suit la fiche avec la marge standard (28 px) : un bloc de détails vide (`.cockpit-details:empty`) ne laisse
  plus d'écart.

## Grand noyau (socle) : budget restant d'une tâche, deux calculs au choix du projet — 28 novembre 2026

Évolution en **mode socle** (middleware Budget, lectures et route BPM, fiche projet).
- Chaque projet de la vie choisit comment calculer le « Budget restant selon le temps » de ses tâches :
  - **selon temps restant** (par défaut, inchangé) : part accordée × temps restant / temps prévu ;
  - **selon temps consommé** : taux horaire du projet (en euros, le même pour toutes ses tâches) × heures déjà
    passées sur la tâche.
- Budget du projet : `taskCostMode` et `hourlyRateCents`, réglés par la commande `setTaskCost`
  (`PUT /api/bpm/project-budgets/:id/task-cost`, photo du contrat mise à jour). Chaque tâche lit `restMode`,
  `restCents` et `spentCostCents`.
- Fiche projet : un choix en haut à droite de la boîte des tâches, « Choix du calcul du budget restant », avec deux
  boutons radio (selon temps restant / selon temps consommé) et le taux horaire quand il sert. Sous le libellé
  « Budget restant selon le temps », une légende indique le calcul en vigueur.

## Grand noyau (socle) : fiche projet allégée, avancement des tâches dans la barre d'onglets — 28 novembre 2026

Évolution en **mode socle** (cadre BPM-Astra et fiche projet).
- Fiche d'un projet (`/bpm-astra/projets/<id>`) : les volets « Contrôles et fin de cycle » et « Dépenses sans tâche »
  n'y sont plus. Ils restent sur « Budget du projet », où l'action principale mène quand il y a une dépense ou un
  contrôle à traiter.
- Le libellé d'avancement « N terminée(s) · N % » quitte l'en-tête des tâches et s'affiche au bout droit de la barre
  d'onglets du cadre, sur la fiche et sur « Tâches du projet ».
- Cadre : nouvelle indication de page `PageTabsNote` (`plan/plan-context.ts`). Une page la publie, et la barre
  d'onglets d'Astra l'affiche à droite.

## Applications autonomes : squelettes de Mon quotidien, Mon budget, Patrimoine et Cycles — 28 novembre 2026

Évolution en **mode application** (quotidien, budget, patrimoine, cycles et registre). Le socle n'est pas touché.
- Chaque application a son dossier `web/src/app/sections/<clé>/` :
  - `fonctionnalites/entree.ts` : l'entrée de l'application, calculée sans écran à partir des lectures du grand noyau ;
  - `application/inscription.ts` : un espace propre, avec un lien dans la zone « Applications autonomes » ;
  - `application/accueil.page.ts` : la vision, l'entrée lue par le grand noyau et une sortie à définir ;
  - un `README.md`.
- Les espaces : Mon quotidien `/mon-quotidien`, Mon budget `/mon-budget`, Mon patrimoine `/mon-patrimoine`, Mes cycles `/mes-cycles`.
- Les entrées :
  - Mon quotidien : le budget de vie du cycle en cours (l'emploi du temps attend la lecture du calendrier par le grand noyau) ;
  - Mon budget : le patrimoine disponible (constitué − engagements futurs, ces derniers étant à brancher) ;
  - Patrimoine : le patrimoine, son objectif et les projets de la vie ;
  - Cycles : le reçu, le dépensé, l'épargne et le taux d'épargne de chaque cycle.
- Fiches `docs/sections/<clé>.md` remplies (pour qui, entrée, fondations repérées, écrans). Pas encore de page dans BPM-Astra.

## Grand noyau (socle) : dossiers de travail séparés, poste de travail à côté du site réel — 28 novembre 2026

Évolution en **mode socle** (outillage et documentation), sans effet sur le site.
- Un dossier par niveau, chacun un `git worktree` du dépôt : le site réel (`~/Developer/RJS_Forecast_Socle`, `main`,
  aucun développement ni test), le grand noyau (`~/Developer/RJS_Forecast_Travail/socle`), et une application par
  dossier (`~/Developer/RJS_Forecast_Travail/app-projets`). Voir `docs/sections/README.md`, « Dossiers de travail ».
- `npm run app -- <clé>` prend ses propres ports (API 3510, site 4500, puis les suivants libres ; `APP_API_PORT` et
  `APP_WEB_PORT` les imposent). Son site parle à son API par un relais propre au lancement. Il tourne donc à côté du
  site réel (3410 / 4300).
- `docs/socle/README.md` : la ligne du 28/11 « Zone Applications autonomes » est remise dans le tableau « Ajouts au socle ».

## Grand noyau (socle) : à la clôture, un dépassement de plafond est un fait marquant, pas une incohérence — 28 novembre 2026

Évolution en **mode socle** (contrôles de clôture BPM, page « Clôture du cycle »).
- Le contrôle « Plafonds respectés » sort de la cohérence du cycle : un poste au-delà de son plafond n'est ni une
  incohérence ni un élément à corriger, et ne freine jamais la clôture.
- Page de clôture, section 3 « Résultat et cycle suivant » : un bloc « Faits marquants du cycle » liste chaque poste
  en dépassement, avec son montant et son plafond (lus dans le bilan du cycle, figés à la clôture).

## Grand noyau (socle) : un dépassement de plafond est un fait du cycle, signalé sans jamais bloquer — 28 novembre 2026

Évolution en **mode socle** (middleware Budget, plafonds, clôture et bilans BPM, écran Mouvements). Aucun fichier d'application autonome.
- Mesure d'un plafond (`capReport`) : nouveau `paidOverCents`, la part des dépenses **payées** du cycle au-delà du
  plafond du poste. Elle est jointe au registre (`caps.centers[ref].paidCents` / `paidOverCents`).
- Plafonds figés à la clôture (`closure.capsCents`) : un cycle clos se relit avec ses plafonds. Son dépassement ne
  change plus si le plafond change ensuite. Le cycle en cours suit le plafond du moment. Les clôtures déjà faites
  n'ont pas cet instantané et se relisent comme avant.
- Clôture : le contrôle « Plafonds respectés » reste à voir, jamais bloquant. Il nomme chaque poste « en dépassement de
  XX » (payé et plafond) ; un test vérifie qu'un poste en dépassement n'empêche pas la clôture.
- Bilan du cycle : tous les postes en dépassement de la période, avec leur montant (plus de limite à cinq), et un fait
  marquant qui les nomme.
- Mouvements : à côté du libellé du poste, une note rouge « en dépassement de XX € » (dépenses payées du cycle au-delà du
  plafond), y compris dans la vue de BPM-Astra (budget de vie avec les projets), dont le registre porte désormais les plafonds.
  L'encadré « Plafond du poste » passe dans sa propre colonne, à droite entre les montants et le total : la bande garde
  la même hauteur, avec ou sans plafond ni dépassement.

## Grand noyau (socle) : l'étape « Vérifier le compte » de la clôture est retirée — 28 novembre 2026

Évolution en **mode socle** (clôture du cycle, cadre BPM-Astra, API BPM). Aucun fichier d'application autonome.
- Page `/bpm-astra/cloture/compte` retirée, avec son onglet, son étape numérotée (la clôture compte maintenant deux
  étapes : Clôture du cycle, puis Bilans), son guide, son geste « Vérifier le compte » et les liens qui y menaient
  (accueil, Patrimoine, page de clôture). Les anciennes adresses (`/bpm-astra/cloture/compte`, `/bpm-astra/rapprochement`,
  `/tableau-de-bord/rapprochement`, `/argent/reste`) ramènent à la clôture du cycle.
- Clôture : plus de point « Vérification du compte » ni de contrôle bloquant « Compte vérifié ». La décision de clôture
  n'accepte plus `account`, et une clôture n'enregistre plus `journey.account`. Les clôtures déjà faites gardent leur trace.
- Écran « Rapprochement bancaire » (`balance.ts`, `bank-reconciliation.component.ts`) et fenêtre « Vérifier le compte »
  de la clôture supprimés ; route `GET /api/bpm/balance` retirée (photo du contrat mise à jour, `npm run contrat -- --maj`).

## Grand noyau (socle) : créer un utilisateur quand la connexion est exigée — 28 novembre 2026

Évolution en **mode socle**, BPM-Astra inchangé.
- Avec `SOCLE_AUTH=required`, l'API refuse la création directe d'un profil (`POST /api/users` : « La création d'un profil
  passe par l'inscription »), car un profil sans compte ne pourrait jamais se connecter. Le formulaire « Nouvel
  utilisateur » appelait pourtant cette route et affichait l'erreur.
- Dans ce mode, le formulaire demande maintenant l'adresse e-mail et le mot de passe du nouvel utilisateur et passe par
  l'inscription (`/api/auth/register`) avec les mêmes champs (stock d'ouverture, objectif, cycle) : profil, composition
  et compte naissent en une seule écriture, puis le nouvel utilisateur est connecté. En mode local, rien ne change.
- Test API : l'inscription porte toute la composition, la création directe reste refusée.

## Mes projets · présentation simple — 28 novembre 2026

Évolution en **mode application** (Mes projets seulement).
- On garde le **bandeau mauve** (titre, « Why? » et but du thème, New project / New task, onglets 00 à 07).
- **Overview** : plus aucune donnée de projet (chiffres clés, tableau, tableaux par état et rattachement retirés). La
  page liste la séquence des processus PRINCE2.
- **Pages de thème** : « Where the theme applies », puis la liste simple des processus du thème (ce que le thème demande
  à chacun). Registres, produits et pagination retirés de l'écran ; le composant de registre reste dans l'application.

## Grand noyau (socle) : les applications autonomes sans barre de parcours — 28 novembre 2026

Évolution en **mode socle**, BPM-Astra inchangé.
- La barre de parcours du site (Début, Retour, sélecteur de l'étape, Suivant, Reprendre) n'est plus affichée dans la zone
  « Applications autonomes » : chaque application garde sa propre interface. Les autres zones la gardent.
  `ZONE_APPLICATIONS_AUTONOMES` (`platform/applications-autonomes.ts`) et `showJourney` (`app.ts`).

## Grand noyau (socle) : zone « Applications autonomes » sur l'accueil des modules — 28 novembre 2026

Évolution en **mode socle**, BPM-Astra inchangé. Référence : `docs/ARCHITECTURE.md` §20.1.
- **Barre de parcours sans vide** : elle recevait la marge basse d'une page (80 px), d'où un vide inexpliqué sous la
  barre sur toutes les pages qui l'affichent (Calendrier, Object Management, applications autonomes). Corrigé dans
  `styles/coquille/_app-shell.scss`.
- Les applications autonomes ont **leur propre zone** (AA), au même niveau que les autres : une bande « Applications
  autonomes » sur l'accueil des modules (`/modules`), une entrée des zones principales du menu, une section par
  application qui ouvre directement son espace (`/mes-projets`).
- La section « Applications autonomes » de la zone Noyau transverse est retirée : la zone la remplace.

## Mes projets · style du socle, anglais et mise en page — 28 novembre 2026

Évolution en **mode application** (Mes projets seulement).
- **Style du socle** : bandeau mauve avec titre, gestes de création et onglets numérotés (Overview, puis les 7 thèmes),
  fiche blanche avec des blocs titrés, chiffres clés en ligne et colonnes par état comme les pages du noyau.
- **Tout en anglais**, langue d'origine de PRINCE2 : écrans, référentiel (`prince2.ts`), registres et catalogue de
  `donnees.json` (version `prince2-2017-en`). La page Pilotage de BPM-Astra reste en français.
- **Mise en page** : la colonne de navigation latérale qui créait des vides est remplacée par les onglets, la double
  marge en haut est retirée, les chiffres clés ne débordent plus, les tableaux par état passent à la ligne.

## Mes projets · registres PRINCE2 — 28 novembre 2026

Évolution en **mode application** (Mes projets seulement). Chaque page de thème a maintenant son registre pour un projet qui a son dossier :
produits de management, rôles, registre qualité, séquences, risques, incidences et journal. On y ajoute une ligne et
on change son état sur place. « Ouvrir la séquence » crée son plan, son rapport de situation et son rapport de fin de séquence.

## Mes projets · application autonome PRINCE2 — 27 novembre 2026

Évolution en **mode application** (Mes projets seulement). Référence : `docs/sections/projets.md`.
- **Application autonome Mes projets** à `/mes-projets`, dans l'interface habituelle du site, avec un lien dans
  Noyau transverse › Applications autonomes. BPM-Astra est inchangé. Elle comprend un accueil de gestion de projet
  (état des projets et tâches, séquence PRINCE2, vues par état, création et rattachement) et les 7 thèmes PRINCE2
  (but, processus associés, livrables).
- **Modèle de données** (`donnees.json`, tables `AA_MP_…`) : catalogue PRINCE2 standard, 9 tables d'instanciation et
  31 règles. Le bouton « Ouvrir le dossier » crée le dossier PRINCE2 d'un projet et ses premières lignes.

## Grand noyau (socle) : espace des applications autonomes et tables AA_ — 27 novembre 2026

Évolution en **mode socle**, BPM-Astra inchangé. Référence : `docs/ARCHITECTURE.md` §20.1.
- **Espace propre d'une application autonome** : l'inscription peut déclarer un `espace` (adresse, titre, description,
  écran). Le site sert l'application à cette adresse dans son interface habituelle (`platform/applications-autonomes.ts`).
- **Section « Applications autonomes »** (zone Noyau transverse, N0 · 05) : un lien par application qui repose sur le
  noyau, cachée tant qu'aucune n'est inscrite.
- **Base commune des données des applications autonomes** (§20.2) : modèle déclaré dans `donnees.json` du dossier de
  l'application, module transverse « applications », tables `AA_` + préfixe de la section (`AA_MP_…`, `AA_SY_…`),
  catalogue de référence commun en lecture seule, instanciation par règles, routes `/api/aa/…`.
- Site : accès générique `Api.aaList`, `aaCreate`, `aaUpdate`, `aaInstancier` et le type `LigneApplication` (grand-noyau.ts).
- Contrat mis à jour : 99 exports côté site (+ `EspaceInscrit`, `LigneApplication`, `InscriptionApplication` étendue), 160 routes (+ 6 `/api/aa`).

## Grand noyau (socle) : le socle à l'abri pour les applications autonomes — 27 novembre 2026

Évolution en **mode socle**, sans aucune fonctionnalité nouvelle ni écran modifié. Référence : `docs/ARCHITECTURE.md` §20.
- **Mode de chaque PR** (`scripts/mode-pr.mjs`, tâche « Mode de la PR » sur GitHub, `npm run mode`) : grand noyau ou
  application autonome, jamais les deux. Exception visible : l'étiquette `transition-socle` (utilisée par cette PR, qui
  déplace la déclaration de la page Pilotage du menu du socle vers Mes projets).
- **Point d'inscription des applications** : `sections/<clé>/application/inscription.ts` (pages, gestes, jeux d'essai),
  registre `sections/inscriptions.ts`, types dans `astra/cadre.ts`. Le menu, les onglets, la palette et les tests
  d'interface reprennent les pages inscrites. Mes projets y inscrit Pilotage (même place, mêmes gestes qu'avant).
- **Contrat figé du grand noyau** (`npm run contrat`, photo `api/test/contrat/`, test `contrat-socle.test.mjs`) :
  97 exports de l'interface côté site et 154 routes de l'API.
- **Poste de travail d'une application** : `npm run app -- <clé>`, `npm run test:app -- <clé>`, `npm run e2e:app -- <clé>`.

## Mes projets · mode section, étape 1 : page « Pilotage » — 27 novembre 2026

Première évolution de Mes projets en **mode section** (aucun impact sur le grand noyau : ni API, ni base, ni autre
section). Rangée dans les trois étages : calculs dans les **fonctionnalités Mes projets**
(`sections/projets/fonctionnalites/`), écran dans l'**application autonome Mes projets** (`sections/projets/application/`),
le grand noyau appelé par `platform/grand-noyau.ts` et BPM-Astra par `astra/cadre.ts`.
- **Pilotage** (`/bpm-astra/pilotage`, ajoutée après les pages existantes : l'entrée de Mes projets ne change pas) : l'accueil autonome de la section, bâti sur
  l'accueil de section commun (`<app-section-home>`) ; utilisable sans budget ni cycle. Indicateurs (projets en cours,
  en retard, tâches ouvertes et à échéance sous 7 jours, avancement moyen, temps passé / prévu).
- Trois vues sur les mêmes lectures du noyau (`/api/projects`, `/api/tasks`) : **Portefeuille** (santé de chaque
  projet expliquée : en retard, à surveiller, dans les temps, pas commencé, terminé), **Tableau des tâches** (colonnes
  par état, filtres projet / recherche / retard, changement d'état par la commande du noyau), **Planning** (projets et
  tâches dans le temps, repère du jour). Le projet de vie (racine du budget) n'est pas un projet à mener : il est écarté.
- Un projet financé le dit seulement ; son financement reste dans sa fiche (liens par `sourceLink`).
- Tests : `sections/projets/fonctionnalites/portfolio.spec.ts`, `sections/projets/application/pilotage.page.spec.ts` ; la page est vérifiée par `e2e/astra.e2e.mjs`.

## Grand noyau (socle) : trois étages pour les applications autonomes — 27 novembre 2026

Évolution en **mode socle** : aucune fonctionnalité propre à une section, aucun écran modifié.
- **Grand noyau (socle)** : interface unique du site `platform/grand-noyau.ts` (API, modèles, mise en forme, sections,
  ouverture à la source, accueil de section), que les fonctionnalités par section et les applications autonomes appellent.
- **Fonctionnalités par section** (`sections/<clé>/fonctionnalites/`) et **applications autonomes** (`sections/<clé>/application/`,
  `hybrides/<nom>/`) ; cadre d'accueil BPM-Astra `astra/cadre.ts`.
- **Gardes** (`api/test/application-isolation.test.mjs`) : les fonctionnalités d'une section n'ont pas d'écran et n'appellent que le grand noyau et
  d'autres fonctionnalités par section ; une application autonome n'appelle que le grand noyau, les fonctionnalités par section et le cadre ; tout fichier de
  `sections/` ou `hybrides/` appartient à l'une ou à l'autre.
- **Documentation** : `docs/ARCHITECTURE.md` §19 ; plan en place (`docs/socle/`, `docs/sections/` : gabarit, fiches des
  cinq sections, modes section et socle, fondations, applications hybrides).

## Sections du site, notion commune du socle (évolution 1) — 27 novembre 2026

Vision « cinq sections autonomes, un seul site » : le code reste un seul site ; la section devient une notion commune
à la base, à l'API et au site, pour que chaque section se développe ensuite seule en s'appuyant sur les autres.
- **Catalogue unique** `api/src/socle/sections.json` (+ `sections.mjs`) : les cinq sections et le système (clé,
  préfixe de table, nom, verbe, teinte, promesse, ce que la section est seule à décider, collections) et les neuf flux
  entre sections. Les tables en dérivent (`engines/tables.mjs`, noms inchangés) ; le site lit le même fichier
  (`web/src/app/platform/sections.ts`) et les parties d'Astra en tirent leur nom et leur teinte.
- **Un fait, une section propriétaire** : le registre donne à chaque nature la section de sa collection
  (`registry.sectionOf(kind)`) et refuse une nature déclarée dans une autre section. `GET /api/navigation/sections` :
  le catalogue, les natures de chaque section et les flux.
- **Horloge commune** : `GET /api/bpm/cycle/clock` (`bpm.cycleClock`) donne à toutes les sections la même lecture du
  cycle (phase `to_configure` / `running` / `to_close`, période, période courante, jours restants, verrou).
- **Ouvrir un fait à sa source** : une application déclare où se gère chaque nature (`sources`) ; une page le retrouve
  par `sourceLink(kind, ref)` / `sourceLinkOfId(id)` (`platform/source-link.ts`) au lieu d'écrire une adresse en dur.
- **Accueil de section générique** `platform/section-home.ts` (`<app-section-home>`) : promesse, indicateurs, état
  « section seule », contenu propre, ce que la section reçoit et donne, ce qu'elle est seule à décider.
- Aucun écran ni aucune réponse existante ne change. Tests : `api/test/sections.test.mjs`, `platform/sections.spec.ts`.

## Contexte explicite à la place de l'état ambiant — 27 novembre 2026

- **Lecture de l'état** : les modules ne lisent plus `socle.state`, dont la valeur dépendait de la requête en cours
  (contexte asynchrone). Ils lisent `socle.stateOf(ctx)` avec le contexte qu'ils reçoivent : les 89 lectures des
  modules, `ObjectManager.simulate` et le serveur HTTP. Les lecteurs qui n'avaient pas de contexte le reçoivent en
  premier argument : paramètres, métriques et journal de l'administration, liste des calendriers, réglages de la
  navigation, types de users, routes d'Object Management, vision de la composition (`visionOf(state, comp)`).
- **Garde-fous** : pendant une requête, `socle.state` est refusé et `stateOf` refuse le contexte d'un autre user que
  celui de la requête (`AMBIENT_STATE`, 500) : une lecture ne passe plus, sans le dire, à une partition non revalidée.
  Hors requête (scripts, tests), `socle.state` reste la vue complète.
- Tests de l'API : 317/317 avec SQLite et avec PostgreSQL.
## Habillage du calendrier hors de la feuille globale — 27 novembre 2026

- **Feuille globale allégée** : la parité avec le budget, les formats d'affichage, les commandes, la pleine largeur et
  le module branchable du calendrier (`calendar/styles/site/`) ne sont plus dans `styles.scss`. Ils se chargent avec
  `CalendarSpace`, sans encapsulation, en trois feuilles (`calendar-site*.scss`, chacune sous le budget de 24 ko par
  feuille de composant). Feuille globale : 549 → 505 ko (55,7 ko compressés). Seule la grille reste globale : le
  mini-calendrier du tableau des projets s'en sert.
- **Ordre de la cascade** : mêmes sélecteurs, donc même spécificité, mais une autre place. `e2e/styles-order-check.mjs`
  cherche, dans les pages ouvertes et en tenant tous les états pour vrais (survol, focus, case cochée, désactivé), les
  égalités de spécificité dont l'ordre s'est inversé. Une seule trouvée et corrigée : une option de format désactivée
  garde l'aspect commun des contrôles désactivés (`_formats.scss`). 234 sélecteurs vérifiés sur des éléments
  (vues, survol des jours, aperçu d'un jour, volet Sources, deux largeurs) ; les 57 autres relus un à un, sans égalité
  possible. Empreintes identiques (50 vues Astra, 18 pages du site, 12 vues du calendrier).

## Points restants du rapport v6 — 27 novembre 2026

- **Mise en ligne** : la CSP du site n'accepte plus de balise `<style>` en ligne sans le nonce de la page
  (`style-src-elem 'self' 'nonce-…'`, `style-src-attr 'unsafe-inline'`). `scripts/site-server.mjs` tire un nonce neuf à
  chaque envoi d'`index.html` (jamais mis en cache) et l'écrit sur `<app-root ngCspNonce>` ; l'aperçu de la navigation
  le recopie sur sa feuille. HSTS derrière un proxy HTTPS. `npm run deploy:check [https://hôte]` contrôle les réglages
  de l'API et le site ouvert (voir `docs/DEPLOIEMENT.md`). `e2e/style-fingerprint.mjs` relève les violations de la CSP.
- **Fiche projet** : la note de portée et « Ventilation et cycle actuel », jamais affichées, sont retirées. Le
  drapeau `BPM_PROJECT_DETAIL_PANELS`, qu'Astra mettait à faux, est retiré : Astra affiche de nouveau le parcours de
  financement de la page, la décision d'un dépassement demandé sans tâche, « Contrôles et fin de cycle » et
  « Dépenses sans tâche » (ouverts dans l'onglet Budget, repliés ailleurs). L'état de la fenêtre d'une tâche (tâche ouverte, demande,
  retour, règlement) et ses lectures passent dans `ProjectTaskWindow` (`project-task-window.ts`).
- **Feuilles tirées des hôtes** : `scripts/styles-extract.mjs` donne à la fenêtre d'une tâche et à la personnalisation
  du calendrier les seules règles de leur hôte qui peuvent viser leur gabarit (`*.host.scss`, générés ; la CI vérifie
  qu'ils sont à jour). Personnalisation du calendrier : 44 → 2 ko de CSS. Rendu identique (Astra, site, calendrier).
- **Avertissements Angular** : les 28 `?.`/`??` inutiles corrigés un à un (garde déjà restreinte par un `@if`, type
  trop large côté site corrigé, champ toujours rendu par l'API) ; ils sont désormais des erreurs de construction.
- **Couverture du site** : 68,7 → 70,8 % des lignes ; planchers relevés à 70/66/62/60.

## Retrait du centre de commande de la fiche projet — 27 novembre 2026 (ancien §22 d’ARCHITECTURE.md)

Le centre de commande de la fiche projet (« Du suivi à l'action » : tâche à piloter, prochains flux, cadrans de la part
d'enveloppe et des temps) ne s'affichait nulle part : les écrans BPM ne sont montés que dans Astra, qui fournit
`BPM_PROJECT_DETAIL_PANELS = false`. Il est retiré, sur décision du 27/11/2026, avec tout ce qui ne servait qu'à lui :

- le composant `project-command-center` (gabarit, feuille de 489 lignes) ;
- 24 membres de la page (`commandTask`, `commandCharges`, `commandStats`, `focusTasks`, `applyCommandShare`,
  `applyCommandTime`, etc.) et les brouillons des cadrans (`task-command-drafts.ts`) ;
- le cadran `bpm-dial` (`bpm/ui/dial.ts`), qui n'avait pas d'autre utilisateur.

Les deux règles encore utiles de l'ancienne feuille sont gardées telles quelles : les boutons de statut d'une tâche
(`project-task-status.scss`, pour le gabarit `#taskStatusButtons` de la page) et la barre de commande de la fenêtre
d'une tâche (`project-task-panel.scss`). Les 11 membres de la page rendus publics pour le seul centre de commande
redeviennent protégés. Les mêmes gestes restent testés depuis la fenêtre de la tâche (statut, dates et temps,
dépense, gain). Le drapeau `BPM_PROJECT_DETAIL_PANELS` cache encore, dans Astra, la note de portée et le détail
« Ventilation et cycle actuel » de la fiche. Rendu identique sur les 50 vues d'Astra, fenêtre d'une tâche comprise.

## Points du rapport v4 — 27 novembre 2026 (ancien §21 d’ARCHITECTURE.md)

- **Typage strict imposé** : `web/tsconfig.json` active `strict` et `strictTemplates` (0 erreur au build). Le site a un
  lint (`npm --prefix web run lint`, ESLint avec les règles recommandées de typescript-eslint et d'angular-eslint, code
  et gabarits), lancé en CI. `== null` reste permis (test voulu de « null ou undefined »), `any` reste admis dans les
  tests. Les 91 remarques du premier passage sont corrigées (importations et code morts, deux sorties nommées comme des
  événements du navigateur : `cancel` → `cancelled` sur `bpm-form-actions`, `select` → `pointSelected` sur le
  graphique). Restent 28 avertissements d'Angular (`?.` ou `??` jugés inutiles d'après les types) : gardés, car les
  données viennent de l'API et le repli ne coûte rien.
- **Mots de passe** : scrypt asynchrone (`hashPassword` et `verifyPassword` rendent une promesse) ; le calcul tourne dans
  le pool de libuv et ne bloque plus les autres requêtes (test). Le changement d'identifiants vérifie le mot de passe
  actuel avant l'écriture, puis l'écriture refuse (`STALE_VERSION`) si l'empreinte a changé entre-temps.
- **Gros écrans** : la fiche projet passe de 1 341 à 967 lignes de gabarit. La fenêtre de la tâche
  (`project-task-panel`) et le centre de commande (`project-command-center`, retiré depuis : voir « Retrait du centre de commande » plus haut) sont des
  composants à part qui lisent la page par `PROJECT_PAGE` (`project-page-host.ts`) : la page se fournit elle-même, et
  seuls ses membres publics leur sont accessibles (vérifié par `strictTemplates`). Les gabarits partagés avec les cartes
  (statut, argent, temps, parcours de financement) restent dans la page et arrivent par l'entrée `views` : rendus dans
  la page, ils gardent ses styles. Le calendrier passe de 1 002 à 828 lignes : l'encadré « Votre calendrier, vos
  repères » (`calendar-personalization`) lit le calendrier par `CALENDAR`. Les nouveaux composants reprennent les
  feuilles de leur hôte, sans boîte propre (`display: contents`). Empreintes identiques ; `style-fingerprint` mesure en
  plus la fenêtre d'une tâche, et `calendar-views-fingerprint` accepte `FP_IGNORE`.
- **Recouvrements retirés des autres feuilles** : même passe que pour les points restants du rapport v2 sur les 32 autres feuilles globales (554 lignes,
  790 lignes retirées avec les règles vidées). `styles-cascade.mjs retire` lit maintenant le SCSS avec `postcss-scss`
  (commentaires `//`, variables). Volume : 27 132 lignes ; feuille globale 549 ko (571 avant). Empreintes identiques
  (50 vues d'Astra, 12 du calendrier, 32 des pages du site).
- **Couverture du site** : tests des aperçus du calendrier (`calendar-peeks.spec.ts`) ; plancher de la CI remonté à
  68 % des lignes, 64 % des instructions, 61 % des fonctions et 58 % des branches.

## Points restants du rapport v2 — 27 novembre 2026 (ancien §20 d’ARCHITECTURE.md)

- **CSP sans script en ligne** : `script-src 'self' 'sha256-…'`, sans `'unsafe-inline'`. Le build n'intègre plus la
  feuille critique (`optimization.styles.inlineCritical: false`, plus de script de chargement dans `index.html`).
  L'aperçu de la navigation (cadre `srcdoc` isolé, qui hérite de la CSP du site) porte un script fixe
  (`navigation-preview-script.ts`) ; ses données sont dans un bloc `<script type="application/json">` non exécuté.
  L'empreinte est dans `navigation-preview-csp.json`, lue par `site-server.mjs` et par la CSP du cadre ; un test
  vérifie qu'elle correspond au script, et le e2e `navigation-system` lance la simulation sous la CSP du site.
  Les styles gardent `'unsafe-inline'` (styles des composants Angular) : le retirer demande un nonce par page,
  posé par le serveur d'hébergement.
- **Calendrier découpé** : `calendar.component.ts` passe de 1 025 à 829 lignes. Modules : `calendar-format-editor`
  (formats à soi et brouillon), `calendar-planner` (replanification, glisser-déposer, `calPlan`/`calDate` dans
  l'adresse), `calendar-highlights` (repères en évidence), `calendar-appearance` (design, effets, fondu entre
  périodes), `calendar-grid-keys` (règles pures : flèches, cible du focus, placement du détail). Le gabarit appelle
  ces objets directement (`planner.drag(…)`, `formatEditor.save()`, `highlights.toggle(…)`, `appearance.design()`).
- **Grosses feuilles** : dans `_grid.scss`, `_zones.scss` et Astra `_application.scss`, les règles de même sélecteur
  ou de même bloc sont regroupées quand aucune règle intercalée ne pose une propriété de la même famille (−29 lignes).
  Les 18 doublons de sélecteur restants sont séparés par des règles qui touchent aux mêmes propriétés : les regrouper
  changerait la cascade. Empreintes identiques (48 vues et 12 vues du calendrier).
- **Recouvrements retirés** (`e2e/styles-cascade.mjs`) : la cascade de la feuille globale est calculée dans la page sur
  176 vues (Astra, fiches, fenêtres de saisie, 16 pages du site, vues du calendrier ; 1440, 1024, 768 et 375 px).
  Les déclarations qui perdent sur chaque élément où elles s'appliquent sont retirées de `_zones.scss` (1 271 → 1 127),
  Astra `_application.scss` (1 235 → 1 036) et `_grid.scss` (1 740 → 1 366) : 466 déclarations et 111 règles vidées.
  Empreintes identiques (48 vues d'Astra, 12 du calendrier, 32 des pages du site). Limite : une déclaration écrasée
  partout dans les vues mesurées mais utile dans un écran ou un état jamais visité disparaîtrait ; les règles qui ne
  s'appliquent à rien (survol, menus ouverts) ne sont jamais touchées. Il reste 554 lignes perdantes dans les autres
  feuilles (`_workspace`, `_shell`, `_components`, Astra `_presentation` et `_budget-cycle` en tête). Volume total :
  27 884 lignes (28 818 dans le rapport v2).
- `calendar/styles/_responsive.scss` et `_personalization.scss`, chargées nulle part, sont supprimées (décision de Roosevelt, 27/11) : le rendu ne change pas.

## Correction des 14 faiblesses du rapport du 26 novembre 2026 (ancien §19 d’ARCHITECTURE.md)

### Sécurité

- Garde des requêtes (`createRequestGuard` dans `http.mjs`), dans tous les modes : `Host` limité au poste et à
  `SOCLE_ALLOWED_HOSTS` (contre le « DNS rebinding ») ; toute écriture d'une autre origine refusée (`Origin`,
  `Sec-Fetch-Site`, `SOCLE_ALLOWED_ORIGINS`) ; corps JSON exigé (`415` sinon).
- La remise à zéro de recette n'est plus dans `npm run api`, seulement dans `npm run api:recette`.
- Limitation des essais de connexion : adresse lue dans `X-Forwarded-For` derrière un proxy de confiance
  (`SOCLE_TRUST_PROXY=1`), compteurs dans la table `SY_throttle` avec PostgreSQL (communs à tous les serveurs),
  entrées expirées purgées.
- Jetons avec un identifiant de session (`sid`) : « se déconnecter » révoque le jeton de l'appareil.
- `SOCLE_AUTH_SECRET` (32 caractères au moins) exigé au démarrage en `required` + `sgbd`.
- Site : CSP et en-têtes de sécurité (`scripts/site-server.mjs`). Mise en ligne : `docs/DEPLOIEMENT.md`.

### Données et moteur PostgreSQL

- `readPartition` lit dans une seule transaction `REPEATABLE READ READ ONLY` : objets, révision et journal viennent du
  même instantané. Un test intercale une écriture entre deux lectures.
- Les services asynchrones appelés hors requête s'exécutent dans la partition demandée (`inPartition`), ce qui rend
  la mesure de charge et les scripts utilisables sur PostgreSQL.
- Écritures groupées par table (`unnest`) : une requête par table et par type d'écriture, au lieu d'une par objet.
  La colonne des objets reste en `TEXT`, pour que le JSON reste identique octet pour octet à SQLite.
- `GET /api/health` (base interrogée), arrêt propre sur `SIGTERM`, liste des users paginée (`?limit&offset`).

### Jeux d'essai, tests et dépôt

- Les quatre jeux d'essai passent, remettent le verrou du cycle suivant à la fin et tournent en CI
  (`npm run seeds:check`).
- CI : job `e2e` (site servi comme en production, CSP vérifiée, test Astra dans Chromium) ; couverture du site mesurée
  avec un plancher (`scripts/coverage-threshold.mjs`).
- Fiche projet et calendrier : cockpit du projet de vie, liste des dépenses et lecture d'une journée sortis en
  composants ou fonctions pures testées, rendu vérifié identique par `e2e/style-fingerprint.mjs`.
- Astra : la règle des liens qui doublent un onglet est une fonction pure testée (`astraLinkDoublesTab`), avec un
  opt-out déclaré (`data-astra-keep`).
- `.trash/` et `output/` ne sont plus suivis.

### Suite : points restés ouverts (27 novembre 2026)

- e2e réécrits pour Astra et lancés par `npm run e2e:ci` (job `e2e`) : `projets` (scénario de mai à novembre dans les
  écrans, 32/32), `bpm-navigation` (anciennes adresses, brouillons dans l'historique et au rechargement, contrôle du
  compte, agenda), `navigation-system` (arborescence, brouillon, enregistrement repris par le menu d'Astra ; réglages
  d'origine rétablis). `e2e-ci.mjs` enchaîne `seed` puis `seed:projets` (API arrêtée) sur la base temporaire.
- Bugs trouvés et corrigés : « Saisir une entrée d'argent » depuis Mouvements s'ouvrait en dépense (`entryDirection`
  ignoré) ; l'agenda était écrasé à la hauteur de son titre (`calendar/styles/_variants.scss` de nouveau chargé, sans
  la règle de la vue mois) ; les réponses de recette des écrans gardaient la date réelle et le test qui les compare à
  l'API échouait chaque lendemain (horodatages ramenés au jour de recette).
- Navigation : règles de la page de réglages en fonctions pures testées (`navigation-settings-rules.ts`) ; la page
  passe de 681 à 534 lignes.
- Styles : 42 déclarations toujours écrasées retirées des feuilles de composants, empreintes identiques (48 vues et
  12 vues du calendrier). `calendar/styles/_responsive.scss` et `_personalization.scss` ne sont chargées nulle part :
  les charger change le rendu du calendrier, elles sont gardées en attendant une décision.

## Intégration continue, durcissement, styles et écrans — 26 novembre 2026 (ancien §18 d’ARCHITECTURE.md)

### Intégration continue (`.github/workflows/ci.yml`)

À chaque PR et à chaque poussée sur `main`, deux tâches. Côté API, sur un service postgres:16 (`SOCLE_PG_URL`) :
`npm test` (les tests `sgbd` compris), `npm run api:check`, `npm run styles:audit`. Côté site : `ng test` et le build
de production.

### Durcissement du serveur (`api/src/http.mjs`, `server.mjs`)

- Corps de requête limité à `SOCLE_BODY_LIMIT` octets (1 Mo par défaut), refusé en `413 PAYLOAD_TOO_LARGE`, que la
  taille soit annoncée ou non.
- En-têtes sur chaque réponse : `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `Cross-Origin-Resource-Policy: same-origin`, CSP `default-src 'none'; frame-ancestors 'none'`.
- Adresse d'écoute `SOCLE_HOST` : le poste seul (`localhost`) en mode local, toutes les interfaces en connexion exigée.
- Vérifié par `api/test/http-hardening.test.mjs`.

### Styles : règles mortes retirées, audit strict

Environ 4 400 lignes retirées : ce sont des sélecteurs, et des entrées de listes `:is()`, qui ne nommaient que des
classes jamais écrites dans le code. Les classes sous `:not()` sont gardées, parce qu'elles portent du poids. Une liste
`:is()` raccourcie garde la spécificité de la liste d'origine : sa spécificité est celle de sa plus lourde entrée.
Les styles calculés sont identiques, élément par élément, sur 48 vues en 1440 et 375 px
(`e2e/style-fingerprint.mjs save|compare`).

`scripts/styles-audit.mjs` est maintenant strict. Une classe n'y est vivante que si elle apparaît au mot près dans le
code, ou si elle commence par un préfixe construit (`'x-' +`, `${`, `{{`). L'audit échoue sur toute classe morte et
sur toute déclaration toujours écrasée.

### Écrans

- Clôture : les chiffres clés des sections passent dans `bpm/life/closing-boxes.ts`, des fonctions pures testées
  seules. `closing.page.ts` passe de 600 à 443 lignes.
- Projet et calendrier : `project-write-flow.ts`, `project-focus.ts`, `project-task-funding.ts` et `calendar-peeks.ts`
  sont sortis des écrans.
- Le parcours de clôture rejoint les réponses de recette (`npm run fixtures:web`). `closing.contract.spec.ts` teste
  l'écran sur la vraie réponse de l'API.
