---
titre: Gabarit Cadre 1 (MPV) et Architecture de l’Information
chapeau: Comment Forge Forecast reprend l’ergonomie et la boîte à outils 5 modules de Mon projet de vie tout en gardant sa propre navigation, ses propres écrans et la Frontière #1 intacte.
---
## Principe directeur : style MPV, architecture d’information 100 % Forge

Conformément à la règle actée, **`Forge Forecast`** ne copie ni le menu ni les pages de *Mon projet de vie*. Il hérite **exclusivement du Cadre 1 visuel et ergonomique** (`<rjs-suite-shell>` dans `web/src/app/suite-cadre/`) :
- **Zéro divergence de design** : polices, teintes, cartes, badges, tiroirs (`<rjs-suite-drawer>`), bannières et comportements responsive (`< 768 px`, cibles tactiles `>= 44 px`) sont 100 % standards ;
- **Navigation et rubriques 100 % propres à Forge** : 6 écrans organisés dans l’ordre logique du cycle de fabrication et de contrôle ;
- **Frontière #1 stricte** : les 6 composants `@Component` ne contiennent **aucun calcul métier JS** (`controle:calculs-js = 0`), **aucun texte en dur** (`controle:textes = 0`, 100 % `RJSF TM`), et **aucun appel HTTP direct** (`controle:chub = 0`, 100 % `ForgeAcces` + `ForgeStore`).

{{figure: gabaritMpvForge | Anatomie du Cadre 1 MPV spécialisé pour Forge Forecast :: Les 5 zones de `<rjs-suite-shell>` (bandeau parcours, barre titre `+ Nouveau` + onglets badges, bannière d’alerte, corps 2 colonnes avec boîte à outils droite 5 modules `.astra-rail`, et bandeau Inspecteur 2IAM).}}

:::detail Clés Pivots `PF-*` (section)
`ForgeAcces` (`PF-J2A-0149`) ; `ForgeStore` (`PF-J2A-0150`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::

## Rôle des 5 modules de la boîte à outils droite (`.astra-rail`)

L’activation complète du rail droit MPV est le changement UX le plus impactant de la V1 : elle **désencombre totalement la zone centrale** en déportant filtres, indicateurs de vigilance et raccourcis à droite :

| Module `.astra-rail` | Rôle transversal dans Forge Forecast V1 | Exemples selon l’écran actif |
| :--- | :--- | :--- |
| **1. Priorité / Focus** | Affiche en 2 lignes l’état de santé critique de l’écran courant | Conformité R1/R2/R3 (`/forge`) · **Jauge Budget Perf** (`/forge/creer`) · Voyant `VCI` & nb IDs sync=0 (`/forge/manuel`) · Nb instances CHUB (`/forge/chub`) |
| **2. Actions rapides** | Boutons d’action secondaires taggués `2IAM` (`rjs-page-toolbar`) | `Rafraîchir`, `Simuler MAJ Code`, `Exporter table CHUB`, `Effacer filtres logs` |
| **3. Affiner (Filtres)** | Tous les filtres de la table principale (`[railExtra]`) | Jambe `J1/J2`, Portée `commune/plateforme`, Espace `N3/N2`, Couche `Front/Back`, Sync `0/1`, Catégorie/Amont/Aval CHUB, Statut/Acteur logs |
| **4. Créer (`+ Nouveau`)** | Mêmes actions teintées que le bouton `+ Nouveau` (raccourci `+`) | `+ Nouvelle app N3` · `+ Nouvel ID 2IAM` · `+ Audit Cohérence VCI` · `+ Simuler Topologie CHUB` |
| **5. Aller vers & Santé** | **Ponts chiffrés live (`.astra-bridges`)** + santé moteurs | Cartes cliquables : `6 N3`, `8 Transverses`, `77 IDs (0 attente)`, `CHUB bi-jambe (2 inst.)`, `Logs P95 2,6 ms` + badges `Moteur #2` / `2IAM RAM` |

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2M-0001..PF-J2M-1977` (04e_J2_Moteur2_Prg_Ops) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Bannière d’alerte transverse (`.astra-closing-banner`)

Pour éviter tout oubli en phase de développement, le cadre affiche automatiquement une bannière non bloquante en haut de l’espace de travail dès qu’une des 3 conditions suivantes est vraie :
1. **IDs en attente de synchronisation JSON (`enAttenteSync > 0`)** : *« X identifiant(s) en base à bit 0 — Synchroniser vers le Pool JSON serveur »* (clic direct → `N3FRG192ANDACT_SYNCHRO_IDS_JSON`) ;
2. **Dérive détectée par `VCI` (`coherence.totalAnomalies > 0`)** : *« X anomalie(s) Base ↔ Code détectée(s) — Ouvrir le rapport VCI »* (clic direct → `/forge/manuel`) ;
3. **Violation Living Mirror (`conformiteGlobal === false`)** : *« Non-conformité R1/R2/R3 détectée — Voir le détail »* (clic direct → `/forge`).

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## État de la Zone Tampon (`ForgeStore`) & Visibilité `2IAM`

Conformément à `2IAM-FC-01`, **la Zone Tampon (`ForgeStore`) reste l’unique vérité d’état** partagée entre l’écran humain et l’IA :
- Tout élément désactivé (ex. bouton `Modifier` sur une application de la Jambe 1 gelée, ou `Appliquer CHUB` avant Dry-Run) expose un `disabledReason` explicite lu par le tooltip humain et par `2IAM` ;
- Chaque action Classe A (navigation pure) enregistre `{ kind: 'ui_navigation', triggerUiId, targetUiId }` ;
- Chaque action Classe B (appel Back-Office) met à jour `statutsParElementUi[triggerUiId]` et le bandeau **`ZONE_INSPECTEUR_2IAM`** en bas d’écran avec lien direct vers le log Back (`runId`).

:::detail Clés Pivots `PF-*` (section)
`ForgeStore` (`PF-J2A-0150`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::
