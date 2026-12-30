---
titre: Coquille neutre /forecast et Frontière #1
chapeau: Comment l'interface active du site se sélectionne dynamiquement en base de données, comment la Frontière #1 protège les composants Angular et comment le découpage paresseux contient le poids initial.
pieces: `M_interfaces`, `REG_parameters`
---
## La coquille neutre `/forecast`

L'entrée du site ne nomme plus aucune interface particulière : la route `/forecast` (et tout lien profond `/forecast/**`) charge une coquille neutre (`ForecastHostPage`). Au démarrage, elle interroge le back-office qui consulte la table de paramétrage statique `M_interfaces` (avec contrainte d'unicité d'une seule ligne `actif = true`, et surcharge possible par le réglage `chub.interfaceActive` depuis `/admin/interfaces`).

| `id` | Code | Interface | Route de base | Rôle |
|---:|---|---|---|---|
| `1` | `mon-projet-de-vie` | Mon projet de vie | `/mon-projet-de-vie` | Interface standard par défaut |
| `2` | `famille` | Budget Famille | `/famille` | Budget multi-utilisateurs et projets familiaux |
| `3` | `financer` | Financement | `/financement` | Cockpit dédié du Moteur de Financement `F_` |

Les interfaces inactives peuvent être verrouillées par `chub.verrouillerInterfacesInactives` et les vues de test des middlewares N2 débranchées par `chub.exposerVuesMiddleware`.

{{figure: coquille-frontiere-1 | Coquille neutre /forecast, Frontière #1 et chargement paresseux des interfaces. :: Aucune interface inactive ne fuit dans le chunk initial main-*.js (contrôlé en CI par npm run build:budgets).}}

:::detail Clés Pivots `PF-*` (section)
`ForecastHostPage` (`PF-IF0-0005`) ; `M_interfaces` (`PF-J1M-0595`) — Onglet(s) : `01a_IFACE_Cadre0`, `03e_J1_Moteur1_public`.
:::

## La Frontière #1 : Présentation pure vs Zone Tampon

L'habitacle Angular (`592` fichiers TypeScript, `100 % ChangeDetectionStrategy.OnPush`, `0 @Input()`, `0 NgZone`, `0` `as any` en code de production) applique strictement la **Frontière #1** :

- **Couche Présentation (`@Component`)** : reçoit des `Signals`, affiche des chiffres déjà calculés et déjà formatés, lit 100 % de ses libellés par `TextePipe` (`RJSF TM`), et n'importe jamais de transport réseau ni de client HTTP.
- **Zone Tampon (`*.relais.ts`, contrôleurs de cadre et services `tampon/`)** : seule couche autorisée à appeler `ChubClient`, gérer l'idempotence, rafraîchir sur signal SSE et normaliser les erreurs.

:::detail Clés Pivots `PF-*` (section)
`TextePipe` (`PF-IFS-0578`) ; `ChubClient` (`PF-CHC-0068`) — Onglet(s) : `01c_IFACE_Socle_Front`, `02c_CHUB_Catalogue_Client`.
:::

## Budgets de bundle et isolation paresseuse

Chaque interface majeure (`Mon projet de vie`, `Budget Famille`, `Financement`, `Administration`, `Navigation system`, `Object Management`) est chargée à la demande dans ses propres chunks (`174` chunks paresseux). Le script bloquant `npm run build:budgets` garantit en CI :

- un bundle initial sous plafonds stricts (**`709 kB` JS / `192 kB` gzip**, **`267 kB` CSS / `42 kB` gzip**, soit **`976 kB` brut / `234 kB` gzip** au total) ;
- **0 fuite** des sélecteurs/gabarits des interfaces inactives dans `main-*.js`.

:::retenir
Grâce à la coquille `/forecast`, la Frontière #1 et le découpage paresseux, ajouter une nouvelle application N3 n'alourdit jamais le démarrage des applications existantes.
:::

:::detail
Coquille, budgets et contrôle AST : `web/src/app/chub/forecast-host.page.ts`, `web/src/app/chub/chub-route.guard.ts`, `scripts/build-budgets.mjs`, `api/test/architecture-isolation.test.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`web/src/app/chub/forecast-host.page.ts` (`PF-IF0-0005`) ; `web/src/app/chub/chub-route.guard.ts` (`PF-CHC-0025`) ; `scripts/build-budgets.mjs` (`PF-GOU-0338`) — Onglet(s) : `01a_IFACE_Cadre0`, `02c_CHUB_Catalogue_Client`, `05_Gouvernance_CI_Liv`.
:::
