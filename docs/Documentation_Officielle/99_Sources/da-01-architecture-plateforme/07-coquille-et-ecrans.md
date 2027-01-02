---
titre: La coquille du site et ses écrans
chapeau: Le site n'est attaché à aucune interface. Une coquille neutre charge celle que la base désigne, et les écrans restent séparés du réseau.
pieces: `M_interfaces`, `REG_parameters`
---
## Une coquille neutre

L'entrée du site, `/forecast`, ne nomme aucune interface. Elle demande au serveur laquelle est active (`M_interfaces`, une seule ligne active à la fois) et la charge.

| N° | Code | Interface | Adresse | Servie par |
|---:|---|---|---|---|
| 2 | `mon-projet-de-vie` | Mon projet de vie, l'interface standard | `/mon-projet-de-vie` | CHUB |
| 3 | `famille` | Budget Famille | `/famille` | CHUB |
| 4 | `financement` | Financement | `/financement` | CHUB |
| 5 | `programme` | Pilotage Programme | `/programme` | Jambe 2 |
| 6 | `maintenance` | Maintenance | `/maintenance` | Jambe 2 |
| 7 | `forge` | Forge Forecast | `/forge` | Jambe 2 |
| 8 | `ticketing` | Ticketing | `/ticketing` | Jambe 2 |
| 9 | `connaissance` | Connaissance | `/connaissance` | Jambe 2 |
| 10 | `mco` | MCO | `/mco` | Jambe 2 |
| 11 | `supervision` | Supervision | `/supervision` | Jambe 2 |

Le numéro 1 était celui de BPM-Astra, retirée de la plateforme le 25 décembre 2026 ; il n'est pas réutilisé. L'interface active se choisit dans `/admin/interfaces`. Les autres restent accessibles par leur adresse, sauf si le réglage `chub.verrouillerInterfacesInactives` les ferme.

La Jambe 2 a la même porte, `/forecast-jambe-2`, ouverte sur l'accueil par « Forecast_Jambe_2 ». Elle demande à la base de la Jambe 2 laquelle de ses applications ouvrir, réglée dans `/admin/interfaces-jambe-2`.

{{figure: coquille | La coquille, la Frontière n° 1 et les interfaces chargées à la demande. :: Une interface inactive ne pèse rien au démarrage.}}

## La Frontière n° 1

- **Un composant affiche.** Il reçoit des valeurs déjà calculées et déjà formées, prend ses libellés dans le catalogue de textes et ne connaît pas le réseau.
- **Son relais parle à CHUB.** Les fichiers `*.relais.ts` et les dossiers `tampon/` appellent `ChubClient`, posent la clé qui évite les doublons, se remettent à jour quand un changement est annoncé et traduisent les erreurs.

## Des interfaces d'exploitation en poupées russes

Programme, Exploitation et la Forge sont construites de la même façon : six poupées, et chacune ne connaît que celle qui la contient.

{{figure: poupees-russes | Les six poupées des interfaces d'exploitation. :: Une application, ses familles et ses outils s'écrivent une seule fois, dans une fiche.}}

- **La suite** (`web/src/app/suite-cadre/`) est le cadre commun, dessiné sur celui de Mon projet de vie : bandeau, onglets, colonne de droite, recherche et signalement. Une amélioration profite aux trois applications.
- **La fiche** (`<app>.application.ts`) nomme les familles et les outils d'une application. Le menu, les adresses, les titres, les onglets et la recherche en sont tirés.
- **Un outil ne connaît pas l'adresse d'un autre** : il le nomme. Un outil rangé dans une autre application se montre quand même dans sa famille, et s'ouvre chez lui.

`npm run controle:poupees` vérifie ces règles à chaque PR. Le mode d'emploi est dans {{MD-01 § 5}}.

## Un démarrage léger

Chaque interface vit dans ses propres fichiers, chargés à l'ouverture. `npm run build:budgets` refuse un site dont le démarrage dépasserait 850 Ko de JavaScript ou 320 Ko de styles, ou qui embarquerait une interface inactive.

:::retenir
Ajouter une application n'alourdit pas le démarrage des autres et ne change pas la coquille.
:::

:::detail
`web/src/app/chub/forecast-host.page.ts`, `web/src/app/chub/chub-route.guard.ts`, `scripts/build-budgets.mjs`, `docs/socle/POUPEES-RUSSES.md`.
:::
