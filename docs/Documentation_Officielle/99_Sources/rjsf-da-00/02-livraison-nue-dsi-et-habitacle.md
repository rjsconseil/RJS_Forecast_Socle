---
titre: Livraison nue DSI et expérience utilisateur en poupées russes
courant: Livraison nue DSI et poupées russes
chapeau: Ce que reçoit concrètement une Direction des Systèmes d’Information dès le premier jour, et comment la coquille d’interface Forecast unifie l’accès aux applications métier et au poste de commandement d’exploitation.
image: le parcours complet de la livraison DSI (colis Jour 1 → création des apps métier → exploitation 360°) et l’emboîtement des cadres d’interface Angular
detail: Livraison nue DSI dans {{DE-01 § 1}} et {{DA-02 § 1}} ; habitacle poupées russes dans {{DA-02 § 7}} et {{DA-01 § 6}}
---
## Le modèle produit « Plateforme Nue + Atelier Complet »

{{figure: modele-livraison-nue-dsi | Cycle complet du modèle produit RJS Forecast pour une Direction des Systèmes d’Information. :: Le Jour 1, la DSI installe un châssis métier vierge (Jambe 1) accompagné d’usine de son atelier complet de gouvernance, déploiement, MCO et supervision (Jambe 2).}}

- **Jambe 1 = Liberté métier totale** : aucune application métier imposée (les 3 apps historiques servent de démonstration) ; la DSI génère ses propres applications N3 par `npm run app:creer` et les distribue en `.rjs-app.tgz`.
- **Jambe 2 = Exploitation clé en main** : dès la première minute, la DSI dispose de `PRG-00` et des 3 familles d’outils pour installer, sauvegarder (3-2-1), dépanner (`12` runbooks) et superviser (`29` métriques, SLO) l’ensemble de son parc.

:::detail Clés Pivots `PF-*` (section)
`PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) — Onglet(s) : `03b_J1_Apps_N3_Demo`.
:::

## Une seule porte d’entrée visuelle : les poupées russes

{{figure: poupees-russes-ux-bi-jambe | Architecture d’interface Angular en poupées russes couvrant les deux jambes depuis la coquille Forecast (Cadre 0). :: L’utilisateur bascule entre ses applications métier (Jambe 1) et le Poste de Commandement d’Exploitation (Jambe 2) sans changer d’outil ni de style visuel, tout en gardant des applications N3 strictement séparées derrière CHUB.}}

:::retenir
Unité visuelle pour les équipes, séparation technique hermétique derrière CHUB : **un seul habitacle, deux jambes étanches, un outil = un module N3**.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IF1-0001..PF-IF1-0055` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) — Onglet(s) : `01a_IFACE_Cadre0`, `01b_IFACE_Cadre1_MPV_2IAM`, `01c_IFACE_Socle_Front`.
:::
