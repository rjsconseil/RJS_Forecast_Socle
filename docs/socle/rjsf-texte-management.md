# RJSF Texte Management (RJS Forecast Texte Management)

*Méta-fonctionnalité transverse du grand noyau — « la capacité du socle à écrire ses écrans ».*

RJSF Texte Management ne sert aucun besoin métier. Il sert le socle lui-même, ses cinq sections et la section Réglages
qui l'héberge : il construit les phrases que le site affiche à partir des **données de réglage** (textes de l'interface,
dictionnaire du socle, réglages du moteur), selon la situation où se trouve l'utilisateur.

Il vit dans la section **Réglages**, mais dans la catégorie **Fonctionnalités transverses**, à part des pages de
pilotage (Calculs de base, Formats et listes, Paramètres du site, Vocabulaire, Historique, Droits) :

| Où | Quoi |
|---|---|
| `m_moteur/api/m_services/m_text/` | serveur : `m_index.mjs` (porte d'entrée), `m_catalog.mjs` (textes en vigueur), `m_situations.mjs` (inventaire et moteur des situations), `m_contents.mjs` (contenu standard et forks des interfaces), `m_sources.mjs`, `m_bundles.mjs`, `m_legacy_keys.mjs` ; moteur pur partagé avec le site dans `m_moteur/shared/m_text.mjs` |
| `api/src/produit/textes/contenus/standard/` & `shared/rjsf-texte/dictionnaire-du-socle.json` | le **contenu standard** commun à toutes les interfaces (`mon-projet-de-vie` étant l'interface standard, BPM-Astra ayant été supprimée) : `textes-du-site.json` (catalogue), `ambiguites.json`, et le dictionnaire d'origine `shared/rjsf-texte/dictionnaire-du-socle.json` (29 termes `TS_*`) |
| `api/src/produit/textes/contenus/<interface>/` | le **fork** de chacune des 6 interfaces (`mon-projet-de-vie/`, `famille/`, `financement/`, `programme/`, `exploitation/`, `forge/`) : `textes-du-site.json` (textes propres et textes standard réécrits), `dictionnaire-du-socle.json` (termes `TS_` réécrits) |
| `web/src/app/core/rjsf-texte/` | `textes-initiaux.site.json` : les textes que le cadre du site nomme, embarqués à l’ouverture. L’API fournit ensuite les textes en vigueur de l’interface ouverte. `textes-du-site.site.json` (tout le catalogue) est chargé à la demande pour les sources et le secours. `npm run textes:site` régénère les deux fichiers. |
| `api/src/produit/textes/paquets-des-interfaces.json` | quels textes partent avec quelle interface, tiré du code du site par `npm run textes:site` ([voir plus bas](#ce-que-chaque-interface-charge)) |
| Réglages › RJSF TM | `/reglages/textes` : le chemin d'une phrase (clé → texte → trous → phrase écrite → pages), « Suivre une phrase », le moteur (trous, essai en direct, réglages) |
| Réglages › RJSF TM › Textes et zones | `/reglages/rjsf-zones` : les zones (familles du catalogue), leur nature (écrans, aides, météo, messages), leurs textes à trous et leurs pages |
| Réglages › RJSF TM › Dictionnaire et termes | `/reglages/rjsf-termes` : chaque terme, ses formes, ses phrases et ses pages |
| Réglages › RJSF TM › Contenus des interfaces | `/reglages/rjsf-interfaces` : pour chaque interface spécifique, tout le contenu standard (hérité ou réécrit) et ses textes propres, les mots du dictionnaire ; « Revenir au standard » ; paramètres `rjsf.interface.<id>.textes` et `rjsf.interface.<id>.mots` |
| Réglages › RJSF TM › Génération de texte | `/reglages/rjsf-generation` : le processus (situation → cas dans l'ordre → ton → phrase → affichage) et les situations inventoriées |
| Réglages › RJSF TM › Débug | `/reglages/rjsf-debug` : les emplois de termes à relire (`ambiguites.json`) |
| API (via CHUB) | `POST /api/chub/demande` avec `CHUB.REGLAGES.TEXTES.LIRE` (textes, termes, réglages en vigueur, `interfaces` : les forks en vigueur ; avec `interface`, ceux de cette interface, moins ceux des interfaces déjà reçues, `deja`), en-tête `x-interface` (l'interface ouverte : le serveur écrit ses phrases avec son fork), et `CHUB.REGLAGES.RJSF_TEXTE.LIRE` (page ; les anciennes routes directes `/api/reglages/*` sont fermées en `404 horsChub`) |

## Contenu standard et forks des interfaces

Le site a **une interface standard**, `mon-projet-de-vie` (`id = 2`, `role: 'standard'`, BPM-Astra ayant été supprimée), et **5 interfaces spécifiques** (`famille`, `financement`, `programme`, `exploitation`, `forge`).
Le **moteur est unique** (`m_moteur/shared/m_text.mjs`, le même au serveur et au site) ; le **contenu** est rangé par interface dans `api/src/produit/textes/contenus/` :

- `api/src/produit/textes/contenus/standard/` porte le contenu commun de référence du site (complété par le dictionnaire `shared/rjsf-texte/dictionnaire-du-socle.json`).
- `api/src/produit/textes/contenus/<interface>/` est le **fork** d'une interface (6 dossiers d'interfaces enregistrés). Comme un fork Git, il part de **tout** le contenu standard et ne garde que ce qui diffère : ses textes propres (clés absentes du standard, ex. `libelle.mpv.*`) et les textes et mots du dictionnaire qu'il réécrit (même clé). Un fork ne recopie jamais le standard (test `api/test/contenus-des-interfaces.test.mjs`).
- Ce que le fork ne réécrit pas **suit le standard en vigueur** : corriger un texte ou un terme `TS_` du standard change
  aussi l'interface. Ce qu'il réécrit ne bouge plus quand le standard change.
- Le moteur compose avec le contenu de l'**interface ouverte** : le fork d'abord, puis le standard. Côté site, l'interface
  est celle de la zone de l'adresse (`plan/interface-du-contenu.ts`, choisie avant chaque page) ; chaque appel à l'API
  porte l'en-tête `x-interface`, et le serveur écrit ses phrases (météo, messages) avec le même fork. Un texte propre à
  une interface s'écrit toujours avec le fork qui le possède.
- Créer une interface spécifique = créer son dossier `contenus/<id>/` (l'id de son application) avec ses deux fichiers.
  Ses différences se règlent ensuite dans Réglages › RJSF TM › Contenus des interfaces, sans PR.

## Ce que chaque interface charge

Le site est un seul programme, mais une interface ne reçoit que les textes qu'elle peut afficher.

| Moment | Ce que le serveur envoie |
|---|---|
| Ouverture du site | les textes communs et ceux de l'interface de l'adresse (`CHUB.REGLAGES.BOOTSTRAP.LIRE`, champ `interface`) ; sur une page commune, ceux de l'interface active |
| Entrée dans une autre interface | ce qui manque encore (`CHUB.REGLAGES.TEXTES.LIRE`, champs `interface` et `deja`), avant l'affichage de la page |
| Page de Réglages qui montre les textes de toutes les interfaces | tout le contenu, une fois (`CHUB.REGLAGES.TEXTES.LIRE` sans champ) |

Personne ne range les textes à la main : `npm run textes:site` lit le code du site. Un texte nommé par le cadre du site ou par
une page commune est commun. Un texte nommé seulement par les pages qu'une interface ouvre part avec elle, ou avec chacune des
interfaces qui le nomment. Dans le doute, il reste commun.

- Un texte employé par une nouvelle page : relancer `npm run textes:site` (`api/test/catalogue-du-site.test.mjs` le rappelle).
- Une clé s'écrit toujours en entier, jamais composée : la lecture du code ne la verrait pas
  (`api/test/textes-par-interface.test.mjs` le refuse).
- Une page de Réglages qui montre les textes d'autres interfaces s'ajoute à `PAGES_DE_TOUS_LES_TEXTES`
  (`web/src/app/reglages/reglages.routes.ts`).
- La limite de poids à l'ouverture est vérifiée pour chaque interface par `npm run chub:bench -- --verifier`
  ([relevés](../archives/releves/socle-textes-par-interface-2026-12-24.md)).

## Règles pour qui code (humain ou IA)

1. **Aucun texte visible dans un gabarit.** Toute phrase se déclare une fois dans `textes-du-site.json` (clé
   `libelle.<zone>.<page>.<slug>`, ou `libelle.commun.<slug>` si elle sert dans 3 fichiers ou plus) et s'affiche par le
   pipe `texte`. Côté serveur : `phrase(cle, valeurs)` (ou `texteDuSite`). Contrôle : `npm run controle:textes` (plafond 0).
   Après un changement dans le catalogue, ou un texte employé dans une nouvelle page : `npm run textes:site`.
2. **Une phrase entière, avec des trous — jamais des morceaux autour d'une valeur.**
   Non : `{{ n }} {{ 'libelle.x.taches' | texte }}` (texte « tâche(s) »).
   Oui : `{{ 'libelle.x.taches' | texte: { nombre: n } }}` (texte « {nombre} {accord:nombre|tâche|tâches} »).
   Contrôle : `npm run controle:textes -- --coupures` liste les phrases coupées ; leur nombre ne peut que baisser
   (`phrasesCoupees` dans `scripts/controle-textes-plafond.json`).
3. **Le texte se gère selon sa source : terme standard ou langue courante.** Chaque terme standard (un mot qui a un
   sens propre à RJS_Forecast : Poste, Cycle, Enveloppe…) a une **clé générique** figée, préfixée `TS_` et tirée au départ
   du mot (`TS_Cycle` vaut « Cycle »). Dans un texte JSON, un mot standard voulu comme tel s'écrit par sa clé
   (`{terme:TS_Cycle}`) et s'affiche avec sa **valeur**, réglée dans Réglages › Vocabulaire (`TS_Cycle` → « Révolution »
   change partout). Un mot écrit **en clair** est de la **langue courante** : le moteur ne le touche jamais, même s'il
   s'écrit comme un terme standard. **Qui écrit le texte choisit** (Roosevelt, ou Claude qui code) :
   - le mot a le sens que RJS_Forecast lui donne (« le poste Courses », « clôturer le cycle ») → `{terme:TS_…}` ;
   - le mot a son sens courant (« à part », « poste de travail », « le résultat de la recherche », « une période de
     trois jours ») → en clair ;
   - en cas de doute, le terme standard : la valeur réglée reste juste, et l'emploi se relit dans Débug.
   `npm run rjsf:termes` liste les textes qui écrivent un mot du dictionnaire en clair ; `-- --convertir=<clé>` en met en
   trous ceux qu'on désigne (article compris) et note les emplois à relire dans `ambiguites.json` (page › Débug). En CI,
   `-- --verifier` refuse seulement un trou qui ne nomme pas une clé générique. Le dictionnaire est **transverse** ; les
   dictionnaires par section viendront une fois celui-ci stabilisé et testé.
   **Version majeure** : la clé elle-même peut changer (`npm run rjsf:renommer-cle -- TS_Cycle TS_Revolution`) ; le script
   réécrit le dictionnaire et le catalogue et note l'ancienne clé dans `clesRenommees` : les réglages déjà enregistrés
   (mots, textes réglés, points de restauration) la suivent à la lecture.
4. **Les phrases qui dépendent d'une situation** se déclarent comme une situation (cas ordonnés, le premier qui s'applique
   l'emporte) : `declarerSituation(cle, cas)` puis `situation(cle, contexte)`. La condition reste du code, la phrase se règle.

## Les trous d'une phrase

| Trou | Effet | Exemple |
|---|---|---|
| `{montant}` | une valeur donnée par le code (déjà mise en forme) | « {reste} restent à constituer. » |
| `{terme:TS_Poste}` | un terme standard du dictionnaire, par sa clé générique, au singulier, en minuscule | « poste » |
| `{Terme:TS_Poste}` | le même, avec une majuscule initiale (article compris) | « Poste », `{Terme:TS_Echeance\|le}` → « L’échéance » |
| `{terme:TS_Poste\|forme}` | formes : `singulier`, `pluriel`, `le`, `les`, `un`, `des`, `de`, `du`, `au` | `{terme:TS_Echeance\|le}` → « l'échéance » |
| `{terme:TS_Poste\|#nombre}` | le terme accordé à la valeur `nombre` | `{n} {terme:TS_Poste\|#n}` → « 3 postes » |
| `{accord:nombre\|sing\|plur}` | le singulier ou le pluriel selon un nombre | « 1 plafond dépassé », « 3 plafonds dépassés » |
| `{reste\|montant}` | une valeur BRUTE mise en forme selon Réglages › Formats et listes : `montant` (centimes), `montant-carte` (centimes, euro arrondi), `euros`, `pourcentage`, `nombre`, `date` (AAAA-MM-JJ), `heure` | `{ecart\|montant}` → « 1 234,56 € » |
| `{nom:champ.paidCents}` | le nom réglé d'un calcul (`bpm.revenus`, `budget.prevu`), d'un champ (`champ.<champ>`) ou d'une saisie (`saisie.<champ>`) dans Réglages › Calculs ; `{Nom:…}` avec une majuscule | « payé », renommé « déjà payé » |
| `{liste:recurrences.cadence\|cadence}` | le libellé réglé de la valeur `cadence` dans une liste système (Formats et listes) | `monthly` → « Mensuelle » |

- La casse se lit dans le trou : `{Terme:…}` majuscule initiale, `{terme:…}` minuscule (un sigle garde ses majuscules).
- Les articles suivent le genre du terme (`genre: 'm' | 'f'` dans le dictionnaire) et l'élision (« l'échéance », « d'enveloppe »).
- Le pluriel suit la règle générale (chaque mot jusqu'à la première préposition : « projets de vie ») ; une exception se
  règle par le champ `pluriel` du terme.
- Le zéro s'accorde au singulier (usage français) ; réglable : `rjsf.texte.accordZero` (singulier / pluriel).
- Les trous branchés sur les réglages gardent le moteur pur : le site (`core/rjsf-texte/textes.ts`) et le serveur
  (`catalogue.mjs`) lui passent leurs « outils » (`formater`, `nom`, `liste`), lus dans les réglages en vigueur. Une
  valeur qui n'est pas un nombre (« Inconnu », un témoin) s'écrit telle quelle ; un nom inconnu reste écrit (`{nom:…}`).
  Un texte réglé ne peut demander qu'un format, une liste et un nom connus. Pour un nouveau texte : passer la valeur
  brute et demander son format dans la phrase plutôt que de la mettre en forme dans le code.
- Une valeur non donnée reste écrite (`{montant}` : l'erreur se voit) ; une valeur vide ne s'écrit pas ; un accord sur
  un nombre illisible prend le pluriel.

## Sources du contenu : ce qui remplit une phrase

RJSF TM ne fabrique pas les valeurs : il s'appuie sur les autres réglages. Chaque morceau d'un texte du catalogue a une
**source**, tirée du dépôt à chaque lecture (`api/src/modules/administration/index.mjs`, demande CHUB `CHUB.ADMIN.REGLAGES.SOURCES.LIRE` via `POST /api/chub/demande`,
page Réglages › RJSF TM › Sources du contenu) :

| Source | D'où vient le morceau | Où il se règle |
|---|---|---|
| Texte statique | écrit une fois au catalogue | Textes des pages |
| Terme standard | `{terme:TS_…}`, une clé du dictionnaire | Vocabulaire |
| Valeur saisie | une entrée demandée à l'utilisateur | Calculs › Champs saisis |
| Lue en base | un champ enregistré, montré tel quel | Calculs › Champs calculés |
| Calculée | une formule du registre ou un calcul du serveur | Calculs › Formules |
| Comptée par l'écran | un calcul fait par l'écran (compte, somme locale) | Calculs › Contrôle des écrans |
| Liste | le libellé d'une liste système | Formats et listes |
| Format | montant, %, heures, date… appliqué à une valeur | Formats et listes |
| Accord | `{accord:…}` ou terme accordé à un nombre | Génération de texte |

Le classement lit l'appel du texte (`'clé' | texte: { … }` dans un gabarit, `texteDuSite('clé', { … })` côté serveur),
retire les formats qui enveloppent chaque valeur, puis cherche le champ dans les champs saisis et le dictionnaire des
champs. Un texte à valeurs qu'aucun appel n'atteint est compté (`valeursSansAppel`, attendu 0, vérifié par
`api/test/sources-du-contenu.test.mjs`). Textes des pages affiche les sources de chaque texte, avec un lien vers cette page.

## Garanties

- **Un seul moteur** : `m_moteur/shared/m_text.mjs` est pur ; le site l'importe tel quel. Le serveur et le site écrivent la même phrase.
- **Un texte réglé** ne peut employer que les valeurs de son texte d'origine, des termes qui existent et des formes connues.
- **Un terme employé** par une phrase d'origine peut être renommé, pas retiré.
- **Clés génériques figées** : un terme garde sa clé (`TS_Poste`) quand on change sa valeur ; un réglage antérieur sans clé la retrouve par son nom, un réglage à l'ancienne clé (`poste`) la suit par `clesRenommees`.
- Tests : `api/test/rjsf-texte.test.mjs` (moteur, dictionnaire, accords, situations, page), `api/test/controle-textes.test.mjs`,
  `web/src/app/reglages/pages/reglages.spec.ts` (page).

## Débug : les emplois à relire

`npm run rjsf:termes` note trois sortes d'ambiguïtés, montrées dans la section Débug de la page :

- **sens** : le mot a aussi un sens courant (« part », « accord », « entrée », « période »…) ;
- **genre** : un mot écrit à côté du terme (« sa », « cette », ou l'article devant un mot écrit avec sa majuscule,
  « le Patrimoine ») ne suivra pas le genre d'un terme renommé ;
- **affichage** : avec le dictionnaire d'origine, le texte ne s'écrit plus exactement comme avant (aucun aujourd'hui).

Un cas qui revient se règle par une règle de gestion et son réglage, déclarés dans RJSF Texte Management.

## Situations déjà en place (inventaire, à relire)

`situations.mjs` décrit en clair, cas par cas, les situations où le site choisit aujourd'hui une phrase : santé des six
volets du projet de vie, temps et signaux de la météo, contrôles du financement des projets, verrou de la clôture. Chaque
cas dit quand il s'applique, son ton et sa phrase — ou « écrite dans le code » quand elle n'est pas encore au catalogue.
Le choix du cas reste fait dans le code indiqué : l'inventaire sert à vérifier la couverture des cas avant de les étendre.
