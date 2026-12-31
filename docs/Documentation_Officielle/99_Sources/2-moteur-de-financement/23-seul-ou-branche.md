---
titre: Seul ou branché, et le montage de Forecast
chapeau: Le même moteur peut tourner sur un banc, sans aucun site autour, ou dans une application qui garde ses propres données. Ce chapitre montre les montages possibles, puis celui de Forecast.
image: le banc d'essai, le véhicule d'origine, et le conduit qui remplit un réservoir à partir de l'autre
origine: le chapitre 23 de RJSF-MR-01, où le Moteur du site est sorti de son site
pieces: `f_createEngine`, `f_install`, `F_EXT_sql`, `F_EXT_C_host`, `F_EXT_C_readings`, `F_PROC_open_batch`
---
## Trois montages

{{figure: seul-ou-branche | Trois montages du même moteur. :: Plus on va vers la droite, plus l'hôte garde de choses chez lui.}}

- **Seul.** Le moteur a sa base, son hôte natif, ses réglages. Il suffit de lui donner une connexion à PostgreSQL. C'est ainsi que ses propres tests le font tourner.
- **Sur les tables d'un hôte.** Le moteur garde ses enveloppes et ses calculs dans son schéma, et lit les dépenses là où elles sont, par les branches SQL de l'étage 0 (chapitre 14).
- **À côté d'un hôte.** L'hôte garde ce qu'il savait déjà garder : les enveloppes, les réglages, les dépenses. Il en verse une copie dans les tables du moteur, et le moteur calcule. C'est le montage de Forecast.

## Brancher le moteur ailleurs

Pour une application qui a déjà ses dépenses dans PostgreSQL, il y a cinq choses à faire.

1. **Donner une connexion** au moteur, avec le droit de créer un schéma.
2. **Montrer ses dépenses**, par des branches SQL : quelles lignes sont des mouvements, lesquelles se répètent, quel compte dépense quelle enveloppe. Une application qui préfère ne rien laisser lire chez elle verse les mêmes lignes avec `feedBatch`.
3. **Décrire les cibles**, si l'application veut être prévenue de ce qui arrive aux enveloppes.
4. **Prêter une période**, si elle compte en périodes.
5. **Installer**, puis appeler les leviers.

Rien d'autre n'est obligatoire. Le moteur dit lui-même ce qu'il manque : une branche incomplète, une colonne inconnue, une fonction absente.

## Comment Forecast en est arrivé là

Le site est passé par trois montages en une semaine. La règle était la même à chaque fois : aucun chiffre ne devait changer d'un centime.

| Date | Qui calcule | D'où viennent les données |
|---|---|---|
| Jusqu'au 25 décembre 2026 | Le site, avec ses propres procédures | Des tables du site |
| Le 26 décembre 2026 | Les pistons du moteur | Le moteur les lit chez le site, à travers des vues |
| Le 30 décembre 2026 | Les pistons du moteur | Le site les verse dans les tables du moteur |

Au deuxième montage, le schéma du moteur dépendait encore des vues du site. On ne pouvait ni le déplacer, ni le restaurer seul. Le troisième a coupé ce lien : le moteur ne lit plus rien hors de chez lui.

## Le trajet d'un chiffre

Léa règle l'acompte du cadre. Voici ce qui se passe avant que l'écran ne montre le nouveau reste.

{{figure: trajet-chiffre | Le trajet d'un chiffre dans Forecast. :: L'écriture, sa copie et le calcul tiennent dans une seule transaction. Si l'un échoue, rien n'est écrit, ni d'un côté ni de l'autre.}}

1. **Le site écrit.** Object Management enregistre la dépense dans les tables du site, avec ses droits, ses gardes et son journal.
2. **Le pont recopie.** Des déclencheurs, posés par un script du site appelé le **pont**, reportent aussitôt la ligne dans le schéma `Financement`. Les enveloppes et leurs règles vont dans les tables `F_envelope…`. Les dépenses, les répétitions, les liens et les sous-éléments vont dans les quatre boîtes d'entrée. L'horizon des échéances et les vingt-deux formules suivent le même chemin.
3. **Le moteur calcule.** Avant de confirmer, le site demande au moteur de refaire ses résultats. Les douze pistons travaillent sur les copies, et leurs lignes sont gardées dans les tables `F_res_…`.
4. **Le site relit.** Ses propres lectures, `PROC_FN_…`, n'ont plus aucun calcul à faire. Elles rapportent les lignes du moteur aux écrans.

## Ce que garantit ce montage

- **Un seul calcul.** Les pistons du moteur sont les seuls à compter. Un test compare les chiffres du site à ceux d'un moteur monté seul, sur les mêmes données, au centime près.
- **Un schéma fermé.** Aucune vue, aucune fonction du schéma `Financement` ne lit une table du site. Chaque installation le remplit de nouveau à partir de ces tables.
- **Une seule transaction.** Créer un projet et son enveloppe, régler une dépense, essayer un brouillon : la copie suit l'écriture, et disparaît avec elle si l'on annule.
- **Un seul sens.** La copie va du site vers le moteur, jamais l'inverse. Ce que l'on écrirait directement dans les tables `F_envelopes…` n'apparaîtrait pas dans le site.
- **Une seule sauvegarde.** Les sauvegardes de la base emportent les deux schémas, et les scripts du moteur comptent dans la version de la base.

:::branchement Le montage en production aujourd'hui
Au 30 décembre 2026, sept tables du site sont recopiées dans les tables `F_envelope…`, et quatre boîtes d'entrée sont tenues à jour : `F_links`, `F_items`, `F_movements` et `F_series`. L'horizon des échéances et les vingt-deux formules viennent aussi du site. Six tables `F_res_…` gardent les résultats. Dans la base installée, le contrôle ne relève aucune anomalie, et aucune pièce du moteur ne dépend d'un autre schéma.
:::

## Le moteur comme service

Le même moteur peut aussi répondre seul, dans son propre programme. Un petit serveur, sur le port 3440, le monte avec son hôte natif et l'offre à d'autres outils par six demandes. Leur nom commence par `CHUB.MOTEUR_FINANCEMENT.`

| Demande | Ce qu'elle fait | Session demandée |
|---|---|---|
| `CONTRAT.LIRE` | Décrire le moteur, ses organes et ses leviers | Non |
| `SANTE.LIRE` | Dire s'il est entier et à jour | Non |
| `ENTREES.ALIMENTER` | Verser des lignes dans les boîtes d'entrée | Oui |
| `CALCULER` | Calculer, en gardant ou non les résultats | Oui |
| `RESULTATS.LIRE` | Relire les résultats gardés | Oui |
| `LEVIER.EXECUTER` | Actionner un levier par son adresse | Oui |

Les enveloppes que montre Forecast n'en dépendent pas : elles passent par le module Financement. Ce service est fait pour une autre application, pour un outil d'exploitation ou pour un essai.

:::attention Deux portes vers les mêmes tables
Dans Forecast, ce service travaille sur le même schéma que le site. Ce qu'on y écrit, une enveloppe par exemple, ne remonte pas vers le site. Mieux vaut donc le réserver à la lecture et aux calculs à blanc.

Le service contrôle ce que le moteur ne contrôle pas (chapitre 18). Il vérifie que la session est encore ouverte et que le compte existe. Un réglage commun à tous ou une formule ne changent que par un administrateur ; les autres reçoivent un refus, `FORBIDDEN`.
:::

## Ce qui n'a pas changé

Les règles des enveloppes, les adresses et les écrans n'ont pas bougé d'un montage à l'autre. Le code `f_` ne sait pas que le sien a changé. Il pose ses questions aux mêmes prises ; ce sont les réponses qui viennent d'ailleurs.

:::image
Le moteur a maintenant son propre petit réservoir, rempli en continu par celui de la voiture. Le conducteur ne fait toujours qu'un seul plein, et ne voit aucune différence.
:::

:::retenir
Dans Forecast, le site garde les objets et le moteur fait les calculs, dans un schéma qui ne lit rien d'autre que lui-même.
:::

:::detail
**Le pont :** `base-de-donnees/installation/financement.mjs`. **Les lectures du site :** `base-de-donnees/objets/10-financement-fn.sql`. **Le service :** `scripts/serveur-financement.mjs` et `shared/moteurs-autonomes/adaptateur-financement.mjs`. **Les tests :** `api/test/f-equivalence-croisee.test.mjs`, `f-moteur-autonome-ci.test.mjs` et `financement-autonome-3a.test.mjs`.
:::
