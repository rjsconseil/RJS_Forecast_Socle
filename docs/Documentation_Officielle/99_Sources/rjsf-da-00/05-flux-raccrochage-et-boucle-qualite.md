---
titre: Circulation des flux, raccrochage JSON et boucle qualité / IA
courant: Flux, raccrochage JSON et boucle IA
chapeau: Trois planches dynamiques qui montrent la plateforme en mouvement : les six couloirs de communication autorisés (et les trois raccourcis bloqués), la topologie déclarative JSON et la boucle continue Humain / IA.
image: la plateforme vue en travers — ses flux de données, ses modes de couplage entre jambes et sa chaîne d’amélioration continue certifiée
detail: Lois complètes des 6 sens dans {{DA-02 § 5}}, contrats dans {{DA-02 § 6}} et {{DE-03 § 4}}, modes JSON dans {{DE-02 § 5}}
---
## Qui communique avec qui — Les six couloirs et les trois verrous

{{figure: circulation-flux-6-sens | Synthèse démonstrative des six couloirs de communication sanctionnés face aux trois raccourcis bloqués mécaniquement par le moteur. :: Tout ce qui est permis a un canal nommé et typé ; tout ce qui est interdit est empêché par le code (M_app_groups, P2, P6, gel SHA-256), jamais par de simples bonnes intentions.}}

## Topologie Bi-CHUB 4/4 (`:3410/:3420/:3430/:3440`) et montée `simule → reel`

{{figure: dynamique-4-modes-raccrochage | Dynamique double de la plateforme : topologie déclarative JSON Bi-CHUB 4/4 upstreams (:3410 Jambe 1, :3420 Jambe 2, :3430 Pivot 2IAM, :3440 Pivot Financement) et bascule progressive simulé → réel des familles d’outils (DE-03). :: Le mode nominal V2.0 est bi-jambe actif (4/4 sains sur /healthz), tandis que le dispatcheur Bi-CHUB (:3400) aiguille en priorité 0 les 8 demandes CHUB.2IAM.* vers :3430 et les 6 demandes CHUB.MOTEUR_FINANCEMENT.* vers :3440.}}

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) — Onglet(s) : `02a_CHUB_Facade_Topo`.
:::

## La boucle fermée d’ingénierie continue (Humains, Outils & Agents IA)

{{figure: boucle-fermee-ia-et-qualite | Boucle fermée de détection, pilotage, certification 9 critères et distribution .rjs-app.tgz incluant les agents IA sous contrôle humain. :: Les outils et les agents IA remontent bugs, évolutions et preuves par un format unique ; la porte de certification 9 critères verrouille chaque passage en réel.}}
