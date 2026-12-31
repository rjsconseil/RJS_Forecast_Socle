# La Bible du socle : par où commencer

*Le grand noyau (socle) : « les fonctionnalités communes à tout le site ».*

| Tu veux… | Lis |
|---|---|
| Comprendre tout le système d'une traite | [Tome 10 · Le moteur et CHUB](Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md) |
| Trouver une demande, une erreur, une métrique | [Tome 0 · La référence de CHUB](Tome0-DOCUMENTATION-CHUB.md) |
| Travailler sur un écran ou un formulaire | [Tome 1 · Interfaces](Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md), [Tome 2 · Données et formulaires](Tome2-DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md) |
| Suivre une demande de l'écran à la base | [Tome 3 · Canal et services](Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md), [Tome 4 · Propagation](Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) |
| Comprendre le moteur et les cinq sections | [Tome 5 · Moteur et sections](Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md), puis le [manuel technique](MANUEL-TECHNIQUE-MOTEUR.md) et les [règles `M_EXT_`](MOTEUR-M-EXT.md) |
| Comprendre le Moteur de Financement (`F_`, `F_EXT_`, relais `N2`, app `N3`) | [Tome 11 · Moteur de Financement](Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md) |
| Déployer et gouverner l'architecture Multi-CHUB (`chubStacks`, piles parallèles, Jambe 2 indépendante, supervision 5 s) | [Standard Multi-CHUB (`MULTI-CHUB.md`)](MULTI-CHUB.md) |
| Savoir quelle application appelle quel module, et avec quels réglages | [Applications et services](APPLICATIONS-ET-SERVICES.md) |
| Trouver la cause d'un chiffre faux ou d'une panne | [Tome 6 · Diagnostics](Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md) |
| Concevoir une nouvelle fonction ou une application | [Tome 7 · Fabrique](Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md), [Tome 8 · Applications et évolutions](Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) |
| Écrire dans la Bible | [Tome 9 · Gouvernance](Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md) |
| Sauvegarder, restaurer ou revenir en arrière | [Guide de sauvegarde et de retour arrière](../SAUVEGARDE-ET-RETOUR-ARRIERE.md) |
| Développer sur le socle, un moteur, CHUB ou une interface | [Guide Développeur (`DEV-01`)](../developpement/DEV-01-GUIDE-DEVELOPPEUR-SOCLE-ET-APPLICATIONS.md) |
| Paramétrer les modules, A–E, formules, textes et interfaces | [Guide de Paramétrage (`PAR-01`)](../parametrage/PAR-01-GUIDE-PARAMETRAGE-PLATEFORME.md) |
| Installer, déployer, superviser ou dépanner la plateforme | [Guide d'Exploitation (`EXP-01`)](../exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md) |

## Des chiffres tirés du code

Les [chiffres de la Bible](CHIFFRES-DE-LA-BIBLE.md) sont calculés depuis le code et une base neuve. `npm run bible:chiffres -- --verifier` les compare à chaque PR, avec les listes des demandes, des erreurs, des métriques et des variables, les fichiers et les noms de code cités, et les champs que chaque fiche du Tome 0 dit recevoir. Après un changement, `npm run bible:chiffres -- --maj` corrige les chiffres et dit ce qui reste à écrire à la main.

## Principe
Le grand noyau (socle) réunit le noyau technique et les middlewares communs (Budget, Patrimoine, Cycle, Calendrier,
Navigation) derrière une seule interface : l'API côté serveur, et [`platform/grand-noyau.ts`](../../web/src/app/platform/grand-noyau.ts)
côté site. Les fonctionnalités par section et les applications autonomes ne l'appellent que par là.
Une fondation qui lui manque s'y ajoute en **mode socle** : seule, sans développement propre à une section, et validée par une
non-régression complète de toutes ses fonctionnalités avant qu'une section ne l'utilise (voir [`../sections/README.md`](../sections/README.md)).

Le socle est volontairement réduit à des fonctionnalités transverses et simples. Tout ce qui va au-delà vit dans une section
(voir [`../sections/README.md`](../sections/README.md)). Une fonctionnalité entre au socle quand elle sert plusieurs sections : soit un besoin transverse simple, soit la
**fondation** d'une fonctionnalité avancée née dans une section (la fonctionnalité avancée, elle, reste dans sa section ;
Mes projets en sera la première source). Elle est alors documentée ici avec son origine et ses effets sur chacune des cinq sections.

## Format d'une entrée
| Rubrique | Contenu |
|---|---|
| But | Ce que la fonctionnalité garantit, en une phrase |
| Accès | Route(s) de l'API, service(s) ou composant(s) du site |
| Sections concernées | Les cinq, avec l'effet pour chacune |
| Limites | Ce qu'elle ne fait pas, volontairement |
| Preuves | Tests qui la couvrent |

## Méta-fonctionnalités transverses (section Réglages)
- [RJSF Texte Management](rjsf-texte-management.md) : le moteur qui écrit les phrases du site (phrases à trous, dictionnaire du socle, accords, situations). Règles pour qui code incluses.

## Demandes CHUB
- [Champs envoyés et reçus par chaque demande](CHAMPS-DES-DEMANDES.md) : généré en appelant les 564 demandes au catalogue, vérifié par `npm run contrat`.

## Catalogue du socle (renvois vers les tomes propriétaires)
1. [Objets, registre des natures et intégrité des commandes](integrite-des-commandes.md)
2. Utilisateurs, contexte et partitions — [Tome 0 · Domaine 1](Tome0-DOCUMENTATION-CHUB.md), [Tome 3](Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)
3. Cycle : horloge, phases, cadences multi-fréquences, verrou — [Tome 0 · Domaine 2](Tome0-DOCUMENTATION-CHUB.md), [Tome 5 · Organe M7](Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md)
4. Budget de vie : enveloppes, plafonds, échéances, consolidation — [Tome 0 · Domaines 4 à 6](Tome0-DOCUMENTATION-CHUB.md), [Tome 11 · Moteur `F_`](Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)
5. Mouvements du quotidien — [Tome 0 · Domaines 4 et 5](Tome0-DOCUMENTATION-CHUB.md), [Tome 4](Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md)
6. Projets et tâches du noyau — [Tome 0 · Domaine 9](Tome0-DOCUMENTATION-CHUB.md), [Financement des projets](../FINANCEMENT-PROJETS.md)
7. Clôture et bilans — [Tome 0 · Domaine 7](Tome0-DOCUMENTATION-CHUB.md), [Comptabilité du Projet de vie](../COMPTABILITE-PROJET-DE-VIE.md)
8. Patrimoine, actifs, valorisation et objectifs — [Tome 0 · Domaine 8](Tome0-DOCUMENTATION-CHUB.md), [Guide `PAR-01`](../parametrage/PAR-01-GUIDE-PARAMETRAGE-PLATEFORME.md)
9. Calendrier — [Calendrier](../calendar/INSTANCES.md), [Tome 5](Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md)
10. Navigation, sections, accueil de section, ouverture d'un fait à sa source — [Tome 1](Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md), [Tome 3](Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)
11. Flux entre sections et applications N3 — [Tome 5](Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md), [Applications et services](APPLICATIONS-ET-SERVICES.md)
12. Authentification, exploitation et stockage PostgreSQL — [Guide `EXP-01`](../exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md), [FORECAST-SQL](../FORECAST-SQL.md)

## Ajouts au socle
| Date | Fonctionnalité | Origine (besoin transverse, ou fondation venue de telle section) | Effet sur les cinq sections | PR |
|---|---|---|---|---|
| 31/12/2026 | **Consolidation Architecture Multi-CHUB V2.0** (`shared/exploitation/chub-stacks.mjs`, `scripts/chub-applications.mjs`, `scripts/chub-processes.mjs`, `createMultiChubRouter` / `demarrerDispatcheurMultiChub`, `topologie:verifier -- --json`, `chubStacks` unifié `/api/topologie` + `/healthz`, refus strict 404/503 sans fallback, SSE enrichi `{ jambe, chub, chubId }`, annuaire HMAC avec origine `200`/`404` et refus des collisions `userId` sur J2, redémarrage isolé 5 s de `J1` et `F_`, `SOCLE_BI_CHUB_URL` commun J2/2IAM, porte `npm run controle:multi-chub` dans `check`/CI/certification — [`MULTI-CHUB.md`](MULTI-CHUB.md)) | Formalisation complète du standard Multi-CHUB V2.0 et alignement plateforme + documentations | Aucune régression sur les 5 sections ni sur les 1 384 fichiers gelés Jambe 1 ; origine logique (`x-rjs-chub`) et cible technique (`x-rjs-chub-id` / `x-rjs-moteur-id`) conservées de bout en bout sur les 564 demandes + 6 `F_` | Standard Multi-CHUB V2.0 |
| 31/12/2026 | Topologie **Multi-CHUB** (`chubs[]` dans `plateforme-topologie.json`, `shared/exploitation/chubs.mjs`, `scripts/serveur-chub.mjs`, `scripts/chub-modules.mjs`, `base-de-donnees/scripts/chubs.mjs`, `npm run base:installer:chub`) : piles complètes parallèles (`N3 → N2 → M_ → Financement_<schema>`), sessions isolées (`rjs_session_<id>`), réplicas sticky, et **Jambe 2 indépendante de tout CHUB** via l'annuaire signé `shared/exploitation/identity-directory.mjs` ([`MULTI-CHUB.md`](MULTI-CHUB.md)) | Demande de Roosevelt : multiplier les CHUB parallèles à piles complètes et supprimer toute dépendance SQL de la Jambe 2 envers un CHUB | Le CHUB principal (`jambe1`) reste inchangé par défaut ; chaque CHUB supplémentaire isole son lot d'applications, ses sessions et sa copie de Financement ; la Jambe 2 continue de fonctionner même si un ou tous les CHUB s'arrêtent | PR `#360` |
| 31/12/2026 | Consolidation performance **1,5 million de profils** sur les trois moteurs (`M_`, `F_`, `2M_`) : `M_materialization_exclusions` & `M_PROC_set_materialization`, triggers `M_versions` scopés parent `M_details`, `#fastPool` (`SOCLE_PG_FAST_POOL`), requêtes préparées PG 17, `readPartition` sans 51 `LEFT JOIN M_object_meta`, file `apresLecture` bornée, `fillfactor = 80`, unification 13/13 `CHUB.2IAM.*` sur `:3430`, cache surface 2IAM anti-obsolescence, index `F_fingerprints_user` et coalescing SSO concurrent sur Jambe 2 | Campagne de stress test Cycle 1 à 1,5 M profils | Aucun impact fonctionnel sur les 5 sections ; gain majeur de latence/débit et suppression des scans séquentiels sous forte volumétrie | PR `#358` |
| 26–30/12/2026 | Topologie V2.0 Bi-Jambe (dispatcheur Bi-CHUB `:3400`, Jambe 1 `:3410` gelée sous `controle:gel-jambe1`, Jambe 2 Exploitation `:3420` sur `"Program"` + `"Operations"` avec 14 middlewares N2 et les applications `programme`, `exp`, `forge`), Moteur Autonome 2IAM (`:3430`, schéma `"2IAM"`, `controle:moteur2iam`), et détachement Financement Jambe 2 / Moteur Autonome Financement (`:3440`, schéma `"Financement"`, Option 3A) | Industrialisation V2.0 Bi-Jambe & moteurs autonomes hors-jambe | Les 5 sections de la Jambe 1 restent isolées et gelées ; la Jambe 2 et les moteurs autonomes sont routés sans couplage par la façade Bi-CHUB (`api/data/plateforme-topologie.json`) | Vague V2.0 |
| 25/12/2026 | Corpus Phase 2 (`DEV-01`, `PAR-01`, `EXP-01`), archivage des anciens docs historiques (`docs/archives/`) et catalogue du socle renseigné | Industrialisation documentaire (Tome 9 + Feuille de route Phase 2) | Documentation transversale à jour sur les 5 sections, 0 lien mort | PR `#322` |
| 25/12/2026 | Parcours front conditionnels des évolutions A (actifs Patrimoine), C (`spread` projet) et E (multi-cadences cycle) dans *Mon projet de vie* | Complément `S6` des arbitrages A–E : 100 % masqué par défaut, 100 % CHUB + RJSF Texte | Patrimoine, Projets et Cycle dans MPV activables à chaud par `/admin/<Module>` sans impact par défaut | PR `#321` |
| 25/12/2026 | Zéro calcul métier JS résiduel (`controle:calculs-js` `0/0` sur toutes les familles) et sharding CI API en 3 lots parallèles + fusion LCOV exacte | Consolidation cœur SQL (`S1`) et accélération CI (×3 sur tests API) | `FUNC_FB_repartition` calcule `ecartCents` en SQL ; 0 calcul métier ni contrôle de type JS ; CI API sous 5 min | PR `#320` |
| 25/12/2026 | Évolutions métier paramétrables A à E : consolidation multi-budgets (`D`), réservation prévisionnelle (`B`), cadences multi-fréquences & catégories (`E`), étalement multi-cycles (`C`), actifs patrimoniaux, 3 modes & valorisation signée par type (`A`) | Arbitrages produit A–E (Tome 8 / Tome 10 §20.3) : tous activables par application dans `/admin/<Module>`, inactifs par défaut | Budget (`PROC_MB_impact_consolidation`, `MB_charge_categories`), Cycle (`M7` multi-fréquences), Financement (`M8`/`F7` réservation, étalement, `projectKind`), Patrimoine (`PT_assets`, `PT_asset_valuations`, `M_FUNC_asset_value`, `M10b` dual) | PR `#316`, `#317`, `#318` |
| 25/12/2026 | Moteur de Financement autonome (`F_`, `F_EXT_`, dossier `f_moteur/`), relais N2 Financement, application vitrine N3 Financement (`4`) et [Tome 11](Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md) | Extraction du Financement en second moteur autonome réutilisable hors Forecast | Remplace l'ancien module N2 Financement par un relais sans règle métier dupliquée ; BPM et Budget Famille consomment le moteur `F_` via leur signature | PR `#313`, `#315` |
| 22/12/2026 | Bus CHUB intégral (`POST /api/chub/demande`, `GET /api/chub/flux`, `POST /api/chub/telecharger`), fermeture des routes HTTP directes, coquille `/forecast` et table `M_interfaces` | Alignement Tome 10 : point d'entrée unique et interfaces débranchables | Toutes les lectures, commandes, exports et SSE des 5 sections, applications N3 et applications autonomes passent à 100 % par CHUB | PR alignement Tome 10 |
| 15/12/2026 | [Intégrité des commandes](integrite-des-commandes.md) | Sauvegarde du cap, fiabilité des bilans et isolation des extensions | Écritures suivies par propriétaire, sauvegarde commune du budget et du patrimoine, clôture et journal cohérents | Branche locale `codex/forecast-architecture` |
| 27/11/2026 | Point d'inscription des applications autonomes (pages, gestes, jeux d'essai déclarés dans le dossier de l'application ; registre `web/src/app/sections/inscriptions.ts`) | Besoin transverse : ajouter une page à Mes projets obligeait à modifier le menu du socle | Chaque section (et chaque application hybride) ajoute ses pages après celles du socle dans sa partie de BPM-Astra, sans toucher au socle. Mes projets y inscrit Pilotage ; les quatre autres n'ont encore rien inscrit | PR « Le socle à l'abri » |
| 27/11/2026 | Contrat figé du grand noyau (photo de l'interface du site et des routes de l'API), mode de chaque PR, poste de travail par application | Mise à l'abri du socle avant le développement des applications autonomes | Aucun effet fonctionnel ; toute évolution du grand noyau passe par une PR en mode socle qui met la photo à jour | PR « Le socle à l'abri » |
| 27/11/2026 | Espace propre des applications autonomes (inscription `espace` : adresse, titre, écran) et section « Applications autonomes » de la zone Noyau transverse ; base commune des données des applications (déclaration `donnees.json`, tables `AA_` + préfixe de la section, catalogue en lecture seule, instanciation par règles, routes `/api/aa/…`) | Demande de Roosevelt : l'application Mes projets dans l'interface habituelle du site, BPM-Astra intact | Chaque section peut ouvrir son application autonome à sa propre adresse, avec un lien depuis le noyau, et déclarer son modèle de données (tables `AA_<préfixe>_…`, catalogue, règles d'instanciation) sans toucher au socle. Aucune application n'a encore d'espace : la section reste cachée | PR « Espace des applications autonomes » |
| 28/11/2026 | Zone « Applications autonomes » : une bande de l'accueil des modules (/modules), une entrée des zones principales et une section par application ; la section du Noyau transverse est retirée | Demande de Roosevelt : lancer Mes projets depuis l'accueil des modules, dans une section dédiée | Les applications autonomes sont au niveau des autres zones, pas sous le noyau | PR « Zone des applications autonomes » |
| 28/11/2026 | Dossiers de travail séparés (un `git worktree` pour le socle, un par application), poste de travail sur ses propres ports (3510 / 4500, jamais ceux du site réel) | Demande de Roosevelt : travailler en parallèle sur le socle et les applications sans se gêner | Aucun effet fonctionnel ; chaque niveau a son dossier, sa branche et sa base temporaire | PR « Dossiers de travail séparés » |

## Faire évoluer le grand noyau (mode socle)
1. PR à part, sans aucun fichier d'application (le contrôle « Mode de la PR » le vérifie).
2. Si l'interface `platform/grand-noyau.ts`, le cadre `mon-projet-de-vie/cadre/mpv-cadre.ts` (ou `suite-cadre/`) ou les routes de l'API changent : `npm run contrat -- --maj`, et la photo `api/test/contrat/` modifiée fait partie de la PR.
3. Non-régression complète : `npm run check` (qui inclut `controle:gel-jambe1`, `controle:multi-chub`, `bible:chiffres`, `controle:chub`, `controle:moteur`, `npm test`), `npm run controle:moteur2iam`, `npm --prefix web run lint`, `npm --prefix web run test:coverage`, `npm run build`, `npm run seeds:check`, `npm run e2e:ci` (tout est rejoué sur GitHub).
4. Une ligne dans « Ajouts au socle » ci-dessus, avec ses effets sur les cinq sections ; après la fusion, l'étiquette suivante (`socle-v1.1`…).
