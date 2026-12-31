---
titre: Checklist avant ouverture de pull request
chapeau: Les dix vérifications systématiques à valider avant tout git push afin d'obtenir 12/12 checks CI verts dès le premier passage.
---
1. **Branche propre** : créée à partir d'un `main` à jour (`git pull --ff-only origin main`), aucun fichier non suivi involontaire ni secret dans `git status -sb`.
2. **Mode PR conforme** : `npm run mode -- --base origin/main` renvoie le mode attendu (socle ou application, jamais les deux).
3. **Séparation moteurs intacte** : `npm run controle:moteur -- --verifier` affiche `0 anomalie(s)` pour `M_` et `F_`.
4. **Zéro calcul métier hors SQL** : `controle:calculs-js`, `controle:calculs` et `controle:procedures` sont à `0`.
5. **Contrats et schémas synchronisés** : `contrat`, `chub:contrats -- --verifier`, `chub:schemas -- --verifier`, `textes:site -- --verifier` et `bible:chiffres -- --verifier` passent sans erreur.
6. **Discipline front intacte** : `controle:chub`, `controle:textes`, `controle:couleurs`, `controle:carte`, `controle:mpv`, `styles:audit` et `styles:extract -- --check` passent à `0` anomalie.
7. **Build et budgets** : `npm run lint`, `npm run test:web` (couverture >= planchers), `npm run build` et `npm run build:budgets` passent avec `0` erreur et `0` fuite lazy.
8. **E2E pertinents passés localement** : `npm run e2e:visuel` et `npm run e2e:a11y` verts dès qu'un écran ou un style est touché.
9. **Tests API verts sur PG 17** : `SOCLE_PG_URL_ESSAIS=... npm test` passe sans régression.
10. **Documentation, SBOM & paquets à jour** : `npm run sbom:generer -- --verifier`, `npm run moteurs:empaqueter -- --verifier`, `npm run chub:sdk -- --verifier` et `npm run docs:officielle:verifier` passent (reconstruire les PDF par `npm run docs:officielle:construire` avec `0 défaut(s)` dès qu'une source change).

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J1N-0001..PF-J1N-0796` | **Jambe 1 · Socle N0–N2 & Middlewares N2 Histor…** | `03c_J1_Socle_N0_N2` |
| `PF-J1S-0001..PF-J1S-0803` | **Jambe 1 · Enveloppe m_shell (Bootstrap, Régla…** | `03d_J1_m_shell` |
| `PF-J1M-0001..PF-J1M-1625` | **Jambe 1 · Moteur 1 (M_ #1 · Schéma PostgreSQL…** | `03e_J1_Moteur1_public` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-J1A-0001..PF-J1A-2309` | **Jambe 1 · Applications N3 de Démonstration (G…** | `03b_J1_Apps_N3_Demo` |
| `PF-CHF-0025` | `scripts/site-server.mjs` | `02a_CHUB_Facade_Topo` |
| `PF-CHC-0068` | `ChubClient` | `02c_CHUB_Catalogue_Client` |
| `PF-J1M-0605` | `M_settings` | `03e_J1_Moteur1_public` |
| `PF-GOU-0167` | `scripts/creer-application.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-J1N-0573` | `budget` | `03c_J1_Socle_N0_N2` |
| `PF-J1A-0295` | `patrimoine` | `03b_J1_Apps_N3_Demo` |
| `PF-J1N-0337` | `financement` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0227` | `cycle` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0276` | `calendar` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0292` | `navigation` | `03c_J1_Socle_N0_N2` |
| `PF-J1M-0576` | `M_app_module_params` | `03e_J1_Moteur1_public` |
| `PF-J1M-0595` | `M_interfaces` | `03e_J1_Moteur1_public` |
| `PF-CHC-0021` | `chub-contrats.gen.ts` | `02c_CHUB_Catalogue_Client` |
| `PF-CHC-0012` | `shared/applications/financer.json` | `02c_CHUB_Catalogue_Client` |
| `PF-J1S-0687` | `m_moteur/shared/m_registrations.mjs` | `03d_J1_m_shell` |
| `PF-J1M-0604` | `M_procedures` | `03e_J1_Moteur1_public` |
| `PF-J1M-0598` | `M_readings` | `03e_J1_Moteur1_public` |
| `PF-CHC-0001` | `chub-catalogue.mjs` | `02c_CHUB_Catalogue_Client` |
| `PF-J1M-0593` | `M_states` | `03e_J1_Moteur1_public` |
| `PF-J1M-0612` | `M_transitions` | `03e_J1_Moteur1_public` |
| `PF-J1M-0619` | `SY_creation_requests` | `03e_J1_Moteur1_public` |
| `PF-J1M-0577` | `M_app_signatures` | `03e_J1_Moteur1_public` |
| `PF-CHC-0001` | `api/src/produit/chub-catalogue.mjs` | `02c_CHUB_Catalogue_Client` |
| `PF-GOU-0025` | `scripts/controle-chub.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-GOU-0005` | `scripts/controle-procedures.mjs` | `05_Gouvernance_CI_Liv` |
| *+27 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
