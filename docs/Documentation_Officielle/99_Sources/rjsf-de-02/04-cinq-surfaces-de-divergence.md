---
titre: Les cinq surfaces de divergence pendant la coupure
chapeau: Ce qui peut évoluer indépendamment tant que la Jambe 1 et la Jambe 2 fonctionnent en autonomie complète — et comment chaque surface de friction se mesure, se contrôle et se résout au moment du raccrochage.
image: cinq points de soudure entre deux demi-coques construites dans deux ateliers séparés, chacun cartographié à l’avance avec sa tolérance exacte
pieces: `SY_users`, `SY_credentials`, `F_envelopes`, `F_EXT_0_links`, `M_interfaces`, `REG_parameters`, `M_formules`, `M_app_signatures`, `M_app_groups`
---
## Pourquoi cartographier les divergences avant qu’elles n’apparaissent

Faire évoluer la Jambe 2 en autonomie complète pendant plusieurs semaines ou plusieurs mois pendant que la Jambe 1 reste coupée est une excellente discipline d’ingénierie — **à une condition** : savoir exactement sur quelles frontières les deux moitiés risquent de diverger si l’on n’y prend pas garde.

L’audit complet du socle (PostgreSQL 17, `m_shell`, `CHUB` et Angular) montre que **toute friction possible au moment du raccrochage se concentre exclusivement sur cinq surfaces**, ni plus ni moins :

{{figure: surfaces-divergence-coupure | Cartographie des cinq surfaces de divergence possibles entre une Jambe 1 et une Jambe 2 autonomes. :: Surface 1 (identités/SSO) est résolue en V2.0 par le Projecteur SSO Zéro-Secret J1→J2 (serveur-jambe2.mjs) ; Surface 2 (F_) est neutralisée par détachement complet de Financement hors de Jambe 2 (Option 3A :3440, zéro j2::).}}

### Surface 1 · Identités, comptes, UUIDs et secrets *(Risque ÉLEVÉ si non encadré)*

- **Ce qui se passe pendant la coupure.** En mode `jambe2-seule`, les opérateurs et administrateurs créent leurs comptes directement dans `"Program"."SY_users"` et `"Program"."SY_credentials"` (mots de passe `scrypt`, 2FA TOTP, rôles). Si la Jambe 1 possède déjà (ou crée de son côté) des comptes dans `public."SY_users"`, un même humain (ex. `roosevelt@rjs.fr`) risque d’avoir **deux UUIDs différents (`usr_aaa` dans `public` vs `usr_bbb` dans `"Program"`)** et deux mots de passe distincts.
- **Conséquence au raccrochage.** Dans `"Program"` et `"Operations"`, tous les programmes, projets, tickets et tâches MCO référencent `user_id = usr_bbb` par clé étrangère (aucune enveloppe `F_` n’étant portée par la Jambe 2 depuis le détachement Option 3A). Si le SSO unique du Moteur `#1` connecte cet utilisateur sous `usr_aaa`, il ne retrouvera plus sa partition Jambe 2 sans réconciliation explicite !
- **Parade selon le cas.**
  - *Cas Jambe 1 neuve (« Plateforme nue DSI », Mode C)* : **risque nul** — on recopie les comptes administrateurs/exploitants de `"Program"` vers `public` en conservant **exactement les mêmes UUIDs `usr_*`**, puis on purge les secrets (`SY_credentials`) de `"Program"`.
  - *Cas Jambe 1 déjà peuplée (Modes A/B)* : si un même opérateur existe des deux côtés, soit on réassigne son UUID dans `"Program"` (table de correspondance + mise à jour `user_id`), soit on conserve un **compte exploitant dédié** distinct de son compte utilisateur métier, soit on adopte le **Mode D** (SSO OIDC externe à UUID canonique partagé).

### Surface 2 · Données financières dans l’unique Moteur `F_` *(Risque NUL — déjà verrouillé)*

- **Résolution définitive V2.0 (Option 3A).** La Surface 2 est devenue sans objet : le détachement complet de Financement hors de la Jambe 2 (`npm run base:detacher-financement-jambe2`, `jambe2Detachee: true`, `prefixeJambe2: null`) garantit un risque **strictement nul** par isolation totale — seule la Jambe 1 alimente le Pivot Autonome `"Financement"` (`:3440`, `externalViewDeps = 0`), sans aucun préfixe `j2::`.

### Surface 3 · Routes HTTP `N0`–`N2`, catalogue `CHUB` et table `M_interfaces` *(Risque MODÉRÉ)*

- **Ce qui se passe pendant la coupure.** En mode `jambe2-seule`, la Jambe 2 expose les routes HTTP des `11` modules `N0`–`N2` (`SOCLE_MODULES_JAMBE2_AUTONOME`) et active `programme` (`id = 5`) dans `"Program"."M_interfaces"`.
- **Conséquence au raccrochage.** Si l’on réunit les deux jambes derrière un **seul** serveur HTTP/CHUB (Modes A, B, C), il faut décider quel moteur porte les routes globales `N0`–`N2` (`/api/auth/*`, `/api/admin/*`, `/api/chub/interface`) : en mode bi-jambe standard (`SOCLE_MODE=complet`), le Moteur `#1` reprend la main sur les routes `N0`–`N2` et la Jambe 2 repasse sur `MOTEURS_SECONDAIRES_MODULES.exploitation` (où `N0`–`N2` restent 100 % actifs en interne pour les N3 de la Jambe 2, sans conflit de routes HTTP). En **Mode D** (fédération), la Jambe 2 garde ses routes HTTP intactes sur son propre serveur.

### Surface 4 · Versions des moteurs (`M_` / `F_`) et paramètres globaux *(Risque MODÉRÉ)*

- **Ce qui se passe pendant la coupure.** Si le code de `@rjs/moteur-site` (`M_`), de `f_moteur/` (`F_`), des formules `M_formules` ou des textes `RJSF TM` évolue pendant les travaux de la Jambe 2, la base `"Program"` avancera en version alors que la base `public` restée en attente sera à une révision antérieure.
- **Conséquence au raccrochage.** `m_http.mjs` et `M_store` vérifient la cohérence de version au démarrage. Il faudra impérativement passer un `npm run base:mettre-a-jour` (rechargement transactionnel `m_rechargerDepuis`) sur la Jambe 1 pour l’aligner sur la même version exacte de `M_` et `F_` avant toute réunification, et arbitrer les éventuels réglages globaux modifiés (`REG_parameters` de `"Program"` vs `public`).

### Surface 5 · Rôles RBAC, signatures et groupes (`M_app_groups`) *(Risque FAIBLE)*

- **Ce qui se passe pendant la coupure.** La Jambe 2 introduit son RBAC fin à 4 rôles (`admin`, `chef_programme`, `exploitant`, `observateur`), les `10` signatures `M_app_signatures` des produits de maintenance et le groupe `grp_suite_exploitation` dans `M_app_groups`.
- **Conséquence au raccrochage.** Les signatures et groupes de la Jambe 2 vivent **exclusivement dans `"Program"`** et ne collisionnent jamais avec ceux de la Jambe 1 dans `public`. Seul le référentiel de rôles sur les comptes SSO (`SY_credentials.role`) devra reconnaître les rôles d’exploitation afin qu’un `exploitant` ou un `chef_programme` accède à la Jambe 2 sans obtenir automatiquement les droits d’administration métier sur les données clientes de la Jambe 1.

:::retenir
Sur les cinq surfaces de divergence possibles, une seule exige une vigilance particulière pendant la coupure : **les comptes et UUIDs utilisateurs (`SY_users`)**. La Surface 1 est résolue par le Projecteur SSO Zéro-Secret J1→J2 (`scripts/serveur-jambe2.mjs`) et la Surface 2 est neutralisée par le détachement complet de `F_` hors de Jambe 2 (`:3440`), et les trois autres surfaces se résolvent mécaniquement par alignement de version et choix du mode de raccrochage.
:::

:::detail Clés Pivots `PF-*` (section)
`SY_credentials` (`PF-J2M-0676`) ; `M_interfaces` (`PF-J2M-0651`) ; `SOCLE_MODULES_JAMBE2_AUTONOME` (`PF-J2S-0012`) ; `programme` (`PF-J2A-0243`) ; `M_formules` (`PF-J2M-0650`) ; `m_http.mjs` (`PF-CHS-0024`) ; `M_store` (`PF-J2M-0665`) ; `m_rechargerDepuis` (`PF-J2M-0303`) ; *+4 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `04b_J2_Apps_N3_Exp_Forge`.
:::
