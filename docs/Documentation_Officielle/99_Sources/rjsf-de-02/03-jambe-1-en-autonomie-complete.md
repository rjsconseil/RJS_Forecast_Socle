---
titre: Ce qui se passe quand la Jambe 1 est en autonomie complète
chapeau: Pour savoir exactement dans quelle mesure et selon quel mode raccrocher la Jambe 1 le jour venu, il faut comprendre ce qu’une Jambe 1 autonome sait faire seule, pourquoi elle reste indispensable aux clients finaux et ce qu’elle perd sans la Jambe 2.
image: une coque cliente prête à naviguer et parfaitement motorisée côté métier, mais dépourvue de radar, de carnet d’entretien actif et d’atelier embarqué
pieces: `M_`, `F_`, `M_tables`, `M_interfaces`, `SY_users`, `SY_credentials`, `REG_parameters`, `M_app_signatures`, `M_app_module_params`
---
## Anatomie d’une Jambe 1 autonome (sans Jambe 2)

Dans la plateforme RJS Forecast, la **Jambe 1** — documentée officiellement dans {{DA-01 § 1}} et {{MR-01 § 1}} — est elle-même **structurellement autonome** dès l’origine. Elle a été construite, testée et certifiée bien avant l’apparition de la Jambe 2. Lorsqu’elle tourne seule (schémas **`public`** + unique **`"Financement"`**, sans `"Program"` ni `"Operations"`), voici exactement ce qui se passe :

1. **Toute la mécanique métier tourne à 100 % sur `M_ #1` (`public`).** Le Moteur du site `M_ #1` (`3.0.0`), ses `128` tables, ses `362` fonctions/procédures (`84 M_procedures`), ses `76` clés étrangères composites et son cache 2-RTT (`< 18 ms` à `50 400` opérations, {{MR-01 § 16}}) opèrent sans aucune référence à `"Program"` ni `"Operations"`.
2. **Les `11` modules `N0`–`N2` standards fonctionnent intégralement.** `users` (authentification `scrypt`, 2FA TOTP, cookies HMAC, révocation de sessions), `administration` (`/admin`, réglages `REG_*`, formules, textes `RJSF TM`, snapshots), `object-management`, `core`, `cycle`, `calendar`, `navigation`, `financement`, `budget`, `patrimoine` et `applications` répondent tous sur le bus `CHUB` (`principal`).
3. **Le lien direct vers l’unique Moteur de Financement `F_` fonctionne sans préfixe.** `installerFinancement()` branche les `7` prises `F_EXT_0_*` directement sur `public` (`namespace = null`), et les `11` pistons compilés (`F_EXT_4_envelopes`…) calculent les enveloppes des applications clientes avec `F_VIEW_integrity = 0`.
4. **Les applications clientes N3 de la DSI ont leur emplacement souverain.** C’est uniquement sur la Jambe 1 que la DSI installe et expose les applications destinées à ses utilisateurs finaux (créées par `npm run app:creer`, {{MD-01 § 3}}). Sans Jambe 1 raccrochée, Forecast dispose de toute sa salle des machines d’exploitation, mais **ne sert aucun client métier final**.
5. **Le serveur dégrade proprement en l’absence de Moteur `#2`.** Dans `api/src/server.mjs`, si `"Program"` n’existe pas dans la base, le bloc `try/catch` journalise `server.moteur_secondaire_indisponible` et le serveur poursuit normalement en servant 100 % de la Jambe 1 (les demandes `CHUB.PRG.*` et `CHUB.EXP.*` renvoient simplement `404`).

{{figure: jambe1-autonome-miroir | Anatomie complète de la Jambe 1 en autonomie totale (à gauche) et angles morts opérationnels tant que la Jambe 2 reste coupée (à droite). :: La Jambe 1 sait parfaitement servir des applications clientes, mais elle est aveugle côté exploitation, MCO, supervision et gouvernance.}}

:::detail Clés Pivots `PF-*` (section)
`users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `core` (`PF-J2N-0690`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; `navigation` (`PF-J2N-0693`) ; `financement` (`PF-J2N-0692`) ; `budget` (`PF-J2N-0688`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Ce qui manque à la Jambe 1 lorsqu’elle tourne sans la Jambe 2

Si une Jambe 1 autonome fonctionne parfaitement en laboratoire ou sur un poste local, **elle ne constitue pas une plateforme exploitable industriellement chez une DSI** tant que la Jambe 2 n’est pas raccrochée :

- **Zéro cockpit d’installation et de gestion de parc (`Famille 1 · Maintenance`).** Pas d’inventaire multi-instances, pas d’éditeur/validateur déclaratif `forecast-instance.yaml`, pas de diff LCS ni de catalogue contrôlé de distribution de paquets N3 (`RESTRICT 2BP01`). Toute opération de déploiement reste manuelle en CLI.
- **Zéro bouclier MCO intégré (`Famille 2 · MCO`).** Les scripts CLI existent (`npm run nuit`, `npm run base:sauvegarder`, `npm run base:verifier`), mais il n’y a ni suivi visuel des nuits et du RPO, ni contrôle de conformité 3-2-1, ni registre de rotation des secrets, ni ordonnanceur cron autonome, ni triage guidé sur les `12` runbooks `I-01..I-12`, ni capitalisation en Base de Connaissance.
- **Zéro observabilité active en interface (`Famille 3 · Supervision_Et_Monitoring`).** La Jambe 1 expose `/api/health` et `/metrics`, mais aucun outil intégré ne suit les `29` métriques, les `12` règles d’alerte SQL, les `5` sondes synthétiques `OBS-04`, le budget d’erreur SLO (`99,9 %`), les `5` baselines de performance PG 17 ou le simulateur capacitaire T1–T4.
- **Zéro gouvernance de programme ni boucle IA (`Famille 0 · Pilotage_Programme`).** Aucun guichet `RJSF-OPS-EVENT v1.0` permettant aux outils, aux jobs CI ou aux agents IA codeurs d’ouvrir et de dédupliquer des bugs, évolutions ou preuves terrain.

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `02b_CHUB_Serveur_Auth`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Comparatif : Jambe 1 seule vs Jambe 2 seule vs Plateforme réunifiée

| Dimension | Jambe 1 seule *(en attente)* | Jambe 2 seule *(phase active `DE-02`)* | Plateforme réunifiée *(`DE-01`)* |
|---|---|---|---|
| Schémas PostgreSQL 17 | `2` (`public` + `"Financement"`) | `3` (`"Program"` + `"Operations"` + `"Financement"`) | `4` (`public` + `"Financement"` + `"Program"` + `"Operations"`) |
| Moteurs actifs | `M_ #1` (`:3410`) + Pivot `F_` (`:3440`) + `2IAM` (`:3430`) | `M_ #2` (`:3420`) + Pivot `2IAM` (`:3430`) | **4/4** : `M_ #1` (`:3410`) + `M_ #2` (`:3420`) + `2IAM` (`:3430`) + `F_` (`:3440`) |
| Sert des clients métier DSI ? | **Oui** (emplacement N3 DSI) | **Non** (maintenance uniquement) | **Oui** (Jambe 1) |
| Maintient, opère & supervise ? | **Non** (CLI manuelle seule) | **Oui** (4 familles, 10 produits) | **Oui** (Jambe 2 sur toute la plateforme) |
| Rattachement Pivot `F_` (`:3440`) | Oui (exclusif J1, Option 3A) | **Non** (`jambe2Detachee: true`, zéro `j2::`) | J1 → `:3440` (`0` lien depuis J2) |
| Vocation produit | Châssis client nu incomplet sans ops | Atelier autonome de mise au point | **Plateforme nue complète livrable DSI** |

:::retenir
La Jambe 1 et la Jambe 2 sont toutes deux capables de tourner en autonomie complète — mais aucune des deux ne suffit seule en production DSI : la Jambe 1 sert les clients sans s’auto-opérer, la Jambe 2 s’auto-opère sans servir de clients. Les séparer temporairement permet d’amener la Jambe 2 à pleine maturité avant de les réunir proprement.
:::
