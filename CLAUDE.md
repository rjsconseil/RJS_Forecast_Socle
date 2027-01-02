# Règles du dépôt pour Claude

- Langue : français ; tutoyer Roosevelt.
- Annoncer le mode (socle ou section) avant chaque fonctionnalité ; jamais les deux dans une PR (voir docs/sections/).
- **Documentation officielle V3** : `docs/Documentation_Officielle/` (onze documents, liste unique dans `99_Sources/outils/corpus.mjs`). Un
  changement qui rend un document faux corrige son chapitre dans `99_Sources/`, puis `npm run docs:officielle:construire` et
  `npm run docs:officielle:repertoire` ; aucun autre PDF dans ce dossier. Garde-fou : `npm run docs:officielle:verifier`.
- PostgreSQL est le seul moteur. Ne jamais lancer de tests, e2e ou seeds contre la vraie base PostgreSQL de Roosevelt :
  ils ouvrent des bases d'essai jetables dans `SOCLE_PG_URL_ESSAIS` (base de test, voir `m_moteur/base-de-donnees/m_test_database.mjs`).
- **Installation de la base à part** : tout ce qui met en place la base (objets SQL, déclaration du schéma, installateur,
  sauvegardes) vit dans `base-de-donnees/`. Le site (`api/`) ne fait **aucune DDL**. Quand la base change : modifier
  `base-de-donnees/`, puis réinstaller et recharger (`npm run base:mettre-a-jour`) ; les tests réinstallent tout à chaque
  fois. Voir [base-de-donnees/README.md](base-de-donnees/README.md).
- **Préfixe absolu du moteur (`M_` / `m_`) et transmission (`M_EXT_`)** : tous les objets du moteur vivent sur le schéma
  courant (`current_schema()`, zéro schéma `outils`) sous le préfixe absolu **`M_`** (`M_tables`, `M_FUNC_*`, `M_PROC_*`,
  `M_VIEW_*`, `M_TRIG_*`, `M_EXT_*`), qui surpasse les préfixes de sorte. Hors périmètre moteur (`m_moteur/api/`,
  `m_moteur/shared/`, `m_moteur/base-de-donnees/`), aucun nom custom ne peut commencer par `M_` ou `m_`, et le moteur n'importe
  jamais `modules/` ni `produit/`. Ses noms sont **en anglais**, comme ceux du moteur `F_` ; anciens noms français :
  [docs/socle/MOTEUR-NOMS-ANGLAIS.md](docs/socle/MOTEUR-NOMS-ANGLAIS.md). Garde-fou : `npm run controle:moteur -- --verifier`. Voir
  [docs/socle/MOTEUR-M-EXT.md](docs/socle/MOTEUR-M-EXT.md).
- **Moteur de Financement (`F_` / `f_`, pistons `F_EXT_`)** : mêmes règles, dans un seul dossier, `f_moteur/`, et un schéma PostgreSQL
  à part, `Financement`. Hors de ce dossier, aucun nom ne commence par `F_` ou `f_`, en base comme dans le code ; seuls les
  branchements `F_EXT_*` sont permis. Il n'importe que lui-même et Node : ni le moteur `M_`, ni le produit. Un organe de plus = sa fiche
  dans `f_moteur/shared/f_organs/` et une ligne dans `f_manifest.mjs`. Garde-fou : `npm run controle:moteur -- --verifier`.
- **Vocabulaire du moteur** (Roosevelt) : « le Moteur » = deux couches, la partie de la base préfixée `M_` (étages
  compris) et le « m_shell », toute sa couche JS `m_` ; « Moteur Général » = sa fondation de calcul, adaptable à toute application ;
  « Moteur Forecast » = sa partie prévision. Son programme, compris dedans sans préfixe `M_` : les cinq tables
  `REG_` et `SY_creation_requests`. Les autres tables n'en font pas partie. Voir [docs/socle/MOTEUR-M-EXT.md](docs/socle/MOTEUR-M-EXT.md).
- **Appels signés** : une application (niveau 3) appelle ses services par `socle.modules`, le socle signe et contrôle. Un service
  ne nomme jamais une application : il lit `socle.configService(etat, ctx)`. Tout module a sa page `/admin/<Module>`. Voir
  [docs/socle/APPLICATIONS-ET-SERVICES.md](docs/socle/APPLICATIONS-ET-SERVICES.md).
- **Inscrire une application (niveau 3) : une seule fiche**, `shared/applications/<app>.json` ; aucune liste centrale ni aucun test ne la nomme.
  Voir [docs/APPLICATIONS.md](docs/APPLICATIONS.md).
- **Interfaces d'exploitation en poupées russes** (Programme, ses sœurs, et ses unions Maintenance, MCO, Supervision) : plateforme, suite, application, famille, outil,
  bloc ; chacune ne connaît que celle qui la contient. Un écran = un outil dans la fiche `<app>.application.ts` ; un lien nomme
  l'outil, jamais son adresse. Garde-fou : `npm run controle:poupees -- --verifier`. Voir
  [docs/socle/POUPEES-RUSSES.md](docs/socle/POUPEES-RUSSES.md).
- **Plusieurs CHUB** : un CHUB = un lot d'applications sur sa pile complète (services, moteur du site, copie du moteur de
  Financement), déclaré dans `chubs` de la topologie. La jambe 2 ne lit jamais les tables d'un CHUB : elle passe par l'annuaire
  (`shared/exploitation/identity-directory.mjs`). Voir [docs/socle/MULTI-CHUB.md](docs/socle/MULTI-CHUB.md).
- **Noms des objets métier en base : sorte puis section** — `PROC_<SEC>_…`, `FUNC_<SEC>_…` (aucune vue métier),
  `TRIG_PRE_<SEC>_…` (avant écriture), `TRIG_AFT_<SEC>_…` (après), `TRIG_UPD_<SEC>_…` (sur mise à jour).
- SQL : jamais de `SELECT *`, paramètres typés (`$2::date`), filtres standard de `base-de-donnees/objets/00-filtres.sql`, `LEFT JOIN`
  seulement pour garder des lignes sans correspondance, un bloc de commentaire fonctionnel au-dessus de chaque requête,
  clé primaire sur chaque table, vrais types (date, timestamptz, bigint, integer).
- **Calculs en base : toujours une procédure de section au mécanisme commun** (`M_PROC_declare_treatment` avec macros
  `@formule` pré-compilées en `LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan`,
  `M_PROC_declare_procedure` auto-générant `<SEC>_res_*`, `PROC_<SEC>_*` statique pré-planifiée, `PROC_<SEC>_lot` et
  `M_readings`, invalidation O(1) via `M_versions`, ouverture 2-RTT `M_PROC_open_batches`). Voir
  [docs/PROCEDURES.md](docs/PROCEDURES.md) et [docs/socle/MANUEL-TECHNIQUE-MOTEUR.md](docs/socle/MANUEL-TECHNIQUE-MOTEUR.md).
  Garde-fou : `npm run controle:procedures` (procédures, noms, aucune DDL dans le site).
- Chaque PR qui touche au SQL joint ses relevés sur la copie : lignes et valeurs avant/après, EXPLAIN ANALYZE.
