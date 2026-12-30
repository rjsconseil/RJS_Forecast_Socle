---
titre: Commandes pratiques du mode Jambe 2 autonome
chapeau: Référence rapide pour installer, vérifier, démarrer et tester la Jambe 2 coupée temporairement de la Jambe 1 pendant toute la phase de construction.
---
## Variables d’environnement du mode autonome

| Variable | Valeur recommandée | Rôle exact |
|---|---|---|
| `SOCLE_MODE` | `jambe2-seule` | Coupe totalement la Jambe 1 dans `api/src/server.mjs` et monte uniquement `SOCLE_MODULES_JAMBE2_AUTONOME` sur le Moteur `#2`. |
| `SOCLE_PG_URL_EXP` *(ou `SOCLE_PG_URL`)* | `postgres://…/forecast_j2` | Adresse PostgreSQL 17 hébergeant les 2 schémas dédiés Jambe 2 (`"Program"` + `"Operations"`, Financement détaché vers `:3440`, zéro table `public` requise). |
| `SOCLE_PG_SCHEMA_EXP` | `Program` *(défaut)* | Schéma principal du Moteur `#2` en mode autonome. |
| `SOCLE_AUTH` | `local` ou `required` | Active l’authentification locale (`scrypt` + 2FA TOTP + cookies HMAC) directement dans `"Program"`. |
| `SOCLE_AUTH_SECRET` | chaîne aléatoire `>= 32` car. | Obligatoire dès que `SOCLE_AUTH=required` (signature HMAC des cookies de session). |

:::detail Clés Pivots `PF-*` (section)
`api/src/server.mjs` (`PF-CHS-0028`) ; `SOCLE_MODULES_JAMBE2_AUTONOME` (`PF-J2S-0012`) — Onglet(s) : `02b_CHUB_Serveur_Auth`, `04d_J2_m_shell`.
:::

## Commandes CLI prêtes à l’emploi

```bash
# Mode nominal V2.0 bi-jambe (4 upstreams :3410/:3420/:3430/:3440 + dispatcheur :3400 + site :4300)
npm run topologie:verifier
npm start

# Pivots autonomes hors-jambe (lancement unitaire)
npm run api:2iam          # Pivot Autonome 2IAM (:3430, schéma "2IAM")
npm run api:financement   # Pivot Autonome Financement Option 3A (:3440, schéma "Financement")

# Détachement Financement sur Jambe 2 + mode optionnel jambe2-seule (sans Jambe 1 ni j2::)
npm run base:installer:jambe2
npm run base:detacher-financement-jambe2
npm run base:verifier:jambe2
npm run start:jambe2

# 4. Exécuter la preuve automatisée PG 17 + HTTP sans aucune Jambe 1 dans la base
SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test \
  node --test api/test/jambe2-autonome-sans-jambe1.test.mjs
```

## Vérifications rapides sur une instance Jambe 2 autonome

- **`GET /api/health`** doit répondre `200` avec `{ "status": "ok", "mode": "exploitation-autonome", "schema": "Program" }`.
- **`CHUB.INTERFACE.RESOUDRE`** doit retourner `active: "programme"` (`/programme` ouvert par défaut sur `/forecast`).
- **`CHUB.ADMIN.MODULES.LISTER`** (après connexion admin) doit afficher exactement les **`25` modules** de la Jambe 2 (`8` `N0`–`N2` filtrés + `14` N2 Exploitation/Forge + `3` N3 `programme`, `exp`, `forge`, zéro `financement`/`budget`/`patrimoine`) et **zéro** application N3 historique de la Jambe 1.
- Toute demande N3 Jambe 1 (ex. `CHUB.COMPOSITION.PREPARATION.LIRE`) doit répondre **`404 NOT_FOUND`**.

:::detail Clés Pivots `PF-*` (section)
`programme` (`PF-J2A-0243`) ; `exp` (`PF-J2A-0666`) ; `CHUB.COMPOSITION.PREPARATION.LIRE` (`PF-J1A-0092`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `03b_J1_Apps_N3_Demo`.
:::
