---
titre: Les limites connues
chapeau: Un manuel de référence dit aussi ce que le Moteur ne fait pas, ou fait autrement qu'on pourrait le croire. Voici ce que la lecture complète du code et de la base a montré.
---
## Comment lire ce chapitre

Ces points ont été relevés le 25 décembre 2026 en comparant le code, la base installée et la documentation. Au **26 décembre 2026 (Lot 2)**, cinq des six points techniques ont été refermés ; ils sont maintenus ci-dessous avec leur statut résolu afin de garder la trace de ce qui a changé.

## Points refermés au 26 décembre 2026 (Lot 2)

**Les passages d'état sont désormais gardés des deux côtés.** Les 16 déclencheurs `M_TRIG_transition_*` (`M_PROC_attacher_triggers_transitions`) sont attachés à l'installation de la base Forecast. Un `UPDATE` SQL direct violant `M_transitions` est rejeté par PostgreSQL (`SQLSTATE 23514`), même hors Object Management.

**Les seuils de la jauge se règlent partout.** Les calculs SQL de Budget partagé (`19-budget-partage.sql`) et de Budget Famille (`20-famille.sql`) lisent désormais dynamiquement `seuil.jauges` via `M_FUNC_reglage` (repli d'usine 50 / 75 / 90 %). Un changement dans Réglages s'applique immédiatement à toutes les applications.

**Le journal dispose d'une rétention maîtrisée.** La procédure `M_PROC_archiver_journal` (avec mode `dry_run` et garde `< 7` jours) et le réglage `moteur.journalRetentionJours` (défaut `0` = tout garder sans suppression, ou `≥ 7` jours) sont reliés au travail de la nuit (`scripts/exploitation/nuit.mjs`).

**Une seule version de PostgreSQL partout.** Les quatre tâches automatiques de l'intégration continue (`.github/workflows/ci.yml`) tournent désormais sur **PostgreSQL 17**, comme le poste d'exploitation.

**Les commentaires résiduels ont été nettoyés.** Les mentions historiques `PARAM_*` et `outils.` dans les fichiers du moteur (`api/src/moteur/`, `base-de-donnees/schema/`) ont été alignées sur `M_*`.

:::detail Clés Pivots `PF-*` (section)
`M_PROC_attacher_triggers_transitions` (`PF-J1M-0433` · `PF-J2M-0444`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `19-budget-partage.sql` (`PF-J1N-0540` · `PF-J2M-0923`) ; `20-famille.sql` (`PF-J1A-2179`) ; `M_FUNC_reglage` (`PF-J1M-0414` · `PF-J2M-0425`) ; `M_PROC_archiver_journal` (`PF-J1M-0432` · `PF-J2M-0443`) ; `moteur.journalRetentionJours` (`PF-J1N-0046` · `PF-J2N-0708`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03c_J1_Socle_N0_N2`.
:::

## Une frontière à surveiller

**L'isolation est vérifiée par les imports.** Le contrôle automatique garantit qu'aucun fichier du Moteur n'importe un module du site. Il ne voit pas les mots. Quelques réglages livrés avec le Moteur portent encore un libellé du produit, et les outils d'introspection des écrans connaissent l'emplacement de l'interface.

**L'installateur du site reste séparé de celui du Moteur seul.** `m_installer.mjs` assemble le Moteur et le site Forecast ensemble. Pour toute autre application, c'est `m_autonome.mjs` (`m_installerAutonome`, `m_rechargerDepuis`, `m_desinstallerAutonome`) qui sert de point d'entrée unique.

:::retenir
Une limite connue n'est pas une panne : une fois nommée avec son adresse, elle se referme proprement, un lot après l'autre.
:::

:::detail
**Tous les écarts, avec leur preuve et l'état de la décision :** RJSF-RE-01. **Le constat complet :** le rapport d'audit RJSF-RA-01.
:::

:::detail Clés Pivots `PF-*` (section)
`m_installer.mjs` (`PF-J1M-0256` · `PF-J2M-0267`) ; `m_autonome.mjs` (`PF-J1M-0258` · `PF-J2M-0269`) ; `m_installerAutonome` (`PF-J1M-0291` · `PF-J2M-0302`) ; `m_rechargerDepuis` (`PF-J1M-0292` · `PF-J2M-0303`) ; `m_desinstallerAutonome` (`PF-J1M-0290` · `PF-J2M-0301`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
