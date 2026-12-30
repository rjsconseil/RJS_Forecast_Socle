---
titre: Le stockage et la transaction
chapeau: Seul, le moteur lit et écrit dans sa propre base, sans rien garder en mémoire. Chez un hôte, il lui confie ses objets et suit sa façon de faire. Dans les deux cas, une commande passe entière ou ne passe pas.
image: la boîte de vitesses, où un rapport est engagé ou ne l'est pas, jamais entre les deux
origine: le chapitre 16 de RJSF-MR-01 ; la mémoire partagée du m_shell n'a pas été reprise
pieces: `f_database.mjs`, `f_native_host.mjs`, `F_EXT_C_host`, `F_versions`, `F_receipts`
---
## Deux façons de tenir les objets

Le m_shell garde en mémoire les données de chaque profil et prévient les écrans quand elles changent. Le Moteur de Financement ne pouvait pas imposer cela à un hôte inconnu. Il a donc séparé deux questions : **que faire** d'une enveloppe, et **qui la tient**.

La seconde question est posée à la prise `F_EXT_C_host`. Celui qui y répond s'appelle l'hôte.

{{figure: deux-hotes | Un même geste, deux hôtes. :: Le code qui ouvre une enveloppe est exactement le même. Seul change celui qui la range.}}

## L'hôte natif

Quand personne n'est branché, le moteur apporte son propre hôte. Il travaille directement dans le schéma `Financement`, sans rien garder en mémoire d'une demande à l'autre.

Une **lecture** voit un état figé de la base. Même si quelqu'un écrit pendant ce temps, tout ce qu'elle lit date du même instant.

Une **commande** se déroule en une transaction. Pour un profil donné, elles passent une par une : deux personnes du même foyer peuvent écrire au même moment, la seconde attend la première. Si la base annonce malgré tout un croisement, la commande est refaite, deux fois au plus.

## Écrire sans attendre la base

Le code d'un geste est écrit comme si tout était déjà là : « donne-moi l'enveloppe, compare, écris ». Il n'attend jamais. Pourtant, avec l'hôte natif, les données sont dans la base et il faut bien aller les chercher.

{{figure: hote-natif | Comment l'hôte natif sert une donnée absente. :: Le geste est interrompu, la donnée est lue, puis le geste reprend du début avec la même heure et les mêmes identifiants.}}

Cette astuce a une conséquence heureuse. Le même geste, sans une ligne de différence, fonctionne chez Forecast, où tout est en mémoire, et dans une base où rien ne l'est.

Elle a aussi une condition : un geste doit pouvoir être rejoué. Il n'envoie pas de courrier, n'appelle personne et ne tire rien au hasard par lui-même. L'heure et les identifiants lui sont donnés, et restent les mêmes d'une reprise à l'autre.

## Demander les chiffres au milieu d'un geste

Changer le montant d'une enveloppe demande de connaître ses parts **après** le changement. Le geste écrit, puis demande la lecture. L'hôte natif envoie alors les écritures en attente à la base, dans la transaction, avant de calculer. Si le chiffre ne convient pas, le geste refuse et tout est annulé.

:::exemple
Léa ramène son enveloppe à 450 €. Le moteur écrit 450, demande les chiffres, constate que les parts font 500, et refuse. Aucune autre personne n'a pu voir l'enveloppe à 450 €, car la transaction n'a jamais été confirmée.
:::

## Des pannes traduites

Une base de données parle par codes. Le moteur les traduit pour que l'application sache quoi faire.

| Ce que dit la base | Ce que dit le moteur |
|---|---|
| Une valeur unique existe déjà | `UNIQUENESS_VIOLATION` : c'est déjà fait |
| Deux transactions se sont croisées | `STORAGE_CONFLICT` : réessayer |
| Une valeur a un mauvais format | `VALIDATION` : corriger la saisie |
| La connexion est perdue | `STORAGE_UNAVAILABLE` : revenir plus tard |

:::branchement Qui tient les objets aujourd'hui
Dans Forecast, au 30 décembre 2026, l'hôte est le m_shell. Une petite pièce du site, `m_hote.mjs`, présente Object Management sous la forme des dix fonctions attendues, et le moteur y est monté sans accès à la base. L'hôte natif sert à côté, dans le service autonome du moteur, qui répond sur son propre port (chapitre 23).
:::

:::retenir
Le moteur sépare ce qu'il fait de ce qui le range. Le même geste sert donc avec ou sans mémoire partagée, seul ou chez un hôte.
:::

:::detail
**L'hôte natif :** `f_moteur/api/f_objects/f_native_host.mjs`. **L'accès à la base :** `f_moteur/api/f_storage/f_database.mjs`. **La prise du site :** `api/src/moteur/m_objets/m_hote.mjs`. **Le jumeau :** {{MR-01 § 16}}.
:::
