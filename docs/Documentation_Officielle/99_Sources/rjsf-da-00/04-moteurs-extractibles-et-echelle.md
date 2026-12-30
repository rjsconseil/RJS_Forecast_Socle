---
titre: Moteurs extractibles en boîte noire et passage à l’échelle
courant: Moteurs extractibles et sharding
chapeau: Comment la duplication sans fourche du Moteur du site M_ et l’extraction en Pivots Autonomes hors-jambe des moteurs Financement F_ (:3440) et 2IAM (:3430) ouvrent nativement le chemin vers le sharding physique massif.
image: l’écosystème des trois moteurs extractibles — M_ dupliqué proprement par suite d’applications face aux deux pivots autonomes hors-jambe F_ (:3440) et 2IAM (:3430)
detail: Architecture interne des moteurs dans {{MR-01 § 1}}, {{MR-02 § 1}}, {{DA-01 § 2}} et {{DA-02 § 2}}
---
## Un patron tri-moteur prêt pour les très grandes charges

{{figure: moteurs-extractibles-et-sharding | Patron d’architecture multi-moteurs de RJS Forecast : duplication en boîte noire de M_ (#1, #2… #N) et extraction en Pivots Autonomes hors-jambe de F_ (:3440) et 2IAM (:3430). :: Chaque moteur dispose de son schéma PG 17 hermétique (5 schémas au total) et de son pool dédié, déplaçables sur un serveur physique sans toucher à CHUB ni à Angular.}}

- **Trois moteurs 100 % hermétiques (`M_` ≠ `F_` ≠ `2M_`)** : zéro partage de code, extractibles indépendamment sur base vierge, chacun protégé par sa règle de nommage (`M_`/`m_`, `F_`/`f_`, `2M_`/`2m_`) et `0` dépendance SQL externe sur `"Financement"` et `"2IAM"`.
- **Preuve déjà réalisée en V2.0 (Bi-CHUB 4/4)** : la plateforme fait tourner simultanément le Moteur `#1` (`:3410`), le Moteur `#2` (`:3420`), le Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`, `209` séquences BPM+Forge) et le Pivot Autonome `Financement` (`:3440`, Option 3A, schéma `"Financement"`, `31` tables `F_*`, `8` vues, `45` routines).
- **Détachement complet Financement Jambe 2** : le Moteur `F_` est rattaché à la Jambe 1 et exposé en Pivot Autonome `:3440` (`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`, `F_VIEW_integrity = 0`) ; la Jambe 2 en est totalement détachée (`jambe2Detachee: true`, zéro préfixe `j2::`).

:::detail Clés Pivots `PF-*` (section)
`PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) — Onglet(s) : `01c_IFACE_Socle_Front`.
:::

## Architecture cellulaire par lots d’utilisateurs (`1 000` / `10 000` / `100 000`)

Au-delà du sharding **fonctionnel** (Jambe 1 métier vs Jambe 2 exploitation), la combinaison de trois propriétés déjà livrées dans RJS Forecast V2.0 — **partitionnement strict par `userId` (`P5`)**, **frontière hermétique du Goulet CHUB** et **instanciation multi-bases du même binaire serveur** (`serveur-jambe1.mjs`) — ouvre nativement une **architecture cellulaire (*Cell-Based Architecture*)** :

- **Paquets d’utilisateurs pré-provisionnés** : un opérateur ou une DSI peut préparer à l’avance N bases PostgreSQL (`PG_001..PG_N`) accueillant chacune un lot maîtrisé (`1 000`, `10 000` ou `100 000` utilisateurs, ou un foyer/tenant dédié en SaaS B2B) servi par sa propre instance CHUB ;
- **Routage transparent au-dessus de CHUB** : un annuaire léger (`email → cellId`) consulté une seule fois à l’authentification inscrit le `cellId` signé dans le cookie HMAC `rjs_session`, permettant au dispatcheur Bi-CHUB de router chaque requête sans surcharge, sans jamais modifier la Coquille Angular ;
- **Rayon d’explosion borné et déploiements canari** : un incident ou une montée de version sur la Cellule `#1` n’impacte jamais les Cellules `#2..#N`, tandis qu’une unique Jambe 2 supervise, sauvegarde et orchestre l’ensemble des cellules.

:::detail Clés Pivots `PF-*` (section)
`serveur-jambe1.mjs` (`PF-J1I-0001`) — Onglet(s) : `03a_J1_CHUB_Instance`.
:::

## Gel d’étalement V2.0, `GIAM Forecast`, `Forge Forecast` et `2IAM`

Avec la livraison **V2.0 Bi-CHUB**, les fondations bi-jambe atteignent leur maturité cible et l’étalement fonctionnel du socle est volontairement **gelé**. L’effort d’ingénierie se déplace désormais sur trois leviers qui démultiplient la maîtrise sans alourdir la plateforme :

- **`GIAM Forecast` (`GIAM-FC-01`, basé sur GIAM V6)** : première méthode d’architecture dédiée aux SI de DSI issue de GIAM, unifiant l’ensemble des principes de la plateforme dans la **Table des 12 Lois** (du *Juste Niveau de Précision* à la *Double Évaluation : Conformité CI vs Autorité du Réel*) ;
- **`Forge Forecast` (`RJSF-DEV-01`, sur Jambe 2)** : application N3 souveraine d’aide au développement adossée au bassin livré de **`14` middlewares N2** (`6 ops-*` Pool #1 + `8 dev-*` Forge : `3` transverses + `5` lignes de fabrication ; trajectoire cible étendue vers des fabriques additionnelles) ;
- **`2IAM` & `2IAM Forecast` (`2IAM-01` / `2IAM-FC-01` / `RJSF-J2-2M-01..04`)** : Protocole Pur v2.0.0 d’Interface IA Machine déployé en **Pivot Autonome hors-jambe (`:3430`, Option B)** sur son schéma SSOT `"2IAM"` (`31` tables `2M_*`, `2M_VIEW_integrite = 0`, **retrait définitif de la mécanique historique de recyclage / `2M_modes_stockes`**), pilotant en live **2 projets hôtes** (`forecast-bpm` `115` séq. sur Jambe 1 et `forecast-forge` `94` séq. sur Jambe 2 = `209` séquences).

:::retenir
La Jambe 2 et la frontière Bi-CHUB 4/4 valident un patron universel : **sharding fonctionnel par jambe, sharding cellulaire par lots d’utilisateurs, deux Pivots Autonomes hors-jambe (`F_` `:3440` et `2IAM` `:3430`), un seul contrat CHUB (`563` demandes), encadrés par `GIAM Forecast` et industrialisés par `Forge Forecast`**.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::
