# Transverse · Gouvernance, Garde-fous CI, Benchmarks & Livraison

> **Clé Pivot de l’élément** : `PF-GOU-0001` .. `PF-GOU-0358` (onglet Excel : `05_Gouvernance_CI_Liv` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Outillage transverse de qualité, conformité, livraison et performance  
> **Périmètre** : Scripts d’audit statique (`controle-*`, dont `controle:moteur2iam` et `controle:gel-jambe1` optionnel `1 381` fichiers), topologie (`topologie:verifier`), lanceurs Pivots Autonomes (`api:2iam` `:3430`, `api:financement` `:3440`), commandes base moteurs (`base:detacher-financement-jambe2`, `base:installer:2iam`, `base:installer:financement`), contrat CHUB (563 demandes), empaquetage, benchmarks DSI, livraison et **13 fichiers JSON de gouvernance** (`scripts/controle-*-plafond.json` + `scripts/gel-jambe1.manifest.json`).  
> **Inventaire** : **72 scripts `.mjs`** (68 socle + 4 ajouts Bi-CHUB/2IAM/Financement) + **13 fichiers JSON de gouvernance** (plafonds CI + manifeste gel J1 optionnel `1 381` fichiers) · **358 objets & fonctions code** (`PF-GOU-0001..0358`).

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `scripts/api-check.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Contrôle statique du code de l'API et des moteurs (JavaScript sans compilation) : aucun nom inconnu, aucune importation ni variable locale inutilisée. S'appuie… |
| `scripts/api-coverage-threshold.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Plancher de couverture de tests de l'API (Axe 5) : - mode standard (local) : exécute 'node --test --experimental-test-coverage' sur toute la suite ; |
| `scripts/bench-chub.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 6 | Banc de mesure p50 / p95 par intention CHUB (Tome 10 §19.4 · Chantier P6.1) : lectures, poids des réponses et coût d'une écriture selon le nombre de mouvements… |
| `scripts/bench-haute-volumetrie.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 6 | Banc haute volumétrie & garde-fou EXPLAIN ANALYZE PostgreSQL 17 (Axe 5 — Priorité 4B) : - Échelle 'complete' (défaut CLI) : 10 800 opérations sur 10 ans (120 m… |
| `scripts/bench-moteur-2iam-l01.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Bench de performance réel PostgreSQL 17 & RAM — Lot L01 ('2m_moteur/'). Mesure latences (p50 / p95 / p99 / max), débits (ops/s) et empreinte mémoire sur schéma… |
| `scripts/build-budgets.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Contrôle automatisé des budgets de bundle et de l'isolation paresseuse des interfaces (Lot 3A). Garantit : |
| `scripts/capturer-iso-2iam.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Utilitaire autonome Forecast (Jambe 2) de capture & preuve 100 % ISO en amont de CHUB ('#1', '#6', '#19'). Passe EXCLUSIVEMENT par la coquille publique fermée … |
| `scripts/charge-simultanee.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Charge à plusieurs, puis contrôle d'intégrité : des profils travaillent en même temps, chacun ouvert dans deux fenêtres branchées sur deux serveurs différents,… |
| `scripts/chiffres-bible.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 14 | Les chiffres de la Bible (docs/socle/) viennent du code. Ce script les calcule, puis compare : 1. chaque chiffre écrit dans les tomes (« 218 demandes », « 38 m… |
| `scripts/construire-doc-officielle.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Compilateur PDF générique du corpus RJS Forecast ('docs/Documentation_Officielle/99_Sources/<cle>'). Réutilise en lecture seule les moteurs typographiques ('te… |
| `scripts/contrat-socle.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 7 | Contrat figé du grand noyau (socle) : une photo de ce qu'il offre aux fonctionnalités par section et aux applications autonomes. Trois parties : |
| `scripts/controle-acces.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Contrôle du standard d'accès aux données dans les modules (api/src/modules) : une collection se lit par Object Management (om.get, om.list, om.by, om.owned), p… |
| `scripts/controle-calculs-js.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 10 | Garde-fou « aucun calcul métier en JavaScript » : les calculs se font en base (procédures de section, docs/PROCEDURES.md). npm run controle:calculs-js tableau … |
| `scripts/controle-calculs.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Contrôle des calculs à l'écran (api/src/socle/calc/controle-ecrans.mjs) en ligne de commande. npm run controle:calculs résumé et liste des chiffres calculés à … |
| `scripts/controle-carte.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Contrôle de la carte des réglages (api/src/socle/carte-des-reglages.mjs) : chaque page du site a son écran, et la carte relève, pour chaque page, les réglages … |
| `scripts/controle-chub.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Garde-fou statique CHUB (Central HUB) — Portes CI #1 et #2 (Tome 10 §19.1) — vérifie sans ouvrir la base : 1. Table statique 'CHUB_INTERFACES' : IDs entiers st… |
| `scripts/controle-couleurs.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 9 | Contrôle des couleurs : une couleur de sens (signal, niveau de jauge, section, calendrier) se règle dans Réglages › Paramètres du site › Couleurs, et le site l… |
| `scripts/controle-etats.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Contrôle des états en dur dans les modules (api/src/modules) — Lot B.4 : toute comparaison sur une colonne gouvernée par 'PARAM_etats' ('status', 'entryStatus'… |
| `scripts/controle-formats.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Contrôle des formats : tout chiffre et toute date que le site ou le serveur écrit passe par les formats réglés pour tout le site (Réglages › Formats et listes)… |
| `scripts/controle-listes.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 5 | Contrôle des listes : une liste de valeurs dont le code dépend (statuts, natures, catégories…) se déclare une fois dans les listes système (api/src/socle/liste… |
| `scripts/controle-moteur-2iam.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Garde-fou statique bloquant du Moteur 2IAM ('2m_moteur/') sur le dépôt Forecast. Vérifie les 7 règles d'étanchéité de la boîte noire '2m_moteur/' + la discipli… |
| `scripts/controle-moteur.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 9 | Garde-fou du moteur (règles M_ / m_ / M_EXT_ — Architecture V2). Vérifie statiquement l'intégralité du dépôt : |
| `scripts/controle-mpv.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 8 | Contrôle de Mon projet de vie (docs/ARCHITECTURE.md § 9) : l'interface ne garde que ce qu'elle affiche. Mon projet de vie est parti d'une copie de BPM-Astra et… |
| `scripts/controle-noms.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 11 | Contrôle des noms des chiffres : le titre écrit à côté d'un chiffre est le nom du chiffre, réglable dans Réglages › Calculs de base, et le site le lit par le p… |
| `scripts/controle-pilotage.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Contrôle du pilotage par Réglages : chaque paramètre que le grand noyau déclare se règle dans une page de la section Réglages (Calculs de base, Formats et list… |
| `scripts/controle-procedures.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 7 | Garde-fou de la base : relit les objets SQL (base-de-donnees/moteur et base-de-donnees/objets) et le code du site (api/src) : - NOMS : |
| `scripts/controle-seuils.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Contrôle des seuils : une borne de saisie métier (rendement, inflation, horizon…) se déclare dans les seuils du grand noyau (api/src/socle/seuils.mjs) et se rè… |
| `scripts/controle-textes.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 9 | Contrôle des textes : tout texte visible d'un écran du grand noyau (texte d'une balise, attribut visible, texte passé à un composant ; plan v8) se déclare dans… |
| `scripts/coverage-threshold.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Seuil de couverture du site : la CI échoue si la couverture des lignes du code du site (src/app, hors tests) baisse sous le plancher. Le plancher suit la mesur… |
| `scripts/creer-application.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 17 | Usine à applications N3 — Générateur CLI d'application souveraine RJS Forecast ('npm run app:creer'). Produit en une commande un squelette 100 % conforme à l'a… |
| `scripts/deploy-check.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Contrôle avant mise en ligne (docs/DEPLOIEMENT.md) : rien n'est publié ni modifié. node scripts/deploy-check.mjs réglages de l'API lus dans l'environnement (+ … |
| `scripts/donnees-contrats-chub-bpm.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Contrats d'entrée CHUB exacts (requeteModele, schemaEntree, reglesMetier, erreurs) pour les capacités BPM ('mon-projet-de-vie'). Permet à toute IA externe lisa… |
| `scripts/e2e-app.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Parcours d'une application autonome seulement, dans Chromium, sur le site construit (base et API temporaires, jeux d'essai), comme sur GitHub : la partie de BP… |
| `scripts/e2e-ci.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Tests d'interface en intégration continue (et dans le cloud) : le site construit, servi comme en production (scripts/site-server.mjs, avec ses en-têtes de sécu… |
| `scripts/e2e-lots.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Répartition déterministe des parcours E2E Chromium en lots équilibrés ('--lot k/n'). Permet à la CI d'exécuter les lots en parallèle sous le même nom de contrô… |
| `scripts/empaqueter-application.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 13 | Empaqueteur d'application N3 souveraine RJS Forecast ('npm run app:empaqueter'). Collecte de façon déterministe tous les fichiers appartenant à une application… |
| `scripts/empaqueter-moteurs.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 9 | Empaqueteur autonome des deux moteurs RJS Forecast en paquets npm indépendants et hermétiques : - @rjs/moteur-site (Moteur M_ : base-de-donnees/moteur + api/sr… |
| `scripts/essais-api.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 5 | Même contrat d'exécution pour les tests interactifs, le sharding CI ('SOCLE_TEST_SHARD=k/n') et la mesure de couverture. |
| `scripts/exactitude-bible.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 5 | Ce que la Bible explique, comparé au code (appelé par scripts/chiffres-bible.mjs) : 1. les champs qu'une fiche du Tome 0 dit recevoir (« Sortie ») existent dan… |
| `scripts/generer-artefacts-2iam-bpm.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Générateur maître des artefacts 2IAM & Clés Pivot de l'application BPM (« Mon projet de vie » · Jambe 1) : 1. api/data/2iam/bpm.catalogue-2iam.json (115 séquen… |
| `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 11 | Générateur zéro-dépendance du classeur Excel officiel de cartographie de la Documentation Officielle : docs/Documentation_Officielle/00_CARTOGRAPHIE-DOCUMENTAT… |
| `scripts/generer-sbom.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 6 | Générateur de nomenclature logicielle CycloneDX 1.5 (SBOM) zéro-dépendance pour RJS Forecast. Inventorie le produit principal, les 3 paquets internes (@rjs/mot… |
| `scripts/generer-sources-2iam-fc-02.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Génère automatiquement le chapitre 2 de '2IAM-FC-02' ('02-registre-complet-ids-du-code.md') à partir du pool JSON serveur synchronisé ('api/data/2iam/ids/regis… |
| `scripts/generer-xlsx-2iam-bpm.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Générateur zéro-dépendance du classeur Excel officiel 2IAM pour BPM (« Mon projet de vie » · Jambe 1) : docs/Documentation_Officielle/98_Travail/2IAM/03_CARTOG… |
| `scripts/generer-xlsx-2iam-ids.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 7 | Générateur zéro-dépendance des 2 classeurs Excel officiels 2IAM (98_Travail/2IAM/) : 1. docs/Documentation_Officielle/98_Travail/2IAM/01_REGLES-NOMMAGE-IDS-2IA… |
| `scripts/generer-xlsx-interface-v1-forge.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 6 | Générateur zéro-dépendance : 1. Produit le classeur Excel de formalisation & cartographie de l'Interface V1 de Forge Forecast : |
| `scripts/inscriptions.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Lecture, depuis Node, des applications autonomes inscrites dans BPM-Astra (web/src/app/sections/inscriptions.ts). Chaque inscription ('sections/<clé>/applicati… |
| `scripts/installer-application.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 16 | Installateur et désinstallateur symétrique d'applications N3 RJS Forecast : - 'npm run app:installer -- --paquet <dossier¦archive.tgz> [--cible <racine>] [--dr… |
| `scripts/livraison/attestation.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 9 | Attestation cryptographique de livraison (Lot S2 · Axe 1) : produite par 'certifier-installation.mjs' et vérifiée par 'deployer.mjs' avant toute écriture sur l… |
| `scripts/livraison/certifier-installation.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 12 | Certification d'installation « boîte noire » (clean-room, Lot S2 · Axe 1) : prouve qu'un export strict des seuls fichiers suivis par Git (sans aucun reliquat l… |
| `scripts/livraison/certifier.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 10 | Pipeline unique de certification de session (Lot S1 · Axe 1) : porté et maintenu par le code du dépôt, exécutable à l'identique en local (worktree de travail) … |
| `scripts/livraison/deployer.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 21 | Déploiement unifié, sécurisé et réversible (Lot S2 · Axe 1.3) : déploie une version certifiée depuis le poste local (.livraison/ certifiée par 'livrer:certifie… |
| `scripts/livraison/publier-version.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 4 | Publication d'une version sur GitHub (étiquette vX.Y.Z et page « Releases »). La version est celle de package.json, ses notes sont dans docs/VERSION-<version>.… |
| `scripts/messages-en-dur.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Messages écrits en dur dans le code TypeScript d'une interface (notices, titres d'état, compteurs…) : chaînes en français qui devraient passer par une clé de t… |
| `scripts/mode-pr.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Mode d'une PR : chaque fichier modifié est rangé dans le grand noyau (socle) ou dans une application autonome (et ses fonctionnalités par section). Une PR ne m… |
| `scripts/peupler-2iam-bpm-live.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Déploiement idempotent du projet **'forecast-bpm'** (Mon projet de vie — Jambe 1) dans le schéma SSOT unique '"2IAM"' (coexistant avec 'forecast-forge') sur 'r… |
| `scripts/peupler-2iam-forge-live.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Script idempotent de déploiement & peuplement live du Moteur 2IAM v2.0 (Source Unique '"2IAM"') sur 'rjs_forecast'. 1. Retire toute ancienne copie dupliquée '"… |
| `scripts/rjsf-renommer-cle.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | RJSF Texte Management — changer la CLÉ GÉNÉRIQUE d'un terme standard (version majeure de l'application). Au quotidien, on change la VALEUR d'un terme (Réglages… |
| `scripts/rjsf-termes.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 6 | RJSF Texte Management — les termes standard dans le catalogue : le texte se gère selon sa SOURCE. Un mot standard voulu comme tel s'écrit par sa clé générique … |
| `scripts/seeds-check.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 2 | Contrôle des jeux d'essai : les quatre scripts tournent de bout en bout sur des bases d'essai PostgreSQL jetables (SOCLE_PG_URL_ESSAIS, voir base-de-donnees/mo… |
| `scripts/socle-manifest.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Génère le manifeste de build du socle (api/generated/socle-manifest.json, DEC-02) : fige les données extraites des sources TypeScript (applications autonomes, … |
| `scripts/styles-audit.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Audit des feuilles de style : classes visées qui n'existent plus dans le code, et '!important' par fichier. Lecture seule. 'npm run styles:audit' ; code de sor… |
| `scripts/styles-extract.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 9 | Feuille d'un composant tirée des feuilles de son hôte : seules les règles qui peuvent s'appliquer à son gabarit. Un composant sorti d'une page (fenêtre d'une t… |
| `scripts/test-api.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | — |
| `scripts/test-app.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Tests d'une application autonome seulement : ses tests et ceux de ses fonctionnalités par section, la vérification de son inscription dans BPM-Astra, puis les … |
| `scripts/textes-site.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 1 | Les fichiers tirés du catalogue des textes et du code du site (api/src/moteur/m_services/m_texte/m_catalogue_du_site.mjs) : le catalogue embarqué par le site, … |
| `scripts/verifier-docs-officielles.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 8 | Contrôle de synchronisation déterministe du corpus de documentation officielle (4 manuels PDF fondateurs). Garantit en CI (< 100 ms, sans Chrome) qu'aucune sou… |
| `scripts/vocabulaire.mjs` | MJS | Transverse Plateforme (Outillage) | Ouvert | 3 | Contrôle du vocabulaire de RJS_Forecast dans les sources du site (Réglages › Vocabulaire). npm run vocabulaire relevé : mots refusés et verbes écartés trouvés … |
| `scripts/verifier-topologie.mjs` | MJS | Transverse Plateforme (Topologie) | Ouvert | 1 | `npm run topologie:verifier` — Vérificateur CLI de la topologie déclarative V2.0 (`api/data/plateforme-topologie.json`, 4 upstreams `:3410/:3420/:3430/:3440`, `financement.jambe2Detachee: true`). |
| `scripts/serveur-2iam.mjs` | MJS | Pivot Autonome 2IAM (`:3430`) | Ouvert | — | `npm run api:2iam` — Lanceur autonome du Moteur 2IAM v2.0.0 hors-jambe (schéma `"2IAM"`, 8 demandes `CHUB.2IAM.*` directes). |
| `scripts/serveur-financement.mjs` | MJS | Pivot Autonome Financement (`:3440`) | Ouvert | — | `npm run api:financement` — Lanceur autonome du Moteur Financement Option 3A hors-jambe (schéma `"Financement"`, 6 demandes `CHUB.MOTEUR_FINANCEMENT.*`). |
| `scripts/synchroniser-ids-2iam-forge.mjs` | MJS | Transverse 2IAM / Forge | Ouvert | — | Synchronise les 94 séquences Anneau 1 de Forge Forecast (`Σ=4 465`) avec le schéma SSOT `"2IAM"` (`2M_seq_mapping`) et `api/data/2iam/2iam-mapping.lock.json`. |
| `scripts/gel-jambe1.manifest.json` | JSON | Gouvernance CI (Gel J1 optionnel) | Ouvert | — | Manifeste SHA-256 du garde-fou optionnel/rescellable `npm run controle:gel-jambe1` couvrant exactement **1 381 fichiers** (mode nominal V2.0 `bi-jambe` actif). |
| `scripts/controle-*-plafond.json` *(12 fichiers)* | JSON | Gouvernance CI (Plafonds statiques) | Ouvert | — | 12 fichiers de plafonds CI (`acces`, `calculs-js`, `calculs`, `couleurs`, `etats`, `formats`, `listes`, `mpv`, `noms`, `procedures`, `seuils`, `textes`). |

### Commandes npm de référence V2.0 (Topologie, Moteurs Autonomes & Gouvernance)

| Commande `npm run …` | Script exécuté | Rôle |
| :--- | :--- | :--- |
| `npm run topologie:verifier` | `node scripts/verifier-topologie.mjs` | Valide `api/data/plateforme-topologie.json` (4/4 upstreams `:3410/:3420/:3430/:3440`, `jambe2Detachee: true`). |
| `npm run controle:moteur2iam` | `node scripts/controle-moteur-2iam.mjs` | Vérifie l'étanchéité de la boîte noire `2m_moteur/` (7 règles) et la discipline 2IAM v2.0. |
| `npm run controle:gel-jambe1` | `node scripts/controle-gel-jambe1.mjs --verifier` | Contrôle SHA-256 optionnel/rescellable sur les **1 381 fichiers** de `scripts/gel-jambe1.manifest.json`. |
| `npm run base:detacher-financement-jambe2` | `node base-de-donnees/scripts/base.mjs detacher-financement-jambe2` | Détache complètement Financement/Budget/Patrimoine/Cycles de `"Program"` (supprime tout `j2::` et triggers miroirs). |
| `npm run base:installer:2iam` | `node base-de-donnees/scripts/base.mjs installer-2iam` | Installe le schéma SSOT autonome `"2IAM"` (31 tables `2M_*`, 14 vues, 27 f., 12 p.). |
| `npm run base:installer:financement` | `node base-de-donnees/scripts/base.mjs installer-financement` | Installe le schéma autonome `"Financement"` Option 3A (31 tables `F_*`, 8 vues, 32 f., 13 p., 0 dép. externe). |
| `npm run api:2iam` | `node scripts/serveur-2iam.mjs` | Démarre le Pivot Autonome 2IAM (`127.0.0.1:3430`). |
| `npm run api:financement` | `node scripts/serveur-financement.mjs` | Démarre le Pivot Autonome Financement (`127.0.0.1:3440`). |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-GOU-0001` .. `PF-GOU-0358` | 358 | 222 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-GOU-0001` .. `PF-GOU-0358` | 358 | 222 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-GOU-0001` .. `PF-GOU-0358` | 358 | 222 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-GOU-0001` .. `PF-GOU-0358` | 358 | 222 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-GOU-0001` .. `PF-GOU-0358` | 358 | 222 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **GIAM-FC-01** — GIAM Forecast — Méthode d’Architecture SI DSI | Travail (98_Travail) | `PF-GOU-0001` .. `PF-GOU-0358` | 358 | 222 | `docs/Documentation_Officielle/98_Travail/GIAM_Forecast/GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-GOU-0001` .. `PF-GOU-0351` | 117 | 117 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **OUT-MNT-02** — Spécification Outil Catalogue & Distribution N3 | Officiel · Opérationnel | `PF-GOU-0059` .. `PF-GOU-0299` | 111 | 100 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf` |
| **OUT-MNT-01** — Spécification Outil Installation, Déploiement & Configuration | Officiel · Opérationnel | `PF-GOU-0059` .. `PF-GOU-0299` | 110 | 99 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-GOU-0097` .. `PF-GOU-0353` | 82 | 71 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **OUT-MNT-03** — Spécification Outil Administration Base & Moteurs | Officiel · Opérationnel | `PF-GOU-0009` .. `PF-GOU-0299` | 36 | 36 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf` |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-GOU-0006` .. `PF-GOU-0327` | 35 | 35 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **OUT-SUP-03** — Spécification Outil Performances, Baselines PG17 & Capacité | Officiel · Opérationnel | `PF-GOU-0036` .. `PF-GOU-0337` | 32 | 30 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-GOU-0059` .. `PF-GOU-0299` | 29 | 29 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-GOU-0006` .. `PF-GOU-0327` | 26 | 26 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-GOU-0007` .. `PF-GOU-0350` | 25 | 25 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-GOU-0059` .. `PF-GOU-0300` | 32 | 21 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-GOU-0059` .. `PF-GOU-0327` | 21 | 21 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DE-03** — Échanges Pilotage & Middlewares N2 Familles | Officiel · Architecture | `PF-GOU-0009` .. `PF-GOU-0327` | 17 | 17 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf` |
| **RJSF-J2-2M-03** — Protocole Deux Versants, Cartographie 3D & Preuve 100 % ISO | Intermédiaire v0.3 (04_Exploitation) | `PF-GOU-0059` .. `PF-GOU-0299` | 17 | 17 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf` |
| **RJSF-ST-02** — Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 | Stratégie V2→V3 (Racine) | `PF-GOU-0008` .. `PF-GOU-0299` | 13 | 13 | `docs/Documentation_Officielle/RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf` |
| **00_CATALOGUE-OUTILS** — Catalogue Général des Outils d’Exploitation Forecast | Officiel · Opérationnel | `PF-GOU-0009` .. `PF-GOU-0299` | 13 | 13 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-GOU-0012` .. `PF-GOU-0299` | 13 | 13 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-BPM-01** — Mon projet de vie (BPM) — Manuel Complet Utilisateur, IA-First & Protocole 2IAM | Travail (98_Travail · BPM) | `PF-GOU-0029` .. `PF-GOU-0299` | 13 | 13 | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-GOU-0072` .. `PF-GOU-0299` | 13 | 13 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **RJSF-ST-01** — Standardisation du Nommage — Forecast, Objets & Variables (1–2 l.) | Stratégie V2→V3 (Racine) | `PF-GOU-0008` .. `PF-GOU-0299` | 12 | 12 | `docs/Documentation_Officielle/RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf` |
| **2IAM-01** — 2IAM — Spécification Générale Autonome | Travail (98_Travail) | `PF-GOU-0038` .. `PF-GOU-0299` | 11 | 11 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-GOU-0059` .. `PF-GOU-0342` | 11 | 11 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-GOU-0059` .. `PF-GOU-0337` | 11 | 11 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-J2-2M-02** — Modèle 2M_ (19 types, 28 contrats) & Shadow Workspace | Intermédiaire v0.3 (04_Exploitation) | `PF-GOU-0012` .. `PF-GOU-0327` | 10 | 10 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-GOU-0029` .. `PF-GOU-0337` | 9 | 9 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **RJSF-ST-03** — GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping PF-* ↔ 2IAM | Stratégie V2→V3 (Racine) | `PF-GOU-0059` .. `PF-GOU-0327` | 9 | 9 | `docs/Documentation_Officielle/RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf` |
| **OUT-MCO-02** — Spécification Outil Incidents, 12 Runbooks & GameDay | Officiel · Opérationnel | `PF-GOU-0059` .. `PF-GOU-0299` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf` |
| **OUT-MCO-03** — Spécification Outil Ordonnanceur MCO, Tickets & KB | Officiel · Opérationnel | `PF-GOU-0059` .. `PF-GOU-0299` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf` |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-GOU-0093` .. `PF-GOU-0342` | 7 | 7 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-GOU-0093` .. `PF-GOU-0327` | 5 | 5 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **2IAM-FC-02** — Registre & Documentation des 94 IDs 2IAM du Code Forge | Travail (98_Travail) | `PF-GOU-0119` .. `PF-GOU-0299` | 4 | 4 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf` |
| **RJSF-ST-00** — Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau) | Stratégie V2→V3 (Racine) | `PF-GOU-0083` .. `PF-GOU-0299` | 2 | 2 | `docs/Documentation_Officielle/RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-GOU-0299` .. `PF-GOU-0312` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-GOU-0299` .. `PF-GOU-0337` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **OUT-MCO-01** — Spécification Outil MCO Nuits, Sauvegardes 3-2-1 & Rituels | Officiel · Opérationnel | `PF-GOU-0299` .. `PF-GOU-0299` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Garde-fous Statiques & Contrôles CI (`scripts/controle-*.mjs`) (95)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-GOU-0001` | `CEILING_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-acces.mjs` | path.join(here, 'controle-acces-plafond.json'); |
| `PF-GOU-0002` | `CEILING_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | path.join(RACINE, 'scripts/controle-calculs-js-plafond.json'); |
| `PF-GOU-0003` | `CEILING_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-calculs.mjs` | path.join(path.dirname(fileURLToPath(import.meta.url)), 'controle-calc |
| `PF-GOU-0004` | `CEILING_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-etats.mjs` | path.join(here, 'controle-etats-plafond.json'); |
| `PF-GOU-0005` | `CEILING_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | path.join(here, 'controle-procedures-plafond.json'); |
| `PF-GOU-0006` | `CONTROLE_FINANCEMENT` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | Ce que Forecast dit au contrôle du moteur de Financement : où lire, qui parle à ce moteur, et les mots qui n'y entrent jamais. |
| `PF-GOU-0007` | `CONTROLE_MOTEUR_2IAM` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-moteur-2iam.mjs` | Mots strictement spécifiques à l'hôte Forecast qui ne doivent JAMAIS pénétrer dans '2m_moteur/'. |
| `PF-GOU-0008` | `EXCEPTIONS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | Titres qui ressemblent au nom d'un chiffre du registre sans le désigner : ils restent écrits, avec leur raison. |
| `PF-GOU-0009` | `FAMILLES` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | Famille de chaque fichier du site : la première règle qui correspond l'emporte. |
| `PF-GOU-0010` | `FICHIERS_DE_JETONS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | Fichiers de jetons : les palettes d'origine du site, du thème et des styles du calendrier. |
| `PF-GOU-0011` | `LIGNES_MAX` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | 400; |
| `PF-GOU-0012` | `METIER` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | ['budget', 'financement', 'cycle', 'patrimoine', 'noyau', ...FICHES.ma |
| `PF-GOU-0013` | `NOMS_TS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | path.join(root, 'web/src/app/core/noms-des-chiffres.ts'); |
| `PF-GOU-0014` | `PALETTE_SCSS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | path.join(root, 'web/src/styles/fondations/_palette.scss'); |
| `PF-GOU-0015` | `PALETTE_TS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | path.join(root, 'web/src/app/core/palette.ts'); |
| `PF-GOU-0016` | `PERIMETRES_MOTEUR` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | Préfixes de chemins relatifs autorisés à déclarer des éléments du moteur ('M_' / 'm_'). |
| `PF-GOU-0017` | `PLAFOND_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | path.join(root, 'scripts/controle-couleurs-plafond.json'); |
| `PF-GOU-0018` | `PLAFOND_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-formats.mjs` | path.join(root, 'scripts/controle-formats-plafond.json'); |
| `PF-GOU-0019` | `PLAFOND_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-listes.mjs` | path.join(root, 'scripts/controle-listes-plafond.json'); |
| `PF-GOU-0020` | `PLAFOND_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | path.join(root, 'scripts/controle-noms-plafond.json'); |
| `PF-GOU-0021` | `PLAFOND_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-seuils.mjs` | path.join(root, 'scripts/controle-seuils-plafond.json'); |
| `PF-GOU-0022` | `PLAFOND_PATH` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | path.join(root, 'scripts/controle-textes-plafond.json'); |
| `PF-GOU-0023` | `RE_FUITE_PRODUIT_MOTEUR` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | Identifiants/tables/chemins strictement spécifiques au produit RJS Forecast, interdits dans le moteur (Règle 5). |
| `PF-GOU-0024` | `SECTIONS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | Préfixes de section admis : ceux du socle, ceux du Moteur 2 (PRG, EXP) et celui de chaque application inscrite. |
| `PF-GOU-0025` | `SORTES` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | Préfixe de sorte de chaque objet (section métier et moteur M_). |
| `PF-GOU-0026` | `auditerChub` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/controle-chub.mjs` | ({ modules = SOCLE_MODULES, moteursSecondaires = MOTEURS_SECONDAIRES_MODULES, catalogue = CHUB_CATALOGUE } = {}) — 'modules' et 'catalogue'… |
| `PF-GOU-0027` | `carteDuDepot` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/controle-carte.mjs` | () |
| `PF-GOU-0028` | `relevePilotage` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/controle-pilotage.mjs` | () — Relevé : chaque paramètre déclaré, sa page dans Réglages, et ce qui lui manque. |
| `PF-GOU-0029` | `analyser` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | (dir = SQL_DIR, { site = SITE_DIR, moteurDir = (dir === SQL_DIR ? MOTEUR_SQL_DIR : null) |
| `PF-GOU-0030` | `analyserMoteur` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | (rootDir = ROOT, {…) — Analyse un répertoire racine selon les règles du moteur 'M_' / 'm_' / 'M_EXT_'. |
| `PF-GOU-0031` | `cleDuTitre` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | (r) — La clé de chiffre d'un titre : le champ affiché s'il porte ce nom, sinon la seule clé possible, sinon la métrique. |
| `PF-GOU-0032` | `clesParNom` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | () — Chaque nom de chiffre → les clés qui le portent : métriques, calculs du serveur, champs. |
| `PF-GOU-0033` | `ddlDuSite` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | (dir = SITE_DIR) |
| `PF-GOU-0034` | `declarationsSansUsage` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (charges) — Déclarations et membres de Mon projet de vie que ni le code chargé ni un gabarit n'emploie. |
| `PF-GOU-0035` | `estDansPerimetreMoteur` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | (relPath) |
| `PF-GOU-0036` | `fichiersCharges` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (entree = join(src, 'main.ts') — Tous les fichiers que le site charge, en partant de main.ts (imports différés compris). |
| `PF-GOU-0037` | `fichiersTropLongs` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (plafonds = PLAFONDS) — Fichiers de plus de 400 lignes, tests compris. |
| `PF-GOU-0038` | `gabarits` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | () — Gabarits du site : fichiers .html, et gabarits en ligne ('template: \'…\'') des .ts, avec leur position. |
| `PF-GOU-0039` | `lirePalette` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | (scss = fs.existsSync(PALETTE_SCSS) — Les couleurs de la palette du site, dans l'ordre du fichier : nom, valeur, famille, « #rrggbb » et op… |
| `PF-GOU-0040` | `nomsDOrigine` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | () — Noms d'origine des calculs du serveur et des champs du dictionnaire (les métriques sont dans figure-labels.ts). Les calculs déclarés p… |
| `PF-GOU-0041` | `nomsTs` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | (noms = nomsDOrigine() |
| `PF-GOU-0042` | `paletteTs` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | (palette = lirePalette() — Le fichier web/src/app/core/palette.ts tiré de la palette du site. |
| `PF-GOU-0043` | `problemeDeNom` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | (sorte, nomComplet) — Le nom d'un objet suit-il la règle « M_ (moteur) » ou « sorte puis section » ? Rend le problème, ou null. |
| `PF-GOU-0044` | `reglesDuSite` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-pilotage.mjs` | () — Les règles de rangement du site, lues dans son code : préfixes, ensembles de clés, page d'arrivée. |
| `PF-GOU-0045` | `reglesSansEffet` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (charges, { elaguer = false } = {}) — Règles de style sans effet : l'encapsulation d'Angular ne les applique qu'aux gabarits qui chargent l… |
| `PF-GOU-0046` | `releveCouleurs` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | () — Les couleurs écrites en dur hors des définitions de jetons, dans les sources du site. |
| `PF-GOU-0047` | `releveCoupures` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | () — Les phrases coupées autour d'une valeur dans les écrans du grand noyau. |
| `PF-GOU-0048` | `releveFormats` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-formats.mjs` | () — Les écritures de chiffres ou de dates hors des deux formateurs réglés. |
| `PF-GOU-0049` | `releveListes` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-listes.mjs` | () — Les tables de libellés écrites en dur dans les sources du serveur et du site. |
| `PF-GOU-0050` | `releverMpv` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (options) |
| `PF-GOU-0051` | `releveSeuils` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-seuils.mjs` | () — Les bornes chiffrées écrites en dur dans les sources du serveur. |
| `PF-GOU-0052` | `releveTextes` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | () — Les textes d'aide écrits dans les écrans du grand noyau. |
| `PF-GOU-0053` | `releveTitres` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | (noms = clesParNom() — Les titres de chiffres écrits en dur : texte d'un élément égal au nom d'un chiffre, suivi d'un chiffre affiché. |
| `PF-GOU-0054` | `scan` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-acces.mjs` | () |
| `PF-GOU-0055` | `scan` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | () |
| `PF-GOU-0056` | `scan` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-etats.mjs` | (dir = MODULES) |
| `PF-GOU-0057` | `scannerCodeFrontChub` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-chub.mjs` | (fichiers) — Porte CI #2 (Tome 10 §19.1) — Scanne un ensemble de fichiers '{ path, content }' et renvoie les violations hors CHUB. Exporté … |
| `PF-GOU-0058` | `textesDuGabarit` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | (src, a = 0, b = src.length) — Textes visibles écrits en clair dans un gabarit (de 'a' à 'b' dans 'src') : '[position, texte]'. |
| `PF-GOU-0059` | `verifier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | (releve = releveCouleurs() |
| `PF-GOU-0060` | `verifier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-formats.mjs` | (releve = releveFormats() |
| `PF-GOU-0061` | `verifier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-listes.mjs` | (releve = releveListes() |
| `PF-GOU-0062` | `verifier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | (releve = releveTitres() |
| `PF-GOU-0063` | `verifier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-seuils.mjs` | (releve = releveSeuils() |
| `PF-GOU-0064` | `verifier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | (releve = releveTextes() |
| `PF-GOU-0065` | `verifierDagMExt` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | (texte, relPath) — Extrait les définitions SQL d'étages 'M_EXT_<k>_<nom>' et vérifie que leur corps ne référence aucun 'M_EXT_<j>_<autre>' … |
| `PF-GOU-0066` | `verify` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-acces.mjs` | (report = scan() |
| `PF-GOU-0067` | `verify` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | (rapport = scan() |
| `PF-GOU-0068` | `verify` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-calculs.mjs` | (report = scan() — Dépassement des plafonds : calculs faits à l'écran, et champs affichés sans nom dans le dictionnaire des champs (api/src… |
| `PF-GOU-0069` | `verify` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/controle-etats.mjs` | (report = scan() |
| `PF-GOU-0070` | `ceiling` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-calculs.mjs` | () => plafonds().calculsALEcran; |
| `PF-GOU-0071` | `familleDe` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | (fichier) => FAMILLES.find(([, re]) => re.test(fichier))[0]; |
| `PF-GOU-0072` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-couleurs.mjs` | () => JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).couleursEnDur; |
| `PF-GOU-0073` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-etats.mjs` | () => (!fs.existsSync(CEILING_PATH) ? Infinity : JSON.parse(fs.readFil |
| `PF-GOU-0074` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-formats.mjs` | () => JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).horsFormats; |
| `PF-GOU-0075` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-listes.mjs` | () => !fs.existsSync(PLAFOND_PATH) ? Infinity : JSON.parse(fs.readFile |
| `PF-GOU-0076` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-noms.mjs` | () => JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).titresEnDur; |
| `PF-GOU-0077` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-seuils.mjs` | () => (!fs.existsSync(PLAFOND_PATH) ? Infinity : JSON.parse(fs.readFil |
| `PF-GOU-0078` | `plafond` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | () => plafonds().textesEnDur ?? Infinity; |
| `PF-GOU-0079` | `plafondCoupures` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | () => plafonds().phrasesCoupees ?? Infinity; |
| `PF-GOU-0080` | `clesDesFamilles` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-pilotage.mjs` | (src) — Clés des familles de Paramètres du site : texte entre quotes ou constante du fichier ('NAVIGATION_PARAMETER'). |
| `PF-GOU-0081` | `collectFiles` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-chub.mjs` | (dir, predicate, out = []) |
| `PF-GOU-0082` | `corps` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-listes.mjs` | (src, debut) — Corps de l'objet littéral qui commence à 'debut' (accolade ouvrante), jusqu'à l'accolade fermante. |
| `PF-GOU-0083` | `feuille` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (depuis, cible) — Feuille visée par '@use './x'' ou 'styleUrl' : 'x.scss', '_x.scss' ou le chemin tel quel. |
| `PF-GOU-0084` | `lireSql` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-procedures.mjs` | (dir) |
| `PF-GOU-0085` | `listerFichiers` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | (rootDir, sousDossiers = DOSSIERS_SCANNES) |
| `PF-GOU-0086` | `litDesDonnees` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | (fn) |
| `PF-GOU-0087` | `morceaux` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | (src, a, b) — Morceaux de texte visibles entre deux balises : '[position, texte]'. |
| `PF-GOU-0088` | `nomDeFonction` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | (n) |
| `PF-GOU-0089` | `ressources` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-mpv.mjs` | (f) — Gabarits et feuilles nommés par un fichier de composant ('templateUrl', 'styleUrl', 'styleUrls', constantes comprises). |
| `PF-GOU-0090` | `retirerCommentaires` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-chub.mjs` | (source, isHtml) — Retire les commentaires TS/HTML sans altérer les chaînes littérales afin de scanner uniquement le code exécutable. |
| `PF-GOU-0091` | `retirerCommentairesJS` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | (texte) |
| `PF-GOU-0092` | `retirerCommentairesSQL` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-moteur.mjs` | (texte) |
| `PF-GOU-0093` | `technique` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | (n) — Opération d'indexation ou de compteur (i + 1, list.length - 1) : pas un calcul métier. |
| `PF-GOU-0094` | `texte` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-calculs-js.mjs` | (n) |
| `PF-GOU-0095` | `zonesDeCode` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/controle-textes.mjs` | (seg) — Zones d'un morceau de gabarit qui ne sont pas du texte : valeurs {{ … }}, commentaires, blocs @if/@for… et accolades. |

### 3.2 Chaîne de Livraison, Certification & Déploiement (`scripts/livraison/*`) (56)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-GOU-0096` | `ETAPES_REQUISES` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | ['archive', 'dependances', 'base-vierge', 'migration-temoin', 'build', |
| `PF-GOU-0097` | `MIN_DISQUE_MO` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | 512; |
| `PF-GOU-0098` | `MIN_NODE` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | '22.22.0'; |
| `PF-GOU-0099` | `MIN_PG_MAJOR` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | 16; |
| `PF-GOU-0100` | `RACINE` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | fileURLToPath(new URL('../..', import.meta.url)); |
| `PF-GOU-0101` | `RACINE` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | fileURLToPath(new URL('../..', import.meta.url)); |
| `PF-GOU-0102` | `RACINE` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | fileURLToPath(new URL('../..', import.meta.url)); |
| `PF-GOU-0103` | `VERSION_FORMAT_ATTESTATION` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | 'rjs-livraison/1'; |
| `PF-GOU-0104` | `certifierInstallation` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (argv = process.argv.slice(2) — Exécute la certification boîte noire complète et écrit 'attestation-livraison.json' + archive '.tar.gz'. |
| `PF-GOU-0105` | `executerCertification` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | (argv = process.argv.slice(2) |
| `PF-GOU-0106` | `executerDeploiement` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (argv = process.argv.slice(2) |
| `PF-GOU-0107` | `preparerSource` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (opts, { racine = RACINE } = {}) — Valide et prépare la source de déploiement ('local' via attestation + archive SHA-256, ou 'github' via r… |
| `PF-GOU-0108` | `publier` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/livraison/publier-version.mjs` | ({ version, texte, depot, commit, jeton, appeler = fetch }) — Publie la version si son étiquette n'existe pas encore. Rend « publiee » ou «… |
| `PF-GOU-0109` | `verifierAttestation` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (attestation, { cheminArchive = null, commitAttendu = null, exigerCertifie = true } = {}) — Vérifie l'intégrité d'une attestation de livrai… |
| `PF-GOU-0110` | `arreterProcessus` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (child) |
| `PF-GOU-0111` | `arreterServeurMac` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (ports, dossier) |
| `PF-GOU-0112` | `attendreSonde` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (url, timeoutMs = 30000) |
| `PF-GOU-0113` | `demarrerServeurMacDetache` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (dossier, envProd, ports) |
| `PF-GOU-0114` | `deployerSurMac` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (opts, source, { env = process.env } = {}) — Exécute le déploiement sur cible Mac avec sauvegarde, migration éventuelle, sondes et rollback… |
| `PF-GOU-0115` | `deployerSurServeur` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (opts, source) — Exécute (ou simule à blanc) le déploiement sur serveur web Linux via SSH. |
| `PF-GOU-0116` | `executerPhaseBaseVierge` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | ({ racine, env }) |
| `PF-GOU-0117` | `executerPhaseSecurite` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | ({ racine, env, exigerBaseEssai }) |
| `PF-GOU-0118` | `executerSondesProduction` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (base) |
| `PF-GOU-0119` | `principal` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/livraison/publier-version.mjs` | () |
| `PF-GOU-0120` | `analyserArguments` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (argv = []) — Parse les options CLI de certifier-installation.mjs. |
| `PF-GOU-0121` | `analyserArgumentsDeploiement` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (argv = []) — Analyse les arguments CLI de deployer.mjs et valide les combinaisons autorisées. |
| `PF-GOU-0122` | `calculerSignatureAttestation` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (attestation) — Calcule l'empreinte d'intégrité canonique d'une attestation (hors champ 'signatureIntegrite'). |
| `PF-GOU-0123` | `comparerSemver` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (a, b) — Compare deux versions semver 'a.b.c' : rend -1, 0 ou 1. |
| `PF-GOU-0124` | `construirePlanPhases` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | ({ rapide = false, securiteSeulement = false, sansE2e = false, cleanRoom = false, baseRef = 'origin/main' } = {}) — Construit la liste ordo… |
| `PF-GOU-0125` | `decrireVersion` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/publier-version.mjs` | (version) — Étiquette, titre et fichier de notes d'une version « X.Y.Z ». |
| `PF-GOU-0126` | `environnementIsole` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (env) — Un chemin ou un réglage du poste ne doit jamais remplacer ceux du paquet en cours de validation. |
| `PF-GOU-0127` | `executerPreflight` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (opts, { env = process.env } = {}) — Contrôle préalable ('preflight') : vérifie que le poste ou la cible égale ou dépasse les caractéristiq… |
| `PF-GOU-0128` | `extraireMajeurPg` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (texte) — Analyse un numéro majeur PostgreSQL depuis la sortie de 'psql --version' ou 'SHOW server_version'. |
| `PF-GOU-0129` | `formaterRapport` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | (resultats, { dureeTotaleMs }) — Formate un bilan lisible des phases exécutées. |
| `PF-GOU-0130` | `genererScriptServeurLinux` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (opts, source) — Construit le script bash idempotent et réversible exécuté sur un serveur web Linux ('systemd' + PostgreSQL 16+). Pure et t… |
| `PF-GOU-0131` | `jsonCanonique` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (valeur) — Sérialisation JSON canonique (clés triées récursivement) pour empreinte déterministe. |
| `PF-GOU-0132` | `lireAttestation` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (chemin) — Lit et parse un fichier JSON d'attestation sur disque. |
| `PF-GOU-0133` | `lireSiteEnv` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (chemin) — Parse un fichier 'site.env' simple (KEY=VALUE) sans exécuter de shell. |
| `PF-GOU-0134` | `preparerNotes` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/publier-version.mjs` | (texte, { depot, etiquette, fichier }) — Notes prêtes pour GitHub : sans le titre (la page a le sien), liens du dépôt rendus absolus sur l'… |
| `PF-GOU-0135` | `scellerAttestation` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (corps) — Scelle une attestation en lui ajoutant son champ 'signatureIntegrite' SHA-256. |
| `PF-GOU-0136` | `sha256Fichier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (chemin) — Calcule le SHA-256 hexadécimal d'un fichier sur disque en streaming. |
| `PF-GOU-0137` | `sha256Texte` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/attestation.mjs` | (contenu) — Calcule le SHA-256 hexadécimal d'un tampon ou d'une chaîne UTF-8. |
| `PF-GOU-0138` | `sonderBasePostDemarrage` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (pgUrl) |
| `PF-GOU-0139` | `verifierAuditNpm` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | (res, dossier) — Une panne du registre ou une erreur npm ne constitue jamais une preuve d'audit. |
| `PF-GOU-0140` | `verifierEnvironnementTravail` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | ({ racine = RACINE, env = process.env, exigerBaseEssai = true } = {}) — Vérifie que l'environnement de travail est isolé du site réel (règl… |
| `PF-GOU-0141` | `verifierFichiersSuivis` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | (fichiers) — Vérifie qu'aucun fichier sensible ou secret n'est suivi par Git. |
| `PF-GOU-0142` | `verifierLiensDocs` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier.mjs` | (racine = RACINE) — Collecte les fichiers Markdown vivants (hors archives et dossiers historiques) et vérifie leurs liens locaux. |
| `PF-GOU-0143` | `verifierPropreteArchive` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (dossierApp) — Vérifie que l'archive décompressée ne contient aucun reliquat de poste de développement. |
| `PF-GOU-0144` | `commandeDisponible` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (cmd, args = ['--version']) |
| `PF-GOU-0145` | `executerCommande` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (cmd, args, { cwd, env, etape }) |
| `PF-GOU-0146` | `executerDans` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (cwd, cmd, args, env) |
| `PF-GOU-0147` | `extraireJson` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (sortie) |
| `PF-GOU-0148` | `extraireJsonSortie` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (sortie) |
| `PF-GOU-0149` | `pidsSurPorts` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/deployer.mjs` | (ports) |
| `PF-GOU-0150` | `portLibre` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | () |
| `PF-GOU-0151` | `signalerGroupe` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/livraison/certifier-installation.mjs` | (child, signal) |

### 3.3 Benchmarks de Performance & Charge Simultanée DSI (19)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-GOU-0152` | `executerBancVolumetrie` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/bench-haute-volumetrie.mjs` | ({ echelle = 'complete', verifier = false } = {}) — Exécute le banc haute volumétrie complet ou rapide sur un schéma PostgreSQL 17 jetable. |
| `PF-GOU-0153` | `benchConcurrent` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/bench-moteur-2iam-l01.mjs` | (label, total, concurrency, fn) |
| `PF-GOU-0154` | `benchSeq` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/bench-moteur-2iam-l01.mjs` | (label, n, fn) |
| `PF-GOU-0155` | `chronometrer` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/bench-haute-volumetrie.mjs` | (iterations, fn) |
| `PF-GOU-0156` | `mesurerEcritures` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/bench-chub.mjs` | (chub, userId) — Médiane d'une écriture quand le mois compte peu puis beaucoup de mouvements. |
| `PF-GOU-0157` | `ouvrirServeur` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/charge-simultanee.mjs` | (url) |
| `PF-GOU-0158` | `parVagues` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/charge-simultanee.mjs` | (elements, concurrence, fn) — Exécute une liste de tâches par vagues bornées (évite la saturation du pool local en mode haute charge). |
| `PF-GOU-0159` | `prechargerOperations` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/charge-simultanee.mjs` | (socle, profils, totalOps) — Pré-charge 'totalOps' mouvements réels (par transactions Object Management groupées par profil) pour le banc h… |
| `PF-GOU-0160` | `run` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/bench-chub.mjs` | () |
| `PF-GOU-0161` | `run` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/charge-simultanee.mjs` | () |
| `PF-GOU-0162` | `seedDataset` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/bench-chub.mjs` | (chub) |
| `PF-GOU-0163` | `clientStrict` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-chub.mjs` | (chub) — Client du banc : toute réponse autre qu'un succès arrête la mesure, avec la raison donnée par l'API. |
| `PF-GOU-0164` | `collecterNoeudsPlan` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-haute-volumetrie.mjs` | (node, acc = []) |
| `PF-GOU-0165` | `controler` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-chub.mjs` | (results, ecritures) — Mesures au-delà des limites, en phrases. |
| `PF-GOU-0166` | `dateDansMois` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-haute-volumetrie.mjs` | (annee, mois1a12, index) |
| `PF-GOU-0167` | `genererLignesMultiAnnees` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-haute-volumetrie.mjs` | (mois, opsParMois) — Génère 'mois × opsParMois' lignes bancaires réalistes se terminant en décembre 2026. |
| `PF-GOU-0168` | `percentile` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-chub.mjs` | (sorted, p) |
| `PF-GOU-0169` | `percentile` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-haute-volumetrie.mjs` | (sorted, p) |
| `PF-GOU-0170` | `stats` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/bench-moteur-2iam-l01.mjs` | (samplesMs, wallMs) |

### 3.4 Gestion du Cycle de Vie des Applications & Empaquetage Moteurs (59)

> **Détachement Financement J2 & Moteurs Autonomes V2.0** : le Moteur Financement (`F_`, `@rjs/moteur-financement`, Option 3A `:3440`) est totalement détaché de la Jambe 2 (`npm run base:detacher-financement-jambe2`, `externalViewDeps = 0`, zéro préfixe `j2::`) et déployable en Pivot Autonome hors-jambe aux côtés du Moteur Autonome 2IAM (`2m_moteur/`, Option B `:3430`).

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-GOU-0171` | `$` | Classe exportée | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | Passage unique vers le bus CHUB pour l'application ${libelle}. |
| `PF-GOU-0172` | `champs` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | { |
| `PF-GOU-0173` | `etats` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | Object.freeze([ |
| `PF-GOU-0174` | `root` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/inscriptions.mjs` | resolve(import.meta.dirname, '..'); |
| `PF-GOU-0175` | `saisies` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | { |
| `PF-GOU-0176` | `transitions` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | Object.freeze([ |
| `PF-GOU-0177` | `VERSIONS_MOTEURS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | Versions des deux moteurs autonomes, exposées pour l'inventaire SBOM sans multiplier les appelants directs. |
| `PF-GOU-0178` | `inscriptionOf` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/inscriptions.mjs` | (cle) — L'inscription d'une application par sa clé, ou un arrêt lisible qui liste les applications connues. |
| `PF-GOU-0179` | `inscriptions` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/inscriptions.mjs` | () — Les inscriptions, avec leur dossier : [{ cle, section, pages, actions, essais, dossier }]. |
| `PF-GOU-0180` | `purgerDonneesApplication` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | ({…) — Temps 2 explicite de désinstallation : purge les tables PostgreSQL d'une application avec 'DROP TABLE "<schema>"."<table>" RESTRICT'… |
| `PF-GOU-0181` | `decouvrirTablesPrefixe` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | ({ pgUrl, schema, prefix }) |
| `PF-GOU-0182` | `chargerFicheApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (id, { racine = ROOT } = {}) — Lit la fiche 'shared/applications/<id>.json' dans 'racine' et la valide par 'normaliserFiche'. |
| `PF-GOU-0183` | `collecterFichiersApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (fiche, { racine = ROOT } = {}) — Résout de manière déterministe l'ensemble des fichiers appartenant exclusivement à une application N3. Re… |
| `PF-GOU-0184` | `construireFichiersApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | (meta) — Construit la map '{ cheminRelatif: contenu }' de tous les fichiers d'une nouvelle application N3. |
| `PF-GOU-0185` | `creerApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | (brutOptions, { fichesExistantes = FICHES } = {}) — Exécute la génération complète (ou en simulation '--dry-run') dans 'cible'. |
| `PF-GOU-0186` | `desinstallerApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | ({…) — Désinstalle proprement une application N3 en 2 temps (Temps 1 : fichiers uniquement, données conservées) : - sans 'confirmer: true' … |
| `PF-GOU-0187` | `detecterCadresPartages` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (fichiersRelatifs, { racine = ROOT } = {}) — Détecte les cadres partagés (ex. Cadre 1 'suite-cadre') consommés par les fichiers front de l'… |
| `PF-GOU-0188` | `empaqueterApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | ({…) — Empaquète une application N3 dans 'dest' (dossier autonome + manifeste SHA-256 + tarball optionnel). |
| `PF-GOU-0189` | `empaqueterMoteurFinancement` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | (dest) — Construit le paquet autonome '@rjs/moteur-financement' dans 'dest'. |
| `PF-GOU-0190` | `empaqueterMoteurSite` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | (dest) — Construit le paquet autonome '@rjs/moteur-site' dans 'dest'. |
| `PF-GOU-0191` | `empaqueterTousLesMoteurs` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | ({ sortie, tarballs = false } = {}) — Empaquète les deux moteurs, vérifie leur isolation hermétique, et produit optionnellement les tarball… |
| `PF-GOU-0192` | `inscriptionFiles` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/inscriptions.mjs` | () — Fichiers d'inscription présents dans le dépôt, relatifs à web/src/app. |
| `PF-GOU-0193` | `installerApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | ({…) — Installe un paquet N3 vérifié (dossier ou '.tgz'/'.tar.gz') dans un dépôt cible 'cible' (ou simule en '--dry-run'). |
| `PF-GOU-0194` | `parserArgsApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | (argv) — Parse les arguments CLI ('--cle valeur' ou '--drapeau'). |
| `PF-GOU-0195` | `resoudreOptionsApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | (brut, { fichesExistantes = FICHES } = {}) — Résout et valide l'ensemble des métadonnées d'une nouvelle application N3 contre les fiches ex… |
| `PF-GOU-0196` | `verifierIsolationPaquet` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | (dir, { nom, motifsInterdits = [] }) — Vérifie qu'aucun import relatif d'un paquet ne s'échappe hors du paquet et qu'aucune fuite M_ ↔ F_ n… |
| `PF-GOU-0197` | `verifierPaquetApplication` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (dossierOuArchive) — Contrôle l'intégrité cryptographique (SHA-256) et la structure d'un paquet N3 (dossier ou '.tgz'). |
| `PF-GOU-0198` | `avecDossierPaquet` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (paquet, fn) — Exécute 'fn(dossierPaquet)' sur un dossier de paquet ou une archive '.tgz'/'.tar.gz' extraite dans un répertoire temporaire … |
| `PF-GOU-0199` | `cheminDepuisPiece` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (piece) |
| `PF-GOU-0200` | `citerIdentSql` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (ident) |
| `PF-GOU-0201` | `deduireChubPrefix` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (fiche, { racine = ROOT } = {}) — Déduit statiquement le préfixe CHUB canonique ('CHUB.<DOMAINE>.') depuis le fichier 'fiche.demandes'. |
| `PF-GOU-0202` | `estArchiveTarGz` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (chemin) |
| `PF-GOU-0203` | `extraireServicesN2` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (fiche, fichiersRelatifs, { racine = ROOT } = {}) — Lit statiquement les services N2 déclarés ('servicesAppeles: [...]') dans les sources d… |
| `PF-GOU-0204` | `filtrerCopie` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | (src) |
| `PF-GOU-0205` | `filtrerCopieSite` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | (src) |
| `PF-GOU-0206` | `lireFichesCible` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (cible, { exclureId = null } = {}) |
| `PF-GOU-0207` | `lireVersionPg` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | () |
| `PF-GOU-0208` | `listerFichiers` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-moteurs.mjs` | (dir, acc = []) |
| `PF-GOU-0209` | `listerFichiersDansDossier` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (dossierAbsolu, baseAbsolue, acc = []) |
| `PF-GOU-0210` | `listerFichiersRecursif` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (dossierAbsolu, racine, acc) |
| `PF-GOU-0211` | `nettoyerDossiersVides` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (depuisAbsolu, limiteAbsolue, supprimes) |
| `PF-GOU-0212` | `parserArgs` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (argv) |
| `PF-GOU-0213` | `parserArgs` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (argv) |
| `PF-GOU-0214` | `plageSemver` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (version, defaut = '1.3.0') |
| `PF-GOU-0215` | `prefixeParDefaut` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | (id, pris) — Déduit un préfixe 2 lettres sûr à partir de l'identifiant si '--prefix' n'est pas fourni. |
| `PF-GOU-0216` | `sha256Fichier` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (cheminAbsolu) |
| `PF-GOU-0217` | `sha256Fichier` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (cheminAbsolu) |
| `PF-GOU-0218` | `validerIdentSql` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (valeur, quoi) |
| `PF-GOU-0219` | `verifierCheminSure` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (cheminRelatif) |
| `PF-GOU-0220` | `verifierDossierPaquet` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (absPaquet) |
| `PF-GOU-0221` | `versPosix` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/empaqueter-application.mjs` | (chemin) |
| `PF-GOU-0222` | `versPosix` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/installer-application.mjs` | (chemin) |
| `PF-GOU-0223` | `$.charger` | Méthode de classe | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | () |
| `PF-GOU-0224` | `$.creer` | Méthode de classe | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | (entree: { titre: string; note: string ¦ null }) |
| `PF-GOU-0225` | `$.lister` | Méthode de classe | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | () |
| `PF-GOU-0226` | `$.ngOnInit` | Méthode de classe | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | () |
| `PF-GOU-0227` | `module:${id}` | Module Forecast | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | N3 · role=specifique · Élément ${libelle} |
| `PF-GOU-0228` | `GET /api/${id}/elements` | Route HTTP | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | Exposée par le module / serveur |
| `PF-GOU-0229` | `POST /api/${id}/elements` | Route HTTP | Transverse Plateforme (Outillage) | `scripts/creer-application.mjs` | Exposée par le module / serveur |

### 3.5 Générateurs Documentaires, Textes RJSF TM, SBOM & Artefacts (76)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-GOU-0230` | `MANUELS_OFFICIELS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | [ |
| `PF-GOU-0231` | `MOTS_A_PLUSIEURS_SENS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/rjsf-termes.mjs` | Mots qui ont aussi un sens courant hors du socle : chaque emploi est à relire. |
| `PF-GOU-0232` | `PAGE` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | join(DOSSIER, 'CHIFFRES-DE-LA-BIBLE.md'); |
| `PF-GOU-0233` | `REGLES` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | Les façons d'écrire chaque chiffre. Une règle sans emploi est une erreur : le contrôle ne doit pas se vider. |
| `PF-GOU-0234` | `VERBES_CATALOGUE_PLAFOND` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/vocabulaire.mjs` | Plafond cliquet sur les verbes écartés historiques présents dans les catalogues JSON : verrouillé à 0. |
| `PF-GOU-0235` | `construireManifeste` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | ({ racineDocs = DOC_ROOT } = {}) — Construit l'objet manifeste à partir de l'état courant des sources, plans et PDF sur disque. |
| `PF-GOU-0236` | `controlerLaBible` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | () — Tous les écarts entre la Bible et le code, et les documents corrigés. |
| `PF-GOU-0237` | `reconstruireDocsOfficielles` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | () — Reconstruit les 4 PDF officiels via construire.mjs (0 défaut exigé) et enregistre le manifeste. |
| `PF-GOU-0238` | `releverLeCode` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | () — Calcule tous les chiffres et les inventaires, depuis le code et une base neuve. |
| `PF-GOU-0239` | `releveVocabulaire` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/vocabulaire.mjs` | ({ mots = MOTS_ORIGINE, verbes = VERBES_ORIGINE } = {}) |
| `PF-GOU-0240` | `verifierDocsOfficielles` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | ({ racineDocs = DOC_ROOT } = {}) — Vérifie la synchronisation complète sources ↔ manifeste ↔ plan.json ↔ PDF. |
| `PF-GOU-0241` | `compterLaBase` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | () — Compte ce que contient une base neuve, installée par base-de-donnees/. |
| `PF-GOU-0242` | `lireFiche` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | (cle, { racineSources = SOURCES_ROOT } = {}) |
| `PF-GOU-0243` | `calculerEmpreinteFichier` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | (chemin) — Calcule l'empreinte SHA-256 d'un fichier binaire (PDF). |
| `PF-GOU-0244` | `calculerEmpreinteSources` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | (cle, { racineSources = SOURCES_ROOT } = {}) — Calcule l'empreinte SHA-256 déterministe des sources d'un manuel (chapitres + document.mjs +… |
| `PF-GOU-0245` | `champsEcrits` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/exactitude-bible.mjs` | (corps, chemin = '') — Les champs écrits '{ a, b?: string, c: { d } }', avec leur chemin ('c.d'). Une remarque entre parenthèses est ignoré… |
| `PF-GOU-0246` | `comparerLesChiffres` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (documents, faits, regles = REGLES) — Compare chaque chiffre du texte à sa valeur ; rend les écarts, et le texte corrigé. |
| `PF-GOU-0247` | `comparerLesInventaires` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (documents, { coeur, inventaires }) — Compare les tableaux du Tome 0 et du Tome 10 aux listes du code. |
| `PF-GOU-0248` | `documentsDeLaBible` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | () — Les documents contrôlés : les tomes et les deux manuels du moteur. |
| `PF-GOU-0249` | `ecrireLaPage` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (faits) — ---------- page générée ---------- |
| `PF-GOU-0250` | `formesDuDictionnaire` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/rjsf-termes.mjs` | (mots) — Dictionnaire de travail : clé → { mot, genre, pluriel? } et la table des formes écrites → [clé, pluriel ?]. |
| `PF-GOU-0251` | `genererSbom` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/generer-sbom.mjs` | ({ horodatage = new Date() — Construit un document SBOM conforme CycloneDX 1.5 en mémoire. |
| `PF-GOU-0252` | `motsConnus` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/exactitude-bible.mjs` | (nomsDeLaBase = []) — Tous les mots du code, plus les noms d'une base neuve. |
| `PF-GOU-0253` | `remplacerTermes` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/rjsf-termes.mjs` | (texte, { formes, motif }) — Remplace les mots du dictionnaire hors des trous existants. Rend le texte, les clés employées et les articles … |
| `PF-GOU-0254` | `renommer` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/rjsf-renommer-cle.mjs` | ({ dictionnaire, catalogue, ambiguites }, renommages) — Applique des renommages (ancienne → nouvelle) au dictionnaire, au catalogue et aux … |
| `PF-GOU-0255` | `termesInconnus` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/rjsf-termes.mjs` | (texte, cles) — Les trous de terme d'un texte qui ne nomment pas une clé générique du dictionnaire. |
| `PF-GOU-0256` | `verifierLesDemandesCitees` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (documents, demandes) — Les demandes citées doivent être au catalogue ('CHUB.X.*' : au moins une). Le reste du nom peut suivre entre accola… |
| `PF-GOU-0257` | `verifierLesFichiersCites` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (documents, existe = (chemin) — Les fichiers du dépôt cités entre accents graves doivent exister, sauf ceux que la phrase dit supprimés. |
| `PF-GOU-0258` | `verifierLesNomsCites` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/exactitude-bible.mjs` | (documents, connu) — Les objets de la base ('PROC_MB_…', 'M_versions') et les noms composés ('expectedRevision') cités doivent exister. |
| `PF-GOU-0259` | `verifierLesSorties` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/exactitude-bible.mjs` | (documents, contrat, connu) — Compare les champs reçus écrits dans chaque fiche au contrat relevé. |
| `PF-GOU-0260` | `verifierSbom` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/generer-sbom.mjs` | (bom) — Valide la structure CycloneDX 1.5 et la présence des composants attendus. |
| `PF-GOU-0261` | `buildSheetXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | ({ rows, widths, freezeRow = 0, autoFilter = null, merges = [] }) |
| `PF-GOU-0262` | `buildSheetXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-bpm.mjs` | ({ rows, widths, freezeRow = 3, autoFilter = null, merges = [] }) |
| `PF-GOU-0263` | `buildSheetXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | ({ rows, widths, freezeRow = 0, autoFilter = null, merges = [] }) |
| `PF-GOU-0264` | `buildSheetXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-interface-v1-forge.mjs` | ({ rows, widths, freezeRow = 0, autoFilter = null, merges = [] }) |
| `PF-GOU-0265` | `buildStylesXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | () |
| `PF-GOU-0266` | `buildStylesXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | () |
| `PF-GOU-0267` | `buildStylesXml` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-interface-v1-forge.mjs` | () |
| `PF-GOU-0268` | `buildWorkbook` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (sheets) |
| `PF-GOU-0269` | `buildWorkbook` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | (sheets) |
| `PF-GOU-0270` | `buildWorkbook` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-interface-v1-forge.mjs` | (sheets) |
| `PF-GOU-0271` | `buildZip` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (entries) |
| `PF-GOU-0272` | `buildZip` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-bpm.mjs` | (entries) |
| `PF-GOU-0273` | `buildZip` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | (entries) |
| `PF-GOU-0274` | `buildZip` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-interface-v1-forge.mjs` | (entries) |
| `PF-GOU-0275` | `chargerPivotsBpmDepuisMd` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-artefacts-2iam-bpm.mjs` | () — ────────────────────────── 1. Lecture des Clés Pivots exactes PF-J1A-* depuis 02_Applications_N3_Jambe_1_Demo.md ─────────────────────… |
| `PF-GOU-0276` | `classerChemin` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (rel) |
| `PF-GOU-0277` | `colLetter` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (idx) |
| `PF-GOU-0278` | `colLetter` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-bpm.mjs` | (idx) |
| `PF-GOU-0279` | `colLetter` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | (idx) |
| `PF-GOU-0280` | `colLetter` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-interface-v1-forge.mjs` | (idx) |
| `PF-GOU-0281` | `comparerListes` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (nom, attendus, ecrits) — ---------- inventaires ---------- |
| `PF-GOU-0282` | `compterPagesPdf` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (chemin) |
| `PF-GOU-0283` | `convertirIntegrite` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-sbom.mjs` | (integrity) |
| `PF-GOU-0284` | `crc32` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (buf) |
| `PF-GOU-0285` | `crc32` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-bpm.mjs` | (buf) |
| `PF-GOU-0286` | `crc32` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | (buf) |
| `PF-GOU-0287` | `crc32` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-interface-v1-forge.mjs` | (buf) |
| `PF-GOU-0288` | `finDuGroupe` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/exactitude-bible.mjs` | (texte, debut) — Position du signe qui ferme le groupe ouvert en 'debut' (−1 s'il n'est jamais fermé). |
| `PF-GOU-0289` | `formatDateFr` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (date) — ────────────────────────── Scan live des documents officiels ────────────────────────── |
| `PF-GOU-0290` | `identifiantsMExt` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | () |
| `PF-GOU-0291` | `lireDependancesLock` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-sbom.mjs` | (cheminLock, espace) |
| `PF-GOU-0292` | `listerFichiersTri` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/verifier-docs-officielles.mjs` | (dossier, { ignorer = new Set() |
| `PF-GOU-0293` | `nomDepuisCleLock` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-sbom.mjs` | (cle) |
| `PF-GOU-0294` | `principal` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/rjsf-termes.mjs` | () |
| `PF-GOU-0295` | `purlNpm` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-sbom.mjs` | (nom, version) |
| `PF-GOU-0296` | `resoudrePivotFichier` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-artefacts-2iam-bpm.mjs` | (fichier, chubDemande = null) |
| `PF-GOU-0297` | `sansCommentaires` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/vocabulaire.mjs` | (text) — Lignes de code sans les commentaires (// …, /* … *\/, <!-- … -->). |
| `PF-GOU-0298` | `scannerPdfs` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (dir, acc = []) |
| `PF-GOU-0299` | `section` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/chiffres-bible.mjs` | (texte, titre) — La partie d'un texte comprise entre un titre et le titre suivant de même niveau ou d'un niveau supérieur. |
| `PF-GOU-0300` | `sha12` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-cartographie-docs-officielles-xlsx.mjs` | (chemin) |
| `PF-GOU-0301` | `trou` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/rjsf-termes.mjs` | (article, ecrit, formes) — Le trou qui remplace un mot trouvé, avec son article quand il lui correspond. La casse du texte est gardée : {Te… |
| `PF-GOU-0302` | `trouverLigne` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-sources-2iam-fc-02.mjs` | (fichierRel, item) |
| `PF-GOU-0303` | `trouverLigneDansCode` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-xlsx-2iam-ids.mjs` | (fichierRel, item) — Repère le numéro de ligne exact dans le fichier source réel où figure la séquence Anneau 1, l'attribut ou l'ID 2IAM. |
| `PF-GOU-0304` | `trouverLigneDansFichier` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/generer-artefacts-2iam-bpm.mjs` | (fichierRel, seqCode, attribut) |
| `PF-GOU-0305` | `textes-site.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/textes-site.mjs` | Les fichiers tirés du catalogue des textes et du code du site (api/src/moteur/m_services/m_texte/m_catalogue_du_site.mjs) : le catalogue em… |

### 3.6 Contrôles Contrat, Tests, Budgets, Styles & Vérifications Générales (53)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-GOU-0306` | `CONTRATS_CHUB_BPM` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/donnees-contrats-chub-bpm.mjs` | Contrats d'entrée CHUB exacts (requeteModele, schemaEntree, reglesMetier, erreurs) pour les capacités BPM ('mon-projet-de-vie'). Perme… |
| `PF-GOU-0307` | `ETAPES_E2E` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/e2e-lots.mjs` | Répartition déterministe des parcours E2E Chromium en lots équilibrés ('--lot k/n'). Permet à la CI d'exécuter les lots en parallèle s… |
| `PF-GOU-0308` | `EXTRACTS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | [ |
| `PF-GOU-0309` | `FLOORS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/api-coverage-threshold.mjs` | Object.freeze({ lines: 90, branches: 84, functions: 88 }); |
| `PF-GOU-0310` | `LOTS_E2E_2` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/e2e-lots.mjs` | Lots par défaut pour 'total = 2' (équilibrés en durée réelle — 'projets' couvrant 7 mois représente à lui seul ~50 % du temps total — … |
| `PF-GOU-0311` | `root` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | resolve(import.meta.dirname, '..'); |
| `PF-GOU-0312` | `SNAPSHOTS` | Constante / Contrat exporté | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | { |
| `PF-GOU-0313` | `apiRoutes` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | () — Routes de l'API : celles des modules (Moteur 1 + moteurs secondaires), puis celles de la couche HTTP (santé, flux, connexion). |
| `PF-GOU-0314` | `executerCampagneCaptureIso` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/capturer-iso-2iam.mjs` | ({…) — Exécute une campagne ponctuelle de capture & vérification ISO contre un transport amont CHUB (ou HTTP) et stocke les résultats dans … |
| `PF-GOU-0315` | `generateSocleManifest` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/socle-manifest.mjs` | (outPath = DEFAULT_MANIFEST_PATH) |
| `PF-GOU-0316` | `lancerEssais` | Fonction async exportée | Transverse Plateforme (Outillage) | `scripts/essais-api.mjs` | ({ couverture = false, fichiers = [], shard = process.env.SOCLE_TEST_SHARD, lcovPath = null } = {}) |
| `PF-GOU-0317` | `composer` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/construire-doc-officielle.mjs` | (dossier, pages) |
| `PF-GOU-0318` | `waitFor` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/e2e-ci.mjs` | (url, ms = 20000) |
| `PF-GOU-0319` | `waitFor` | Fonction async interne | Transverse Plateforme (Outillage) | `scripts/seeds-check.mjs` | (url, ms = 15000) |
| `PF-GOU-0320` | `classify` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/mode-pr.mjs` | (path) — Rangement d'un chemin du dépôt : { mode: 'socle' ¦ 'application' ¦ null, app?: clé de l'application }. |
| `PF-GOU-0321` | `configurationEssais` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/essais-api.mjs` | (source = process.env) |
| `PF-GOU-0322` | `differences` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | (name, current, saved) — Écarts entre le code et la photo : liste lisible (vide si conforme). |
| `PF-GOU-0323` | `differencesDesChamps` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | (champs, saved) — Écarts entre les champs relevés et leur photo, demande par demande. |
| `PF-GOU-0324` | `documentationDesChamps` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | (champs) — La description lisible des demandes : ce qui s'envoie, ce qui se reçoit au premier niveau, domaine par domaine. |
| `PF-GOU-0325` | `estDocOfficielleSeulement` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/mode-pr.mjs` | (files) — Vrai uniquement si tous les fichiers modifiés relèvent de la documentation statique hors Bible/contrats. |
| `PF-GOU-0326` | `etapesDuLotE2e` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/e2e-lots.mjs` | (index, total) — Retourne les étapes E2E affectées au lot 'index/total', sans oubli ni chevauchement. |
| `PF-GOU-0327` | `extract` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | ({ template, out, sheets, posees = [], ancetres }) |
| `PF-GOU-0328` | `fusionnerLcov` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/api-coverage-threshold.mjs` | (textes) — Fusionne un ou plusieurs rapports LCOV (Node '--test-reporter=lcov') en couverture globale exacte. |
| `PF-GOU-0329` | `lireLotE2e` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/e2e-lots.mjs` | (spec) — Analyse une spécification 'k/n' (ex. '1/2'). Retourne 'null' si absente. |
| `PF-GOU-0330` | `lireShard` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/essais-api.mjs` | (spec) — Découpe une spec 'k/n' (ex. '2/3') en '{ index, total }'. |
| `PF-GOU-0331` | `listerFichiersEssais` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/essais-api.mjs` | (repertoire = 'api/test') — Liste triée et déterministe des fichiers de tests API ('api/test/*.test.mjs'). |
| `PF-GOU-0332` | `litteraux` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/messages-en-dur.mjs` | (src) — Les littéraux de chaîne d'un source TypeScript (hors commentaires), avec leur ligne. |
| `PF-GOU-0333` | `messagesEnDur` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/messages-en-dur.mjs` | (dir) — Les messages en dur des fichiers .ts d'un dossier (hors tests, imports et erreurs de programmation). |
| `PF-GOU-0334` | `partitionnerFichiers` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/essais-api.mjs` | (fichiers, index, total) — Répartition entrelacée (round-robin) : équilibre les suites lentes entre lots sans chevauchement ni oubli. |
| `PF-GOU-0335` | `phraseHumaine` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/messages-en-dur.mjs` | (litteral) — Une chaîne lisible par une personne (des mots séparés), pas une clé, un sélecteur ni du balisage. |
| `PF-GOU-0336` | `siteInterface` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/contrat-socle.mjs` | () — Forme de l'interface côté site : { fichier: { export: description } }. Exige les dépendances du site (typescript). |
| `PF-GOU-0337` | `verdict` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/mode-pr.mjs` | (files, { transition = false } = {}) — Verdict sur une liste de fichiers modifiés. |
| `PF-GOU-0338` | `vuDuMorceau` | Fonction exportée | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (selecteur, known, ancetres) — Le même sélecteur vu d'un composant entouré des 'ancetres', ou 'null' s'il ne peut rien y viser. ':host .cal… |
| `PF-GOU-0339` | `canMatch` | Fonction fléchée exportée | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (selector, known) => { |
| `PF-GOU-0340` | `alternatives` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (element, known, ancetres) — ':is(.hôte .jour, .repère)' : une branche qui commence dans l'hôte est ajoutée sans cette partie. La liste d'o… |
| `PF-GOU-0341` | `autresPlans` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/construire-doc-officielle.mjs` | () |
| `PF-GOU-0342` | `couper` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (texte, separateur) — Coupe 'texte' aux séparateurs situés hors de toute parenthèse et de tout crochet. |
| `PF-GOU-0343` | `debutDansLeComposant` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (morceaux, known) — Rang du premier élément du sélecteur que le composant peut porter, tous les suivants compris. |
| `PF-GOU-0344` | `forcedOf` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/styles-audit.mjs` | (file, text) — '!important' admis, et seulement ceux-là : les préférences de l'utilisateur qui doivent primer sur tout habillage (mouvement… |
| `PF-GOU-0345` | `pagesDesAncres` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/construire-doc-officielle.mjs` | (pdf) |
| `PF-GOU-0346` | `prune` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (container, known, ancetres) |
| `PF-GOU-0347` | `run` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/seeds-check.mjs` | (label, args, env = {}) |
| `PF-GOU-0348` | `stripFunctional` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/styles-extract.mjs` | (selector) — Retire le contenu des pseudo-classes fonctionnelles (classes facultatives pour la correspondance). |
| `PF-GOU-0349` | `verifierPlanchers` | Fonction interne | Transverse Plateforme (Outillage) | `scripts/api-coverage-threshold.mjs` | (actual) |
| `PF-GOU-0350` | `api-check.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/api-check.mjs` | Contrôle statique du code de l'API et des moteurs (JavaScript sans compilation) : aucun nom inconnu, aucune importation ni variable locale … |
| `PF-GOU-0351` | `build-budgets.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/build-budgets.mjs` | Contrôle automatisé des budgets de bundle et de l'isolation paresseuse des interfaces (Lot 3A). Garantit : |
| `PF-GOU-0352` | `coverage-threshold.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/coverage-threshold.mjs` | Seuil de couverture du site : la CI échoue si la couverture des lignes du code du site (src/app, hors tests) baisse sous le plancher. Le pl… |
| `PF-GOU-0353` | `deploy-check.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/deploy-check.mjs` | Contrôle avant mise en ligne (docs/DEPLOIEMENT.md) : rien n'est publié ni modifié. node scripts/deploy-check.mjs réglages de l'API lus dans… |
| `PF-GOU-0354` | `e2e-app.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/e2e-app.mjs` | Parcours d'une application autonome seulement, dans Chromium, sur le site construit (base et API temporaires, jeux d'essai), comme sur GitH… |
| `PF-GOU-0355` | `peupler-2iam-bpm-live.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/peupler-2iam-bpm-live.mjs` | Déploiement idempotent du projet **'forecast-bpm'** (Mon projet de vie — Jambe 1) dans le schéma SSOT unique '"2IAM"' (coexistant avec 'for… |
| `PF-GOU-0356` | `peupler-2iam-forge-live.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/peupler-2iam-forge-live.mjs` | Script idempotent de déploiement & peuplement live du Moteur 2IAM v2.0 (Source Unique '"2IAM"') sur 'rjs_forecast'. 1. Retire toute ancienn… |
| `PF-GOU-0357` | `test-api.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/test-api.mjs` | — |
| `PF-GOU-0358` | `test-app.mjs` | Script / Enregistrement autonome | Transverse Plateforme (Outillage) | `scripts/test-app.mjs` | Tests d'une application autonome seulement : ses tests et ceux de ses fonctionnalités par section, la vérification de son inscription dans … |
