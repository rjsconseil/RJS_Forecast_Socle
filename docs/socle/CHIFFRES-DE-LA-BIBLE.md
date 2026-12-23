# Les chiffres de la Bible

Chaque chiffre vient du code ou d'une base neuve installée par [`base-de-donnees/`](../../base-de-donnees/README.md). Un contrôle GitHub échoue si un tome en écrit un autre.

Fichier généré par `npm run bible:chiffres -- --maj` : ne pas le modifier à la main.

| Quoi | Combien | D'où ça vient |
|---|---:|---|
| Demandes CHUB | 280 | `api/src/produit/chub-catalogue.mjs` |
| Routes déclarées par les modules N0 à N3 | 269 | `api/src/modules/` |
| Cibles HTTP particulières | 9 | `api/src/moteur/m_services/m_http.mjs` |
| Demandes à clé fixe, sur une route déjà reliée | 2 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur BPM et de l’interface (fiches du Tome 0) | 85 | `api/src/produit/chub-catalogue.mjs` |
| Autres demandes : socle, administration, noyau, services, applications | 195 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en GET | 41 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en POST | 32 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en PUT | 12 | `api/src/produit/chub-catalogue.mjs` |
| Routes du module BPM | 82 | `api/src/modules/bpm/routes.mjs` |
| Demandes communes à Mon projet de vie et BPM-Astra | 66 | `api/src/produit/chub-catalogue.mjs` |
| Demandes étiquetées BPM-Astra | 0 | `api/src/produit/chub-catalogue.mjs` |
| Demandes étiquetées back-office BPM | 16 | `api/src/produit/chub-catalogue.mjs` |
| Demandes BPM-Astra ou back-office | 16 | `api/src/produit/chub-catalogue.mjs` |
| Interfaces enregistrées | 3 | `api/src/produit/chub-interfaces.mjs` |
| Modules du serveur | 13 | `api/src/modules/index.mjs` |
| Routes de l’API au contrat | 283 | `api/test/contrat/routes-api.json` |
| Exports du grand noyau au contrat | 343 | `api/test/contrat/interface-site.json` |
| Codes d’erreur | 39 | `api/src/moteur/m_erreurs.mjs` |
| Métriques bpm.* | 38 | `api/src/modules/bpm/metrics.mjs` |
| Métriques du tableau de bord par défaut | 17 | `api/src/modules/bpm/metrics.mjs` |
| Variables sources des métriques | 25 | `api/src/modules/` |
| Pages sémantiques de /forecast | 19 | `shared/moteur/m_cibles.mjs` |
| Champs de classe 3 | 9 | `shared/moteur/m_flux.mjs` |
| Champs saisis | 96 | `api/src/produit/saisies.mjs` |
| Champs affichés | 221 | `api/src/produit/champs.mjs` |
| Identifiants M_EXT_ (bus M_EXT_sql compris) | 27 | `api/src`, `base-de-donnees`, `shared` |
| Pistons SQL (familles 0, 1 et 2) | 12 | `api/src`, `base-de-donnees` |
| Extensions JavaScript (familles C, G, H, T et L) | 14 | `api/src` |
| Tables | 129 | base neuve |
| Tables AA_MP_* de Mes projets | 18 | base neuve |
| Collections enregistrées (M_tables) | 72 | base neuve |
| Colonnes des tables et des vues | 1878 | `docs/FORECAST-CHAMPS.csv` |
| Vues | 10 | base neuve |
| Index | 311 | base neuve |
| Fonctions et procédures stockées | 329 | base neuve |
| Clés étrangères | 109 | base neuve |
| dont composites et DEFERRABLE | 96 | base neuve |
| Garanties CHECK | 246 | base neuve |
| Procédures de calcul (M_procedures) | 70 | base neuve |
| dont procédures des cinq sections | 51 | base neuve |
| dont procédures du financement (FN) | 4 | base neuve |
| dont procédures de Budget Famille (FB) | 15 | base neuve |
| Lectures nommées (M_lectures) | 62 | base neuve |
| dont lectures sans procédure | 0 | base neuve |
| Formules (M_formules) | 194 | base neuve |
| Réglages (M_reglages) | 689 | base neuve |
| Lignes de listes (M_listes) | 135 | base neuve |
| États (M_etats) | 196 | base neuve |
| Transitions (M_transitions) | 93 | base neuve |
| Diagnostics (M_diagnostics) | 111 | base neuve |
| Modèles de traitement (M_traitements) | 28 | base neuve |
| Champs de classe 4a | 25 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4b | 7 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4c | 14 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4d | 6 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4e | 8 | `shared/moteur/m_flux.mjs` |
| Champs de classe 4f | 7 | `shared/moteur/m_flux.mjs` |
