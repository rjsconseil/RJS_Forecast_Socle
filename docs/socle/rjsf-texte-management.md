# RJSF Texte Management (RJS Forecast Texte Management)

*Méta-fonctionnalité transverse du grand noyau — « la capacité du socle à écrire ses écrans ».*

RJSF Texte Management ne sert aucun besoin métier. Il sert le socle lui-même, ses cinq sections et la section Réglages
qui l'héberge : il construit les phrases que le site affiche à partir des **données de réglage** (textes de l'interface,
dictionnaire du socle, réglages du moteur), selon la situation où se trouve l'utilisateur.

Il vit dans la section **Réglages**, mais dans la catégorie **Fonctionnalités transverses**, à part des pages de
pilotage (Calculs de base, Formats et listes, Paramètres du site, Vocabulaire, Historique, Droits) :

| Où | Quoi |
|---|---|
| `api/src/socle/rjsf-texte/` | serveur : `index.mjs` (porte d'entrée), `moteur.mjs` (phrases à trous, pur, partagé avec le site), `catalogue.mjs` (textes en vigueur), `situations.mjs` (inventaire et moteur des situations), `textes-du-site.json` (catalogue), `dictionnaire-du-socle.json` (dictionnaire d'origine) |
| `web/src/app/core/rjsf-texte/` | site : `index.ts` (porte d'entrée : pipe `texte`, `terme()`, `accord()`), `textes.ts`, `textes-du-site.site.json` (clé → texte, sans les familles : ce que le site embarque, tiré du catalogue par `npm run textes:site`, vérifié par `api/test/catalogue-du-site.test.mjs`) |
| Réglages › RJSF TM | `/bpm-astra/reglages/textes` : le chemin d'une phrase (clé → texte → trous → phrase écrite → pages), « Suivre une phrase », le moteur (trous, essai en direct, réglages) |
| Réglages › RJSF TM › Textes et zones | `/bpm-astra/reglages/rjsf-zones` : les zones (familles du catalogue), leur nature (écrans, aides, météo, messages), leurs textes à trous et leurs pages |
| Réglages › RJSF TM › Dictionnaire et termes | `/bpm-astra/reglages/rjsf-termes` : chaque terme, ses formes, ses phrases et ses pages |
| Réglages › RJSF TM › Génération de texte | `/bpm-astra/reglages/rjsf-generation` : le processus (situation → cas dans l'ordre → ton → phrase → affichage) et les situations inventoriées |
| Réglages › RJSF TM › Débug | `/bpm-astra/reglages/rjsf-debug` : les emplois de termes à relire (`ambiguites.json`) |
| API | `GET /api/reglages/textes` (textes, termes, réglages en vigueur), `GET /api/reglages/rjsf-texte` (page) |

## Règles pour qui code (humain ou IA)

1. **Aucun texte visible dans un gabarit.** Toute phrase se déclare une fois dans `textes-du-site.json` (clé
   `libelle.<zone>.<page>.<slug>`, ou `libelle.commun.<slug>` si elle sert dans 3 fichiers ou plus) et s'affiche par le
   pipe `texte`. Côté serveur : `phrase(cle, valeurs)` (ou `texteDuSite`). Contrôle : `npm run controle:textes` (plafond 0).
   Après un ajout ou une modification dans le catalogue : `npm run textes:site` (le site embarque clé → texte).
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
**source**, tirée du dépôt à chaque lecture (`api/src/socle/rjsf-texte/sources.mjs`, GET /api/admin/reglages/sources,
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

- **Un seul moteur** : `moteur.mjs` est pur ; le site l'importe tel quel. Le serveur et le site écrivent la même phrase.
- **Un texte réglé** ne peut employer que les valeurs de son texte d'origine, des termes qui existent et des formes connues.
- **Un terme employé** par une phrase d'origine peut être renommé, pas retiré.
- **Clés génériques figées** : un terme garde sa clé (`TS_Poste`) quand on change sa valeur ; un réglage antérieur sans clé la retrouve par son nom, un réglage à l'ancienne clé (`poste`) la suit par `clesRenommees`.
- Tests : `api/test/rjsf-texte.test.mjs` (moteur, dictionnaire, accords, situations, page), `api/test/controle-textes.test.mjs`,
  `web/src/app/astra/reglages/reglages.spec.ts` (page).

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
