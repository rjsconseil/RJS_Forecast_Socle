---
titre: Avant de commencer
chapeau: Rôle pivot des trigrammes EP_OUT et EP_NTF dans le Pool N2 #1 de la Jambe 2 et articulation avec toutes les familles d’outils.
---

Les outils transverses **`EP_OUT`** (Portail des Outils & Zone d’Échange Pivot 360°) et **`EP_NTF`** (Canaux & Journaux de Notifications Externes) forment la **colonne vertébrale de visibilité et d’alerting** de la Jambe 2. Ils sont portés par les deux middlewares N2 transverses fondateurs du Pool N2 `#1` : **`ops-etats-outils`** et **`ops-savoir`**.

Ils remplissent deux missions indissociables :

1. **Unifier l’état de toute la suite d’outils (`EP_OUT_*`)** : plutôt que de multiplier des couplages N-à-N entre Pilotage Programme et chaque outil opérationnel, la table pivot `EP_OUT_tool_states` offre un contrat canonique unique (`RJSF-TOOL-EXCHANGE v1.0`) couvrant les 5 familles, leurs 48 `familyMetrics`, leurs capacités granulaires et leur météo live dans le Portail.
2. **Propager les signaux critiques vers l’extérieur (`EP_NTF_*`)** : dès qu’un outil bascule en état critique ou qu’une tâche MCO échoue, le moteur d’expédition durci diffuse l’alerte vers les canaux configurés (`webhook`, `ntfy`, `slack`, `discord`, `email_spool`) et trace chaque tentative dans `EP_NTF_logs`.

| Attribut | Valeur de référence (`v0.1` · code live) |
| --- | --- |
| **Trigrammes SQL / JS** | `EP_OUT_*` (`tol`, `tst`, `tcp`, `tse`) & `EP_NTF_*` (`ntc`, `ntl`) |
| **Middlewares N2 propriétaires** | `ops-etats-outils` (transverse `#2`) & `ops-savoir` (transverse `#1`) |
| **Contrat partagé P3** | `shared/produit/contrat-echange-outils.mjs` (`RJSF-TOOL-EXCHANGE-1.0`) |
| **Lectures & Fonctions SQL** | `epOutSanteLive`, `epOutPivot`, `epOutAvancementFamilles`, `FUNC_EP_OUT_matrice_croisee_n2`, `FUNC_EP_SAV_recherche_globale` |

:::retenir Zéro dépendance circulaire entre N2
Les deux middlewares `ops-etats-outils` et `ops-savoir` ont le rôle P6 `transverse` et ne dépendent que du niveau N0 (`users`, `administration`, `object-management`). Ils se coordonnent entre eux et avec les middlewares métier via des extensions P6 nommées (`onToolStateChange`, `onOpsEvent`, `opsSanteFournisseurs`, `opsRechercheFournisseurs`, `opsRbacVerifier`).
:::
