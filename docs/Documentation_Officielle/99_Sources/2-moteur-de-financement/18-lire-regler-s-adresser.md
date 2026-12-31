---
titre: Lire, régler, s'adresser au moteur
chapeau: Six lectures donnent tous les chiffres, vingt-huit leviers font toutes les actions, et presque tous ont une adresse qui ne dépend d'aucun serveur web.
image: la clé de contact et la prise de diagnostic, réunies sur la même planche
origine: les chapitres 18 et 19 de RJSF-MR-01
pieces: `F_procedures`, `F_PROC_open_batch`, `F_EXT_C_readings`, `F_EXT_C_settings`, `F_EXT_L_describe`, `F_EXT_L_inspect`
---
## Six lectures

Le code du moteur ne fait aucun calcul d'argent. Il demande une lecture par son nom et cherche la ligne qui l'intéresse.

| Lecture | Ce qu'elle donne | Colonnes |
|---|---|--:|
| `envelopes` | Tous les chiffres d'une enveloppe | 47 |
| `items` | La part, le consommé et le réservé de chaque sous-élément | 34 |
| `balances` | Ce que chaque sous-élément réserve, a payé et a engagé | 8 |
| `sources` | Ce que chaque source apporte, a payé, garde | 10 |
| `settlements` | Ce qu'un règlement prend, et ce qu'il manque | 16 |
| `abandonment` | Ce que deviendrait chaque dépassement si l'on arrêtait | 6 |

Cinq d'entre elles sont demandées ensemble, en deux allers-retours avec la base, comme les écrans du Moteur du site ([[F_PROC_open_batch <- M_PROC_open_batches]]). La sixième, `settlements`, dépend d'un règlement précis et se demande seule.

## Une ligne absente est une panne

Que répondre quand un chiffre manque ? Zéro serait la réponse la plus dangereuse. Une enveloppe affichée à 0 € disponible n'inquiète personne, alors que le calcul n'a peut-être pas eu lieu.

Le moteur refuse donc de deviner. Une lecture sans la ligne attendue s'arrête sur `READING_MISSING`. Le texte du code le dit bien : son absence est une panne, jamais un zéro.

## Vingt-huit leviers

Un **levier** est une action que l'on peut demander au moteur. Un écran, un autre service ou une ligne de commande emploient les mêmes.

{{figure: leviers | Les vingt-huit leviers, par usage. :: Vingt-sept ont une adresse. Le dernier, `mutate`, sert aux organes entre eux.}}

Les adresses sont **neutres** : une méthode et un chemin, comme sur le web, sans qu'aucun serveur web soit nécessaire. On peut donc appeler un levier de deux façons.

```js
engine.envelopes.createEnvelope(ctx, { targetType, targetId, amount });
engine.services.handle(ctx, { method: 'POST', path: '/envelopes', body });
```

La première convient à un programme écrit dans le même langage. La seconde convient à tout le reste : il suffit de relayer une méthode, un chemin et un corps. Deux leviers qui prendraient la même adresse sont refusés au montage.

## Verser, calculer, relire

Un hôte peut se servir du moteur comme d'une calculatrice, sans lui confier ses objets. Il verse ses lignes avec `feed` ou `feedBatch`, demande un calcul avec `compute`, et relit les résultats avec `readResults`. Relire ne recalcule rien : le moteur rend les lignes gardées, avec leur date et leur empreinte.

`compute` sait aussi travailler à blanc. On lui donne les mouvements, les réglages et les formules à essayer. Il calcule, rend les chiffres, puis annule tout : rien n'est resté dans la base.

## Régler le moteur

Quatre leviers servent à lire et changer les réglages et les formules. Un réglage se change pour un profil, ou pour tous, et chaque changement est noté dans `F_setting_history`. Une formule se change toujours pour tous. L'effet est immédiat, et seuls les résultats concernés sont recalculés. Envoyer une valeur vide efface le changement : on retrouve la valeur commune, ou celle d'usine.

Quand l'hôte fournit lui-même les réglages, par `F_EXT_C_settings`, ces leviers refusent de les changer. Il ne peut pas y avoir deux endroits où régler la même chose.

## Se décrire et se contrôler

Deux leviers parlent du moteur lui-même. `describe` rend sa fiche complète : ses organes, leurs réglages, leurs formules, leurs prises et qui les occupe. C'est ce que lit la page « Financement » du site. `inspect` compare la base à son registre et fait passer un contrôle à chaque organe qui en a un.

## Qui a le droit ?

Le moteur reçoit un **contexte**, qui dit au nom de quel profil on agit. Il s'y tient : on ne lit et on n'écrit que ce qui appartient à ce profil. Mais il ne sait pas **qui** a le droit de prendre ce contexte. Vérifier une identité, distinguer un administrateur, limiter ce qu'un membre du foyer peut faire : tout cela reste à l'hôte.

:::attention
Cela vaut aussi pour les réglages et les formules. Employé seul, le moteur laisse n'importe quel appelant les changer, y compris pour tous les profils à la fois. Un hôte doit donc protéger ces quatre adresses avant de les ouvrir. Le service autonome du chapitre 23 le fait depuis le 31 décembre 2026 : ce qui est commun à tous n'y change que par un administrateur.
:::

:::branchement D'où viennent les chiffres aujourd'hui
Dans Forecast, au 30 décembre 2026, le code `f_` reçoit ses lectures par le Moteur du site, sous d'autres noms : `fnEnveloppes`, `fnVentilations`, `fnSources`, `fnReglements` et `fnAbandon`. Elles rapportent les résultats que les pistons ont rangés dans les tables `F_res_…`, avec les mêmes colonnes. `balances` n'est pas du nombre : elle sert seulement au SQL du site. Les réglages viennent de `REG_parameters`, par la page Réglages.
:::

:::retenir
Un chiffre se demande par son nom et n'est jamais deviné. Une action se demande par son adresse, sans serveur web obligé.
:::

:::detail
**Les lectures :** `f_moteur/api/f_calculations/f_calculations.mjs`. **Les adresses :** `f_moteur/api/f_services/f_services.mjs`. **La liste :** les 28 leviers, leur adresse et leurs paramètres sont dans RJSF-RP-02, feuille « Leviers ».
:::
