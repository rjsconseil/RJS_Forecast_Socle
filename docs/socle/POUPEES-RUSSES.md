# Les interfaces d'exploitation en poupées russes

_1er janvier 2027. Programme, Exploitation et la Forge ont une seule façon d'être construites. Cette notice dit où poser
chaque chose, comment ajouter un écran ou une application, et ce que le contrôle refuse._

## Six poupées

Chaque poupée ne connaît que celle qui la contient.

| | Poupée | Ce qu'elle est | Où elle est écrite |
| ---: | --- | --- | --- |
| 1 | **Plateforme** | Le site : connexion, thème, menu, page des modules | `web/src/app/platform/`, `plan/`, `presentation/` |
| 2 | **Suite** | Le cadre commun : bandeau, onglets, colonne de droite, recherche, signalement | `web/src/app/suite-cadre/` |
| 3 | **Application** | Programme, Exploitation, Forge | sa fiche `<app>.application.ts` et son cadre `cadre/` |
| 4 | **Famille** | Les outils qui servent le même geste : Maintenance, MCO, Supervision… | dans la fiche |
| 5 | **Outil** | Un écran, avec son code officiel (`OUT-MNT-01`) s'il est au manifeste | dans la fiche, puis un fichier de `vues/` |
| 6 | **Bloc** | Panneau, onglets, tableau, tiroir, chiffre clé | `web/src/app/suite-cadre/blocs/` |

## La fiche d'une application

`web/src/app/<app>/<app>.application.ts` décrit les poupées 3, 4 et 5, une seule fois :

```ts
export const SECOURS_SUITE = defineSuiteApplication({
  id: 'secours', module: 'secours', basePath: '/secours', source: 'secours', tone: 'nav-iris', icon: 'parametres',
  texts: { title: 'libelle.secours.titre', /* … */ },
  frame: () => import('./cadre/secours-cadre.page').then((m) => m.SecoursCadrePage),
  families: [{
    id: 'secours-famille-plans', label: 'libelle.secours.famille.plans', help: 'libelle.secours.famille.plans-aide', ops: 'mco',
    tools: [{
      id: 'secours-plans', path: '', label: 'libelle.secours.nav.plans', help: 'libelle.secours.aide.plans', icon: 'listes',
      load: () => import('./vues/secours-plans.page').then((m) => m.SecoursPlansPage),
    }],
  }],
});
```

Tout le reste en est tiré : adresses, menu, page des modules, familles du bandeau, onglets, titre, aide, fil d'Ariane, outil
précédent et suivant, recherche, origine d'un signalement. Rien d'autre n'est à compléter.

| Champ d'un outil | Ce qu'il fait |
| --- | --- |
| `id` | Son nom, unique dans tout le site. C'est par lui qu'un autre écran l'ouvre. |
| `code` | Son code officiel. Il doit être au manifeste des outils, dans la même famille et à la même adresse. |
| `details` | Les pages d'un objet de l'outil (`projets/:id`). Elles gardent l'onglet de l'outil. |
| `aliases` | Ses anciennes adresses. Elles mènent toujours à lui. |
| `under` | L'outil sous lequel il se range : en retrait dans le menu, et leurs onglets ensemble. |

`linked`, sur une famille, montre un outil rangé dans une autre application : l'onglet le dit et l'ouvre chez lui.

`ops` rattache la famille à l'une des cinq grandes familles (`pilotage`, `maintenance`, `mco`, `supervision`, `plateforme`).
Elle donne la teinte, la même dans toutes les applications, et classe ce qu'on signale. `hue` donne à une famille sa propre teinte.

## La généalogie de la suite

La généalogie est décrite dans `shared/suite/genealogie-source.mjs` et compilée à chaque livraison d'application par
`npm run genealogie:suite` (à partir de `CHANGELOG.md` et des fiches `shared/applications/*.json`) vers :

- `shared/suite/genealogie-suite.gen.json` : un objet-table par personne portant son niveau hiérarchique et son prénom
  dans son nom (`N0_InterfaceProgramme`, `N1_Programme`, `N1_Ticketing`, `N1_Connaissance`, `N1_Forge`, `N2_Installation`, …)
  et comme attribut (`niveau`), avec un `personneId` constant par table, un `relationId` distinct par lien, l'`autreId`
  et le `lienParente` portés en attribut ; suivi de `tableResultat` qui pousse en une fois toutes les relations compilées ;
- `web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts` : sa projection TypeScript lue par `suite-genealogie.ts`,
  le cadre commun (`rjs-suite-application`), le portail et `controle:poupees`.

| Lignée | Nom de famille | Teinte | Air de famille | Membres |
| --- | --- | --- | --- | --- |
| Mère (N0) | `Forecast` | `projets` | `cadre` (cadre commun) | `N0_InterfaceProgramme` |
| Fratrie (N1) | `Forecast` | `projets` | `cadre` (cadre commun) | `N1_Programme` (aîné), `N1_Ticketing`, `N1_Connaissance`, `N1_Forge` |
| 1re union · Maintenance (N2) | `Forecast-Maintenance` | `quotidien` | `colonne` (colonne verte à gauche) | `N2_Installation` (`OUT-MNT-01`), `N2_Catalogue` (`OUT-MNT-02`), `N2_Administration` (`OUT-MNT-03`) |
| 2e union · MCO (N2) | `Forecast-MCO` | `cycles` | `chapelet` (chapelet d'étapes framboise) | `N2_Sauvegarde` (`OUT-MCO-01`), `N2_Incidents` (`OUT-MCO-02`), `N2_Ordonnanceur` (`OUT-MCO-03`) |
| 3e union · Supervision (N2) | `Forecast-Supervision` | `patrimoine` | `bandeau` (bandeau de mesures ambre) | `N2_Alertes` (`OUT-SUP-01`), `N2_Disponibilite` (`OUT-SUP-02`), `N2_Performances` (`OUT-SUP-03`) |

Le cadre commun (`rjs-suite-application`) lit directement cette table compilée : il ordonne les applications du bandeau
selon la généalogie, affiche le nom de famille et le lien de parenté, et pose l'air de famille (`data-air-famille`) sur
la coquille. Le contrôle `controle:poupees` vérifie l'intégrité des 14 tables personne, de `tableResultat` et de chaque
outil officiel du manifeste.

## Le cadre d'une application

`cadre/<app>-cadre.page.ts` pose `<rjs-suite-application>` et le remplit avec les chiffres du moment. Il nomme des outils, jamais
des adresses.

| Entrée | Ce qui s'affiche |
| --- | --- |
| `application` | La fiche. Seule entrée obligatoire. |
| `badges` | Le compte ou l'état posé sur un onglet |
| `creations` | Le menu « Nouveau », une touche par geste |
| `bridges` | « Aller vers » : un autre outil et son chiffre |
| `alert` | Une seule alerte, la plus pressante, avec l'outil où la traiter |
| `focus` | Le point à regarder d'abord, en tête de la colonne de droite |
| `engines` | Le moteur sur lequel l'écran tourne ; `ok: null` tant qu'il n'est pas mesuré |
| `emptyState` | Ce qu'on propose quand l'application est encore vide |

Un outil peut compléter le cadre tant qu'il est ouvert : il pose dans `SuiteScreenSlot` ses gestes « Nouveau », ses liens « Aller
vers », ses commandes de la barre de titre et les paramètres à garder d'un onglet à l'autre. Il les retire en se fermant.

La recherche (⌘K) et « Signaler » viennent avec le cadre. `suite-cadre/tampon/suite-relais.ts` est le seul fichier de la suite qui
parle à CHUB.

## Un outil

```html
<div class="astra-page">
  <rjs-suite-phase step="etat">
    <rjs-suite-kpi-strip [items]="chiffres()" />
  </rjs-suite-phase>
  <rjs-suite-phase step="agir">
    <rjs-suite-panel [title]="'libelle.secours.plans' | texte"> … </rjs-suite-panel>
  </rjs-suite-phase>
</div>
```

- **Deux temps** : l'état d'abord, les gestes ensuite (`rjs-suite-phase`).
- **Un lien nomme son outil** : `[routerLink]="'exp-incidents' | suiteLink"`, ou `SuiteLinks.open('exp-incidents')` dans le code.
- **Un état se traduit une fois**, dans `<app>.etats.ts` : la pastille (`rjs-suite-state`), le filtre et le champ disent le même mot.
  Aucune valeur du serveur ne se montre telle quelle.
- **Un chiffre absent s'écrit « — »** : ni 0, ni 100 %. `suiteRate` rend un taux sans mesure comme un vide.
- **Aucun calcul métier** : l'écran affiche ce que le serveur a calculé.

### Les blocs

| Besoin | Bloc |
| --- | --- |
| Ranger | `rjs-suite-panel`, `rjs-suite-phase`, `rjs-suite-tabs`, `rjs-suite-toolbar` |
| Ouvrir une fiche ou un formulaire | `rjs-suite-drawer`, avec `suiteOpen` sur la ligne (clic et clavier) |
| Saisir | `rjs-suite-field`, `rjs-suite-check`, `rjs-suite-filter`, `rjs-suite-submit` |
| Montrer un chiffre | `rjs-suite-kpi-strip`, `rjs-suite-gauge`, `rjs-suite-sparkline`, `rjs-suite-uptime-bar`, `rjs-suite-value` |
| Montrer un état | `rjs-suite-state`, `rjs-suite-badge` |
| Montrer le temps | `suiteMoment`, `rjs-suite-timeline`, `rjs-suite-gantt-view` |
| Montrer un texte | `rjs-suite-markdown-view`, `rjs-suite-facts`, `rjs-suite-command`, `rjs-suite-copy` |
| Lister par pages | `rjs-suite-more` |

Un bloc ne connaît aucune application. S'il en manque un, il se crée dans `suite-cadre/blocs/`, pas dans un écran.

## Un bloc repris

`web/src/app/programme/gestion/` reproduit les écrans de Mon projet de vie dans Programme, après « Opérations », sur les données de
la jambe 2. Ce bloc est **provisoire** : il sert d'appui pendant que Programme en reprend les fonctions, puis il s'enlève d'un coup.

- **Il ne tient que par la fiche** : ses familles, et `avecGestion(…)` qui ajoute à la déclaration ses liens et ses raccourcis.
  Aucun outil, cadre ou tampon de Programme ne peut l'importer. Le contrôle le refuse.
- **Son hôte** (`cadre/gestion-hote.ts`) pose dans le cadre commun la période, les créations et les liens chiffrés. Il fait servir ses
  demandes par la jambe 2 (`ChubClient.orienter`), y compris celles des composants communs qu'il emploie.
- **Première visite** : le budget et le patrimoine de l'espace se préparent une fois, sans rien demander.
- **L'enlever** : supprimer le dossier, ses trois familles et `avecGestion` dans la fiche, puis relancer `npm run textes:site`.

## Ajouter

**Un écran à une application** : un fichier dans `vues/`, un outil dans la fiche, ses textes dans
`api/src/produit/textes/contenus/<app>/textes-du-site.json`, puis `npm run textes:site`.

**Une application à la suite** :

```bash
npm run app:creer -- --id secours --libelle "Secours" --prefix SC --suite mco
```

La commande écrit la fiche, le cadre, un premier outil et son essai. La famille donnée à `--suite` est la première de
l'application. L'application se montre aussitôt dans le bandeau et la recherche des autres, sans liste à tenir.

## Essayer un écran

`suite-cadre/essais/suite-ecran.ts` conduit un écran comme une personne : il appuie sur un bouton par son texte, remplit un champ
par son nom, ouvre une ligne, enregistre le tiroir.

```ts
const ecran = new SuiteEcran(TestBed.createComponent(SecoursPlansPage));
await ecran.pret();
await ecran.appuyer('libelle.secours.creer');
await ecran.remplir('titre', 'Plan de reprise');
await ecran.enregistrer();
```

Les essais du bloc et du cadre sont déjà écrits : un écran n'essaie que ce qui lui est propre.

## Le contrôle

`npm run controle:poupees` décrit les applications, leurs familles et leurs outils. Avec `-- --verifier`, il échoue au moindre écart
et tourne à chaque PR. Il refuse :

- une poupée qui importe ce qu'elle ne contient pas, ou une application qui en importe une autre ;
- un écran de Programme qui s'appuie sur le bloc repris ;
- une adresse de la suite écrite à la main, ou le nom d'un outil qui n'existe pas ;
- un code officiel absent du manifeste, mal rangé, ou qu'aucune fiche ne montre ;
- un état du serveur affiché tel quel, un pourcentage mis en forme à la main ;
- une classe commune redéfinie dans un écran, un jeton de couleur ou une icône qui n'existe pas.
