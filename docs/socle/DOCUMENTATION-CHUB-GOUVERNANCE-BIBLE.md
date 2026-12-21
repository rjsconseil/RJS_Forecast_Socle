# Bible `CHUB` — Tome 9 : Gouvernance de la Bible, Ateliers Intermédiaires & Alignement Documentaire

> **Statut** : Méta-référence permanente (Série C · Tome 9/9) — Organise la **Bible RJS Forecast (`1 socle + 9 tomes`)**.
> **Objet** : définir l'index maître par besoin, la règle d'autorité unique (zéro duplication), le protocole de co-rédaction par **documents intermédiaires en contexte restreint** puis **rebouclage**, les conventions d'écriture par strate et le plan d'alignement des documentations historiques.

---

## 1. Carte maître de la Bible Forecast (`1 + 9`) & Autorité unique

**Règle absolue** : chaque sujet possède **un seul tome propriétaire**. Les autres tomes y renvoient par lien Markdown sans jamais recopier son contenu.

| # | Document (`docs/socle/...`) | Série | Strates | Sujet dont il est l'unique propriétaire |
| :-: | --- | :-: | :-: | --- |
| **`00`** | [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) | **Socle** | `S1`–`S6` | Stratification 6 strates, protocole `CHUB` (`M_interfaces`, bus, 4 classes), **85 fiches d'appel**, 36 métriques, 23 variables, 37 erreurs `DomainError`, Annexe 1–3. |
| **`1`** | [DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md](./DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) | **A** | `S6 → S4` | Positionnement MPV/Astra, ossature spatiale 3 niveaux, **grammaire standard Émetteur UI (`8` natures)**, carte des écrans, réservoir des 22 capacités BO. |
| **`2`** | [DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md](./DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md) | **A** | `S6 ↔ S1` | Les **16 gestes & formulaires utilisateur**, sens fonctionnel des données, **table unique de traçabilité (`TS_* ↔ Saisie ↔ Champ ↔ Flux ↔ CHUB ↔ SQL`)**, points lexicaux ouverts (Q5). |
| **`3`** | [DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md](./DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md) | **A** | `S5 ↔ S3` | Articulation Zone Tampon / `CHUB`, **services transverses Socle `N0`–`N2` & SSE** étiquetés par niveau, **catalogue des 6 uniformisations cible (`U1`–`U6`)**. |
| **`4`** | [DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md](./DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) | **B** | `S6 → S1` | Les **8 archétypes finis (`A1`–`A8`)** attribués aux 85 appels, matrice canonique *« Dépenser 10 € »*, 4 autres chaînes finies, mécanique ACID/2-RTT/SSE. |
| **`5`** | [DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md](./DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) | **B** | `S1`–`S3` | Frontière **Moteur pur `M_`/`N-1` (`M1`–`M10`)** vs métier, **30 pistons `M_EXT_*`**, souveraineté des **5 sections + 4 zones techniques**, **9 flux inter-sections**, principes `P1`–`P6`. |
| **`6`** | [DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md](./DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md) | **B** | `S6 ↔ S1` | Arbre de diagnostic maître en 6 étages, matrices **Symptôme écran → Strate coupable → Résolution**, cartographie des **18 garde-fous automatisés**. |
| **`7`** | [DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md](./DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md) | **C** | `S6 → S1` | **Rail Canonique en 7 étages** (conception sans code, anti-usine-à-gaz), arbre de placement rapide, **12 anti-patrons interdits**. |
| **`8`** | [DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md](./DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) | **C** | `N3` / AA | Ouverture **multi-applications `N3`** (manifeste 8 rubriques + `M_interfaces.application_id`), **jonction E/S des 5 AA hors-socle**, **5 propositions d'évolution de modélisation (A–E)**. |
| **`9`** | [DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md](./DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md) | **C** | Méta | Carte `1 + 9`, protocole d'ateliers intermédiaires & rebouclage, conventions d'écriture, alignement des docs historiques. |

### Index rapide par besoin (« Je veux… → Je vais dans… »)
- *Comprendre ou déboguer un appel précis parmi les 85* → **Socle `00`** (puis **Tome `6`** si le symptôme est côté écran).
- *Concevoir un écran, placer un bouton ou formaliser qui parle à `CHUB`* → **Tome `1`** + **Tome `2`**.
- *Savoir tout ce qu'une saisie déclenche de `N3` jusqu'à PostgreSQL et SSE* → **Tome `4`**.
- *Savoir si une règle appartient au Moteur `M_`, à une section ou à `BPM`* → **Tome `5`**.
- *Concevoir une nouvelle fonctionnalité proprement sans créer d'usine à gaz* → **Tome `7`**.
- *Inscrire une 2e application `N3`, raccorder une AA hors-socle ou faire évoluer la modélisation* → **Tome `8`**.

---

## 2. Protocole des documents intermédiaires d'atelier & cycle de rebouclage

Pour affiner finement des sujets fonctionnels (un écran, un formulaire, une règle métier complexe, un nouveau besoin) sans alourdir directement les tomes maîtres, le travail suit un **cycle strict en 4 temps** :

```mermaid
flowchart LR
  P1["1. Ouvrir un document d'atelier\ndocs/socle/atelier-chub/<sujet>.md\n(contexte restreint, cible = 1 tome)"] --> P2["2. Affiner sous ton pilotage\n(écrans, sens métier, cas limites,\nplus-value utilisateur)"]
  P2 --> P3["3. Reboucler dans le tome propriétaire\n(mise à jour propre, 0 duplication,\nétiquetage S6 → S1)"]
  P3 --> P4["4. Clore & purger/archiver\nle document intermédiaire\n(+ vérification 0 lien cassé)"]
```

### Gabarit standard d'un document intermédiaire (`docs/socle/atelier-chub/ATELIER-<THEME>.md`)
Chaque document d'atelier reste **court (< 150 lignes)** et porte obligatoirement cet en-tête :
- **Tome cible de rebouclage** : `Tome X (section Y.Z)`
- **Périmètre restreint** : 1 écran, 1 formulaire, 1 chaîne de propagation ou 1 évolution précise
- **Statut** : `En cours d'atelier` | `Validé — prêt à reboucler` | `Rebouclé`
- **4 blocs** : (1) Intention & plus-value utilisateur, (2) Décisions fonctionnelles fines & règles par strate (`S6`→`S1`), (3) Impacts identifiés sur les autres tomes (liens uniquement), (4) Points restant ouverts.

> **Règle d'hygiène** : aucun document permanent du dépôt ne pointe vers `atelier-chub/`. Le dossier `atelier-chub/` est un établi temporaire : une fois un atelier rebouclé dans son tome propriétaire, le fichier intermédiaire est supprimé (l'historique complet reste dans Git).

---

## 3. Conventions normatives d'écriture de la Bible

1. **Étiquetage obligatoire du niveau (Q8)** : toute affirmation d'architecture précise explicitement sa strate :
   - `S6` (Interface), `S5` (Coquille / Zone Tampon), `S4` (`CHUB`), `N3` (`BPM` / App), `N2` (Middleware), `N1` (`core`), `N0` (Socle système), `S2` (`N-1` Enveloppe moteur), `S1` (Cœur SQL `M_`).
2. **Densité sans verbiage (Q10)** : préférer les tables finies, graphes d'états et règles exactes. Réserver les exemples complets à **1 cas canonique par processus complexe**.
3. **Balises de statut explicites** :
   - **`[En place]`** : vérifié dans le code déployé et couvert par les tests/garde-fous.
   - **`[Uniformisation cible]`** : écart réel identifié et fléché (`U1`–`U6` du Tome 3).
   - **`[Proposition d'évolution]`** : modélisation cible non encore codée (`A`–`E` du Tome 8).
   - **`[Question ouverte]`** : arbitrage volontairement différé à l'usage (registre lexical du Tome 2).
4. **Zéro code dans les Tomes 1–9** : les noms exacts de tables SQL, procédures `PROC_*`, pistons `M_EXT_*`, demandes `CHUB.*` et codes `DomainError` sont autorisés comme **identifiants d'architecture**, mais aucune implémentation JS/TS/SQL n'est dupliquée dans la Bible (référence par lien vers le code ou vers [MANUEL-TECHNIQUE-MOTEUR.md](./MANUEL-TECHNIQUE-MOTEUR.md)).

---

## 4. Plan d'alignement des anciennes documentations du dépôt

Pour éviter toute contradiction entre la nouvelle Bible **`1 + 9`** et les documents historiques du dépôt :

| Document existant | État factuel constaté | Action recommandée (sans casse de liens) |
| --- | --- | --- |
| [docs/socle/MANUEL-TECHNIQUE-MOTEUR.md](./MANUEL-TECHNIQUE-MOTEUR.md) & [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md) & [integrite-des-commandes.md](./integrite-des-commandes.md) | **À jour (V3)** — complémentaires techniques du moteur `M_` et d'OM | **Conserver actifs** en lien direct avec le Socle `00` et les Tomes `4` et `5`. |
| [docs/COMPTABILITE-PROJET-DE-VIE.md](../COMPTABILITE-PROJET-DE-VIE.md), [FINANCEMENT-PROJETS.md](../FINANCEMENT-PROJETS.md), [MON-PROJET-DE-VIE.md](../MON-PROJET-DE-VIE.md), [PROCEDURES.md](../PROCEDURES.md) | **Valides sur le fond** (quelques anciens noms de tables `MB_budget_caps`) | **Conserver** comme annexes métier d'origine ; corriger les noms de tables `M_*` au prochain passage. |
| [docs/ARCHITECTURE.md](../ARCHITECTURE.md) | Bandeau V2/CHUB à jour en tête, corps §1–§7 encore en vocabulaire pré-V2 (`api/src/socle/`, `PARAM_*`, `CL_closure_caps`) | **Pointer en tête vers la Bible `1 + 9`** (fait) puis rafraîchir le corps §1–§7 lors d'une passe dédiée. |
| [docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md](../ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md) | Photo historique v4.0 (19/12, pré-refonte `M_` V2/V3 et pré-`CHUB`) | **Marquer explicitement « Archive historique pré-V3/CHUB »** en en-tête (ou déplacer sous `docs/archives/`). |
| [docs/LORE-BPM.md](../LORE-BPM.md) | Décrit des fonctions retirées (catégories de charges, rapprochement, météo, ancienne arborescence 4 parties) | **Garder comme manifeste d'origine**, ou refondre dans le Tome `1` une fois les ateliers fonctionnels bouclés. |
| `docs/reference/` (nov. 2026) | Vocabulaire obsolète (« centre de coûts », « Budget standard », ancien assistant) | **Archiver explicitement** : ne jamais les utiliser comme spécification active. |
| [docs/sections/README.md](../sections/README.md) & `docs/sections/*.md` | Décrivent les **5 applications autonomes hors-socle** (`AA_<SEC>_*`, dont PRINCE2) | **Conserver dans leur périmètre hors-socle**, reliés uniquement via le contrat Entrées/Sorties du [Tome 8](./DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md). |
| [docs/socle/README.md](./README.md) | Squelette ancien (1 entrée rédigée sur 12) | **Transformer ultérieurement en table d'entrée pointant directement vers la Bible `1 + 9`** et le Manuel Technique Moteur. |
