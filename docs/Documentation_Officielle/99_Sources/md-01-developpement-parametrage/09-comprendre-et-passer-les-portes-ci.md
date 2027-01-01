---
titre: Comprendre et passer les contrôles
chapeau: Lire le pipeline d'intégration continue comme un allié : à quoi sert chaque contrôle, quelle commande le rejoue localement et comment corriger immédiatement un refus.
---
## Vue d'ensemble du pipeline de contrôle

Chaque pull request vers `main` passe sept étages de contrôles, exécutés sur **PostgreSQL 17** et **Chromium**. Toutes sont reproductibles localement avant le premier `git push`.

{{figure: matrice-portes-ci | Les sept étages de contrôle. :: Aucune PR ne peut être fusionnée sur main tant qu'un seul contrôle est rouge.}}

## Diagnostiquer et réparer les refus courants

| Porte en échec | Cause habituelle | Correction immédiate |
|---|---|---|
| `contrat` | Nouvelle route ou nouveau champ CHUB non figé, ou champ retiré par erreur. | Si ajout légitime : `npm run contrat -- --maj`, puis `npm run chub:schemas -- --maj`. Si retrait : rétablir le champ (contrat additif). |
| `controle:chub` | Route oubliée dans `chub-catalogue.mjs`, contrat TS désynchronisé ou appel direct `/api/*` dans Angular. | Mettre à jour `chub-catalogue.mjs` + `npm run chub:contrats -- --maj`, ou router l'appel front par `ChubClient`. |
| `controle:moteur` | Identifiant custom préfixé `M_`/`m_` ou `F_`/`f_` hors moteur, ou import croisé entre `M_` et `F_`. | Renommer la variable/table hors moteur ou supprimer toute dépendance croisée `M_` ↔ `F_`. |
| `controle:textes` | Libellé français en dur dans un gabarit Angular ou catalogue compilé non régénéré. | Déplacer le texte dans `api/src/produit/textes/`, puis lancer `npm run textes:site -- --maj`. |
| `controle:couleurs` / `styles:audit` | Couleur hex en dur (même dans `index.html`), classe CSS inutilisée ou règle écrasée. | Utiliser un jeton `var(--...)` et supprimer les classes mortes ; si `presentation/styles/` modifié, vérifier `npm run styles:extract -- --check`. |
| `controle:carte` | Nouvelle page routée ou composant hors page non rattaché. | Déclarer la page dans `api/src/produit/carte.mjs` (`pagesSupplementaires` ou `cadresParSection`). |
| `build:budgets` | Bundle initial > plafond ou fuite d'un composant paresseux dans `main-*.js`. | Remplacer l'import statique par un `loadComponent` paresseux. |
| `e2e:visuel` / `e2e:a11y` | Débordement `390 px`, anomalie multi-thème, champ sans `<label>` ou contraste AA < `4,5:1`. | Ajouter `overflow-x: auto`, un `<label for>` ou un jeton contrasté, puis rejouer `e2e:visuel` et `e2e:a11y`. |
| `bible:chiffres` | Un chiffre compté dans le code ne correspond plus à `CHIFFRES-DE-LA-BIBLE.md` ou aux tomes. | Lancer `npm run bible:chiffres -- --maj` et aligner les tomes concernés. |
| Corpus PDF (`docs:officielle`) | Une source officielle a changé sans reconstruction des PDF et du manifeste. | Lancer `docs:officielle:construire` (exige `0 défaut`) et committer les PDF + `manifeste-corpus.json`. |
| `sbom` / `moteurs` / `sdk` | Fuite d'import hors paquet `@rjs/*`, SDK désynchronisé ou lockfile incohérent. | Vérifier les imports relatifs puis rejouer `moteurs:empaqueter` et `sbom:generer` avec `--verifier`. |
| `controle:poupees` | Un écran d'exploitation écrit une adresse à la main, importe une autre application, ou son outil manque à la fiche. | Nommer l'outil (`suiteLink`), passer par la suite, compléter `<app>.application.ts`. |
| `controle:gel-jambe1` | Un fichier scellé du CHUB principal a changé. | Vérifier que le changement est voulu, puis resceller avec `-- --sceller`. |
| `topologie:verifier` | Port en double, schéma partagé ou CHUB mal écrit. | Corriger la fiche dans `api/data/plateforme-topologie.json`. |

:::retenir
Ne jamais pousser une branche avant d'avoir passé localement la boucle complète (`contrat`, `controle:*`, `lint`, `test:web`, `build`, `build:budgets`, `test`, et `e2e:a11y` / `e2e:ecrans` si le front a changé).
:::
