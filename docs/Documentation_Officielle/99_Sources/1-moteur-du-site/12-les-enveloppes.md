---
titre: Les enveloppes
chapeau: Une enveloppe est de l'argent mis de côté pour une chose précise. L'organe M8 sait dire, à tout moment, ce qu'elle contient encore, ce qui est déjà promis et si elle va tenir.
image: les réservoirs, avec leur jauge et leur témoin de réserve
pieces: `M_envelopes`, `M_envelope_sources`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_EXT_2_envelopes`
---
## Réserver n'est pas dépenser

Léa veut un vélo. Elle décide d'y consacrer 600 € et crée une enveloppe. Rien n'est encore sorti de son compte. Pourtant, ces 600 € ne sont plus tout à fait disponibles : si elle les oublie, elle risque de les dépenser deux fois.

L'enveloppe sert à cela. Elle a un montant, une date d'attribution, une source d'argent et une **cible**, c'est-à-dire la chose qu'elle finance. Le Moteur ne sait pas ce qu'est cette cible. Un module lui dit : « cette enveloppe finance ce projet », et le lui dit par un emplacement prévu pour cela.

## Quatre chiffres qui se lisent ensemble

Une enveloppe se lit de deux façons. Du côté de l'argent : combien est payé, combien est promis. Du côté des parts : comment elle est répartie entre les choses à acheter.

{{figure: enveloppe-remplissage | L'enveloppe du vélo, à mi-parcours. :: En haut, l'argent sorti et promis. En bas, la répartition entre le cadre et les roues.}}

| Chiffre | Ce qu'il veut dire | Pour Léa |
|---|---|--:|
| **Plafond** | Le montant de l'enveloppe, plus les dépassements accordés | 600 € |
| **Payé** | Ce qui est réellement sorti | 200 € |
| **Engagé** | Le payé, plus tout ce qui est prévu | 480 € |
| **Reste à payer** | Le plafond moins le payé | 400 € |
| **Parts** | Ce qui a été attribué à chaque sous-élément | 500 € |
| **Disponible** | Le plafond moins les parts : ce qu'on peut encore attribuer | 100 € |

La différence entre le reste à payer et le disponible est la plus importante de tout l'organe. Il reste 400 € à payer, mais seulement 100 € à attribuer : les autres ont déjà une destination.

## D'où viennent ces chiffres

L'organe lit les mouvements et les séries que les modules branchent sur les pistons, et décide lesquels concernent chaque enveloppe. Quelques règles méritent d'être connues.

- Un mouvement qui désigne sa cible appartient à l'enveloppe de cette cible, quelle que soit sa date.
- Une dépense réglée **avant** l'attribution de l'enveloppe est comptée à part. Elle ne vide pas une réserve qui n'existait pas encore.
- Une rentrée d'argent reçue après l'attribution diminue le payé : c'est un remboursement.
- Les échéances d'une série comptent dans l'engagé jusqu'à sa fin, ou jusqu'à un horizon d'un an si elle n'a pas de fin.

## La santé d'une enveloppe

Trois questions suffisent à donner l'état d'une enveloppe, dans cet ordre.

{{figure: enveloppe-sante | Le diagnostic d'une enveloppe. :: La première réponse trouvée l'emporte.}}

Une enveloppe « à risque » n'a pas encore dépassé : elle va dépasser si tout ce qui est prévu est payé. Une enveloppe « en déficit » a déjà eu besoin d'une rallonge. La nuance permet d'agir avant qu'il ne soit trop tard.

## Demander, dépasser, reverser

Trois tables accompagnent la vie d'une enveloppe.

- **`M_envelope_requests`** : une demande d'argent, qui attend une réponse. Elle peut être accordée, refusée, annulée, ou attendre l'accord d'un autre budget.
- **`M_envelope_overruns`** : un dépassement. Accordé, il augmente le plafond ; consolidé, il devient une partie du montant.
- **`M_envelope_returns`** : un retour prévu, comme un prêt qu'on rembourse chaque mois.

Le détail de cette vie, avec ses règles et ses leviers, est le sujet du manuel du Moteur de Financement ({{MR-02 § 12}} et suivants). Le Moteur du site garde les tables et sait faire la synthèse ; le Moteur de Financement porte toutes les règles.

:::branchement Où sont rangées les enveloppes aujourd'hui
Au 31 décembre 2026, le site écrit ses enveloppes dans les tables `M_envelopes` et `M_envelope_…` du Moteur du site, avec leurs règles dans `FN_envelope_rules`. Dans la même transaction, ces lignes sont recopiées dans le schéma `Financement`, où le Moteur de Financement fait tous les calculs. Le site garde donc les objets ; le Moteur de Financement compte. Le trajet complet est décrit dans {{MR-02 § 23}}.
:::

:::attention La synthèse que lisent les écrans
`M_EXT_2_envelopes` donne la synthèse générique décrite ici. Les écrans lisent une version plus riche, `PROC_FN_enveloppes`. Elle rapporte les résultats du Moteur de Financement, avec ses règles : épargne par période, enveloppe arrêtée, part couverte, plan d'abandon.
:::

:::retenir
Payé, engagé, disponible : trois chiffres différents, trois questions différentes. L'enveloppe existe pour qu'on ne les confonde plus.
:::

:::detail
**Dans la base :** `m_envelopes.sql`. **Dans le code :** `m_moteur/api/m_envelopes/m_rules.mjs`, avec le traducteur `M_EXT_T_enveloppe`. **La suite :** RJSF-MR-02, Moteur de Financement.
:::

:::detail Clés Pivots `PF-*` (section)
`M_envelope_requests` (`PF-J1M-0590` · `PF-J2M-0646`) ; `M_envelope_overruns` (`PF-J1M-0589` · `PF-J2M-0645`) ; `M_envelope_returns` (`PF-J1M-0591` · `PF-J2M-0647`) ; `M_envelopes` (`PF-J1M-0592` · `PF-J2M-0648`) ; `FN_envelope_rules` (`PF-J1M-0682` · `PF-J2M-0776`) ; `M_EXT_2_envelopes` (`PF-J1M-0372` · `PF-J2M-0383`) ; `PROC_FN_enveloppes` (`PF-J1N-0348` · `PF-J2M-1068`) ; `m_envelopes.sql` (`PF-J1M-0372` · `PF-J2M-0383`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03c_J1_Socle_N0_N2`.
:::
