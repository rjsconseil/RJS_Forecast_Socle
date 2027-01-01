---
titre: Les limites connues
chapeau: Un manuel de référence dit aussi ce que le Moteur ne fait pas, ou fait autrement qu'on pourrait le croire. Voici ce que la lecture complète du code et de la base a montré.
---
## Comment lire ce chapitre

Ces points ont été relevés le 25 décembre 2026 en comparant le code, la base installée et la documentation. Au **26 décembre 2026 (Lot 2)**, cinq des six points techniques ont été refermés ; ils sont maintenus ci-dessous avec leur statut résolu afin de garder la trace de ce qui a changé.

## Points refermés au 26 décembre 2026 (Lot 2)

**Les passages d'état sont désormais gardés des deux côtés.** Les 16 déclencheurs `M_TRIG_transition_*` (`M_PROC_attach_transition_triggers`) sont attachés à l'installation de la base Forecast. Un `UPDATE` SQL direct violant `M_transitions` est rejeté par PostgreSQL (`SQLSTATE 23514`), même hors Object Management.

**Les seuils de la jauge se règlent partout.** Les calculs SQL de Budget partagé (`19-budget-partage.sql`) et de Budget Famille (`20-famille.sql`) lisent désormais dynamiquement `seuil.jauges` via `M_FUNC_setting` (repli d'usine 50 / 75 / 90 %). Un changement dans Réglages s'applique immédiatement à toutes les applications.

**Le journal dispose d'une rétention maîtrisée.** La procédure `M_PROC_archive_journal` (avec mode `dry_run` et garde `< 7` jours) et le réglage `moteur.journalRetentionJours` (défaut `0` = tout garder sans suppression, ou `≥ 7` jours) sont reliés au travail de la nuit (`scripts/exploitation/nuit.mjs`).

**Une seule version de PostgreSQL partout.** Les quatre tâches automatiques de l'intégration continue (`.github/workflows/ci.yml`) tournent désormais sur **PostgreSQL 17**, comme le poste d'exploitation.

**Les commentaires résiduels ont été nettoyés.** Les mentions historiques `PARAM_*` et `outils.` dans les fichiers du moteur (`m_moteur/api/`, `base-de-donnees/schema/`) ont été alignées sur `M_*`.

## Une frontière à surveiller

**L'isolation est vérifiée par les imports.** Le contrôle automatique garantit qu'aucun fichier du Moteur n'importe un module du site. Il ne voit pas les mots. Quelques réglages livrés avec le Moteur portent encore un libellé du produit, et les outils d'introspection des écrans connaissent l'emplacement de l'interface.

**L'installateur du site reste séparé de celui du Moteur seul.** `m_installer.mjs` assemble le Moteur et le site Forecast ensemble. Pour toute autre application, c'est `m_standalone.mjs` (`m_installStandalone`, `m_reloadFrom`, `m_uninstallStandalone`) qui sert de point d'entrée unique.

## Deux points ouverts au 31 décembre 2026

**La version installée ne surveille pas tous les fichiers.** L'empreinte calculée au démarrage couvre les pièces de la base, mais pas chaque fichier dont une pièce dépend. Un changement oublié par l'empreinte demande de relancer la mise à jour à la main.

**Les reçus sont gardés sept jours.** Le mode d'emploi d'origine en annonçait trente. Ces deux points attendent un outil de mise à niveau sur place, décrit dans RJSF-ST-01.

:::retenir
Une limite connue n'est pas une panne : une fois nommée avec son adresse, elle se referme proprement, un lot après l'autre.
:::

:::detail
**Tous les écarts connus et l'état de chaque décision :** RJSF-ST-01.
:::
