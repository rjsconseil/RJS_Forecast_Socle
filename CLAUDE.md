# Règles du dépôt pour Claude

- Langue : français ; tutoyer Roosevelt.
- Annoncer le mode (socle ou section) avant chaque fonctionnalité ; jamais les deux dans une PR (voir docs/sections/).
- PostgreSQL est le seul moteur. Ne jamais lancer de tests, e2e ou seeds contre la vraie base PostgreSQL de Roosevelt :
  ils ouvrent des bases d'essai jetables dans `SOCLE_PG_URL_ESSAIS` (base de test, voir `base-de-donnees/installation/base-essai.mjs`).
- **Installation de la base à part** : tout ce qui met en place la base (objets SQL, déclaration du schéma, installateur,
  sauvegardes) vit dans `base-de-donnees/`. Le site (`api/`) ne fait **aucune DDL**. Quand la base change : modifier
  `base-de-donnees/`, puis réinstaller et recharger (`npm run base:mettre-a-jour`) ; les tests réinstallent tout à chaque
  fois. Voir [base-de-donnees/README.md](base-de-donnees/README.md).
- **Noms des objets en base : sorte puis section** — `PROC_<SEC>_…`, `FUNC_<SEC>_…`, `VIEW_<SEC>_…`, `TRIG_PRE_<SEC>_…`
  (avant écriture), `TRIG_AFT_<SEC>_…` (après), `TRIG_UPD_<SEC>_…` (sur mise à jour) ; boîte à outils `outils."FUNC_…"`.
- SQL : jamais de `SELECT *`, paramètres typés (`$2::date`), filtres standard de `base-de-donnees/objets/00-filtres.sql`, `LEFT JOIN`
  seulement pour garder des lignes sans correspondance, un bloc de commentaire fonctionnel au-dessus de chaque requête,
  clé primaire sur chaque table, vrais types (date, timestamptz, bigint, integer).
- **Calculs en base : toujours une procédure de section au mécanisme commun** (entrées, empreinte, résultat enregistré
  en arrière-plan, boîte à outils `outils`, lot par section, une procédure par fonctionnalité de page, entrées externes
  en `input_…`). Voir [docs/PROCEDURES.md](docs/PROCEDURES.md). Garde-fou : `npm run controle:procedures` (procédures,
  noms, aucune DDL dans le site).
- Chaque PR qui touche au SQL joint ses relevés sur la copie : lignes et valeurs avant/après, EXPLAIN ANALYZE.
