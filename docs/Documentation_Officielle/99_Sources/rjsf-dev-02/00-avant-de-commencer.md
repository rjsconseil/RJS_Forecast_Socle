---
titre: Avant de commencer
chapeau: Pourquoi formaliser complètement l’Interface V1 de Forge Forecast avant de coder les écrans Angular, et comment ce document s’articule avec RJSF-DEV-01 et 2IAM-FC-02.
---

Le présent document **`RJSF-DEV-02`** est le compagnon Front-End, UX et `2IAM` de **`RJSF-DEV-01`** (architecture Back & Bassin N2 de Forge Forecast) et de **`2IAM-FC-02`** (registre certifié des 77 IDs du code).

Son périmètre est volontairement **strict et ciblé** : **uniquement l’interface utilisateur de `Forge Forecast` (`/forge`)**, sur la Jambe 2, **avant toute nouvelle session de codage Angular**.

Il résout quatre constats issus de l’audit de l’existant :
1. **Exploiter à 100 % le Cadre 1 style MPV (`<rjs-suite-shell>`)** : les 4 écrans actuels n’utilisent qu’environ 30 % des capacités natives de la coquille (la boîte à outils droite 5 modules `.astra-rail`, le menu `+ Nouveau`, les bannières d’alerte synchro/VCI et les ponts chiffrés `.astra-bridges` restent à activer) ;
2. **Rendre actionnables 100 % des services Back déjà codés** : génération d’ID (`CHUB.DEV.IDS.GENERER`), changement de statut (`IDS.STATUT`), Dry-Run MAJ code (`MAJ_IDS.SIMULER`), rapport détaillé de cohérence `VCI`, ajout rapide d’une ligne N2 (`LIGNES.*`), KPIs SQL P95 (`LOGS.STATS`) et tiroir de détail (`LOGS.DETAIL`) ;
3. **Formaliser les 2 écrans V1 manquants** : le **Catalogue des Transverses N2 & Budgets Performance** (`/forge/transverses`) et la **Console Paramètres CHUB & Multi-Instances** (`/forge/chub`, 4 colonnes obligatoires `Amont | Aval | Nom du paramètre | Valeur`) ;
4. **Intégrer le Visualiseur d’IDs 2IAM découpé (`<rjs-id2iam-pill>`)** pour rendre instantanément lisible par l’humain un identifiant compact machine (`N2VCI352ANDBACK_...`) sans alourdir la grammaire.

Le classeur Excel compagnon **`01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx`** (dans le même dossier `98_Travail/Forge_Forecast/`) est généré depuis la même source de vérité (`catalogue-ui-v1.mjs`) afin de permettre le filtrage et l’arbitrage rapide avant lancement du code.

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-02 · RJSF-DEV-01 · 2IAM-FC-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF1-0001..PF-IF1-0051` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge).
:::
