# Ajouter une application de niveau 3

_Mis à jour le 24 décembre 2026. Une application comme BPM ou Budget Famille, sur n'importe quel sujet, s'inscrit par **une
seule fiche**, `shared/applications/<app>.json`. Le serveur, la base, le CHUB, les contrôles, les essais et le site lisent
cette fiche. Aucune liste centrale n'est à compléter._

## La fiche d'inscription

Modèle à suivre : [`shared/applications/famille.json`](../shared/applications/famille.json). Un chemin part de la racine du
dépôt ; « `fichier#nom` » désigne ce que le fichier exporte sous ce nom.

| Rubrique | Obligatoire | Ce qu'elle dit | Ce qui en découle |
| --- | --- | --- | --- |
| `id`, `ordre`, `libelle` | oui | L'identifiant (aussi le nom du fichier), le rang et le nom affiché. | L'ordre des applications partout. |
| `module` | oui | Le module serveur (`level: 3`), souvent `api/src/modules/<app>/index.mjs`. | `SOCLE_MODULES`, ses routes `/api/<app>/…`, sa page `/admin/<app>`. |
| `interfaces` | oui | Une ou plusieurs interfaces : numéro qui ne change plus, code, nom, rôle, adresse, description, et `site`, la déclaration Angular. | La table `M_interfaces`, le choix de l'interface, le registre du site. |
| `section` | si elle a des tables | Le préfixe de ses tables et procédures (`FB`), son rang, sa promesse, ce qu'elle décide, ses collections. | Le nom des tables, le catalogue des sections, le contrôle des procédures. |
| `demandes` | non | La liste `[code, méthode, route, options]`. | Une demande `CHUB.<APP>.<code>` sur `/api/<app><route>`. |
| `etats` | non | Ses listes d'états (`etats`) et leurs passages (`transitions`). | `M_states`, `M_transitions`. |
| `calculs` | non | Le nom de sa famille de calculs et le fichier qui les déclare. | Réglages › Calculs de base, `M_formulas`. |
| `champs` | non | Le nom des chiffres affichés (`champs`) et des saisies (`saisies`). | Le dictionnaire des champs. |
| `sql` | non | Ses scripts, dans `base-de-donnees/objets/`. | L'installation, après les scripts du socle. |
| `installation` | non | Les autres fichiers dont la base dépend, comme le schéma de ses tables. | La version de l'installation : les changer demande une mise à jour de la base. |
| `essais` | non | Ses parcours d'écran, son scénario de demandes, son jeu de données du site. | `npm run e2e:ci -- --<app>`, `npm run contrat`, `npm run fixtures:web`. |

Une rubrique inconnue ou incomplète est refusée au démarrage, avec le nom de la fiche et ce qu'il faut corriger. Deux
applications ne peuvent pas prendre le même numéro, le même préfixe, la même adresse ou le même nom de script.

## Les étapes

1. Écrire le module serveur, ses scripts SQL et les écrans dans `web/src/app/<app>/`.
2. Poser la fiche `shared/applications/<app>.json`.
3. Lancer les générateurs, qui écrivent les fichiers tirés des fiches et des modules : `npm run chub:contrats`, puis
   `npm run textes:site` ([quels textes l'interface charge](socle/rjsf-texte-management.md#ce-que-chaque-interface-charge)),
   `npm run contrat -- --maj`, `npm run base:champs` et `npm run controle:noms -- --ecrire`. Les contrôles disent lequel manque.
4. Réinstaller la base (`npm run base:mettre-a-jour`).

## Ce que contient la déclaration côté site

| Champ | Niveau du Navigation system | Rôle |
| --- | --- | --- |
| `zone` (avec `numbered: true`) | 1 Section, 2 Page | Identité, sections numérotées 01, 02…, pages du menu latéral. `overviewSection(…)` donne la « Vue d'ensemble ». |
| `routes` | | Adresses des pages, des détails, redirections. |
| `workspaces` (`subpage(…)`) | 3 Sous-page | Chaque sous-page reçoit sa route et son onglet. |
| `actions` (`openAction(…)`) | Actions (N4) | Liste verticale sous l'onglet d'accueil. |
| `contentSections` (`contentSections(…)`) | 4 Section de sous-page | Ancres de contenu. |
| `objects` | | Fiches : un objet ouvert, ses onglets. |
| `details` | | Adresses de détail rattachées à une page. |
| `overview` | | Contenu propre de l'accueil de zone (sinon l'accueil générique). |
| `quickActions` | | Actions rapides dans la palette de commandes. |
| `band` | | Une bande d'accueil propre, si besoin. |
| `templates` | | Modèles d'adresse réglables dans l'atelier de navigation. |
| `presentation` | | `'forecast'` sélectionne la présentation partagée dans `presentation/styles`. Avec `menuReglages: 'lien'`, un seul lien donne accès à la zone transverse. |
| `marque` | | Nom de l'application dans la coquille (menu latéral, pied de page) : clé de texte du nom et de son aide. |

Une application d'exploitation (Programme, Exploitation, Forge) n'écrit pas ces champs à la main : sa fiche les donne
(`suiteDeclaration`). Voir [les poupées russes](socle/POUPEES-RUSSES.md).

## Ce que la plateforme fournit sans code

- **Serveur** : les six principes (P1 à P6) s'appliquent d'office : portée limitée aux dépendances
  déclarées, écriture réservée au propriétaire, lectures déclarées. Les données de l'application
  reçoivent leur propre schéma et leur propre espace de stockage (`application.<app>`), séparé de BPM.
- **Site** : accueil du portail, accueil de zone, menu latéral, cadre du haut (onglets, actions,
  sections, titre de section), numérotation, fil d'Ariane, palette de commandes, couleurs d'identité
  de section (`nav-navy`, `nav-teal`, `nav-iris`, `nav-petrol`, `nav-cyan`), contrôle des règles N2 à N9.
  Le cadre visuel d'application s'applique à toute zone numérotée (`data-application` sur la coquille).

## Contrôles

- `checkApplication(declaration)` (`platform/install-application.ts`) liste en clair ce qui manque ou
  entre en collision : page sans route, sous-page hors de l'application, adresse déjà prise, couleur inconnue…
- `auditApplication(id)` applique les règles du Navigation system.
- `api/test/applications-inscription.test.mjs` ajoute un « Carnet de santé » complet (`api/test/applications-essai/`) par sa
  seule fiche, puis vérifie sa table, ses états, son calcul en base, ses demandes, sa page d'administration et son entrée
  dans le site. La variable `SOCLE_APPLICATIONS_ESSAI`, réservée aux essais, ajoute un dossier de fiches.
- Autres preuves : `web/src/app/platform/application.spec.ts` (une application « Carnet de santé »
  branchée par sa seule déclaration, BPM inchangé) et `api/test/second-application.test.mjs` (son module
  serveur à côté de BPM ; les fichiers centraux du site ne nomment plus aucune application).

## Ce qui n'est pas encore générique

- L'écran « Utilisateurs » de l'administration est celui de BPM (`bpm/onboarding`) : il crée le projet de vie avec le user.
- Les composants d'interface de BPM (`bpm/ui`, environ 21 000 lignes avec ses pages) ne sont pas une
  bibliothèque partagée : une nouvelle application écrit ses écrans avec `shared/` et le cadre commun.
- L'atelier `/navigation` règle la première application inscrite ; il ne propose pas encore de choisir l'application.
- Le calendrier : une application qui veut le sien ajoute une instance dans les réglages du middleware Calendrier.
