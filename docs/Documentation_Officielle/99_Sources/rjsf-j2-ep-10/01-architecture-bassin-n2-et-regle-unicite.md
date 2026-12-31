---
titre: Architecture du bassin N2 ordonné et loi 1 ligne = 1 N2
chapeau: Anatomie de l’application N3 /forge, séparation stricte transverses communes / lignes de service métier, budget performance et bouclier Gel Jambe 1.
pieces: EP_FID_ids, EP_IAM_action_logs
---

## L’application N3 `forge` : orchestrateur pur à 5 écrans

Dans `api/src/modules/forge/index.mjs`, l’application N3 **`forge`** (`level: 3`, `id2iam: 'N3FRG252END'`) ne contient aucune logique métier propre et ne possède aucune table SQL directe. Ses **5 écrans Angular** (`web/src/app/forge/forge.application.ts`) délèguent chaque commande à l’une de ses **5 lignes de service N2** :

1. **`/forge`** (`ForgeCataloguePage`) : vue globale des applications N3, audit Living Mirror et conformité.
2. **`/forge/creer`** et **`/forge/modifier/:code`** (`ForgeFormulairePage`) : création/modification déclarative d’une application N3 et de ses lignes de service 1:1 en Dry-Run → Appliquer.
3. **`/forge/manuel`** (`ForgeManuelPage`) : consultation du Manuel Utilisateur 2IAM RAM, génération/synchro `0 → 1` des IDs et contrôle de cohérence `VCI`.
4. **`/forge/chub`** (`ForgeChubPage`, `N3FRG392END`) : Console Paramètres & Multi-Instances CHUB (4 colonnes + cellules).
5. **`/forge/journal-2iam`** (`ForgeLogsPage`) : consultation horodatée du journal Back-Office `EP_IAM_action_logs`.

## Le bassin N2 ordonné (transverses d’abord, lignes 1:1 ensuite)

Dans `api/src/modules/exploitation/index.mjs`, les modules N2 du bassin Forge respectent un ordre de chargement strict (**transverses en premier, lignes métier ensuite**), gouverné par deux lois vérifiées statiquement et à l’exécution (`shared/produit/forge-contrats.mjs`) :

- **Loi R1 — « 1 ligne de service = 1 N2 unique »** : toute application N3 déclare au moins une ligne de service ; chaque ligne est portée par **un seul module N2 métier unique** ; deux lignes ne peuvent jamais partager ni le même code ni le même module N2.
- **Loi R2 — Zéro appel direct N3 → N2 transverse** : `forge` déclare `dependsOn` exclusivement sur ses 5 lignes métier (`dev-fab-*`) ; seuls les modules N2 peuvent consommer les transverses.

| Strate N2 | Module & Trigramme | Rôle exact dans l’atelier Forge |
| --- | --- | --- |
| **Transverse plateforme** | `ops-2iam` (`IAM`) | Cache RAM `< 1 ms` Manuels/IDs + journal SQL `EP_IAM_action_logs` |
| **Transverse commune** | `dev-introspection` (`INT`) | Inventaire RAM des N3, manifestes `lignes-service/*.json` et audit Living Mirror |
| **Transverse commune** | `dev-generateur` (`GEN`) | Protocole 3 temps (`Dry-Run → Application atomique → Vérification`) + bouclier Gel Jambe 1 |
| **Transverse commune** | `dev-val-coherence-ids` (`VCI`) | Audit regex/AST Base ↔ Code ↔ Pool JSON (`0` orphelin, continuité séquences) |
| **Ligne #1 (1:1)** | `dev-fab-applications` (`FAP`) | Vue globale, simulation, création/modification d’apps N3, lecture Manuel & Logs |
| **Ligne #2 (1:1)** | `dev-fab-lignes-n2` (`FLG`) | Catalogue transverses, simulation/application de lignes N2, audit conformité |
| **Ligne #3 (1:1)** | `dev-fab-2iam-ids` (`FID`) | Génération PG 17 (`sync = 0`), catalogage Forge, synchro Pool JSON (`0 → 1`) |
| **Ligne #4 (1:1)** | `dev-fab-maj-code-ids` (`FMI`) | Réinit séquences N3/N2, simulation/MAJ mono-passe du code source, audit `VCI` |
| **Ligne #5 (1:1)** | `dev-fab-chub` (`FCH`) | Console paramètres CHUB 4 colonnes et topologie multi-instances / cellules |

{{figure: bassinForgeN3N2 | Architecture du bassin N2 ordonné de Forge Forecast :: Application stricte des lois R1 (1 ligne = 1 N2) et R2 (0 appel direct N3 → transverse).}}

## Budget performance transverses et bouclier Gel Jambe 1

`PERFS_TRANSVERSES_N2` distingue les **`transverse_commune`** (propres à une application N3, à privilégier : `INT` score `2`, `VCI` score `3`, `GEN` score `5`) des **`transverse_plateforme`** (à limiter au structurant : `ops-2iam` score `2`, `ops-savoir` score `5`, `ops-etats-outils` score `7`, `financement` score `8`). La fonction `evaluerImpactPerformanceTransverses` émet automatiquement une alerte si une ligne cumule plus de 3 transverses ou sollicite un transverse `lourd`.

En parallèle, `dev-generateur` applique la liste fermée **`PREFIXES_INTERDITS_GEL_JAMBE1`** (`m_moteur/base-de-donnees/`, `m_moteur/api/`, `m_moteur/shared/`, `mon-projet-de-vie/`, `famille/`, `financer/`, `api/src/modules/index.mjs`, `chub-catalogue.mjs`, `server.mjs`, `app.routes.ts`) : toute tentative d’écriture touchant un fichier scellé de la Jambe 1 est refusée avant écriture disque.
