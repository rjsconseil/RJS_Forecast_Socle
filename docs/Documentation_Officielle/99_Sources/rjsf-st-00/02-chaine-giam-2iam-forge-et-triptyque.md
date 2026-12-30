---
titre: La chaîne GIAM → 2IAM → Forge Forecast et le triptyque de pilotage
courant: Chaîne GIAM → 2IAM → Forge
chapeau: L’ordre exact des influences qui garantit que le code livré, les technologies internes, les tags 2IAM et les 32 PDF forment un système unique sans rupture.
image: un flux continu partant des concepts GIAM jusqu’au code vivant et revenant par les clés pivots
---
## L’ordre exact de la fusion technologique

La cohérence de RJS Forecast repose sur une chaîne d’influences orientée dans un ordre précis :

1. **GIAM nomme les concepts et les strates** : il fournit le cadre méthodologique qui fait émerger, nommer et classer les concepts technologiques transverses et internes à la plateforme. Ces noms entrent directement dans la documentation d’architecture et dans le code.
2. **2IAM standardise l’adressage fin dans le code** : il impose un second système de nommage encore plus précis et ajoute volontairement dans le code des attributs et marqueurs explicites (`attribut="..."`, `[rjs2iam]`, séquences `N2`/`N3`) afin de rendre chaque élément ciblable jusqu’au plus petit grain en prévision de son exécution V3.
3. **Forge Forecast agit comme le point de contrôle ultime** : elle génère le code standard à partir de mots-clés déclarés et garantit deux conformités à la fois :
   - **conformité interne** : respect des lois de codage du plus haut niveau (`Forecast` → Objets → Variables 1–2 lettres) et réutilisation uniforme des termes technologiques ;
   - **conformité externe** : injection native de l’influence **GIAM** et des attributs **2IAM** dans chaque artefact produit.
4. **Le triptyque `Excel ↔ .md ↔ 32 PDF` pilote et réconcilie l’ensemble** : l’arborescence des 18 `.md` reflète boîte par boîte le schéma global des PDF d’architecture ; le classeur `.xlsx` expose les symétries (colonnes vertes) ; et la **Clé Pivot `PF-*`** relie chaque ligne Excel aux `.md`, aux PDF et, via la table de mapping, aux IDs `2IAM` du code vivant.

{{figure: chaineGiam2iamForge | Chaîne directrice GIAM → 2IAM → Forge Forecast reliée au triptyque documentaire et à la table de mapping PF-* ↔ ID 2IAM. :: Forge Forecast devient le point de contrôle ultime entre la pensée architecturale (GIAM), l’adressage fin (2IAM) et le code livré.}}

## La revue récursive : partir de la fin pour équilibrer le tout

Parce que la plateforme a mûri par itérations successives, certaines symétries exemplaires apparues tardivement (lignes de service `dev-fab-*`, discipline `2IAM` / `2M_*`, table pivot `EP_OUT_tool_states`, préfixe `EP_<TRIG>_*`, topologie déclarative JSON) cohabitent encore avec des conventions plus anciennes.

La stratégie choisie est **récursive** : repartir de la vision complète fournie aujourd’hui par les colonnes vertes du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`, valider ou invalider chaque symétrie, puis **répercuter ces règles renforcées dans Forge Forecast et dans les paliers `2.1` à `2.7`** pour ré-équilibrer l’ensemble du code et de son outillage.

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (`02a_CHUB_Facade_Topo`) ; `PF-J1M-0001..PF-J1M-1625` (`03e_J1_Moteur1_public`) ; `PF-J2M-0001..PF-J2M-1977` (`04e_J2_Moteur2_Prg_Ops`) ; `PF-GOU-0001..PF-GOU-0343` (`05_Gouvernance_CI_Liv`).
:::
