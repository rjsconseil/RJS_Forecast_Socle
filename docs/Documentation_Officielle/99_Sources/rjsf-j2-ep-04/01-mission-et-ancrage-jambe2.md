---
titre: Mission, ancrage Jambe 2 et standard de paquet .rjs-app.tgz
chapeau: L’outil EP-DST industrielle la distribution souveraine des applications N3 (OUT-MNT-02) sur toute une flotte d’instances Forecast avec garantie d’isolation stricte.
image: Du paquet .rjs-app.tgz signé SHA-256 jusqu’à la matrice flotte Instances × N3 et au plan symétrique d’installation / désinstallation en 2 temps.
pieces: EP_DST_packages, EP_DST_releases, EP_DST_installations, EP_DST_compat_checks
---
## Mission de l’outil `EP-DST` (`EXP-P3` / Lot D)

Rattaché à la **Famille 1 (`Maintenance`, fiche `OUT-MNT-02`)** et intégré dans l’application N3 `exp` sur la Jambe 2 (`CHUB #2`, schéma `"Operations"`), l’outil **EP-DST** fournit un registre complet de distribution d’applications N3 qui couvre quatre responsabilités :

1. **Catalogue normé de paquets et de releases** : référence chaque application N3 (`metier`, `programme` ou `exploitation`), ses préfixes réservés (`sqlSchema`, `sqlPrefix`, `chubPrefix`, `basePath`), ses services N2 requis et l’historique de ses archives `.rjs-app.tgz` signées SHA-256.
2. **Contrôle de compatibilité 100 % SQL avant toute installation** : détecte mécaniquement toute collision avec les applications déjà installées sur l’instance cible ainsi que tout prérequis manquant (version du socle, Moteur du site, Moteur de Financement, protocole CHUB, services N2 et dépendances N3).
3. **Vision consolidée de la flotte (Matrice Instances × N3)** : calcule en PostgreSQL 17 l’état effectif de chaque application sur chaque instance recensée dans `EP_EXP_instances` et détecte automatiquement les mises à jour disponibles (`maj_dispo`, `aMettreAJour = true`).
4. **Planification sécurisée sans exécution shell serveur** : génère les commandes CLI exactes (`app:empaqueter`, `app:installer`, `app:desinstaller`) et la séquence post-opération (`chub:contrats`, `chub:schemas`, `textes:site`, `base:mettre-a-jour`, `build`, `check`).

## Standard de paquet `.rjs-app.tgz` (`rjs-forecast-app-package/1.0`)

Chaque release enregistrée dans `EP_DST_releases` porte son archive nommée `<appId>-<version>.tgz` (standard `.rjs-app.tgz`), sa taille `sizeBytes`, son empreinte `sha256` et un manifeste JSON structuré conforme au schéma **`rjs-forecast-app-package/1.0`** (`protocoleOutils: 'rjs-forecast-tool/1.0'`) :

```json
{
  "schema": "rjs-forecast-app-package/1.0",
  "protocoleOutils": "rjs-forecast-tool/1.0",
  "id": "famille",
  "version": "1.3.0",
  "categorie": "metier",
  "requires": {
    "socle": ">=1.3.0 <2.0.0",
    "moteurSite": ">=3.0.0 <4.0.0",
    "moteurFinancement": ">=1.0.0 <2.0.0",
    "chubProtocol": "1.0.0",
    "servicesN2": ["budget", "patrimoine", "financement", "cycle"]
  },
  "database": { "schema": "public", "prefix": "FB", "proceduresPrefix": "PROC_FB_" },
  "chubPrefix": "CHUB.FAMILLE.",
  "basePath": "/famille"
}
```

## Les 5 applications N3 socle peuplées à l’initialisation (`seed-exp-p3.mjs`)

Lors de `CHUB.EXP.INITIALISER`, la fonction idempotente **`ep_dst_peuplerCatalogue`** (`api/src/modules/exp/seed-exp-p3.mjs`, `PF-J2A-0628`) inscrit les cinq applications N3 du socle en version `1.3.0` avec empreinte SHA-256 déterministe et installation active sur `MAC-LOCAL` :

| `appId` | Catégorie | Schéma & Préfixe SQL | Préfixe CHUB & Route `basePath` | Services N2 déclarés |
| :--- | :--- | :--- | :--- | :--- |
| `mon-projet-de-vie` | `metier` (protégée) | `public` · `MPV` | `CHUB.MPV.` · `/mon-projet-de-vie` | `budget`, `patrimoine`, `financement`, `cycle` |
| `famille` | `metier` | `public` · `FB` | `CHUB.FAMILLE.` · `/famille` | `budget`, `patrimoine`, `financement`, `cycle` |
| `financer` | `metier` | `public` · `FIN` | `CHUB.FINANCER.` · `/financement` | `financement` |
| `programme` | `programme` | `Program` · `PRG` | `CHUB.PRG.` · `/programme` | Pool N2 `#1` (isolation Jambe 2) |
| `exp` | `exploitation` | `Operations` · `EP` | `CHUB.EXP.` · `/exploitation` | Pool N2 `#1` (isolation Jambe 2) |
