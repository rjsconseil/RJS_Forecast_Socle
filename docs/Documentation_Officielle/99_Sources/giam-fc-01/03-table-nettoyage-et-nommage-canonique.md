---
titre: Table de nettoyage et de nommage canonique
chapeau: Faire entrer chaque concept historique dispersé de Forecast dans la grammaire officielle et transmissible de GIAM Forecast.
---
Au fil de la construction organique de RJS Forecast, de nombreux mécanismes puissants ont reçu des noms de travail locaux (*Poupées Russes*, *Frontière #1*, *Porte #2*, *Gel Jambe 1*, *Bassine*, etc.). Pour qu’une DSI ou un architecte externe puisse adopter la méthode sans connaître l’historique interne, la table ci-dessous établit le **dictionnaire canonique `GIAM Forecast`**.

| Ancien terme dispersé | Nom canonique **`GIAM Forecast`** | Loi / Ancrage GIAM V6 | Niveau & Statut |
| --- | --- | --- | --- |
| `P1` (Sens unique) + `N0–N3` | **Hiérarchie de Dépendance Stricte** | `L1` · Niveau englobant | Niveau 3 · Invariant SI |
| `P2` (Écriture unique) + `P5` (Partitions) | **Souveraineté d’Écriture Partitionnée** | `L3` · Non-dérive | Niveau 3 · Invariant SI |
| `0 calcul métier JS` + `M_transitions` | **Ancrage Relationnel des Invariants** | `L2` · Juste Niveau de Précision | Niveau 3 · Invariant SI |
| `P3`, `P4`, `P6` (`transverse` / `metier`) | **Séparation Middlewares Transverses / Métier** | `L4` · Modularité & Spécialisation | Niveau 3 · Invariant SI |
| `Frontière #1` + `Zone Tampon` | **Découplage Présentation Pure / État Tampon** | `L4` · Déclinaison | Niveau 3 · Invariant SI |
| `0 texte en dur` (`RJSF TM`) | **Externalisation Sémantique des Libellés** | `L4` / `L10` · Continuité | Niveau 4 · Implémentation Forecast |
| `Poupées Russes` (`Cadre 0/1/2`) | **Emboîtement de Moules d’Habitacle** | `L5` · Living Mirror (UI) | Niveau 3 · Moule vivant |
| `Jambe 1` vs `Jambe 2` | **Bipartition Métier DSI / Auto-Exploitation** | `L6` · Réplication fonctionnelle | Niveau 3 · Patron SI DSI |
| `Livraison Nue DSI` | **Socle Livré Sans Métier Imposé** | `L2` / `L12` · Ouverture légitime | Niveau 3 · Modèle produit |
| `Paquets 1k / 10k / 100k` | **Architecture Cellulaire par Cohorte** | `L6` · Réplication cellulaire | Niveau 3 · Patron scalabilité |
| `Porte #2` + `Goulet CHUB` | **Goulet Contractuel Miroir** | `L8` · Intermédiaire `C.4` | Niveau 3 · Invariant SI |
| `plateforme-topologie.json` | **Topologie Déclarative d’Instances** | `L6` / `L8` · Configuration | Niveau 4 · Implémentation V2.0 |
| `M_` ≠ `F_` ≠ `2M_` + Pivot `:3430`/`:3440` (Option 3A/B) | **Hermétisme Boîte Noire & Contrat de Distance** | `L9` · Loi de Distance `D.4` | Niveau 3 · Patron inter-moteurs |
| `1 outil = 1 N3` + `M_app_groups` | **Granularité Unitaire & Groupes Signés** | `L9` · Ancêtre proche | Niveau 3 · Patron applicatif |
| `1 *-sync par famille → EP_OUT_tool_states` | **Entonnoir Unique de Synchronisation Familiale** | `L4` / `L9` · Non-dérive | Niveau 3 · Patron gouvernance |
| `Gel Jambe 1` (SHA-256) | **Scellement Cryptographique d’Invariant** | `L11` · Conformité mécanique | Niveau 4 · Garde-fou CI |
| `Forge Forecast` (`Dry-Run → Certifié`) | **Usine de Réplication par Moules Vivants** | `L5` / `L7` · Face 2 outillée | Niveau 4 · Atelier Jambe 2 |
| `2IAM` (`2M_*` v2.0.0 · 3D / ISO / `O(1)` · `:3430`) | **Interface IA Machine & Auto-Instruction 3D** | `L7` / `L10` · Continuité `C.4` | Actif transverse autonome |

:::retenir
Plus aucun concept ne flotte : chaque décision technique de RJS Forecast est désormais **nommée en langage d’architecture SI**, rattachée à sa **Loi `L1`–`L12`** et distinguée entre **invariant de méthode (Niveau 3)** et **choix d’implémentation (Niveau 4)**.
:::

:::detail Clés Pivots `PF-*` (section)
`M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `M_app_groups` (`PF-J1M-0575` · `PF-J2M-0632`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
