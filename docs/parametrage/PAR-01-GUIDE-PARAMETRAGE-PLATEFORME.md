# `PAR-01` — Guide d'Administration et de Paramétrage de la Plateforme

| Champ | Valeur |
| --- | --- |
| **Famille** | Paramétrage (`docs/parametrage/`) |
| **Public cible** | Administrateur fonctionnel, paramétreur produit, exploitant |
| **Strates couvertes** | `S3` (Réglages `REG_*`, `M_app_module_params`) · `S4` (`M_interfaces`, `CHUB.ADMIN.*`) · `S5`–`S6` (RJSF TM, écrans `/admin` & `/reglages`) |
| **Statut** | **Officiel V3.0** — Référence didactique alignée sur le catalogue vivant (`controle:pilotage`) |
| **Documents liés** | [Applications et services](../socle/APPLICATIONS-ET-SERVICES.md) · [RJSF Texte Management](../socle/rjsf-texte-management.md) · [Tome 0](../socle/Tome0-DOCUMENTATION-CHUB.md) · [Tome 8](../socle/Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) |

---

## 1. Comment fonctionne le paramétrage dans RJS Forecast

RJS Forecast sépare strictement **le code** (invariant) du **comportement fonctionnel** (paramétrable à chaud, sans redéploiement). L'ensemble des paramètres est vérifié en CI par `npm run controle:pilotage -- --verifier` : **chaque paramètre possède un nom clair, une description et une page d'écran dédiée**.

```mermaid
flowchart LR
  D["1. Défaut du code\n(services.mjs & parametres.mjs)"] --> G["2. Réglage global du site\n(REG_parameters · /reglages/*)"]
  G --> A["3. Spécialisation par application\n(M_app_module_params · /admin/<Module>)"]
  A --> SSE["Propagation temps réel SSE\n(/api/chub/flux) + invalidation cache"]
  A --> J["Traçabilité intégrale\n(REG_settings_journal + REG_settings_snapshots)"]
```

### 1.1 Hiérarchie des sources et sécurité avant changement
- **Résolution à 3 niveaux** : la valeur par défaut du code est surchargée par le réglage global du site (`REG_parameters`), lui-même spécialisable **par couple `(application N3, module service N2)`** dans **`M_app_module_params`**.
- **Concurrence et traçabilité** : toute modification porte une révision optimiste (`expectedRevision`), est journalisée dans **`REG_settings_journal`** (date, auteur, ancienne et nouvelle valeur) et peut être annulée par **retour à l'origine**.
- **Filet de sécurité — Points de restauration (`/reglages/historique`)** : avant toute campagne de paramétrage importante (activation d'une évolution métier, retouche de formule ou de vocabulaire), créer un **point de sauvegarde** (**`REG_settings_snapshots`**). La restauration d'un point rétablit en une transaction l'ensemble des réglages capturés.

---

## 2. Administrer les modules (`/admin/<Module>`) et les interfaces (`/admin/interfaces`)

### 2.1 Pages de configuration par module (`/admin`)
Depuis **`/admin`**, chaque module de la plateforme (`N0` à `N3`) est cliquable et ouvre sa propre fiche `/admin/<Module>` (ex. `/admin/Financement`, `/admin/Budget`, `/admin/Patrimoine`, `/admin/Cycle`, `/admin/mon-projet-de-vie`, `/admin/Famille`, ainsi que les modules Jambe 2 `programme`, `exp`, `forge` et les 14 middlewares N2 `ops-*`/`dev-*`). On y règle :
1. **Les paramètres globaux du module** (ex. taux annuels standard des types d'actifs, méthode de valorisation par défaut) ;
2. **Les paramètres modulables par application** (une ligne par application appelante : `mon-projet-de-vie`, `famille`, `financer`…), permettant d'activer une capacité pour une application sans impacter les autres ;
3. **Les groupes d'applications `N3`** autorisant deux applications à s'appeler entre elles (`M_app_groups`).

### 2.2 Choisir l'interface active (`/admin/interfaces` · table `M_interfaces`)
La porte d'entrée unique **`/forecast`** lit la table statique `M_interfaces` (règle d'unicité : **exactement une ligne à `actif = true`**) et charge l'interface active à l'intérieur de la coquille neutre. Six interfaces (`id = 2..7`) sont enregistrées (`bpm-astra`, ancien `id = 1`, a été supprimée) :

| `id` | Code interne | Rôle | Interface | Usage principal |
| :-: | --- | --- | --- | --- |
| `2` | `mon-projet-de-vie` | `standard` | **Mon projet de vie** | Interface standard par défaut orientée vie quotidienne (repli automatique garanti) |
| `3` | `famille` | `specifique` | **Budget Famille** | Application foyer multi-utilisateurs (votes, conseils, projets communs) |
| `4` | `financement` | `specifique` | **Financement** | Interface vitrine du Moteur de Financement `F_` |
| `5` | `programme` | `specifique` | **Pilotage Programme** | Pilotage programme & portail des outils (Jambe 2) |
| `6` | `maintenance` | `specifique` | **Maintenance** | Installations, réglages, catalogue (Jambe 2) |
| `10` | `mco` | `specifique` | **MCO** | Sauvegarde, incidents, ordonnanceur (Jambe 2) |
| `11` | `supervision` | `specifique` | **Supervision** | Alertes, disponibilité, performances (Jambe 2) |
| `7` | `forge` | `specifique` | **Forge Forecast** | Atelier de création et d'industrialisation d'applications N3 (Jambe 2) |

- **Depuis l'interface** : ouvrir `/admin/interfaces` et activer l'interface voulue par son numéro (`2..7`).
- **Directement en base (exploitation)** : `CALL "M_PROC_activate_interface"(2);` (bascule atomique garantissant une seule ligne active).

---

## 3. Matrice d'activation des 5 évolutions métier paramétrables (A à E)

Toutes les évolutions métier avancées sont **inactives par défaut** afin de préserver à l'identique le comportement nominal des applications existantes. Elles s'activent indépendamment, application par application, depuis `/admin/<Module>` :

| Évolution | Clé de paramètre | Page d'administration | Défaut | Effet une fois activée | Parcours MPV conditionnel |
| :-: | --- | --- | :-: | --- | --- |
| **A · Actifs patrimoniaux** | `patrimoine.actifsActifs` | `/admin/Patrimoine` | `false` | Active `PT_assets` / `PT_asset_valuations`, les 3 modes d'acquisition (patrimoine seul, budget seul, mixte), la valorisation signée par type (`M_FUNC_asset_value`) et la séparation Liquidités / Actifs / Total. | Panneau interactif **Liquidités et actifs** dans *Patrimoine* (ajouter, réévaluer, modifier, céder). |
| **A · Mode investissement** | `financement.modeInvestissementActif` | `/admin/Financement` | `false` | Autorise `projectKind = 'investment'` sur les projets de la vie (enveloppe d'investissement distincte de la consommation). | Disponible sur les commandes projet `CHUB.PROJETS.CREER`. |
| **A · Méthode & taux actifs** | `patrimoine.methodeValorisationActifs` + `patrimoine.tauxActif.<type>` (7 types) | `/admin/Patrimoine` | `'compound'` · `+2 %` immo, `+4 %` placement, `+1 %` valeur, `0 %` autre, `−10 %` équipement, `−15 %` véhicule, `−25 %` informatique | Définit la courbe d'appréciation/dépréciation par défaut de chaque type d'actif (surchargeable actif par actif). | Affiché dans le sélecteur de type d'actif de *Patrimoine*. |
| **B · Réservation prévisionnelle** | `financement.reserverEnveloppeSurPrevu` | `/admin/Financement` | `false` | Intègre le reste non dépensé d'une enveloppe dans le solde prévu du cycle dès sa réservation, avec déduction automatique des règlements (zéro double comptage). | Automatique dans les chiffres de *Mon quotidien* et *Directives*. |
| **C · Étalement multi-cycles** | `financement.etalementActif` | `/admin/Financement` | `false` | Permet de provisionner une enveloppe sur `N` cycles (`spread`), d'alimenter les directives et d'isoler l'épargne affectée à chaque clôture avec libération automatique au règlement. | Cases `spread` dans le formulaire d'enveloppe d'un projet + tuile **Provisionné (étalement)**. |
| **D · Consolidation multi-budgets** | `budget.consolidationActive` | `/admin/Budget` | `false` | Active la vue consolidée `consolidated=true` de `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` (`PROC_MB_impact_consolidation`, contrôle `C05` sans double comptage des enveloppes). | Disponible sur les lectures d'impact budgétaire. |
| **E1 · Cadences multi-fréquences** | `cycle.cadencesAutorisees` + `cycle.cadenceCycleDefaut` | `/admin/Cycle` | `'monthly'` | Autorise `monthly,quarterly` ou `weekly,biweekly,monthly,quarterly` pour la cadence du cycle (figée dès la première clôture). | Sélecteur **Cadence du cycle** dans *Clôturer › Réglages du cycle*. |
| **E2 · Catégories de charges** | `budget.categoriesChargesActives` | `/admin/Budget` | `false` | Active la sous-classification par catégories (`MB_charge_categories`) sous chaque poste de dépense. | Exposé via `CHUB.BUDGET.MW.CATEGORIES.*` (`LISTER`, `CREER`, `MODIFIER`). |

### 3.1 Les 6 leviers historiques du module Financement (`/admin/Financement`)
En complément de A, B et C, `/admin/Financement` règle finement le comportement du Moteur `F_` pour chaque application, dans la jambe où elle tourne (chaque jambe a sa copie du moteur ; le moteur autonome répond sur `:3440`) :
- `financement.allowMultiplePendingOverruns` : autoriser plusieurs demandes de dépassement en attente simultanées (`false` pour BPM, `true` pour Famille) ;
- `financement.overrunBillingMode` : consolidation des dépassements en fin de cycle (`cycle`) ou immédiate (`immediate`) ;
- `financement.overrunFundingSource` : provenance des dépassements (`cycle` ou `patrimoine`) ;
- `financement.allowZeroAllocation` : autoriser une enveloppe à `0 €` ;
- `financement.subItemReservationMode` : mode de réservation par sous-élément (`declared` ou `on-demand`) ;
- `financement.releaseOnInactive` : libération automatique de la part inutilisée quand une tâche est terminée.

---

## 4. Paramétrer les calculs et formules (`/reglages/calculs` · `M4`)

- **Catalogue administré** : les métriques (`bpm.*`, `famille.*`, etc.) sont évaluées côté PostgreSQL par `@formule(...)` (`M_treatments`).
- **Opérateurs et fonctions admis** : `+`, `-`, `*`, `/`, parenthèses, comparaisons, `si(cond, alors, sinon)`, `siInconnu(x, repli)`, `min(...)`, `max(...)`, `abs(x)`, `arrondi(x, n)`.
- **Règle d'or `null ≠ 0`** : une donnée inconnue (`null`) se propage dans les calculs et ne se transforme jamais silencieusement en `0` ; seul `siInconnu(...)` explicite un repli.
- **Aperçu avant enregistrement** : l'éditeur appelle `CHUB.ADMIN.METRIQUES.APERCU.SIMULER` sur le profil actif pour comparer l'ancienne et la nouvelle valeur avant toute écriture.
- **Immutabilité des clôtures** : modifier une formule n'altère jamais les résultats déjà figés dans `M_closures` / `M_snapshots` ; l'écart entre la formule de l'époque et la formule courante reste lisible par comparaison.

---

## 5. Paramétrer les textes, le vocabulaire et les interfaces (`RJSF TM`)

Depuis **`/reglages/textes`** (détail complet dans [RJSF Texte Management](../socle/rjsf-texte-management.md)) :
1. **Dictionnaire du socle (`/reglages/rjsf-termes`)** : chaque notion clé possède une clé générique stable (`TS_Poste`, `TS_Cycle`, `TS_Patrimoine`, `TS_Enveloppe`…), son genre et son pluriel. Renommer un terme met instantanément à jour toutes les phrases qui l'emploient, avec accords grammaticaux automatiques (`{terme:TS_Cycle|du}`, `{terme:TS_Cycle|pluriel}`). Un terme employé par au moins une phrase ne peut pas être supprimé.
2. **Héritage Standard → Fork d'interface (`/reglages/rjsf-interfaces`)** : le catalogue standard alimente toutes les interfaces ; chaque interface spécifique ne surcharge que ses écarts de formulation.
3. **Vocabulaire et verbes (`/reglages/vocabulaire`)** : fixe la liste des mots du produit et les 16 verbes officiels des actions.

---

## 6. Formats, seuils, droits RBAC et procédures sensibles

- **Formats et listes (`/reglages/formats`)** : devise, séparateurs, décimales, formats de date et libellés des listes fermées du site (répercutés immédiatement sur tous les pipes Angular).
- **Seuils et paramètres globaux (`/reglages/parametres`)** : bornes numériques de validation, seuils d'alerte de plafonds, liste `bpm.chargesIndispensables`, composition `bpm.tableauDeBord`.
- **Droits par famille (`/reglages/droits`)** : contrôle d'accès fin `voir` / `régler` par famille de réglages et par profil (un utilisateur non administrateur lit les formats et les noms mais ne modifie aucun réglage sans droit explicite).
- **Champs figés (`PT_corrections`)** : le point de départ et la date d'ouverture du patrimoine se corrigent uniquement par la procédure tracée dédiée (qui enregistre motif, ancienne valeur, nouvelle valeur et date) sans jamais réécrire silencieusement l'historique.
- **Export / Import d'une configuration (`/reglages/historique`)** : `CHUB.ADMIN.REGLAGES.EXPORTER` produit un instantané JSON portable de tous les réglages ; `CHUB.ADMIN.REGLAGES.IMPORTER` valide chaque clé et réapplique l'ensemble atomiquement sur un autre environnement.
