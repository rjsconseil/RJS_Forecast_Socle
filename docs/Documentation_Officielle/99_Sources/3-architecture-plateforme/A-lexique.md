---
titre: Lexique d'architecture
chapeau: Les termes structurants de la plateforme RJS Forecast, définis simplement et reliés aux pièces du code.
---
- **Application autonome (`AA_*`)** : espace fonctionnel hors socle reposant sur le noyau (`N1`) et des tables dédiées `AA_<SECTION>_*`, activable sans modifier le cœur.
- **Application N3** : module applicatif souverain inscrit par sa seule fiche `shared/applications/<id>.json` (`Mon projet de vie`, `Budget Famille`, `Financement`).
- **Bijection CHUB** : correspondance exacte à 100 % entre les routes déclarées par le serveur (`304` modules + `14` HTTP + `2` alias) et les `320` demandes du catalogue CHUB.
- **CHUB (Central HUB)** : goulet d'étranglement unique entre l'habitacle et le back-office, composé de trois transports (`demande`, `flux`, `telecharger`).
- **Coquille neutre (`/forecast`)** : point d'entrée unique du site qui lit `M_interfaces` en base pour charger dynamiquement l'interface active.
- **Frontière #1** : règle hermétique interdisant à tout composant de présentation Angular (`@Component`) d'effectuer un appel réseau direct ; seul son relais en Zone Tampon parle à `ChubClient`.
- **Groupe N3 (`M_app_groups`)** : déclaration architecturale hors module autorisant des applications N3 d'un même groupe à s'appeler entre elles.
- **Moteur `M_` / Moteur `F_`** : les deux moteurs autonomes et strictement séparés de la plateforme (Moteur du site en schéma `public` et Moteur de Financement en schéma `"Financement"`).
- **Relais N2 Financement** : module N2 mince (`api/src/modules/financement/`) qui transmet les demandes des applications N3 au Moteur de Financement `F_` sans calculer lui-même.
- **RJSF TM (Text Management)** : système centralisé des textes d'interface garantissant zéro libellé français en dur dans les composants Angular.
- **Signature N3 (`M_app_signatures`)** : identifiant transmis par chaque application N3 lors de ses appels N2 pour résoudre ses profils dans `M_app_module_params`.
- **Zone Tampon (`S5`)** : couche front (`*.relais.ts` / contrôleurs) située entre les composants de présentation et le connecteur CHUB.

:::detail Clés Pivots `PF-*` (section)
`M_interfaces` (`PF-J1M-0595`) ; `ChubClient` (`PF-CHC-0068`) ; `M_app_groups` (`PF-J1M-0575`) ; `M_app_signatures` (`PF-J1M-0577`) ; `M_app_module_params` (`PF-J1M-0576`) — Onglet(s) : `03e_J1_Moteur1_public`, `02c_CHUB_Catalogue_Client`.
:::
