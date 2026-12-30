---
titre: Forge Forecast, point de contrôle ultime, et partage V2 vs V3
courant: Forge Forecast & Cap V2/V3
chapeau: Forge Forecast synthétise les deux influences — interne (lois de codage et technologies) et externe (GIAM et attributs 2IAM) — et se valide en générant 100 % de la structure de tous les outils d’exploitation.
image: un poste de contrôle central qui vérifie à la fois les lois internes du code et les apports GIAM/2IAM
---
## Forge Forecast : le point de contrôle ultime de la plateforme

Dans cette vision unifiée, **`Forge Forecast`** n’est plus un simple générateur de squelettes : elle devient **le point de contrôle ultime de toute la plateforme**, garantissant deux niveaux de conformité complémentaires :

- **À l’intérieur de la plateforme** : au-delà des garde-fous statiques déjà présents dans le dépôt, la Forge assure que le code livré — y compris le code plateforme revu récursivement — reprend de façon uniforme **toutes les règles de codage** (`RJSF-ST-01`) et **tous les noms des technologies** dégagés de l’expérience de codage.
- **Depuis l’extérieur vers la plateforme** : la Forge est le canal contrôlé par lequel entrent les concepts **GIAM** et le second système de nommage **2IAM** (ajout d’attributs dans le code pour cibler chaque élément jusqu’au plus petit grain).

{{figure: doubleInfluenceExterne | Double alimentation de Forge Forecast par GIAM (concepts et noms technologiques) et par 2IAM (structuration du code et attributs d’adressage fin). :: Forge Forecast unifie ces deux influences avant toute livraison de code.}}

## Rappel impératif : but final de la V2 vs objectif de la V3

Pour que la trajectoire reste tendue, réaliste et mesurable, le contrat entre la fin de V2 et la V3 est explicitement gravé ici :

| Horizon | Mission exacte | Critère de succès |
| :--- | :--- | :--- |
| **But final de la V2** | 1. Mettre en place premièrement **Forge Forecast** pour générer le code standard. 2. **Valider la Forge en l’ayant fait servir à coder 100 % de la structure de tous les outils d’exploitation**. 3. Livrer les **premières versions (V1 basiques)** de ces outils d’exploitation avec les **fonctionnalités les plus basiques** et leurs **interfaces V1 basiques**. | Forge validée à **100 %** par la génération de tous les outils + toutes les structures pré-câblées `2IAM` + V1 basiques utilisables |
| **Objectif de la V3** | 1. **Amener tous les outils de la plateforme à maturité**, au même niveau de maturité que la plateforme elle-même. 2. **Généraliser le pilotage par le moteur `2IAM` v2.0.0** (déjà codé et live sur `:3430` avec `8/13` demandes `CHUB.2IAM.*` et `209` séquences Forge + BPM) à 100 % des outils matures. | Suite d’exploitation mature au niveau DSI + pilotage IA `2IAM` étendu à 100 % du parc applicatif |

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (`04b_J2_Apps_N3_Exp_Forge`) ; `PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`).
:::
