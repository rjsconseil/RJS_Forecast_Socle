---
titre: La vie d'un CHUB
chapeau: Une fiche et trois commandes pour le créer ; un réglage et un redémarrage pour tout le reste.
---
## Créer

1. Écrire sa fiche dans `chubs`, dans `api/data/plateforme-topologie.json`, puis `npm run topologie:verifier`.
2. Installer sa base et sa copie du Financement : `npm run base:installer:chub -- --chub retail`.
3. Redémarrer la plateforme : `npm start`.
4. Entrer par `/api/c/retail/enter?to=/famille`.

```json
{
  "chubs": [
    { "id": "retail", "port": 3510, "applications": ["famille"], "replicas": 2 }
  ]
}
```

## Faire évoluer

| Geste | Comment |
|---|---|
| Changer son lot | Modifier `applications`, redémarrer |
| Porter plus de charge | Augmenter `replicas`, redémarrer |
| Le suspendre | `active: false` ; ses données restent |
| Le mettre à jour | `npm run base:mettre-a-jour` traite tous les CHUB de la même base ; `-- --url` pour une base à part |
| Le déménager | Copier son schéma et son Financement ensemble, puis changer `pgUrlEnv` |
| Entretenir sa base | `npm run base:entretenir` ; `-- --dry-run` compte sans rien effacer |

:::attention Entretien et version du code
`base:nettoyer` et `base:entretenir` demandent le code du 31 décembre 2026 ou plus récent. Avec un code plus ancien, un compte déjà ouvert pourrait ne plus rien pouvoir créer.
:::

## Les champs de la fiche

| Champ | Sens | Par défaut |
|---|---|---|
| `id` | 2 à 24 caractères : lettres minuscules, chiffres, `_` | Obligatoire |
| `active` | En marche ou suspendu | `true` |
| `port`, `replicas` | Premier port, nombre de répliques | Port obligatoire, 1 |
| `applications` | Le lot | Toutes |
| `delivery` | `demo` ou `nue` | `demo` |
| `pgUrlEnv` | Variable qui porte l'adresse de sa base | `SOCLE_PG_URL` |
| `schema` | Son schéma | `chub_<id>` |
| `sessionSecretEnv` | Variable de son secret | Secret dérivé |
| `keepRoles` | Garder les rôles en jambe 2 | `false` |
| `financing` | Son service de Financement | Aucun |
