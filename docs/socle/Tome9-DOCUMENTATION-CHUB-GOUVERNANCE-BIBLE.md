# Bible `CHUB` — Tome 9 : Gouvernance de la Bible, Ateliers Intermédiaires & Alignement Documentaire

> **Statut** : Méta-référence permanente (Série C · Tome 9/9) — Organise l'ensemble de la **Bible RJS Forecast (`1 socle + 9 tomes + Tome 10 synthèse + Tome 11 Moteur Financement`)**.
> **Principe de lecture** : ce tome fixe les règles qui rendent la Bible durable et directement exploitable au long cours : autorité unique de chaque tome, protocole des documents intermédiaires d'atelier et de rebouclage, conventions d'écriture par strate et plan d'alignement des anciennes documentations. Les index et matrices récapitulatives figurent en **Annexes**.

---

## 1. Architecture symétrique de la Bible Forecast (`1 + 9`) et règle d'autorité unique

### 1.1 La symétrie `3 × 3` autour du Socle `00`
Pour éviter aussi bien l'éparpillement de dizaines de notes contradictoires qu'un unique monolithe illisible de 8 000 lignes, la Bible de RJS Forecast s'organise autour d'un **Socle technique central (`00`)** complété par **9 tomes répartis en 3 séries parfaitement symétriques** :
- **Le Socle `00`** ([Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md)) demeure l'unique catalogue normatif des 6 strates, du protocole `CHUB` (`M_interfaces`, bus, 4 classes de flux), des 94 fiches du cœur `BPM`, des 39 métriques `bpm.*`, des 26 variables sources et des 41 codes `DomainError`.
- **La Série A (Tomes `1`, `2`, `3`)** couvre la **descente fonctionnelle** de l'utilisateur jusqu'au goulet `CHUB` (`S6 → S5 → S4 → N0–N2`) : géographie des interfaces et grammaire d'Émetteur UI ([Tome 1](./Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md)), données utilisateur, formulaires et traçabilité ([Tome 2](./Tome2-DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md)), canal complet, services transverses, routage Bi-CHUB V2.0 et 6 uniformisations livrées `U1`–`U6` ([Tome 3](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)).
- **La Série B (Tomes `4`, `5`, `6`)** couvre la **traversée interne du système** du goulet `CHUB` jusqu'au cœur SQL `M_` (`S4 → S1`) : les 8 archétypes finis et chaînes de propagation verticale ([Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md)), la frontière exacte Moteur `M_` / pistons `M_EXT_` / 5 sections ([Tome 5](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md)), et la boucle complète de diagnostics bout-en-bout et des 20 garde-fous ([Tome 6](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md)).
- **La Série C (Tomes `7`, `8`, `9`)** gouverne la **croissance maîtrisée de la plateforme** (100 % architecture fonctionnelle et technique, zéro code) : les rails de conception anti-usine-à-gaz ([Tome 7](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md)), l'ouverture multi-applications `N3`, la jonction Entrées/Sorties des 5 applications autonomes hors-socle et les 5 évolutions de modélisation livrées et paramétrables `A`–`E` ([Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)), et la présente gouvernance ([Tome 9](./Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md)).
- **Les deux tomes transverses et spécialisés (`Tome 10` et `Tome 11`)** : la synthèse transversale vérifiée ([Tome 10](./Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md)) et la référence autonome du **Moteur de Financement `F_`** (`f_moteur/`, `:3440`, Option 3A, [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)).

### 1.2 La règle d'autorité unique (anti-duplication)
Une règle documentaire simple empêche toute dérive entre les 12 fichiers : **chaque concept, chaque mécanisme et chaque inventaire ne possède qu'un seul tome propriétaire**. Lorsqu'un autre tome a besoin d'y faire référence, il pointe vers le tome propriétaire par un lien Markdown relatif vérifié en CI (`livrer:certifier`), sans jamais recopier son contenu.

### 1.3 Règle de forme : vraie prose structurée dans le corps, matrices principales en annexes
Pour garantir que chaque tome reste un **véritable outil de réflexion, d'annotation et de conception** (et non un simple recueil de grilles), deux règles de rédaction s'appliquent à tous les tomes `1` à `9` :
1. **Corps entièrement rédigé en sections et sous-sections numérotées (`## 1.`, `### 1.1`, `#### 1.1.1`)** expliquant le *pourquoi*, le *comment*, les mécaniques exactes, les invariants et les conséquences — les grandes matrices restant en Annexes (seuls de courts relevés chiffrés ou comparatifs concis sont admis dans le corps lorsque la lisibilité l'exige).
2. **Annexes dédiées à la consultation rapide (`# Annexes`)** : toutes les matrices comparatives, tables de traçabilité et inventaires synthétiques sont placés en fin de document pour servir d'index visuel sans jamais remplacer la documentation rédigée.

---

## 2. Protocole des documents intermédiaires d'atelier et cycle de rebouclage

Pour mener au long cours un travail fonctionnel fin, piloté par le créateur du produit dans des contextes restreints, sans surcharger ni casser la cohérence des tomes maîtres, chaque nouveau sujet suit un **cycle rigoureux en 4 étapes**.

```mermaid
flowchart LR
  P1["1. Ouvrir un atelier ciblé\ndocs/socle/atelier-chub/ATELIER-<SUJET>.md\n(contexte restreint, 1 tome cible)"] --> P2["2. Affiner sous pilotage produit\n(écrans, sens métier, cas limites,\nplus-value utilisateur)"]
  P2 --> P3["3. Reboucler dans le tome propriétaire\n(rédaction propre en sous-sections,\n0 duplication, étiquetage S6 → S1)"]
  P3 --> P4["4. Clore et supprimer le brouillon\n(historique conservé dans Git +\nvérification 0 lien cassé)"]
```

### 2.1 Emplacement et règles d'hygiène de l'établi temporaire
- Tous les brouillons de travail en contexte restreint sont créés dans **`docs/socle/atelier-chub/`** sous la forme `ATELIER-<THEME>.md` (ex. `ATELIER-SAISIE-DEPENSE.md`, `ATELIER-EVOLUTION-ACTIFS.md`).
- Un document d'atelier reste volontairement **court et focalisé** sur un seul sujet (un écran, un formulaire, une chaîne de propagation, une règle d'évolution ou une future application `N3`).
- **Hygiène stricte** : aucun tome permanent de la Bible ni aucun autre document du dépôt ne doit jamais pointer vers `atelier-chub/`. Dès que l'atelier est validé et rebouclé dans son tome propriétaire, le fichier temporaire est supprimé (Git conservant la totalité de l'historique).

### 2.2 Gabarit canonique d'un document intermédiaire d'atelier
Chaque fichier `ATELIER-<THEME>.md` adopte toujours la même structure en quatre blocs :
1. **En-tête de ciblage** : tome propriétaire cible (`Tome X`, section `Y.Z`), périmètre exact et statut (`En cours d'atelier` | `Validé — prêt à reboucler` | `Rebouclé`).
2. **Intention et plus-value utilisateur** : quel besoin concret est adressé et ce que l'utilisateur comprend ou gagne.
3. **Décisions fonctionnelles et techniques par strate (`S6 → S1`)** : rédaction structurée des règles, émetteurs, flux et conséquences couche par couche.
4. **Impacts croisés et points ouverts** : liste des éventuels liens à poser vers les autres tomes et des arbitrages encore en suspens.

---

## 3. Conventions normatives d'écriture de la Bible

Quatre conventions garantissent l'homogénéité parfaite des 10 documents à travers le temps :
1. **Étiquetage systématique des strates** : toute donnée, règle, flux ou service est explicitement situé sur l'échelle officielle `S6` (Interface), `S5` (Coquille / Zone Tampon), `S4` (`CHUB`), `N3` (`BPM` / App), `N2` (Middleware), `N1` (`core`), `N0` (Socle système), `S2` (`N-1`, m_shell) ou `S1` (Cœur SQL `M_`).
2. **Densité maîtrisée sans verbiage d'exemples** : privilégier la définition exhaustive et finie des règles, et limiter les exemples développés à **un seul cas canonique** par processus complexe (comme *« Dépenser 10 € »* au Tome 4).
3. **Balises explicites de maturité** : distinguer systématiquement ce qui est **`[En place]`** (vérifié dans le code livré — y compris `U1`–`U6` du Tome 3 et `A`–`E` du Tome 8), **`[Proposition d'évolution]`** (options futures non codées) et **`[Question ouverte]`** (registre lexical du Tome 2).
4. **Zéro code dans les Tomes 1 à 9** : les identifiants d'architecture exacts (tables SQL, `PROC_*`, `M_EXT_*`, demandes `CHUB.*`, codes `DomainError`) sont employés librement pour la précision technique, mais aucune implémentation JS/TS/SQL n'est recopiée ; pour le détail bas niveau PostgreSQL/Node, la référence reste [MANUEL-TECHNIQUE-MOTEUR.md](./MANUEL-TECHNIQUE-MOTEUR.md).

---

## 4. Plan d'alignement et de rationalisation des documentations historiques

Plusieurs documents antérieurs à la refonte Moteur V2/V3 et à la création de `CHUB` coexistent encore dans `docs/`. Pour éviter qu'un lecteur ou un agent IA ne s'appuie sur une information périmée, le plan d'alignement distingue trois catégories (détail en **Annexe B**) :
- **Documents complémentaires vivants à conserver actifs** : [MULTI-CHUB.md](./MULTI-CHUB.md) (standard Multi-CHUB V2.0, vue commune `chubStacks`, symétrie verticale/transversale, annuaire HMAC, supervision 5 s, porte `npm run controle:multi-chub`), [MANUEL-TECHNIQUE-MOTEUR.md](./MANUEL-TECHNIQUE-MOTEUR.md), [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md), [integrite-des-commandes.md](./integrite-des-commandes.md), [COMPTABILITE-PROJET-DE-VIE.md](../COMPTABILITE-PROJET-DE-VIE.md), [FINANCEMENT-PROJETS.md](../FINANCEMENT-PROJETS.md), [MON-PROJET-DE-VIE.md](../MON-PROJET-DE-VIE.md) et [PROCEDURES.md](../PROCEDURES.md). Ils complètent la Bible sans la contredire (les anciens noms `MB_budget_caps` ont été alignés sur `M_budget_caps`).
- **Documents d'applications autonomes à garder dans leur couloir hors-socle** : [docs/sections/README.md](../sections/README.md) et `docs/sections/*.md`, reliés au socle uniquement via le contrat Entrées/Sorties du [Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md).
- **Documents opérationnels & corpus officiels (V2.0)** : [Guide Développeur `DEV-01`](../developpement/DEV-01-GUIDE-DEVELOPPEUR-SOCLE-ET-APPLICATIONS.md), [Guide Paramétrage `PAR-01`](../parametrage/PAR-01-GUIDE-PARAMETRAGE-PLATEFORME.md), [Guide Exploitation `EXP-01`](../exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md), ainsi que les corpus structurés `docs/Documentation_Officielle/`, `docs/Documentation_Exploitation/` et `docs/Documentation_Outils/`.
- **Documents historiques archivés dans `docs/archives/`** : [ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md](../archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md) (photo v4.0 pré-V3/pré-CHUB), [LORE-BPM.md](../archives/historique-2026-11/LORE-BPM.md), les anciens PDF fondateurs de novembre 2026 (`EVALUATION-ARCHITECTURE-2026-11-15.pdf`, `RJS_Forecast_Implementation_J1_Object_Management_v0.2.pdf`, `RJS_Forecast_Socle_regles_et_ecrans_v0.4.pdf`, `base-de-donnees.pdf`), ainsi que `docs/reference/` (novembre 2026). Le corps §1–§7 de [ARCHITECTURE.md](../ARCHITECTURE.md) reste signalé comme photo historique renvoyant vers [docs/socle/README.md](./README.md).

---

# Annexes

## Annexe A — Carte maître de la Bible Forecast (`1 socle + 9 tomes + Tomes 10 & 11`)

| # | Document (`docs/socle/...`) | Série | Strates | Sujet dont il est l'unique propriétaire |
| :-: | --- | :-: | :-: | --- |
| **`00`** | [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) | **Socle** | `S1`–`S6` | Stratification 6 strates, protocole `CHUB` (`M_interfaces`, bus 3 transports, 4 classes), **564 demandes au catalogue** (dont 94 fiches détaillées cœur `BPM`), 39 métriques, 26 variables, 41 codes d'erreur, Annexes 1–3. |
| **`1`** | [Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md](./Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) | **A** | `S6 → S4` | Positionnement des 6 interfaces Forecast (`M_interfaces` `id = 2..7`, fil conducteur MPV), ossature spatiale 3 niveaux, **grammaire standard Émetteur UI (`8` natures)**, écrans, réservoir des 16 capacités BO. |
| **`2`** | [Tome2-DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md](./Tome2-DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md) | **A** | `S6 ↔ S1` | Les **16 gestes & formulaires**, 4 invariants de données, **table unique de traçabilité (`TS_* → SQL`)**, registre des points lexicaux ouverts. |
| **`3`** | [Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md) | **A** | `S5 ↔ S3` | Canal unique 100 % `CHUB` (3 transports, routes directes fermées, routage Bi-CHUB V2.0), Zone Tampon, **services transverses `N0`–`N2` & SSE**, **6 uniformisations `U1`–`U6` livrées**. |
| **`4`** | [Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) | **B** | `S6 → S1` | Les **8 archétypes finis (`A1`–`A8`)** attribués aux 94 appels du cœur `BPM`, cas canonique *« Dépenser 10 € »*, 4 autres chaînes finies, 7 barrières de garde, matrice `M_versions`. |
| **`5`** | [Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) | **B** | `S1`–`S3` | Frontière **Moteur pur `M_` (`M1`–`M10`)** vs métier, **12 pistons SQL (`M_EXT_0/1/2`)** + **14 extensions JS (`C/G/H/T/L`)**, **5 sections + 4 zones techniques (`SY_` `technique: true`)**, **9 flux inter-sections**, `P1`–`P6`. |
| **`6`** | [Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md) | **B** | `S6 ↔ S1` | Méthode d'isolation en 6 étages, diagnostics par famille de symptômes écran, divergence de cache 3 étages, **20 garde-fous automatisés + 7 portes CI CHUB**. |
| **`7`** | [Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md) | **C** | `S6 → S1` | **Rail Canonique en 7 étages** (0 code, anti-usine-à-gaz), 5 budgets de simplicité, **12 anti-patrons interdits**, arbre de placement & gabarit de Fiche de Conception. |
| **`8`** | [Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) | **C** | `N3` / AA | Ouverture **multi-applications `N3`** (8 rubriques + 6 applications inscrites), **jonction E/S des 5 AA hors-socle 100 % via CHUB**, **moteurs autonomes V2.0** et **5 évolutions métier livrées et paramétrables (`A`–`E`)**. |
| **`9`** | [Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md](./Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md) | **C** | Méta | Carte `1 + 9 + 10 + 11`, autorité unique, protocole des **ateliers intermédiaires** & rebouclage, conventions d'écriture, plan d'alignement des archives. |
| **`10`** | [Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md](./Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md) | **Synthèse** | `S1`–`S6` | Synthèse transversale vérifiée et **alignement intégral 100 % CHUB livré** (**564 demandes au catalogue**, 216 à la livraison initiale Lots 1–5, 7 portes CI, UX MPV, banc p50/p95 et équivalence `planRelecture`). |
| **`11`** | [Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md) | **Moteur `F_`** | `S1`–`S4` | **Moteur Autonome de Financement `F_`** (`f_moteur/`, 9 organes `F1`–`F9`, schéma `"Financement"`, processus dédié `:3440` détaché Option 3A, extractibilité boîte noire). |

## Annexe B — État d'alignement des anciennes documentations du dépôt

| Document existant | Statut factuel | Action recommandée |
| --- | --- | --- |
| [MULTI-CHUB.md](./MULTI-CHUB.md) | Standard V2.0 actif (`controle:multi-chub` en CI) | Référence unique de la topologie Multi-CHUB (`chubStacks`, routage, identité, supervision 5 s) |
| [MANUEL-TECHNIQUE-MOTEUR.md](./MANUEL-TECHNIQUE-MOTEUR.md), [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md), [integrite-des-commandes.md](./integrite-des-commandes.md) | À jour (V3) | Conserver actifs en complément direct du Socle `00` et de la Série B |
| [COMPTABILITE-PROJET-DE-VIE.md](../COMPTABILITE-PROJET-DE-VIE.md), [FINANCEMENT-PROJETS.md](../FINANCEMENT-PROJETS.md), [MON-PROJET-DE-VIE.md](../MON-PROJET-DE-VIE.md), [PROCEDURES.md](../PROCEDURES.md) | Valides et alignés (`M_budget_caps` harmonisé) | Conserver en complément métier direct de la Bible |
| [docs/sections/README.md](../sections/README.md) & `docs/sections/*.md` | Couloir hors-socle des 5 AA (`AA_<SEC>_*`) | Garder hors socle, reliés par le contrat E/S du [Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) |
| [docs/ARCHITECTURE.md](../ARCHITECTURE.md) | Photo du 19 décembre 2026, signalée en tête | La Bible fait foi ; ne plus compléter ce document |
| [ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md](../archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md) | Archivée dans `docs/archives/etude-architecture/` (bandeau d'archive en tête) | Lecture seule historique — ne plus compléter |
| [LORE-BPM.md](../archives/historique-2026-11/LORE-BPM.md) & PDF nov. 2026 (`EVALUATION-ARCHITECTURE`, `J1 v0.2`, `Socle v0.4`, `base-de-donnees.pdf`) | Archivés dans `docs/archives/historique-2026-11/` | Lecture seule historique — ne pas utiliser comme spécification active |
| [Guide Développeur `DEV-01`](../developpement/DEV-01-GUIDE-DEVELOPPEUR-SOCLE-ET-APPLICATIONS.md), [Guide Paramétrage `PAR-01`](../parametrage/PAR-01-GUIDE-PARAMETRAGE-PLATEFORME.md), [Guide Exploitation `EXP-01`](../exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md) | Actifs (V2.0 Bi-Jambe PG 17) | Maintenir alignés à chaque évolution du socle ou des paramètres |
| [docs/socle/README.md](./README.md) | Porte d'entrée de la Bible | Tenir à jour quand un document s'ajoute |
