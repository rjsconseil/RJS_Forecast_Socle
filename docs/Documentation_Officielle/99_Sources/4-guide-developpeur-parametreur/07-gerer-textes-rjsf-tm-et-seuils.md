---
titre: Gérer les textes RJSF TM, les seuils et la rétention
chapeau: Modifier le vocabulaire, les textes d'interface, les formats d'affichage, les seuils de jauges SQL et la politique de rétention du journal en toute sécurité.
pieces: `M_reglages`, `M_FUNC_reglage`, `M_journal`, `M_PROC_archiver_journal`
---
## RJSF TM : piloter 100 % des textes d'interface

Le module **RJSF TM** (`/reglages/textes` et `/reglages/vocabulaire`) centralise tous les libellés, aides contextuelles et termes du dictionnaire métier (`TS_Cycle`, `TS_Enveloppe`, etc.).

- **En exploitation** : un administrateur peut surcharger un texte ou un terme directement depuis `/reglages/textes` et vérifier immédiatement quelles pages l'utilisent grâce à la **Carte des réglages** (`/reglages/ensemble`, `84` pages, `0` composant orphelin).
- **Dans le dépôt** : toute nouvelle clé de texte s'ajoute dans `api/src/produit/textes/contenus/<domaine>/textes-du-site.json`, puis se compile par `npm run textes:site -- --maj`. Pour renommer une clé existante sans rien casser, utiliser `npm run rjsf:renommer-cle`.
- **Repérage visuel en direct** : ajouter `?reperes=textes` à n'importe quelle URL du site (ou cliquer sur « Repérer ses textes » depuis la Vue d'ensemble) surligne chaque texte affiché avec sa clé exacte.

## Seuils SQL dynamiques (`seuil.jauges`) et formats

Les seuils de vigilance et les formats numériques vivent dans `M_reglages` (éditables depuis `/reglages/parametres` et `/reglages/formats`) :

- **`seuil.jauges`** (repli d'usine `50 / 75 / 90 %`) : lu dynamiquement par PostgreSQL via `M_FUNC_reglage` aussi bien dans *Mon projet de vie* que dans *Budget partagé* (`19-budget-partage.sql`) et *Budget Famille* (`20-famille.sql`). Une modification s'applique instantanément à toutes les jauges de toutes les applications.
- **Taux d'appréciation et de dépréciation d'actifs** : paramétrables par type d'actif patrimonial pour calculer la valeur actualisée dans les projections.
- **Formats et listes système** : décimales de pourcentage, style de date, arrondis de cartes (`controle:formats`, `controle:listes`).

:::detail Clés Pivots `PF-*` (section)
`M_reglages` (`PF-J1M-0605`) ; `M_FUNC_reglage` (`PF-J1M-0414`) ; `19-budget-partage.sql` (`PF-J1N-0540`) ; `20-famille.sql` (`PF-J1A-2179`) — Onglet(s) : `03e_J1_Moteur1_public`, `03c_J1_Socle_N0_N2`, `03b_J1_Apps_N3_Demo`.
:::

## Rétention maîtrisée du journal (`moteur.journalRetentionJours`)

Dans `/reglages/parametres` (ou `/admin/administration`), le réglage `moteur.journalRetentionJours` pilote la purge automatique de `M_journal` exécutée chaque nuit par `scripts/exploitation/nuit.mjs` via `M_PROC_archiver_journal` :

- **`0` (défaut d'usine)** : conservation intégrale de l'historique, aucune ligne supprimée.
- **`7` à `3650` jours** : supprime automatiquement les entrées plus anciennes que la fenêtre choisie, avec garde-fou SQL interdisant toute rétention inférieure à 7 jours.

:::retenir
La page `/reglages/ensemble` (« Vue d'ensemble ») donne la traçabilité bidirectionnelle complète : depuis n'importe quel réglage vers les pages impactées, et depuis n'importe quelle page vers tous ses réglages.
:::

:::detail
Textes et pilotage : `docs/socle/rjsf-texte-management.md`, `web/src/app/reglages/pages/ensemble.page.ts`, `scripts/controle-pilotage.mjs`, `scripts/controle-textes.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`moteur.journalRetentionJours` (`PF-J1N-0046`) ; `M_journal` (`PF-J1M-0596`) ; `scripts/exploitation/nuit.mjs` (`PF-J2S-1035`) ; `M_PROC_archiver_journal` (`PF-J1M-0432`) ; `ensemble.page.ts` (`PF-IFS-0659`) ; `scripts/controle-pilotage.mjs` (`PF-GOU-0027`) ; `scripts/controle-textes.mjs` (`PF-GOU-0021`) — Onglet(s) : `03c_J1_Socle_N0_N2`, `03e_J1_Moteur1_public`, `04d_J2_m_shell`.
:::
