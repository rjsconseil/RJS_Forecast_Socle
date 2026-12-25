# Les chiffres de la Bible

Chaque chiffre vient du code ou d'une base neuve installée par [`base-de-donnees/`](../../base-de-donnees/README.md). Un contrôle GitHub échoue si un tome en écrit un autre.

Fichier généré par `npm run bible:chiffres -- --maj` : ne pas le modifier à la main.

| Quoi | Combien | D'où ça vient |
|---|---:|---|
| Demandes CHUB | 292 | `api/src/produit/chub-catalogue.mjs` |
| Routes déclarées par les modules N0 à N3 | 281 | `api/src/modules/` |
| Cibles HTTP particulières | 9 | `api/src/moteur/m_services/m_http.mjs` |
| Demandes à clé fixe, sur une route déjà reliée | 2 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur BPM et de l’interface (fiches du Tome 0) | 85 | `api/src/produit/chub-catalogue.mjs` |
| Autres demandes : socle, administration, noyau, services, applications | 207 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en GET | 41 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en POST | 32 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en PUT | 12 | `api/src/produit/chub-catalogue.mjs` |
| Routes du module BPM | 82 | `api/src/modules/bpm/routes.mjs` |
| Demandes communes à Mon projet de vie et BPM-Astra | 66 | `api/src/produit/chub-catalogue.mjs` |
| Demandes étiquetées BPM-Astra | 0 | `api/src/produit/chub-catalogue.mjs` |
| Demandes étiquetées back-office BPM | 16 | `api/src/produit/chub-catalogue.mjs` |
| Demandes BPM-Astra ou back-office | 16 | `api/src/produit/chub-catalogue.mjs` |
| Interfaces enregistrées | 4 | `api/src/produit/chub-interfaces.mjs` |
| Modules du serveur | 14 | `api/src/modules/index.mjs` |
| Routes de l’API au contrat | 295 | `api/test/contrat/routes-api.json` |
| Exports du grand noyau au contrat | 347 | `api/test/contrat/interface-site.json` |
| Codes d’erreur | 39 | `api/src/moteur/m_erreurs.mjs` |
| Métriques bpm.* | 39 | `api/src/modules/bpm/metrics.mjs` |
| Métriques du tableau de bord par défaut | 17 | `api/src/modules/bpm/metrics.mjs` |
| Variables sources des métriques | 26 | `api/src/modules/` |
| Pages sémantiques de /forecast | 19 | `shared/moteur/m_cibles.mjs` |
| Champs de classe 3 | 9 | `shared/moteur/m_flux.mjs` |
| Champs saisis | 101 | `api/src/produit/saisies.mjs` |
| Champs affichés | 250 | `api/src/produit/champs.mjs` |
| Identifiants M_EXT_ (bus M_EXT_sql compris) | 27 | `api/src`, `base-de-donnees`, `shared` |
| Pistons SQL (familles 0, 1 et 2) | 12 | `api/src`, `base-de-donnees` |
| Extensions JavaScript (familles C, G, H, T et L) | 14 | `api/src` |
| Tables | 126 | base neuve |
| Tables AA_MP_* de Mes projets | 18 | base neuve |
| Collections enregistrées (M_tables) | 62 | base neuve |
| Colonnes des tables et des vues | 1806 | `docs/FORECAST-CHAMPS.csv` |
| Vues | 10 | base neuve |
| Index | 286 | base neuve |
| Fonctions et procédures stockées | 346 | base neuve |
| Clés étrangères | 89 | base neuve |
| dont composites et DEFERRABLE | 72 | base neuve |
| Garanties CHECK | 188 | base neuve |
| Procédures de calcul (M_procedures) | 81 | base neuve |
| dont procédures des cinq sections | 52 | base neuve |
| dont procédures du financement (FN) | 5 | base neuve |
| dont procédures de Budget Famille (FB) | 24 | base neuve |
| Lectures nommées (M_lectures) | 73 | base neuve |
| dont lectures sans procédure | 0 | base neuve |
| Formules (M_formules) | 199 | base neuve |
| Réglages (M_reglages) | 747 | base neuve |
| Lignes de listes (M_listes) | 135 | base neuve |
| États (M_etats) | 177 | base neuve |
| Transitions (M_transitions) | 81 | base neuve |
| Diagnostics (M_diagnostics) | 111 | base neuve |
| Modèles de traitement (M_traitements) | 38 | base neuve |
| Champs de classe 4a | 25 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4b | 7 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4c | 14 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4d | 6 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4e | 8 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4f | 7 | `shared/moteur/m_flux.mjs` |
