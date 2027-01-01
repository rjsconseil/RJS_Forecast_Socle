---
titre: Mettre à jour
chapeau: Le code et la base vont ensemble. La seule question est donc : la base change-t-elle ?
---
## La commande unique

```bash
npm run livrer:deployer -- --source github --cible mac --a-blanc   # montre le plan
npm run livrer:deployer -- --source github --cible mac             # l'exécute
```

Elle vérifie la machine, prend le code, compare la version de la base, la met à jour si besoin, construit, redémarre et contrôle. Une version de code qui ne change pas la base ne touche pas aux données.

## Savoir si la base change

`npm run base:verifier` compare `version` (la base) et `versionDesScripts` (le code). Si les deux sont égales, il suffit de reconstruire et de redémarrer.

## Quand la base change

`npm run base:mettre-a-jour` installe une base neuve à côté, y recopie les données, les compare ligne à ligne, puis échange les noms. L'ancienne reste sous `<base>_avant_<date>`. Toutes les API doivent être arrêtées.

| Cas | Précision |
|---|---|
| CHUB et jambe 2 dans la même base | Repris ensemble |
| CHUB sur sa propre base | Relancer avec `-- --url <adresse>` |
| Moteur renommé en anglais | `npm run base:renommer-moteur` agit sur place, sans recopie |

:::limite Une grande base est recopiée en entier
Cette méthode demande la place d'une seconde base. Sur le Mac de Roosevelt, la base fait environ 37 Go : une mise à jour qui la change se prépare avec Roosevelt. Un outil de mise à niveau sur place est le premier des travaux de {{ST-01 § 5}}.
:::

## Redémarrer sans coupure

Avec deux exemplaires du serveur et `SOCLE_DRAIN_MS=5000` : redémarrer le premier, attendre que `/api/health` rende 200, puis redémarrer le second. Le site envoie les demandes à celui qui répond.
