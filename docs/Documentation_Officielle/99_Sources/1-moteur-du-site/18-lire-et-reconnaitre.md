---
titre: Lire, régler, reconnaître qui demande
chapeau: Un module demande un chiffre par son nom et le reçoit tout calculé. Mais tout le monde n'a pas les mêmes droits, et toutes les applications n'attendent pas le même comportement d'un service.
image: la clé de contact, qui dit qui conduit et règle le siège à sa place
pieces: `m_lectures.mjs`, `m_ecrans.mjs`, `m_droits.mjs`, `m_services_apps.mjs`, `M_lectures`, `M_app_signatures`, `M_app_module_params`
---
## Demander un chiffre par son nom

Dans la base, soixante-quinze calculs portent un nom de lecture. Un module n'a pas besoin d'en savoir plus. Il demande `fnEnveloppes` et reçoit toutes les enveloppes du profil, déjà calculées, rangées par identifiant.

```js
const enveloppes = socle.lecture(etat, 'fnEnveloppes');
enveloppes.get(idDuVelo).availableCents;   // 10000, soit 100 €
```

Derrière ces deux lignes, le m_shell a fait un choix. Si les chiffres du profil sont déjà en mémoire pour cette révision et ce jour, il les donne sans déranger la base. Sinon, il ouvre d'un coup toutes les lectures dont la page a besoin.

{{figure: lecture-nommee | Une lecture nommée, du module à la base. :: Chaque module déclare quelles pages emploient quelles lectures. Le m_shell sait donc tout préparer avant que le module ne commence.}}

Un module ne peut demander que ses propres lectures et celles d'un module dont il dépend. C'est encore le sens unique du chapitre 15.

:::attention Pas de calcul de secours
Si une lecture n'a pas été préparée, le m_shell renvoie une erreur, `LOTS_ABSENTS`. Il ne tente jamais de refaire le calcul en JavaScript. Une seconde version de la règle, même exacte au départ, finirait par diverger de la première, et personne ne saurait laquelle a servi.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Qui peut voir, qui peut régler

Les réglages changent le comportement du site pour tous. Ils sont donc protégés par des droits, rangés en familles.

| Famille | Ce qu'elle protège |
|---|---|
| Calculs de base | Les formules et le nom des chiffres |
| Formats et listes | La façon d'écrire les dates et les montants, les listes de choix |
| Paramètres du site | Les seuils et les options |
| Vocabulaire | Les mots et les textes du site |
| Historique | Le journal des réglages et les points de restauration |

Pour chaque famille, une personne a l'un de trois droits : **aucun**, **voir** ou **régler**. Un administrateur a tous les droits. Chaque application autonome ajoute sa propre famille ; tant que rien n'est précisé pour elle, elle suit le droit donné sur les paramètres du site. Les droits sont dans `REG_settings_rights`.

:::detail Clés Pivots `PF-*` (section)
`REG_settings_rights` (`PF-J1M-0617` · `PF-J2M-0673`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Un service, plusieurs clients

Passons aux applications. BPM et Budget Famille se servent toutes les deux du service de financement. Elles n'en attendent pas la même chose. Dans BPM, un dépassement accordé est facturé au cycle, à sa clôture. Dans Budget Famille, il est acquis tout de suite et rien n'est facturé.

La solution facile serait d'écrire, dans le service, « si c'est Budget Famille, alors… ». Elle a deux défauts. Le service finirait par connaître toutes les applications. Et chaque application nouvelle obligerait à le modifier.

Le Moteur procède autrement : l'application **signe** ses appels, et le service lit ses consignes sans savoir à qui elles appartiennent.

{{figure: appel-signe | Un appel signé. :: Le service ne reçoit jamais le nom de l'application. Il demande les réglages en vigueur, et le socle lui donne ceux de l'appelant.}}

Le contrôle est fait au milieu, par le m_shell, et non par le service. Il vérifie que la signature est connue, que l'application est active et qu'elle a bien déclaré ce service dans sa fiche. Un appel qui échoue à l'une de ces questions n'atteint jamais le service.

:::exemple
Le même réglage, `financement.overrunBillingMode`, vaut `cycle` pour BPM et `none` pour Budget Famille. Quand BPM demande au service d'accorder un dépassement, le service lit `cycle` et attend la fin du cycle pour le facturer. Quand Budget Famille le demande, il lit `none` et agrandit l'enveloppe aussitôt. Le code du service est le même.
:::

:::detail Clés Pivots `PF-*` (section)
`financement.overrunBillingMode` (`PF-J1N-0342` · `PF-J2N-0703`) ; `cycle` (`PF-J1N-0227` · `PF-J2N-0691`) — Onglet(s) : `03c_J1_Socle_N0_N2`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Les tables des applications

| Table | Ce qu'elle garde | Lignes |
|---|---|--:|
| `M_app_signatures` | Les applications reconnues, avec leur signature | 3 |
| `M_app_module_params` | Pour chaque application, ce qu'elle attend de chaque service | 39 |
| `M_app_groups` | Des groupes d'applications qui ont le droit de se parler | 0 |
| `M_app_group_members` | Les applications de chaque groupe | 0 |
| `M_interfaces` | Les interfaces du site, dont une seule est active à la fois | 4 |

Par défaut, deux applications ne se parlent pas. Il faut les réunir dans un groupe actif pour que l'une puisse appeler l'autre. Aucun groupe n'existe aujourd'hui : chaque application vit seule et ne s'appuie que sur les services communs.

`M_app_module_params` est l'exception annoncée au chapitre 2. Elle garde des choix, comme une table du programme, mais porte le préfixe `M_`. Un changement y suit d'ailleurs le même chemin qu'un réglage : il est noté dans `REG_settings_journal`, puis reporté dans la table au cours de la même transaction. On peut donc le retrouver, et revenir à la valeur livrée.

:::image
Sur une voiture récente, chaque clé est reconnue. Celle de Léa recule le siège et règle les rétroviseurs ; celle de Marc les remet à sa taille. Le siège ne connaît ni Léa ni Marc. Il exécute la consigne que la clé a apportée.
:::

:::retenir
Un chiffre se demande par son nom. Un droit se donne par famille. Une application se reconnaît à sa signature, et un service obéit à des consignes, jamais à un nom.
:::

:::detail
**Dans le code :** `m_lectures/m_lectures.mjs` et `m_stockage/m_ecrans.mjs` pour les lectures, `m_reglages/m_droits.mjs` pour les droits, `m_reglages/m_services_apps.mjs` pour les signatures. **À lire aussi :** `docs/socle/APPLICATIONS-ET-SERVICES.md`. **Les listes :** RJSF-RP-01 pour les lectures, RJSF-RP-03 pour les réglages de chaque application.
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_signatures` (`PF-J1M-0577` · `PF-J2M-0634`) ; `M_app_module_params` (`PF-J1M-0576` · `PF-J2M-0633`) ; `M_app_groups` (`PF-J1M-0575` · `PF-J2M-0632`) ; `M_app_group_members` (`PF-J1M-0574` · `PF-J2M-0631`) ; `M_interfaces` (`PF-J1M-0595` · `PF-J2M-0651`) ; `REG_settings_journal` (`PF-J1M-0616` · `PF-J2M-0672`) ; `m_lectures/m_lectures.mjs` (`PF-J1M-0240` · `PF-J2M-0240`) ; `m_stockage/m_ecrans.mjs` (`PF-J1M-0064` · `PF-J2M-0064`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
