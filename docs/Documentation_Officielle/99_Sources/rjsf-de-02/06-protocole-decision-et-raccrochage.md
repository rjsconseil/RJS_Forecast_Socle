---
titre: Critères de maturité et protocole de raccrochage
chapeau: À quel moment précis décider que la Jambe 2 est assez mature pour raccrocher la Jambe 1, comment choisir objectivement entre les modes A, B, C et D, et la séquence non destructive en sept étapes pour revenir à l’architecture complète RJSF-DE-01.
image: le feu vert de fin d’essais en mer et la check-list de sept manœuvres qui réunissent les deux moitiés du navire sans perdre une seule pièce
pieces: `M_VIEW_garanties`, `M_VIEW_orphelins`, `F_VIEW_integrity`, `M_store`, `m_rechargerDepuis`, `SY_users`, `M_interfaces`, `PRG_promotion_checks`
---
## Porte de maturité : quand raccrocher la Jambe 1 ?

Couper temporairement la Jambe 1 n’a de sens que si l’on sait **objectivement** quand la Jambe 2 a rempli son contrat. Le raccrochage se déclenche lorsque la Jambe 2 franchit cette **porte de maturité en six critères mesurables** (tous vérifiables en autonomie complète, sans Jambe 1) :

| # | Critère de maturité de la Jambe 2 | Preuve mesurable attendue | Lot `DE-01` |
|---|---|---|---|
| **1** | **Double socle N2 complet et isolé (`P6`)** | Les `7` N2 historiques greffés (déjà live) + les `6` middlewares `ops-*` N2 enregistrés dans le Moteur `#2`, avec `M_app_signatures`, `M_app_module_params` et `grp_suite_exploitation`. | `LOT-DE-01` |
| **2** | **Sortie universelle & boucle IA opérationnelles** | `CHUB.OPS.EMETTRE` (`RJSF-OPS-EVENT v1.0`), déduplication idempotente, unification Tickets ↔ Incidents (`SLA`/`MTTR`) et bouton d’émission dans `Cadre 1`. | `LOT-DE-02` |
| **3** | **Automatisation MCO autonome** | Démon cron serveur (`pg_try_advisory_lock`), alerting externe, fenêtres de maintenance et suivi 3-2-1/secrets opérationnels 24h/24 sans clic humain. | `LOT-DE-03` |
| **4** | **`Pilotage_Programme_Core` à niveau V1** | Gantt SVG, suivi charge & avancement sur Moteur `#2` (`F_` détaché vers `:3440`), `Cmd+K`, visionneuse PDF, KB `tsvector` et RBAC 4 rôles. | `LOT-DE-04` à `06` |
| **5** | **Outils de maintenance éprouvés sur la Jambe 2 elle-même** | Les 4 familles maintiennent, sauvegardent, restaurent (Game Days) et supervisent réellement l’instance Jambe 2 autonome en conditions réelles. | `LOT-DE-07`–`08` |
| **6** | **Zéro anomalie sur les 3 schémas autonomes** | `npm run base:verifier:jambe2` = `0` anomalie (`garantiesNonValidees: 0`, `liensCasses: 0`, `F_VIEW_integrity: 0`) et toutes les portes CI vertes. | Continu |

:::detail Clés Pivots `PF-*` (section)
`CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `budget` (`PF-J2N-0688`) ; `financement` (`PF-J2N-0692`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Arbre de décision : faut-il raccrocher, et dans quel mode ?

Une fois la porte ci-dessus franchie, la première question est toujours celle de la **valeur ajoutée réelle** — puis quatre questions simples désignent la configuration exacte à inscrire dans `api/data/plateforme-topologie.json` :

0. **Les deux jambes ont-elles besoin d’une capacité inaccessible séparément (SSO natif sans OIDC, `F_` partagé en `UNION ALL`, bus CHUB/SSE unique ou livraison atomique 1 serveur) ?**
   → Si **Non**, conserver la séparation totale (`raccrochage.actif: false`) ou activer uniquement un pont protocolaire (Mode D).
1. **La Jambe 2 doit-elle superviser plusieurs instances Forecast distantes (staging, prod, filiales DSI) et rester disponible même si une Jambe 1 tombe ?**
   → Configurer **`mode: "federe"`** : serveurs physiques séparés avec couplage protocolaire Bi-CHUB.
2. **Sinon, veux-tu livrer une « Plateforme nue DSI » vierge de toute donnée métier historique sur la Jambe 1 ?**
   → Configurer **`mode: "bi-jambe"`** avec `jambe1.modeLivraison: "nue"` (`npm run start:jambe1:nue`).
3. **Sinon (reprise d’une Jambe 1 existante), la charge impose-t-elle d’isoler physiquement les IOPS et la RAM PostgreSQL ?**
   → Configurer **`mode: "jambe2-seule"`** ou **`mode: "jambe1-seule"`** pour exploiter une seule jambe isolée.
4. **Dans tous les autres cas (simplicité maximale, `1` base PG 17, partage synchrone `UNION ALL` de `F_`) :**
   → Configurer **`mode: "bi-jambe"`** *(mode nominal V2.0 déjà exécuté et actif en live 4/4)*.

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `02a_CHUB_Facade_Topo`, `02b_CHUB_Serveur_Auth`.
:::

## Protocole non destructif de raccrochage en sept étapes

Quel que soit le mode retenu parmi A, B ou C (le Mode D ne fusionnant pas les schémas SQL mais branchant un SSO OIDC et les connecteurs distants), le raccrochage de la Jambe 1 à la Jambe 2 suit **sept étapes ordonnées, réversibles et sans aucune perte de données** :

{{figure: sequence-raccrochage-7-etapes | Séquence de raccrochage non destructive en sept étapes vers la plateforme complète RJSF-DE-01. :: Chaque étape est vérifiable indépendamment avant de passer à la suivante ; la sauvegarde 3-2-1 initiale garantit un retour arrière immédiat.}}

1. **Étape 1 · Gel des écritures et double sauvegarde 3-2-1.** Arrêter les serveurs actifs, réaliser un dump binaire horodaté (`.dump` + empreinte SHA-256) de la base Jambe 2 (`"Program"` + `"Operations"` + `"Financement"`) et, si elle existe déjà, de la base Jambe 1 (`public`), et tester la lisibilité des dumps avant toute manipulation.
2. **Étape 2 · Alignement exact des versions `M_`, `F_` et des catalogues.** Vérifier que la Jambe 1 et la Jambe 2 pointent sur le même commit `main`, la même version de `@rjs/moteur-site` (`M_`), de `f_moteur/` (`F_`), des formules `M_formules` et des textes `RJSF TM`. Si la Jambe 1 est plus ancienne, exécuter `npm run base:mettre-a-jour` sur un clone de test d’abord.
3. **Étape 3 · Installation ou vérification du socle Jambe 1 (`public`).** En **Mode C**, installer un schéma `public` nu (`11` modules `N0`–`N2`, `0` app N3 métier) ; en **Mode A/B**, vérifier l’intégrité du `public` existant (`M_VIEW_garanties = 0`, `M_VIEW_orphelins = 0`).
4. **Étape 4 · Réconciliation des identités SSO (`SY_users` / `SY_credentials`).**
   - En **Mode C** : copier les comptes `SY_users` + `SY_credentials` de `"Program"` vers `public` en préservant **100 % des UUIDs `usr_*`**, puis vider `SY_credentials` dans `"Program"` (qui redevient une simple projection SSO sans secrets).
   - En **Mode A/B** : établir la table de correspondance des emails présents des deux côtés ; pour les comptes opérateurs uniquement présents dans `"Program"`, les insérer tels quels dans `public` ; pour les doublons d’email, migrer soit le `user_id` (et `j2::user_id` dans `"Financement"`), soit séparer le compte exploitant.
5. **Étape 5 · Détachement Financement J2 & démarrage des 2 Pivots Autonomes (Option 3A & Option B).** Vérifier `npm run base:detacher-financement-jambe2`, installer `npm run base:installer:financement` (`:3440`, `externalViewDeps = 0`) et `npm run base:installer:2iam` (`:3430`, schéma `"2IAM"`).
6. **Étape 6 · Bascule déclarative via `api/data/plateforme-topologie.json` (`rjs-plateforme-topologie-v2`).** Choisir le `mode` (`bi-jambe`, `jambe2-seule`, `jambe1-seule`, `federe`), valider par `npm run topologie:verifier`, puis lancer `npm start` (4 upstreams `:3410/:3420/:3430/:3440`).
7. **Étape 7 · Certification atomique des 5 schémas et santé Bi-CHUB 4/4.** Vérifier `GET /healthz` (`upstreams: 4, healthy: 4`), `F_VIEW_integrity = 0`, `2M_VIEW_integrite = 0`, `npm run controle:moteur2iam` et `npm run base:verifier:jambe2`. *(Ce runbook a été exécuté et validé en V2.0 ; il demeure le guide de référence des déploiements DSI.)*

:::retenir
Raccrocher la Jambe 1 n’est pas une réécriture : c’est une **manœuvre d’amarrage en sept étapes** dont la difficulté principale (les identités SSO) est parfaitement circonscrite déjà validée en live V2.0 (Bi-CHUB 4/4) avec SSO zéro-secret et détachement complet de Financement hors de la Jambe 2 (`:3440`).
:::

:::detail Clés Pivots `PF-*` (section)
`M_formules` (`PF-J2M-0650`) ; `SY_users` (`PF-J2M-0677`) ; `SY_credentials` (`PF-J2M-0676`) ; `api/src/server.mjs` (`PF-CHS-0028`) ; `M_interfaces` (`PF-J2M-0651`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `02b_CHUB_Serveur_Auth`.
:::
