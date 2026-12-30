---
titre: Les Pistons JavaScript à lettre — Les 8 familles 2M_EXT_{A-Z}_
courant: Pistons JS · 2M_EXT_{A-Z}_
chapeau: Côté JavaScript, la table fermée _2M_LETTERS de 2m_grammar.mjs n’autorise exactement que huit lettres : les cinq familles socles de M_ et F_ (C, G, H, L, T) complétées par trois familles sobres du protocole pur (P, R, E).
image: un tableau électrique à huit rangées détrompées C, G, H, L, T, P, R, E derrière la plaque transparente 2m_shell
---
## Table fermée `_2M_LETTERS` : 5 familles socles + 3 familles Protocole Pur

Dans `2m_moteur/shared/2m_grammar.mjs`, `_2M_LETTERS` reprend intégralement les **5 familles socles** du Moteur de Financement (`C`, `G`, `H`, `L`, `T`) et ajoute uniquement **3 familles dédiées au protocole (`P`, `R`, `E`)**. Toute autre lettre (`A`, `B`, `M`, `X`, etc.) est bloquée dès l’assemblage par `_2m_collectPlugs` et statiquement en CI par `2m_control.mjs` (Règle 6a).

{{figure: pistonsLettres2m | Cartographie des 8 familles fermées de pistons à lettre 2M_EXT_{A-Z}_ (table _2M_LETTERS) : les 5 familles socles héritées de M_/F_ (C, G, H, L, T) et les 3 familles spécialisées du protocole pur (P Projection O(1), R Réconciliation, E Émetteur trace neutre). :: Les 3 prises R (parseurAttributs, indexerArchitecture3d, capturerIhm) constituent les seules intrusions extérieures de toute la Partie II.}}

| Lettre | Famille | Partie | Mode de branchement (`2m_assembly.mjs`) | Rôle architectural exact | Si prise vide (mode autonome) |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **`C`** | **Contrat** | I · Général | Prises déclarées (`sockets`) : `single` / `merge` | Ce qu’un hôte déclare ou configure (`C_host`, `C_schema`, `C_readings`, `C_settings`) | Hôte natif (`2m_native_host.mjs`), schéma `"2IAM"`, réglages PG |
| **`G`** | **Garde** | I · Général | `4` gardes natives + branchement libre hôte | Règle pure refusant une écriture ou réconciliation invalide avant exécution | `4` gardes noyau actives (`schema`, `references`, `transitions`, `preuveAllerRetour`) |
| **`H`** | **Suite (Hook)** | I · Général | Branchement libre (`hooks` par `kind` / `mode`) | Effet exécuté juste **après** une écriture ACID validée | Aucune suite externe ; zéro erreur |
| **`L`** | **Levier** | I · Général | `40` leviers natifs + branchement libre hôte | Point d’entrée unique d’une action du moteur (adressable par `2M5`) | Les `40` leviers natifs montés par `2M2`..`2M10` |
| **`T`** | **Traducteur** | I · Général | Prises déclarées (`sockets`) : `single` / `merge` / `map` | Traduit entre le protocole neutre `2M_` et la passerelle hôte ou ses textes | Textes FR/EN natifs ; transport requis uniquement en Classe B |
| **`P`** | **Projection `O(1)`** | II · Protocole | Prise déclarée `2M_EXT_P_projection` + libre | Matérialise et sert en `O(1)` le tableau contigu `entries[0..N]` | Projection RAM native `_2m_createProjection` (`< 0,01 ms`) |
| **`R`** | **Réconciliation** | **II (3 seules intrusions)** | `3` prises déclarées (`2M7`, `2M8`, `2M9`) + libre | Relie l’extérieur aux tables `2M_*` : parseur code, indexeur 3D, capture IHM | Parseur JS natif, indexeur Markdown natif, mode captures enregistrées |
| **`E`** | **Émetteur Trace** | II · Protocole | Prise déclarée `2M_EXT_E_trace` + libre | Émet les traces horodatées neutres d’exécution vers un bus ou journal hôte | Journal ACID PostgreSQL `"2M_journal"` seul |

:::retenir
**Frontière absolue du protocole pur** : aucune famille ne porte de RBAC hôte, de latitude métier, de Bassine ni de catalogue de Modes. Sur les **15 prises déclarées** (`sockets`) du manifeste, seules **3 prises `R`** franchissent la frontière du code ou de la documentation hôte — chacune confinée dans son propre organe (`2M7`, `2M8`, `2M9`).
:::

## Inventaire exact des prises déclarées (`15` sockets) et gardes (`4`)

### 1. Famille `C` — Contrats (`4` prises déclarées + prise racine `2M_EXT_sql`)

| Prise | Organe | Mode | Rôle exact dans `2m_moteur/` `v2.0.0` |
| :--- | :---: | :---: | :--- |
| **`2M_EXT_C_host`** | `2M3` | `single` | Remplace l’hôte objets natif par un fournisseur implémentant les 10 méthodes de `_2M_HOST_CONTRACT` |
| **`2M_EXT_C_schema`** | `2M3` | `merge` | Étend les champs déclaratifs d’un genre (`kinds`) connu du manifeste |
| **`2M_EXT_C_readings`** | `2M4` | `single` | Délègue ou surcharge la stratégie d’exécution des lectures nommées 2-RTT |
| **`2M_EXT_C_settings`** | `2M4` | `single` | Fournit une source externe pour les réglages moteur (`reconciliation.auto_allouer`, `protocole.iso_strict`) |
| **`2M_EXT_sql`** *(racine)* | `2M4` | `list` | Branche des tables hôtes sur les 8 prises étage 0 (`{ bus, from, select }`) et/ou ajoute des pistons étages `7..9` (`{ piston, sql }`) |

### 2. Famille `T` — Traducteurs (`5` prises déclarées)

| Prise | Organe | Mode | Rôle exact |
| :--- | :---: | :---: | :--- |
| **`2M_EXT_T_vocabulary`** | `2M1` | `merge` | Personnalise les libellés FR/EN des listes d’états (`seq_statut`, `element_statut`, `parcours_type`) |
| **`2M_EXT_T_messages`** | `2M1` | `map` | Surcharge ou traduit tout message d’erreur ou diagnostic du catalogue `messages` |
| **`2M_EXT_T_error`** | `2M1` | `single` | Transforme une `_2M_EngineError` neutre dans l’enveloppe d’erreur de l’hôte |
| **`2M_EXT_T_host`** | `2M5` | `single` | **Transport amont passerelle** consommé par `2M9` (`executerInteraction`, `verifierIso`) : côté Forecast, relaie vers `CHUB` comme l’IHM |
| **`2M_EXT_T_texts`** | `2M5` | `single` | Résolveur optionnel de clés de libellés humains côté hôte (découplé de l’identité `2IAM`) |

### 3. Familles `P`, `R`, `E` — Protocole Pur (`5` prises déclarées)

| Prise | Organe | Mode | Rôle exact |
| :--- | :---: | :---: | :--- |
| **`2M_EXT_P_projection`** | `2M6` | `single` | Persiste ou sert la projection plate `O(1)` (`entries[0..N]`) construite par `2M6` |
| **`2M_EXT_R_parseurAttributs`** | `2M7` | `single` | Parseur/réécrivain d’attributs personnalisé (`1..N ↔ id_2iam`) pour une syntaxe hôte particulière |
| **`2M_EXT_R_indexerArchitecture3d`** | `2M8` | `single` | Indexeur documentaire 3D personnalisé alimentant `"2M_DOC_sections_ia"` et `"2M_pivots_registre"` |
| **`2M_EXT_R_capturerIhm`** | `2M9` | `single` | Simulateur de clic IHM capturant l’échange exact `IHM → Passerelle` dans `"2M_ihm_captures"` |
| **`2M_EXT_E_trace`** | `2M5` | `single` | Récepteur de trace horodatée neutre appelé après chaque route de levier et chaque exécution `2M9` |

### 4. Familles `G` (Gardes), `H` (Suites) et `L` (40 Leviers natifs)

- **`4` gardes natives (`G`)** : **`2M_EXT_G_schema`**, **`2M_EXT_G_references`**, **`2M_EXT_G_transitions`** (exécutées automatiquement par `2M3`), et **`2M_EXT_G_preuveAllerRetour`** (exécutée par `2M7` sur `kind: 'reconciliation_lot'`). Tout hôte peut ajouter ses propres gardes `2M_EXT_G_*` et suites `2M_EXT_H_*` en branchement libre.
- **`40` leviers natifs (`L`)** routés automatiquement par `2M5` :
  - `2M2` (`2`) : `feed`, `purgeJournal` ;
  - `2M3` (`1`) : `mutate` ;
  - `2M4` (`4`) : `listSettings`, `changeSetting`, `listFormulas`, `changeFormula` ;
  - `2M5` (`2`) : `describe`, `inspect` ;
  - `2M6` (`7`) : `creerProjet`, `allouerSeq`, `archiverSeq`, `resoudreElement`, `listerElementsComplets`, `checksumSeq`, `construireProjection` ;
  - `2M7` (`5`) : `hydraterEspace`, `repliquerVersCode`, `prouverAllerRetour`, `exporterLockfile`, `restaurerLockfile` ;
  - `2M8` (`8`) : `indexerArchitecture3d`, `listerPlanDuSite`, `trouverChemin`, `exporterSitemap`, `exporterCorpus3d`, `enregistrerElementEcran`, `listerEcransAnnotes`, `exporterEcranAnnote` ;
  - `2M9` (`8`) : `enregistrerCapture`, `listerCaptures`, `capturerInteraction`, `verifierIso`, `executerCampagneIso`, `executerInteraction`, `executerParcours`, `mesurerCouvertureIso` ;
  - `2M10` (`3`) : `checkIntegrity`, `auditerCoherence`, `lireProjectionO1`.

## Exemple réel d’assemblage via la porte unique `2m_shell.mjs`

Conformément à la Règle 8 CI, le relais hôte importe **exclusivement** `2m_moteur/2m_shell/2m_shell.mjs` :

```js
// Relais hôte (ex. api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs)
import {
  _2M_DEFAULT_SCHEMA,
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
} from '../../../../../2m_moteur/2m_shell/2m_shell.mjs';

export async function monterPont2iam({ pool, transportAmont, onTrace }) {
  const assembly = _2m_assemble({
    providers: [{
      id: 'rjs-forecast-j2',
      '2M_EXT_T_host': transportAmont, // Relais amont CHUB (RBAC intact)
      '2M_EXT_E_trace': onTrace,       // Émission trace neutre optionnelle
    }],
  });
  const engine = _2m_createEngine({ assembly, pool, schema: _2M_DEFAULT_SCHEMA });
  const client = await pool.connect();
  try { await _2m_install(client, { assembly, schema: _2M_DEFAULT_SCHEMA }); }
  finally { client.release(); }
  return { assembly, engine };
}
```
