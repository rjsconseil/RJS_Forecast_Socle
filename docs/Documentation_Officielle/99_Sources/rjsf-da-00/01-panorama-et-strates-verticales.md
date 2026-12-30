---
titre: Panorama bi-jambe et coupe verticale en six strates
courant: Panorama bi-jambe et six strates
chapeau: Deux jambes actives bâties sur la même ingénierie de moteur (Bi-CHUB 4/4 : Jambe 1 :3410, Jambe 2 :3420) complétées par deux Pivots Autonomes hors-jambe (2IAM :3430 et Financement F_ :3440), pour livrer simultanément un châssis métier nu et une plateforme d’exploitation complète.
image: la plateforme globale vue de face (les deux jambes + F_ unique) puis en coupe verticale sur ses six strates identiques
detail: Jambe 1 dans {{DA-01 § 1}} et {{DA-01 § 2}} ; Jambe 2 dans {{DA-02 § 1}} et {{DA-02 § 2}}
---
## Une plateforme, deux jambes, un seul moteur dupliqué proprement

{{figure: panorama-bi-jambe-complet | Panorama global de la plateforme RJS Forecast V2.0 : Jambe 1 nue (:3410), Jambe 2 d’exploitation complète (:3420) et deux Pivots Autonomes hors-jambe (2IAM :3430 et Financement F_ :3440). :: L’unique différence entre les deux jambes est leur vocation livrée : la Jambe 1 arrive nue pour accueillir les métiers du client ; la Jambe 2 arrive équipée de son outil maître de Pilotage et de toute sa suite d’outils d’exploitation.}}

- **Zéro mélange des charges** : la supervision, le MCO nocturne et le pilotage tournent sur le Moteur `#2` (`:3420`) sans jamais ralentir le Moteur `#1` métier (`:3410`).
- **Deux Pivots Autonomes hors-jambe (Bi-CHUB 4/4)** : le Moteur `F_` (`"Financement"`, Option 3A `:3440`, rattaché exclusivement à la Jambe 1 — **détaché de la Jambe 2**, sans préfixe `j2::`) et le Moteur `2IAM` (`"2IAM"`, Option B `:3430`, desservant BPM sur Jambe 1 et Forge sur Jambe 2) s’exécutent en processus autonomes hermétiques (`0` dépendance SQL externe).

## Même anatomie verticale en six strates sur les deux jambes

{{figure: coupe-verticale-six-strates | Coupe verticale comparée des six strates hermétiques S1 à S6 sur la Jambe 1 et la Jambe 2. :: De PostgreSQL 17 (S1) jusqu’à l’habitacle Angular (S6), les deux jambes obéissent aux mêmes lois strictes (0 calcul JS, P1–P6, goulet CHUB unique, Frontière #1).}}

:::retenir
La force du modèle tient dans sa **symétrie totale** : maîtriser les 6 strates d’une jambe, c’est maîtriser instantanément toute la plateforme.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `01a_IFACE_Cadre0`, `01c_IFACE_Socle_Front`, `02b_CHUB_Serveur_Auth`.
:::
