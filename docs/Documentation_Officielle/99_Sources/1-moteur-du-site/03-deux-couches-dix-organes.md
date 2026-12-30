---
titre: Deux couches, deux parties, dix organes
chapeau: Le plan du Moteur tient en trois découpages. Deux couches disent où une pièce vit, deux parties disent à quoi elle sert, dix organes disent ce qu'elle fait.
image: le moteur posé sur l'établi, avant de l'ouvrir
---
## Deux couches : la base et le m_shell

Le Moteur vit à deux endroits à la fois.

**La base du Moteur** est tout ce qui porte le préfixe `M_` dans PostgreSQL : des tables, des fonctions, des procédures, des vues et des déclencheurs. C'est là que se trouvent les règles et que se font les calculs. Une pièce de la base continue d'exister quand le serveur est éteint.

**Le m_shell** est tout le JavaScript qui porte le préfixe `m_`. Il entoure la base et l'actionne : il ouvre les connexions, prépare les demandes, garde en mémoire ce qui sert souvent, confirme les écritures et transmet les résultats. C'est la couche la plus englobante, car rien n'atteint la base sans passer par lui.

{{figure: deux-couches | Les deux couches du Moteur et leurs échanges. :: Le m_shell a deux faces : l'une regarde les modules, l'autre regarde la base. Le programme est rangé dans la base, mais il ne fait pas partie des pièces.}}

Le m_shell a deux faces, et cette distinction aide à s'y retrouver dans ses soixante-quinze fichiers.

- **La face tournée vers la base** installe et met à jour, ouvre les connexions, range les données de chaque profil en mémoire, assemble les modules et tient le serveur.
- **La face tournée vers les modules** leur offre des prises : un levier pour écrire un objet, une fonction pour lire un réglage, un service de calendrier. Un module ne parle jamais directement à la base ; il se sert de ces prises.

:::attention Le m_shell voit plus loin que les tables `M_`
On pourrait croire que le m_shell ne touche qu'aux objets `M_`. Il touche aussi aux autres tables, mais sans les connaître : il enregistre et relit les données des modules en suivant les catalogues du Moteur, qui lui disent où chaque champ est rangé (chapitre 5). Il lit également le programme, dans les tables `REG_`. Aucun nom de table métier n'est écrit dans son code.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Deux parties : Général et Forecast

La seconde distinction ne dit pas où vit une pièce, mais à quoi elle sert.

**Le Moteur Général** est la fondation. Il prépare les calculs, les exécute et les garde. Il porte aussi ce dont tout calcul a besoin : des réglages, des formules, des états permis, des compteurs de version, un journal. Rien, chez lui, ne parle d'argent ou de cycle. On pourrait le monter dans une application de gestion de stock.

**Le Moteur Forecast** est fait pour prévoir. Il sait qu'une dépense se répète, qu'un cycle commence le 25, qu'une enveloppe se vide et qu'un plafond se dépasse. Lui aussi calcule, mais avec des règles de prévision, et toujours en s'appuyant sur le Moteur Général.

Ce qui les sépare est donc la portée, pas le fait de calculer. Dans la base, la frontière suit les fichiers :

| Partie | Ses fichiers | Ses tables |
|---|---|---|
| **Moteur Général** | `m_noyau.sql` | 28 tables techniques : catalogues, réglages d'usine, compteurs, journal, applications |
| **Moteur Forecast** | `m_temps.sql`, `m_cycles.sql`, `m_cycles_clotures.sql`, `m_enveloppes.sql`, `m_plafonds.sql`, `m_primitives.sql` | 14 tables : cycles, clôtures, enveloppes, plafonds, calendrier et instantanés |

:::detail Clés Pivots `PF-*` (section)
`m_noyau.sql` (`PF-J1M-0375` · `PF-J2M-0386`) ; `m_temps.sql` (`PF-J1M-0370` · `PF-J2M-0381`) ; `m_cycles.sql` (`PF-J1M-0381` · `PF-J2M-0392`) ; `m_cycles_clotures.sql` (`PF-J1M-0374` · `PF-J2M-0385`) ; `m_enveloppes.sql` (`PF-J1M-0372` · `PF-J2M-0383`) ; `m_plafonds.sql` (`PF-J1M-0371` · `PF-J2M-0382`) ; `m_primitives.sql` (`PF-J1M-0384` · `PF-J2M-0395`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Dix organes

À l'intérieur de ces deux parties, le Moteur est rangé par fonction. Il y a dix organes, numérotés de M1 à M10. Un organe peut avoir une moitié dans la base et l'autre dans le m_shell : l'organe des cycles, par exemple, calcule ses dates en SQL et orchestre la clôture en JavaScript.

{{figure: carte-organes | Les dix organes du Moteur. :: Les pastilles disent dans quelle couche l'organe est présent. Seul M10 n'a rien dans la base.}}

Il n'est pas nécessaire de retenir ces numéros. Ils servent d'adresse : quand un chapitre parle de M6, il parle du temps ; quand un classeur classe une fonction dans M8, elle s'occupe d'enveloppes.

| Organes | Où les retrouver dans ce manuel |
|---|---|
| M1 Noyau | Chapitres 5 et 15 |
| M2 Stockage | Chapitres 8, 16 et 22 |
| M3 Objets | Chapitres 9 et 17 |
| M4 Calculs et réglages | Chapitres 6, 7, 8 et 18 |
| M5 Services | Chapitres 14 et 19 |
| M6 Temps | Chapitre 10 |
| M7 Cycles et clôtures | Chapitre 11 |
| M8 Enveloppes | Chapitre 12 |
| M9 Plafonds et primitives | Chapitre 13 |
| M10 Projection et signaux | Chapitre 20 |

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Le programme, à côté

Les six tables du programme ne sont dans aucun organe. Elles sont comprises dans le Moteur, mais comme une cartographie est comprise dans une voiture : on peut la changer sans outil. Elles ne portent pas `M_` ; leur préfixe dit seulement dans quelle section du site elles sont rangées, Réglages (`REG_`) ou Système (`SY_`).

Le chapitre 6 leur est consacré.

## Le Moteur en chiffres

Voici ce que contenait la base installée le 25 décembre 2026, et ce que contenait le dépôt.

| Dans la base | Nombre | Dans le JavaScript | Nombre |
|---|--:|---|--:|
| Tables `M_` | 42 | Fichiers du m_shell | 75 |
| Vues | 10 | Lignes du m_shell | 13 157 |
| Fonctions | 63 | Fichiers partagés avec les écrans | 15 |
| Procédures | 17 | Fichiers d'installation | 11 |
| Modèles de déclencheurs | 7 | Fichiers SQL du Moteur | 7 |
| Réglages d'usine | 792 | Codes d'erreur | 39 |
| Formules d'usine | 203 | Pages décrites par les cibles | 19 |

Le Moteur est compact : sept fichiers SQL, moins de deux mille lignes, suffisent à toute la mécanique de la base. Le reste est de la donnée qui le décrit ou le règle.

:::retenir
Deux couches (la base, le m_shell), deux parties (Général, Forecast), dix organes (M1 à M10), et un programme à côté. Toute pièce du Moteur se situe sur ces trois axes.
:::

:::detail
**Le vocabulaire officiel :** `docs/socle/MOTEUR-M-EXT.md`, première section. **La liste complète :** le classeur RJSF-RP-01 donne chaque pièce avec sa couche, sa partie, son organe et le fichier qui la définit.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::
