---
titre: Avant de commencer
chapeau: Plusieurs applications vivent sur la plateforme. Chacune a ses écrans et ses règles, toutes appellent les mêmes services.
---
{{figure: carte | Les applications :: Trois servent les personnes, trois servent la plateforme elle-même.}}

| Numéro | Application | Adresse |
|---|---|---|
| 2 | Mon projet de vie, l'interface standard | `/mon-projet-de-vie` |
| 3 | Budget Famille | `/famille` |
| 4 | Financement | `/financement` |
| 5 | Pilotage Programme | `/programme` |
| 6 | Maintenance | `/maintenance` |
| 7 | Forge Forecast | `/forge` |
| 8 | Ticketing | `/ticketing` |
| 9 | Connaissance | `/connaissance` |
| 10 | MCO | `/mco` |
| 11 | Supervision | `/supervision` |

L'adresse `/forecast` ouvre l'interface active, choisie dans `/admin/interfaces`. Changer d'interface ne touche aucune donnée. L'adresse `/forecast-jambe-2` fait de même pour les applications de la jambe 2, avec le choix fait dans `/admin/interfaces-jambe-2`.

:::note Le numéro 1 n'existe plus
C'était BPM-Astra, retirée du code le 25 décembre 2026. Mon projet de vie a pris sa place. Certains noms internes, comme `bpm.patrimoineDisponible`, en gardent la trace : ils restent stables pour ne rien casser.
:::

## Ce que toutes partagent

- Une application ne lit et n'écrit jamais les tables d'une autre.
- Elle ne contient aucun calcul : ses chiffres viennent de procédures en base.
- Elle règle les services communs à sa façon, sans changer ceux des autres.
- Elle se retire sans casser le reste.
