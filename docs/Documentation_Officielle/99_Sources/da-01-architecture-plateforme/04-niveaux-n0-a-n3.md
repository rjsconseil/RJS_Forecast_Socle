---
titre: Les niveaux N0 à N3
chapeau: Les modules du serveur s'empilent en quatre niveaux. Un module n'appelle jamais celui du dessus, et les cinq sections métier donnent leur nom aux tables.
pieces: `M_tables`, `M_procedures`, `M_readings`, `M_transitions`
---
## Quatre niveaux, un seul sens

| Niveau | Rôle | Dans un CHUB | En jambe 2 |
|---|---|---|---|
| **N0** | Socle : comptes, réglages, inspection | `users`, `administration`, `object-management` | Les mêmes |
| **N1** | Noyau : projets et tâches, sans argent | `core` | Le même |
| **N2** | Services proposés aux applications | `cycle`, `calendar`, `navigation`, `applications`, `financement`, `budget`, `patrimoine` | `cycle`, `calendar`, `navigation`, `applications`, six services `ops-*` et huit services `dev-*` |
| **N3** | Applications | `mon-projet-de-vie`, `famille`, `financer` | `programme`, `exp`, `forge` |

Le CHUB principal assemble 14 modules, la jambe 2 en assemble 25. L'annexe B les décrit un par un.

{{figure: niveaux | Les niveaux N0 à N3 d'un CHUB et ce qui les tient. :: Un service N2 sert des applications sans jamais les nommer.}}

## Cinq sections, des zones techniques

`shared/sections.json` range les tables et les procédures. Le préfixe d'une table dit à qui elle est.

- **Sections métier** : `MQ_` (Mon quotidien), `MP_` (Mes projets), `MB_` (Mon budget), `PT_` (Mon patrimoine), `CL_` (Cycles).
- **Zones techniques** : `M_` (moteur du site), `FN_` (règles d'enveloppe côté site), `REG_` (réglages), `SY_` (comptes et reçus).
- **Applications** : `FB_` (Budget Famille), `AA_` (espaces autonomes), `PRG_` (Programme), `EP_*` (outils d'exploitation et de Forge).

## Personne n'écrit chez le voisin

Un module n'écrit jamais dans la table d'un autre. Les écritures passent par Object Management ({{MR-01 § 17}}) ou par le service propriétaire, dans une seule transaction. Les lectures passent par 76 lectures nommées (`M_readings`), adossées à 84 procédures de calcul (`M_procedures`).

:::retenir
Le registre refuse au démarrage un module qui appellerait plus haut que lui. L'ordre des niveaux n'est pas une convention, c'est une condition pour démarrer.
:::

:::detail
Assemblage : `api/src/modules/index.mjs` et `api/src/modules/exploitation/index.mjs`. Contrôles : `api/test/architecture-isolation.test.mjs`, `npm run controle:acces`, `npm run controle:etats`, `npm run controle:procedures`.
:::
