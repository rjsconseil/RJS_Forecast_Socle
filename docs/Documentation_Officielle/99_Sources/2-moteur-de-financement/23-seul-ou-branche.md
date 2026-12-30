---
titre: Seul ou branché, et la bascule effective de Forecast
chapeau: Le même moteur peut tourner sur un banc, sans aucun site autour, ou dans une application qui garde ses propres données. Ce chapitre montre les montages possibles et comment Forecast a basculé ses calculs sur le schéma Financement.
image: le banc d'essai, le véhicule d'origine, et le jour où l'on raccorde le nouveau réservoir
origine: le chapitre 23 de RJSF-MR-01, où le Moteur du site est sorti de son site
pieces: `f_createEngine`, `f_install`, `F_EXT_sql`, `F_EXT_C_host`, `F_EXT_C_readings`, `F_EXT_C_settings`
---
## Trois montages

{{figure: seul-ou-branche | Trois montages du même moteur. :: Plus on va vers la droite, plus l'hôte garde de choses chez lui.}}

- **Seul.** Le moteur a sa base, son hôte natif, ses réglages. Il suffit de lui donner une connexion à PostgreSQL. C'est ainsi que ses propres tests le font tourner.
- **Sur les tables d'un hôte.** Le moteur garde ses enveloppes et ses calculs dans son schéma `Financement`, et lit les dépenses là où elles sont par les branches SQL de l'étage 0. C'est désormais le montage en production de Forecast pour tous les calculs d'enveloppes.
- **Dans les objets d'un hôte.** L'hôte tient la transaction et les objets par `F_EXT_C_host`, pendant que la base reflète synchronement les écritures d'enveloppes vers le schéma `Financement` dans la même transaction ACID.

## Brancher le moteur ailleurs

Pour une application qui a déjà ses dépenses dans PostgreSQL, il y a cinq choses à faire.

1. **Donner une connexion** au moteur, avec le droit de créer un schéma.
2. **Écrire les branches SQL** : quelles lignes sont des mouvements, lesquelles se répètent, quel compte dépense quelle enveloppe.
3. **Décrire les cibles**, si l'application veut être prévenue de ce qui arrive aux enveloppes.
4. **Prêter une période**, si elle compte en périodes.
5. **Installer**, puis appeler les leviers.

Rien d'autre n'est obligatoire. Le moteur dit lui-même ce qu'il manque : une branche incomplète, une colonne inconnue, une fonction absente.

## Où en est Forecast (bascule opérée le 26 décembre 2026)

Le code **et la base** du Moteur de Financement travaillent désormais ensemble en production dans RJS Forecast :

:::branchement Le montage en production (Lot 1 — 26 décembre 2026)
Le pont d'installation `base-de-donnees/installation/financement.mjs` installe le schéma isolé `"Financement"` dans la transaction même de `base:installer` et `base:mettre-a-jour`, branche les sept prises `F_EXT_0_*` sur les bus `M_EXT_0_*`, les compteurs `M_versions`, le réglage `seuil.horizon.engage` et les vingt-deux formules `M_formules` / `REG_parameters`, reprend sans perte les lignes existantes et maintient les sept tables `F_envelope*` synchronisées dans la même transaction PostgreSQL que `M_envelopes*` / `FN_envelope_rules`.
:::

Il n'y a plus **qu'un seul jeu de calculs** : les onze pistons `F_EXT_1` à `F_EXT_5` compilés dans le schéma `"Financement"`. Le fichier `base-de-donnees/objets/10-financement-fn.sql` (auparavant 417 lignes de calculs dupliqués) n'est plus qu'un adaptateur mince sans aucune logique de calcul, qui délègue directement aux pistons `"Financement"."F_EXT_*"` pour les cinq procédures `PROC_FN_*` et les sections consommatrices (`11-budget.sql`, `14-projet-de-vie.sql`, `15-projets-finances.sql`, `20-famille.sql`).

## Les six points de la bascule — tous résolus

{{figure: bascule | Ce qui s'est déplacé lors de la bascule. :: À gauche, l'ancien montage. À droite, le montage effectif en production.}}

1. **Données reprises sans perte.** À chaque `base:mettre-a-jour`, toutes les lignes rechargées dans `M_envelopes*` et `FN_envelope_rules` sont reprises atomiquement dans `"Financement"."F_envelope*"` et vérifiées par `base:verifier` (`F_VIEW_integrity` = 0 anomalie).
2. **Mouvements et formules branchés.** Les sept prises `F_EXT_0_*` lisent directement `M_EXT_0_*`, `M_versions`, `REG_parameters` et les 22 formules `financement.*` (une modification dans Réglages recompile aussitôt `"Financement"."F_PROC_compile_treatments"()`).
3. **Installé et vérifié avec le site.** `m_installer.mjs` appelle `installerFinancement()` dans la même transaction ACID, `m_version.mjs` inclut `f_moteur/` dans l'empreinte de version et `pg_dump` emporte le schéma `"Financement"`.
4. **Une seule transaction conservée.** Object Management garde la main sur la transaction multi-modules (créer un projet et son enveloppe, ou simuler un brouillon `SAVEPOINT`), tandis que les déclencheurs synchrones `TRIG_AFT_FN_miroir_*` tiennent `"Financement"."F_envelope*"` à jour au fil exact de la transaction (et s'annulent avec le `ROLLBACK`).
5. **Lecteurs conservés et graphe O(1) étendu.** `M_FUNC_graphe_sql` suit les appels inter-schémas et les déclencheurs miroirs : le cache `PROC_FN_*` s'invalide automatiquement en O(1) à chaque changement de table source.
6. **Équivalence croisée verrouillée en CI.** Deux nouvelles suites CI (`api/test/f-equivalence-croisee.test.mjs` et `api/test/f-moteur-autonome-ci.test.mjs`) vérifient à chaque PR la concordance au centime près sur les 5 lectures et l'autonomie boîte noire sans aucune table `M_*`.

## Ce qui n'a pas changé

Les adresses, les demandes CHUB, les écrans, les règles des enveloppes et le code `f_` sont restés strictement identiques. C'est la promesse des prises : on a raccordé le vrai moteur SQL sans toucher ni aux applications N3 ni aux écrans.

:::image
Le moteur est désormais raccordé à son propre réservoir et à sa propre injection. La voiture roule exactement pareil pour le conducteur, mais il n'y a plus qu'un seul moteur qui calcule sous le capot.
:::

:::retenir
La bascule est faite : le schéma `Financement` calcule seul pour Forecast, dans la même transaction que le site, sans duplication SQL et sous contrôle CI permanent.
:::

:::detail
**Le pont d'installation :** `base-de-donnees/installation/financement.mjs`. **L'adaptateur mince :** `base-de-donnees/objets/10-financement-fn.sql`. **Les garde-fous CI :** `api/test/f-equivalence-croisee.test.mjs` et `api/test/f-moteur-autonome-ci.test.mjs`.
:::
