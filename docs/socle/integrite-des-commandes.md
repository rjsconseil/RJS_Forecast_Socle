# Intégrité des commandes de Forecast

Passation technique du 15 décembre 2026 · [Architecture](../ARCHITECTURE.md) · [Catalogue du socle](README.md)

## Du geste à la donnée

Un utilisateur peut modifier son épargne mensuelle, son objectif de patrimoine et l’horizon de sa projection en un clic. Les trois valeurs relèvent de plusieurs objets. Un conflit sur le patrimoine doit aussi annuler le changement d’épargne, sinon la prochaine projection associera deux intentions différentes.

| Couche | Responsabilité dans cet exemple |
|---|---|
| Mon projet de vie | Montrer les valeurs, vérifier la saisie et exprimer les changements. La présentation spécifique passe par le contrat d’interface. |
| `BpmApi.saveCap` | Construire une seule requête avec les champs modifiés et les révisions du profil affiché. |
| BPM | Composer les opérations métier dans une transaction et vérifier la révision de la composition. |
| Budget et Patrimoine | Appliquer chacun les règles de leurs propres objets. Patrimoine vérifie la version de la cible et traite ensemble l’objectif et les hypothèses. |
| Object Management | Contrôler le propriétaire, les références et les versions. Tracer les changements de la commande. |
| `DataManager` et moteur SQL | Vérifier les changements effectifs, écrire les partitions ensemble et détecter les conflits de révision. |

### Contrat de sauvegarde

Un changement de cible seul conserve la demande de mise à jour du patrimoine. Un changement de vision seul passe par la demande **`CHUB.VISION.MODIFIER`** (via `POST /api/chub/demande` ; la route interne `PUT /api/mon-projet-de-vie/vision` est fermée hors CHUB). Pour combiner les deux, la même demande accepte un objet facultatif `wealthTarget` (ainsi que `contexte.expectedRevisions` dans l’enveloppe CHUB unifiée U5).

```json
{
  "expectedRevision": 7,
  "savingsTarget": 250,
  "horizonYears": 11,
  "wealthTarget": { "expectedRevision": 3, "objective": 65000 }
}
```

Les révisions de cet exemple sont fictives. La première vient de la composition, la seconde du patrimoine. Les montants de la requête sont en euros. Chaque middleware effectue sa conversion en centimes. Un champ omis garde sa valeur. Pour la cible, `null` l’efface et `0` désigne un montant nul.

Si l’une des versions attendues est périmée, la commande renvoie `STALE_VERSION`. Relire le profil et réexaminer les changements avant de confirmer. Une nouvelle tentative automatique du moteur après conflit de partition conserve les versions attendues par l’utilisateur. Elle ne permet donc pas d’écraser une modification concurrente de la cible.

Le changement est additif. Déployer le serveur avant un client qui envoie `wealthTarget`, ou déployer les deux ensemble. Un ancien serveur pourrait ignorer le nouveau champ. Aucune migration de schéma ni modification de l’historique n’est requise pour cette évolution.

## Une clôture doit pouvoir se reconstruire

Supposons que deux mouvements de 120 € de sens opposés arrivent pendant une clôture. Le résultat reste à zéro. Le bilan doit pourtant montrer 120 € de recettes et 120 € de charges, avec les deux sources. Vérifier le solde seul laisserait passer un bilan périmé.

1. `closePeriod` et `finalizeClosing` entrent dans une commande rejouable. Chaque tentative dispose de sa propre vue gelée `tx.before`.
2. `recordClosure` relit le contrat de clôture, vérifie le montant confirmé et établit les chiffres, les sources, les plafonds et le bilan sur cette vue. Une erreur de calcul annule la commande. Pour le parcours guidé, une défaillance du contrôle d’intégrité bloque aussi la finalisation.
3. La clôture et la capitalisation sont liées dans le brouillon. `om.completeReference` complète le lien circulaire déclaré sur l’objet nouvellement créé sans créer de seconde révision. Cette opération refuse de remplacer un lien existant.
4. Si la partition a changé, le moteur rejoue la commande à partir de la nouvelle vue. Si la commande a déjà réussi, la même clé de demande et le même contenu retrouvent le résultat enregistré sans seconde capitalisation.

## Règles pour étendre le socle

- Déclarer les dépendances dans `dependsOn` et les natures externes lues dans `reads`. Entre modules serveur, importer uniquement la façade publique `api.mjs` du fournisseur. Les diagnostics et les extensions reçoivent sa portée.
- Donner à chaque nature un préfixe et une collection propres. Les déclarations d’applications autonomes ne peuvent pas réaffecter les champs techniques, masquer un lien par un champ ou dupliquer une nature.
- Réserver les accès du stockage qui changent de partition aux services transverses de niveau 0. Les modules métier lisent la vue de leur contexte.
- Préparer les données externes avant la commande. Sa fonction de traitement est synchrone et peut être rejouée. Éviter d’y envoyer un message, d’y appeler un service distant ou d’y effectuer un autre effet irréversible.
- Écrire par le propriétaire avec `om.create` ou `om.update`. Une mutation directe dans le brouillon, y compris sur un champ imbriqué après un appel autorisé, peut entraîner `UNTRACKED_WRITE`. Modifier la liste publique `tx.updated` ne donne aucune autorisation.
- Pour un besoin partagé, ajouter d’abord la capacité au contrat standard et contrôler sa compatibilité avec `npm run contrat`. Chaque interface choisit ensuite la manière de la présenter. Garder les développements d’applications autonomes dans des livraisons séparées.

### Effet sur les cinq sections

| Section | Ce que protège le socle |
|---|---|
| Mon quotidien | Les mouvements qui alimentent le bilan sont ceux de la tentative finalement retenue. Le calendrier reste consommateur de ses sources. |
| Mes projets | Les projets, tâches et financements restent modifiables par leurs propriétaires respectifs. Les applications autonomes conservent leur espace de données. |
| Mon budget | Une erreur sur la cible patrimoniale annule aussi le changement d’épargne de la même commande. |
| Patrimoine | Les hypothèses et la cible changent en une seule révision lorsqu’elles sont envoyées ensemble. Une clôture rejouée garde une seule capitalisation. |
| Cycles | Les bilans, plafonds, sources et résultats restent cohérents après reprise d’un conflit. Un bilan impossible à établir laisse le cycle ouvert. |

### Portée des garanties

Le contrôle des écritures compare les objets destinés au moteur à une copie de la dernière version autorisée pour chaque objet écrit. Son coût dépend notamment de la taille des objets modifiés. Il réutilise la liste des changements calculée par `DataManager`. Les collections système, scripts d’administration et migrations ont leurs propres règles.

Le journal général départage les dates identiques par la séquence existante de `M_journal` dans PostgreSQL. Ce numéro technique reste interne. La garantie couvre la réouverture d’une même base. Un import dans une autre base peut réattribuer les numéros.

Les contrôles de dépendances préviennent les erreurs d’intégration dans du code de confiance. Les tests analysent les imports, réexports et chargements différés. Les lectures directes par des alias calculés nécessitent aussi une revue humaine.

### Mesure historique du coût des contrôles

Comparaison indicative historique (commit `b2904de`, avant le passage exclusif à PostgreSQL) sur Node 26.13.1, trois passages par version en alternant les versions, avec `node api/scripts/bench-noyau.mjs 50 50`.

| Mesure | Avant | Après |
|---|---:|---:|
| Débit médian pour 2 500 écritures sur 50 profils | 3 244/s | 3 285/s |
| Temps moyen d’écriture sur le profil de 2 100 opérations, médiane des passages | 1,1 ms | 1,2 ms |
| Temps moyen de lecture du registre, médiane des passages | 0,6 ms | 0,6 ms |

Les plages de débit se recouvrent. Sur les deux essais plus courts de 400 écritures par version, la version renforcée a pris 146 à 166 ms contre 117 à 118 ms auparavant. Des tests navigateur tournaient en parallèle. Ces résultats locaux ne mesurent ni le débit PostgreSQL ni une capacité de production.

## Vérifier une évolution

Installer les dépendances du dépôt et du site avant les tests, pour activer l’analyse TypeScript. Utiliser un dossier de travail (jamais le site réel avec `api/data/site.env`) et une base de test PostgreSQL dans `SOCLE_PG_URL_ESSAIS` autorisant la création de schémas : chaque test crée puis supprime son propre schéma `essai_…`. La commande unique `npm run livrer:certifier` orchestre l’ensemble de la chaîne :

```sh
npm run livrer:certifier
```

| Garantie | Tests à consulter |
|---|---|
| Portées, imports, façades et registre | [Principes](../../api/test/principles.test.mjs), [Isolation du site](../../api/test/application-isolation.test.mjs), [Applications autonomes](../../api/test/applications-donnees.test.mjs) |
| Écritures, révisions et provenance | [Écritures métier](../../api/test/object-writes.test.mjs) |
| Concurrence, rejeu et échec de calcul à la clôture | [Instantané de clôture](../../api/test/closing-snapshot.test.mjs) |
| Épargne et objectif de patrimoine | [Commande combinée](../../api/test/vision-atomique.test.mjs), [PostgreSQL](../../api/test/sgbd.test.mjs) |
| Ordre du journal à la même milliseconde | [Scénario d’ordre du journal](../../api/test/helpers/journal-order.mjs) |
| Saisie du cap, envoi unique et relecture du formulaire | [Tests de la page](../../web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.spec.ts), [Parcours Chromium](../../e2e/mon-projet-de-vie.e2e.mjs) |
