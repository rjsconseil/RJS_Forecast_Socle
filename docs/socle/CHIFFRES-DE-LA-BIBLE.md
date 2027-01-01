# Les chiffres de la Bible

Chaque chiffre vient du code ou d'une base neuve installée par [`base-de-donnees/`](../../base-de-donnees/README.md). Un contrôle GitHub échoue si un tome en écrit un autre.

Fichier généré par `npm run bible:chiffres -- --maj` : ne pas le modifier à la main.

| Quoi | Combien | D'où ça vient |
|---|---:|---|
| Demandes CHUB | 596 | `api/src/produit/chub-catalogue.mjs` |
| Routes déclarées par les modules N0 à N3 | 304 | `api/src/modules/` |
| Cibles HTTP particulières | 14 | `m_moteur/api/m_services/m_http.mjs` |
| Demandes à clé fixe, sur une route déjà reliée | 2 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur BPM et de l’interface (fiches du Tome 0) | 94 | `api/src/produit/chub-catalogue.mjs` |
| Autres demandes : socle, administration, noyau, services, applications | 502 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en GET | 44 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en POST | 37 | `api/src/produit/chub-catalogue.mjs` |
| Demandes du cœur en PUT | 13 | `api/src/produit/chub-catalogue.mjs` |
| Routes du module Mon projet de vie | 91 | `api/src/modules/mon-projet-de-vie/routes.mjs` |
| Demandes exposées à l’écran Mon projet de vie | 75 | `api/src/modules/mon-projet-de-vie/demandes.mjs` |
| Demandes étiquetées BPM-Astra (supprimé) | 0 | `api/src/produit/chub-catalogue.mjs` |
| Demandes back-office Mon projet de vie | 16 | `api/src/modules/mon-projet-de-vie/demandes.mjs` |
| Demandes back-office hors écran | 16 | `api/src/modules/mon-projet-de-vie/demandes.mjs` |
| Interfaces enregistrées | 10 | `api/src/produit/chub-interfaces.mjs` |
| Modules du serveur | 14 | `api/src/modules/index.mjs` |
| Routes de l’API au contrat | 597 | `api/test/contrat/routes-api.json` |
| Exports du grand noyau au contrat | 184 | `api/test/contrat/interface-site.json` |
| Codes d’erreur | 41 | `m_moteur/api/m_errors.mjs` |
| Métriques bpm.* | 39 | `api/src/modules/mon-projet-de-vie/metrics.mjs` |
| Métriques du tableau de bord par défaut | 17 | `api/src/modules/mon-projet-de-vie/metrics.mjs` |
| Variables sources des métriques | 26 | `api/src/modules/` |
| Pages sémantiques de /forecast | 19 | `m_moteur/shared/m_targets.mjs` |
| Champs de classe 3 | 9 | `m_moteur/shared/m_flows.mjs` |
| Champs saisis | 238 | `api/src/produit/saisies.mjs` |
| Champs affichés | 287 | `api/src/produit/champs.mjs` |
| Identifiants M_EXT_ (bus M_EXT_sql compris) | 27 | `api/src`, `base-de-donnees`, `shared` |
| Pistons SQL (familles 0, 1 et 2) | 12 | `api/src`, `base-de-donnees` |
| Extensions JavaScript (familles C, G, H, T et L) | 14 | `api/src` |
| Tables | 129 | base neuve |
| Tables AA_MP_* de Mes projets | 18 | base neuve |
| Collections enregistrées (M_tables) | 64 | base neuve |
| Colonnes des tables et des vues | 1857 | `docs/FORECAST-CHAMPS.csv` |
| Vues | 10 | base neuve |
| Index | 300 | base neuve |
| Fonctions et procédures stockées | 394 | base neuve |
| Clés étrangères | 93 | base neuve |
| dont composites et DEFERRABLE | 76 | base neuve |
| Garanties CHECK | 203 | base neuve |
| Procédures de calcul (M_procedures) | 84 | base neuve |
| dont procédures des cinq sections | 55 | base neuve |
| dont procédures du financement (FN) | 5 | base neuve |
| dont procédures de Budget Famille (FB) | 24 | base neuve |
| Lectures nommées (M_readings) | 76 | base neuve |
| dont lectures sans procédure | 0 | base neuve |
| Formules (M_formulas) | 203 | base neuve |
| Réglages (M_settings) | 943 | base neuve |
| Lignes de listes (M_lists) | 135 | base neuve |
| États (M_states) | 190 | base neuve |
| Transitions (M_transitions) | 82 | base neuve |
| Diagnostics (M_diagnostics) | 111 | base neuve |
| Modèles de traitement (M_treatments) | 33 | base neuve |
| Champs de classe 4a | 25 | `m_moteur/shared/m_flows.mjs` |
| Champs de classe 4b | 7 | `m_moteur/shared/m_flows.mjs` |
| Champs de classe 4c | 14 | `m_moteur/shared/m_flows.mjs` |
| Champs de classe 4d | 6 | `m_moteur/shared/m_flows.mjs` |
| Champs de classe 4e | 8 | `m_moteur/shared/m_flows.mjs` |
| Champs de classe 4f | 7 | `m_moteur/shared/m_flows.mjs` |
