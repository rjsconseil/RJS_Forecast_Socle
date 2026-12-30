---
titre: Habitacle Angular en poupées russes et contrats d’interfaces réutilisables
courant: Habitacle poupées russes et contrats UI
chapeau: Comment l’interface utilisateur de la Jambe 2 conjugue un cadre visuel unifié hérité de Mon projet de vie avec un découpage modulaire en poupées russes respectant strictement la Frontière #1, zéro texte en dur et zéro calcul en template.
image: des cadres d’interface emboîtés les uns dans les autres — de la coquille Forecast jusqu’aux écrans spécialisés de chaque outil N3 — tous branchés sur le même goulet CHUB
pieces: `M_interfaces`, `PRG-00`, `OUT-MNT-01`, `OUT-MCO-01`, `OUT-SUP-01`, `ops-savoir`
---
## Le principe d’emboîtement en poupées russes

L’architecture front-end Angular de la Jambe 2 suit une hiérarchie d’emboîtement rigoureuse en **quatre niveaux** afin d’éliminer toute duplication visuelle tout en laissant chaque application N3 libre de ses écrans spécialisés :

{{figure: poupeees-russes-interfaces-jambe2 | Emboîtement en poupées russes de l’habitacle Angular sur la Jambe 2. :: Le Cadre 0 sélectionne la jambe et assure l’authentification ; le Cadre 1 fournit le style et les services transverses du Pilotage Programme ; les Cadres 2.x spécialisent chaque famille et chaque outil N3.}}

| Niveau | Cadre Angular | Responsabilité exacte & périmètre de réutilisation |
|---|---|---|
| **Cadre 0** | Coquille Forecast (`app-shell`) | Sélection de l’interface active (bascule Jambe 1 / Jambe 2 selon topologie JSON), authentification, thème visuel, client unique `web/src/app/chub/` et connexion SSE `/api/chub/flux`. |
| **Cadre 1** | Poste de Commandement Jambe 2 *(style MPV)* | Reprend l’esthétique éprouvée de *Mon projet de vie* (rail de navigation gauche, onglets contextuels horizontaux, boîte à outils latérale droite, recherche globale `Cmd+K`, bandeaux d’alertes), **mais avec une architecture de l’information propre à l’exploitation** (jamais les menus métier de MPV). |
| **Cadre 2** | Gabarits de familles (`2.0` à `2.3`) | Composants de présentation partagés par famille : carte de santé normalisée (`PortalCardContract`), tableau filtrable, timeline d’événements, jauge SLO/conformité, panneau de directives Programme (`freezeActive`, jalons) et bouton universel d’ouverture de bug/évolution (`RJSF-OPS-EVENT`). |
| **Cadre 2.x** | Écrans spécialisés par outil N3 | Vues dédiées à chaque outil N3 (`OUT-MNT-01..03`, `OUT-MCO-01..03`, `OUT-SUP-01..03`), spécialisées sans contrainte artificielle de sur-factorisation, chacune reliée en one-to-one à sa Zone Tampon (`*.relais.ts` / `*.controller.ts`) et à son application N3 derrière CHUB. |

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IF1-0001..PF-IF1-0055` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `01a_IFACE_Cadre0`, `01b_IFACE_Cadre1_MPV_2IAM`, `01c_IFACE_Socle_Front`.
:::

## Cohérence entre interface unifiée et découpage `1 outil = 1 N3`

Un point d’architecture essentiel doit être parfaitement clair :
- **Pour l’utilisateur (exploitant ou chef de programme)**, l’expérience est **fluide et unifiée** : depuis le Portail de `Pilotage_Programme_Core` (`PRG-00`), il voit en temps réel l’état 360° de chaque outil (groupé par famille) et ouvre en un clic l’écran spécialisé de l’outil souhaité dans le même cadre visuel.
- **Sous le capot (derrière CHUB)**, chaque outil reste **son propre module N3 souverain** (`OUT-MNT-01`, `OUT-MCO-02`, `OUT-SUP-01`…), avec sa signature `M_app_signatures`, son groupe `M_app_groups`, ses profils `M_app_module_params` et son paquet `.rjs-app.tgz`. L’unification visuelle n’introduit donc **aucun couplage monolithique côté serveur**.

:::detail Clés Pivots `PF-*` (section)
`M_app_signatures` (`PF-J2M-0634`) ; `M_app_groups` (`PF-J2M-0632`) ; `M_app_module_params` (`PF-J2M-0633`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Contrats d’interface transverses obligatoires

Tout écran d’outil de la Jambe 2 respecte **quatre contrats non négociables** vérifiés en CI :

1. **Frontière #1 stricte** : les composants `@Component` sont de la **présentation pure** ; ils dialoguent exclusivement avec leur Zone Tampon (`*.relais.ts` / `*.controller.ts`), qui appelle uniquement `web/src/app/chub/` (`npm run controle:chub -- --verifier`).
2. **Zéro texte français en dur** : 100 % des titres, libellés, infobulles, statuts et messages proviennent du gestionnaire de textes `RJSF TM` (`api/src/produit/textes/contenus/` + `npm run textes:site`, `npm run controle:textes -- --verifier`).
3. **Zéro calcul métier dans les templates** : aucun pourcentage, ratio, score de santé ou agrégat n’est calculé en TypeScript ou dans un template HTML (`npm run controle:calculs -- --verifier`) ; tout est livré prêt à afficher par les vues SQL PostgreSQL 17.
4. **Enregistrement `PortalCardContract` & `Cmd+K`** : chaque outil expose automatiquement sa carte de synthèse (`healthStatus`, `dataOrigin`, `readinessScorePct`, `alertsCount`, route d’accès) au Portail `ops-savoir` et ses entrées au moteur de recherche global `Cmd+K`.

:::retenir
Les poupées russes offrent **le confort d’un poste de pilotage unique** pour l’opérateur tout en préservant **l’indépendance stricte `1 outil = 1 N3`** derrière CHUB.
:::

:::detail Clés Pivots `PF-*` (section)
`ops-savoir` (`PF-J2N-0163`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::
