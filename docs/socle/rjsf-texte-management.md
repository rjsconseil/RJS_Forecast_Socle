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
| `web/src/app/core/rjsf-texte/` | site : `index.ts` (porte d'entrée : pipe `texte`, `terme()`, `accord()`), `textes.ts` |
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
2. **Une phrase entière, avec des trous — jamais des morceaux autour d'une valeur.**
   Non : `{{ n }} {{ 'libelle.x.taches' | texte }}` (texte « tâche(s) »).
   Oui : `{{ 'libelle.x.taches' | texte: { nombre: n } }}` (texte « {nombre} {accord:nombre|tâche|tâches} »).
   Contrôle : `npm run controle:textes -- --coupures` liste les phrases coupées ; leur nombre ne peut que baisser
   (`phrasesCoupees` dans `scripts/controle-textes-plafond.json`).
3. **Les mots du socle viennent du dictionnaire.** Un mot qui a un sens propre à RJS_Forecast (Poste, Cycle,
   Enveloppe…) s'écrit `{terme:poste}` : renommé dans Réglages › Vocabulaire, il change partout. Tout le catalogue est
   écrit ainsi : `npm run rjsf:termes` met en trous les mots écrits en clair (article compris) et note les emplois à
   relire dans `ambiguites.json` (page › Débug) ; un test refuse un mot du dictionnaire laissé en clair. Le dictionnaire
   est **transverse** ; les dictionnaires par section viendront une fois celui-ci stabilisé et testé.
4. **Les phrases qui dépendent d'une situation** se déclarent comme une situation (cas ordonnés, le premier qui s'applique
   l'emporte) : `declarerSituation(cle, cas)` puis `situation(cle, contexte)`. La condition reste du code, la phrase se règle.

## Les trous d'une phrase

| Trou | Effet | Exemple |
|---|---|---|
| `{montant}` | une valeur donnée par le code (déjà mise en forme) | « {reste} restent à constituer. » |
| `{terme:poste}` | un terme du dictionnaire, au singulier, en minuscule | « poste » |
| `{Terme:poste}` | le même, avec une majuscule initiale (article compris) | « Poste », `{Terme:echeance\|le}` → « L’échéance » |
| `{terme:poste\|forme}` | formes : `singulier`, `pluriel`, `le`, `les`, `un`, `des`, `de`, `du`, `au` | `{terme:echeance\|le}` → « l'échéance » |
| `{terme:poste\|#nombre}` | le terme accordé à la valeur `nombre` | `{n} {terme:poste\|#n}` → « 3 postes » |
| `{accord:nombre\|sing\|plur}` | le singulier ou le pluriel selon un nombre | « 1 plafond dépassé », « 3 plafonds dépassés » |

- La casse se lit dans le trou : `{Terme:…}` majuscule initiale, `{terme:…}` minuscule (un sigle garde ses majuscules).
- Les articles suivent le genre du terme (`genre: 'm' | 'f'` dans le dictionnaire) et l'élision (« l'échéance », « d'enveloppe »).
- Le pluriel suit la règle générale (chaque mot jusqu'à la première préposition : « projets de vie ») ; une exception se
  règle par le champ `pluriel` du terme.
- Le zéro s'accorde au singulier (usage français) ; réglable : `rjsf.texte.accordZero` (singulier / pluriel).
- Une valeur non donnée reste écrite (`{montant}` : l'erreur se voit) ; une valeur vide ne s'écrit pas ; un accord sur
  un nombre illisible prend le pluriel.

## Garanties

- **Un seul moteur** : `moteur.mjs` est pur ; le site l'importe tel quel. Le serveur et le site écrivent la même phrase.
- **Un texte réglé** ne peut employer que les valeurs de son texte d'origine, des termes qui existent et des formes connues.
- **Un terme employé** par une phrase d'origine peut être renommé, pas retiré.
- **Clés stables** : un mot garde sa clé (`poste`) quand on le renomme ; un réglage antérieur sans clé la retrouve par son nom.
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
