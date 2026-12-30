---
titre: Avant de commencer
courant: Avant de commencer
chapeau: Ce document maître spécifie l’Outil de Gestion du Programme (`PRG_*`, volontairement exclu de `EP_`) et sa vocation d’Outil de Ticketing unifié de la Jambe 2 (`EP_TCK_*`), dans le cadre de la base intermédiaire v0.1 de la Plateforme Forecast d’Exploitation.
---
## Place de ce document dans la base intermédiaire `v0.1`

Le répertoire **`04_Forecast_Exploitation_v0.1/`** rassemble la documentation de référence de la **Jambe 2 (Plateforme Forecast d’Exploitation)**, organisée autour de ses deux piliers propres par rapport à la Jambe 1 :

1. **La technologie `2IAM` et son Moteur autonome `2M_`** (`1_Technologie_2IAM/`, documents `RJSF-J2-2M-01` à `2M-04`) ;
2. **La Suite d’Outils d’Exploitation** (`2_Suite_Outils_Exploitation/`), ouverte par les **deux documents maîtres** :
   - **`RJSF-J2-EP-00`** *(le présent document)* : **Outil de Gestion du Programme (`PRG_*`) & Ticketing Unifié (`EP_TCK_*`)**, outil maître de la Famille 0 (`programme`, code `PRG-00`) ;
   - **`RJSF-J2-EP-01`** : **Architecture d’Ensemble de la Suite d’Outils d’Exploitation** (symétrie Bi-Jambe, standard `EP_<TRIG>_*`, découpage 1 N3 par outil et matrice des flux inter-outils), suivi des **9 fiches individuelles `RJSF-J2-EP-02` à `RJSF-J2-EP-10`**.

## Une double vocation souveraine et un préfixe à part

Pourquoi cet outil est-il référencé **`RJSF-J2-EP-00`** dans la Suite d’Outils d’Exploitation tout en conservant le préfixe SQL **`PRG_*`** hors de `EP_<TRIG>_*` ?

- **Outil de Gestion du Programme (`PRG_*` dans `"Program"`)** : il gouverne l’ensemble du portefeuille RJS Forecast (programmes, vagues, projets, tâches Gantt/Kanban, risques brut et résiduel, livrables, porte de promotion 8/8 `C1..C8`, arbitrages ADR, Base de Connaissance `PRG_kb_*`, pièces jointes `PRG_attachments` et RBAC `PRG_role_assignments`). Parce qu’il pilote *toute* la plateforme — y compris les livrables de la Jambe 1, de Forge Forecast et de `2IAM` — son modèle cœur est volontairement **exclu du préfixe `EP_`** et isolé dans le schéma `"Program"`.
- **Outil de Ticketing Unifié de la Jambe 2 (`EP_TCK_*` dans `"Operations"`)** : à terme comme dès la V2, il est le **point d’entrée unique des tickets, incidents, bugs et demandes d’évolution** pour l’ensemble de la Suite d’Outils, pour les agents IA / `2IAM` (via `RJSF-OPS-EVENT` et le piston `2M_EXT_E_opsEvent`) et **pour l’Outil Programme lui-même** (auto-évolution `evolution_outil_prg`). Ses tables de ticketing résident dans `"Operations"` sous le trigramme normé **`EP_TCK_*`**.

## Comment lire ce document

- **Partie I (chapitres 1 et 2)** : vocation, architecture N3 mince `programme`, Pool N2 #1 (`148` demandes CHUB) et dictionnaire intégral des **15 tables `PRG_*`** et des tables `"Operations"` associées.
- **Partie II (chapitre 3)** : fonctionnalités détaillées de gouvernance, Gantt/charge SQL, matrice des risques 5×5, porte de promotion 8/8 `C1..C8`, arbitrages ADR, Base de Connaissance vivante et matrice RBAC 5 rôles.
- **Partie III (chapitres 4, 5 et 6)** : vocation Ticketing unifié et boucle Auto-Ticketing IA/`2IAM`, zone d’échange Pivot 360° (`EP_OUT_tool_states` et 48 `familyMetrics`), portail de commandement, symétrie Bi-Jambe et Clés Pivots `PF-*`.
