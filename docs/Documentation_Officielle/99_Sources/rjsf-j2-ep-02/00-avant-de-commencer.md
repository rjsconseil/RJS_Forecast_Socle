---
titre: Avant de commencer
chapeau: Pourquoi l’outil EP-EXP constitue le point d’entrée obligatoire de toute la Suite Exploitation sur la Jambe 2, et comment lire cette fiche.
---
## Ce que couvre la fiche `RJSF-J2-EP-02`

Dans la Suite Exploitation (`exp`) de la **Jambe 2** (Moteur `#2`, schéma `"Operations"`), chaque fait opérationnel — déploiement, contrôle de réception, travail de nuit, sauvegarde 3-2-1, rituel MCO, rotation de secret, incident, sonde SLO, banc de performance ou paquet N3 installé — doit être rattaché à une **instance Forecast identifiée**. C’est le rôle fondamental de l’outil **EP-EXP** (`api/src/modules/exp/core/index.mjs`).

Cette fiche documente fidèlement l’état réel du code au 29 décembre 2026 (`v0.1`) selon quatre axes :

1. **Mission et ancrage Jambe 2** : place de `EP-EXP` dans la Famille 1 (`Maintenance`), séparation stricte vis-à-vis de la Jambe 1 et initialisation idempotente 1-clic (`CHUB.EXP.INITIALISER`).
2. **Modèle de données et objets JS** : colonnes et contraintes des tables `"Operations"."EP_EXP_instances"` (`eci`) et `"Operations"."EP_EXP_manifests"` (`ecm`), transitions verrouillées par `M_transitions` (`SQLSTATE 23514`) et validation YAML sans secret.
3. **Contrats CHUB, calcul SQL et interface MPV** : les 8 demandes `CHUB.EXP.*`, la formule exacte de `FUNC_EP_EXP_synthese` (`epExpSynthese`) et les écrans Cadre 1 MPV (`/exploitation` et `/exploitation/installation`).
4. **Flux inter-outils, pivot `EP_OUT_tool_states`, `2IAM` et clés `PF-*`** : intégration `Cmd+K` (`opsRechercheFournisseurs`), remontée `mnt-sync` et traçabilité complète vers le graphe `2M_*`.

:::retenir Règles invariantes respectées par EP-EXP
- **Zéro calcul métier JavaScript** : l’indicateur `scoreSante` et son verdict `niveauSante` sont calculés à 100 % en PostgreSQL 17 par `FUNC_EP_EXP_synthese`.
- **Zéro secret en clair** : `validerManifesteYaml` bloque tout manifeste contenant un mot de passe, un jeton `SOCLE_*` ou une clé privée PEM.
- **Zéro dépendance N3 → N3** : `exp` consomme uniquement le Pool N2 `#1` (`declarerDependancesPoolN2()`) et n’importe jamais `programme`.
:::
