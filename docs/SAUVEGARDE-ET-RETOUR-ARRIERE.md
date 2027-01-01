# Sauvegarder, restaurer, revenir en arrière

Ce guide sert le jour où quelque chose va mal : une donnée perdue, une mise à jour à annuler. Toutes les commandes se lancent dans le dossier du site. Le socle a été éprouvé le 23 décembre 2026 sur une base d'essai (y compris depuis une sauvegarde plus ancienne) et actualisé le 31 décembre 2026 pour la topologie V2.0 Multi-CHUB + Jambe 2 indépendante + moteurs autonomes (`6` ports socles `:4300`, `:3400`, `:3410`, `:3420`, `:3430`, `:3440` + les ports des CHUB supplémentaires `chubs[]`, et `5` schémas socles PostgreSQL 17 : `public`, `Program`, `Operations`, `Financement`, `2IAM`, plus `chub_<id>` et `Financement_chub_<id>` par CHUB sur la même base).

**La règle : rien n'est effacé.** On restaure toujours à côté, on compare, puis on échange les noms des bases. La base écartée reste disponible.

| Ce qui arrive | Va à |
|---|---|
| Je veux une sauvegarde maintenant | [1. Sauvegarder](#1-sauvegarder) |
| Je veux être sûr que mes sauvegardes sont bonnes | [2. Vérifier une sauvegarde](#2-vérifier-une-sauvegarde) |
| Des données ont été effacées ou abîmées | [3. Restaurer une sauvegarde](#3-restaurer-une-sauvegarde) |
| La dernière mise à jour pose problème | [4. Revenir à la version d'avant](#4-revenir-à-la-version-davant) |
| Réglages › État du site annonce un problème | [Le travail de la nuit](#le-travail-de-la-nuit) |

## Le travail de la nuit

Chaque nuit à 3 h 30, le Mac fait seul ce travail, sans arrêter le site :

1. il sauvegarde la base dans `base-de-donnees/sauvegardes/nuit/` ;
2. il restaure cette sauvegarde dans une base jetable et compare toutes les tables avec l'original ;
3. il contrôle les données de tous les profils sur cette copie, et refait les calculs gardés pour les comparer (si la base vient d'être réinstallée, il les prépare d'abord sur la copie) ;
4. il garde les 30 dernières sauvegardes de la nuit et retire les plus anciennes ;
5. il prépare les calculs du jour, nettoie le cache expiré (`nettoyerCache` / `M_PROC_clean_cache`) et archive le journal (`archiverJournal` / `M_PROC_archive_journal`, rétention `moteur.journalRetentionJours`).

> **Périmètre V2.0 Multi-CHUB de `npm run nuit` et `base:mettre-a-jour`** : `scripts/exploitation/nuit.mjs` contrôle et sauvegarde la base principale `SOCLE_PG_URL` (`rjs_forecast`, qui contient les `5` schémas socles `public`, `Program`, `Operations`, `Financement`, `2IAM` ainsi que tous les schémas `chub_<id>` et `Financement_chub_<id>` hébergés dans cette base). De même, `npm run base:mettre-a-jour` réinstalle le site principal et tous les CHUB partageant la même base avec leurs données. Les contrôles spécifiques Jambe 2 / `2IAM` s'exécutent via `npm run base:verifier:jambe2` (et l'ordonnanceur MCO Jambe 2) ; si `SOCLE_PG_URL_EXP`, `SOCLE_PG_URL_FINANCEMENT` ou un `pgUrlEnv` de CHUB supplémentaire pointent vers des bases PostgreSQL distinctes, elles doivent être sauvegardées, vérifiées et mises à jour séparément (`npm run base:mettre-a-jour -- --url <adresse>`).

En veille, le Mac fait ce travail au réveil. Éteint, il le fait à l'ouverture de session suivante. Le résultat se lit dans **Réglages › Contrôle › État du site**. Un problème s'affiche aussi en notification sur le Mac et en tête de Réglages.

Pour lancer ce travail tout de suite :

```sh
npm run nuit
```

| Ce que dit la page | Ce que cela veut dire | À faire |
|---|---|---|
| En ordre | La sauvegarde est vérifiée et les données sont saines | Rien |
| À regarder | La sauvegarde est bonne, mais une donnée est incohérente | Lire l'anomalie dans la colonne de droite ; la sauvegarde de la veille reste disponible |
| En échec | Une étape n'est pas allée au bout | Lancer `npm run nuit` et lire `erreurs` |
| En retard | Aucune nuit depuis plus de 36 heures | `npm run mac:automatismes -- --verifier` |

Ce travail et l'ouverture du site à l'ouverture de session s'installent une fois sur le Mac, et se retirent aussi simplement :

```sh
npm run mac:automatismes -- --installer
npm run mac:automatismes -- --retirer
```

## 1. Sauvegarder

```sh
npm run base:sauvegarder
```

Le site peut rester ouvert. La commande écrit deux fichiers dans `base-de-donnees/sauvegardes/` : la sauvegarde (`.dump`) et son empreinte (`.dump.sha256`). Les deux sont nécessaires : garde-les ensemble.

Une sauvegarde est aussi faite toute seule à chaque mise à jour du site (`npm run livrer:deployer`) et à chaque mise à jour de la base (`npm run base:mettre-a-jour`).

Ces fichiers sont sur le même disque que la base. Ils protègent d'une erreur, pas de la perte du poste.

## 2. Vérifier une sauvegarde

```sh
npm run base:eprouver
```

La commande fait une sauvegarde, la restaure dans une base jetable, compare toutes les tables avec l'original, puis supprime la base jetable. Le site peut rester ouvert. Le résultat attendu est `"reussie": true`.

À faire après un changement de version de PostgreSQL, et de temps en temps.

## Préparer les adresses

Les étapes 3 et 4 utilisent trois valeurs. À lancer une fois, dans le même terminal que la suite. Rien ne s'affiche : l'adresse peut contenir un mot de passe.

```sh
SITE=$(sed -n 's/^SOCLE_PG_URL=//p' api/data/site.env)      # adresse de la base principale (rjs_forecast : public, Program, Operations, Financement, 2IAM)
BASE=$(node -p 'new URL(process.argv[1]).pathname.slice(1)' "$SITE")
adresse() { node -p 'const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2]; u.href' "$SITE" "$1"; }
```

> **Bases dédiées optionnelles (V2.0 Multi-CHUB)** : si `api/data/site.env` définit `SOCLE_PG_URL_EXP` (base Jambe 2 dédiée : `Program` + `Operations`), `SOCLE_PG_URL_FINANCEMENT` (base dédiée au Moteur Autonome de Financement : `"Financement"`) ou une variable `pgUrlEnv` pour un CHUB supplémentaire déclaré dans `chubs[]`, répéter les étapes de sauvegarde, restauration et bascule sur chacune de ces URL.

Pour arrêter l'ensemble de la plateforme V2.0 (façade `:4300`, dispatcheur `:3400`, CHUB principal `:3410`, Jambe 2 `:3420`, Moteur Autonome 2IAM `:3430`, Moteur Autonome Financement `:3440`, **plus les éventuels ports de réplicas et CHUB supplémentaires déclarés dans `chubs[]`**), puis la relancer :

```sh
kill $(lsof -t -iTCP:3400 -iTCP:3410 -iTCP:3420 -iTCP:3430 -iTCP:3440 -iTCP:4300 -sTCP:LISTEN)
npm run start:production
```

> **Important** : arrêter uniquement `:3410` et `:4300` ne suffit plus en V2.0 — laisser `:3400`, `:3420`, `:3430` ou `:3440` actifs maintient des connexions ouvertes sur PostgreSQL et fait échouer `ALTER DATABASE ... RENAME` (`database is being accessed by other users`).

Pour voir les bases présentes :

```sh
psql "$(adresse postgres)" -c "SELECT datname FROM pg_database WHERE datname LIKE '$BASE%' ORDER BY datname"
```

- `<base>` est celle du site.
- `<base>_avant_<date>` est celle d'avant une mise à jour de la base.
- `<base>_ecartee_<date>` est une base que ce guide a mise de côté.

## 3. Restaurer une sauvegarde

**a. Restaurer à côté.** Le site peut rester ouvert, sa base n'est pas touchée. Remplace le nom du fichier par la sauvegarde choisie.

```sh
psql "$(adresse postgres)" -c "CREATE DATABASE \"${BASE}_restauree\" TEMPLATE template0"
TARGET_PG_URL="$(adresse ${BASE}_restauree)" ./deploy/restore-pg.sh base-de-donnees/sauvegardes/LE_FICHIER.dump
```

La commande contrôle l'empreinte, puis restaure en trois étapes : structure, données, index et liens. Le résultat attendu est « Restauration vérifiée ». Si elle s'interrompt avant, supprime cette base et recommence : la base du site n'a pas bougé.

Si elle dit que la base **ne correspond pas aux scripts d'installation**, les données sont bien là, mais la sauvegarde vient d'une autre version du site. Mets la base restaurée à niveau :

```sh
npm run base:mettre-a-jour -- --url "$(adresse ${BASE}_restauree)"
```

**b. Regarder avant d'échanger.** Comparer le nombre de mouvements et vérifier les `5` schémas PostgreSQL 17 (`public`, `Program`, `Operations`, `Financement`, `2IAM`) :

```sh
for b in "$BASE" "${BASE}_restauree"; do
  psql "$(adresse $b)" -Atc "
    SELECT '$b', 'public.MQ_operations', count(*) FROM public.\"MQ_operations\"
    UNION ALL SELECT '$b', 'Financement.F_envelopes', count(*) FROM \"Financement\".\"F_envelopes\"
    UNION ALL SELECT '$b', '2IAM.2M_seq_mapping', count(*) FROM \"2IAM\".\"2M_seq_mapping\"
    UNION ALL SELECT '$b', 'Program.PRG_projects', count(*) FROM \"Program\".\"PRG_projects\"
    UNION ALL SELECT '$b', 'Operations.EP_OUT_tool_states', count(*) FROM \"Operations\".\"EP_OUT_tool_states\"
  "
done
```

Tout ce qui a été saisi après la sauvegarde manque dans la base restaurée. S'il y a peu à reprendre, note-le maintenant : tu pourras le ressaisir après l'échange, et la base écartée le garde.

**c. Arrêter tous les ports de la plateforme (`:3400/:3410/:3420/:3430/:3440/:4300`), puis échanger les noms.** PostgreSQL refuse l'échange si un processus (Jambe 1, Jambe 2, 2IAM ou Financement) garde une connexion ouverte.

```sh
psql "$(adresse postgres)" -v ON_ERROR_STOP=1 --single-transaction \
  -c "ALTER DATABASE \"$BASE\" RENAME TO \"${BASE}_ecartee_$(date +%Y%m%d_%H%M)\"" \
  -c "ALTER DATABASE \"${BASE}_restauree\" RENAME TO \"$BASE\""
npm run base:verifier
npm run base:verifier:jambe2
npm run topologie:verifier
```

`base:verifier` doit afficher `"aJour": true`. Relance ensuite la plateforme (`npm run start:production`), puis vérifie la sonde consolidée (`4/4` upstreams healthy : `:3410`, `:3420`, `:3430`, `:3440`) :

```sh
curl -sf http://127.0.0.1:4300/healthz
```

**Une ancienne sauvegarde `.sql`** se relit autrement, sur une base vide, puis se met à niveau comme ci-dessus :

```sh
psql "$(adresse ${BASE}_restauree)" --single-transaction -v ON_ERROR_STOP=1 -f LE_FICHIER.sql
```

## 4. Revenir à la version d'avant

Le code et la base vont ensemble : le site refuse de s'ouvrir si leurs versions diffèrent (`BASE_NON_INSTALLEE`). Commence donc par savoir si la mise à jour avait changé la base : une base `<base>_avant_<date>` à la date de la mise à jour le dit.

**Si rien ne presse, préfère annuler le changement sur GitHub** : bouton « Revert » de la PR fusionnée, puis une mise à jour normale (`npm run livrer:deployer -- --source github --cible mac`). La base suit toute seule et aucune saisie n'est perdue.

**Si le site doit repartir tout de suite :**

1. Arrête le site et fais une sauvegarde (`npm run base:sauvegarder`).
2. Reviens au code précédent. `git log --oneline -5` donne son numéro. Les versions suivantes restent sur GitHub.

   ```sh
   git reset --keep LE_NUMERO
   npm ci && npm ci --prefix web && npm run build
   ```

3. Si la base avait changé, choisis selon les saisies faites depuis la mise à jour :
   - **Des saisies à garder** : recharge la base actuelle avec les scripts du code précédent. La commande s'arrête sans rien changer si une donnée n'a plus sa place dans l'ancienne version.

     ```sh
     npm run base:mettre-a-jour
     ```

   - **Rien à garder** : reprends la base d'avant.

     ```sh
     psql "$(adresse postgres)" -v ON_ERROR_STOP=1 --single-transaction \
       -c "ALTER DATABASE \"$BASE\" RENAME TO \"${BASE}_ecartee_$(date +%Y%m%d_%H%M)\"" \
       -c "ALTER DATABASE \"LA_BASE_AVANT\" RENAME TO \"$BASE\""
     ```

4. `npm run base:verifier`, `npm run base:verifier:jambe2` et `npm run topologie:verifier` doivent confirmer l'état sain (`"aJour": true`). Relance le site (`npm run start:production`) et vérifie `curl -sf http://127.0.0.1:4300/healthz` (`4/4` upstreams healthy).

La mise à jour suivante repart de là : `livrer:deployer` ramène le code et la base à la dernière version.

**Ce que la mise à jour fait déjà seule.** Si un contrôle échoue juste après le changement de base, avant l'ouverture du site, `livrer:deployer` rétablit la base précédente et, sur Mac, le code précédent. Une fois le site ouvert, le retour est toujours une décision humaine, avec ce guide.

## Couper les sauvegardes

`SOCLE_SAUVEGARDES=non` dans `api/data/site.env` arrête toutes les sauvegardes de cette base : la nuit, avant une mise à jour, au déploiement et depuis Exploitation. Réglages › État du site affiche alors « Coupées ». Plus rien ne protège les données tant que la ligne est là, et le retour en arrière de ce guide n'est plus possible après un renommage sur place. Pour en faire une quand même : `npm run base:sauvegarder -- --forcer`. Pour les remettre : retirer la ligne, puis `npm run mac:automatismes -- --installer`.

## Faire le ménage

Les bases `_avant_` et `_ecartee_` et les sauvegardes faites à la main ou par une mise à jour s'accumulent, et aucune commande ne les efface. Seules les sauvegardes de la nuit tournent : les 30 dernières restent (`SOCLE_NUIT_SAUVEGARDES` change ce nombre). Avant d'en supprimer une à la main, vérifie avec `npm run base:eprouver` que la base du site se restaure bien. La suppression est définitive.
