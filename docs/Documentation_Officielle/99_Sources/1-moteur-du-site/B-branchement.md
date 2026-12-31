---
titre: Les passages liés au branchement du Moteur de Financement
chapeau: Les seuls passages de ce manuel qui dépendent de la façon dont le Moteur de Financement est branché aujourd'hui.
---
Ce manuel décrit l'état du 31 décembre 2026. Les enveloppes du site sont écrites dans les tables du Moteur du site, puis recopiées dans le schéma `Financement`, où le Moteur de Financement les calcule. Si ce montage change, par exemple le jour où le Moteur de Financement aura sa propre base, les passages suivants seront à relire. Aucun autre n'en dépend.

{{liste: branchements}}

L'histoire de ce montage et ce qu'il garantit sont expliqués dans {{MR-02 § 23}}.

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-J1M-0001..PF-J1M-1625` | **Jambe 1 · Moteur 1 (M_ #1 · Schéma PostgreSQL…** | `03e_J1_Moteur1_public` |
| `PF-J1S-0001..PF-J1S-0803` | **Jambe 1 · Enveloppe m_shell (Bootstrap, Régla…** | `03d_J1_m_shell` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-0001..PF-J2S-1087` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J1A-0001..PF-J1A-2309` | **Jambe 1 · Applications N3 de Démonstration (G…** | `03b_J1_Apps_N3_Demo` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J1M-0619` | `SY_creation_requests` | `03e_J1_Moteur1_public` |
| `PF-J2M-0675` | `SY_creation_requests` | `03e_J1_Moteur1_public` |
| `PF-J1M-0605` | `M_settings` | `03e_J1_Moteur1_public` |
| `PF-J2M-0661` | `M_settings` | `03e_J1_Moteur1_public` |
| `PF-J1M-0594` | `M_formulas` | `03e_J1_Moteur1_public` |
| `PF-J2M-0650` | `M_formulas` | `03e_J1_Moteur1_public` |
| `PF-J1M-0600` | `M_lists` | `03e_J1_Moteur1_public` |
| `PF-J2M-0656` | `M_lists` | `03e_J1_Moteur1_public` |
| `PF-J1M-0614` | `REG_parameters` | `03e_J1_Moteur1_public` |
| `PF-J2M-0670` | `REG_parameters` | `03e_J1_Moteur1_public` |
| `PF-J1M-0615` | `REG_profile_parameters` | `03e_J1_Moteur1_public` |
| `PF-J2M-0671` | `REG_profile_parameters` | `03e_J1_Moteur1_public` |
| `PF-J1M-0616` | `REG_settings_journal` | `03e_J1_Moteur1_public` |
| `PF-J2M-0672` | `REG_settings_journal` | `03e_J1_Moteur1_public` |
| `PF-J1M-0618` | `REG_settings_snapshots` | `03e_J1_Moteur1_public` |
| `PF-J2M-0674` | `REG_settings_snapshots` | `03e_J1_Moteur1_public` |
| `PF-J1M-0617` | `REG_settings_rights` | `03e_J1_Moteur1_public` |
| `PF-J2M-0673` | `REG_settings_rights` | `03e_J1_Moteur1_public` |
| `PF-J1S-0495` | `m_niveauPlafond` | `03d_J1_m_shell` |
| `PF-J2S-0593` | `m_niveauPlafond` | `03d_J1_m_shell` |
| `PF-J1M-0576` | `M_app_module_params` | `03e_J1_Moteur1_public` |
| `PF-J2M-0633` | `M_app_module_params` | `03e_J1_Moteur1_public` |
| `PF-J1M-0375` | `m_core.sql` | `03e_J1_Moteur1_public` |
| `PF-J2M-0386` | `m_core.sql` | `03e_J1_Moteur1_public` |
| `PF-J1M-0370` | `m_time.sql` | `03e_J1_Moteur1_public` |
| *+331 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
