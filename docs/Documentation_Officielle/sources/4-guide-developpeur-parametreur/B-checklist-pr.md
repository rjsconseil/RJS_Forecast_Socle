---
titre: Checklist avant ouverture de pull request
chapeau: Les dix vérifications systématiques à valider avant tout git push afin d'obtenir 12/12 checks CI verts dès le premier passage.
---
1. **Branche propre** : créée à partir d'un `main` à jour (`git pull --ff-only origin main`), aucun fichier non suivi involontaire ni secret dans `git status -sb`.
2. **Mode PR conforme** : `npm run mode -- --base origin/main` renvoie le mode attendu (socle ou application, jamais les deux).
3. **Séparation moteurs intacte** : `npm run controle:moteur -- --verifier` affiche `0 anomalie(s)` pour `M_` et `F_`.
4. **Zéro calcul métier hors SQL** : `controle:calculs-js`, `controle:calculs` et `controle:procedures` sont à `0`.
5. **Contrats et schémas synchronisés** : `contrat`, `chub:contrats -- --verifier`, `chub:schemas -- --verifier`, `textes:site -- --verifier` et `bible:chiffres -- --verifier` passent sans erreur.
6. **Discipline front intacte** : `controle:chub`, `controle:textes`, `controle:couleurs`, `controle:carte`, `controle:mpv`, `styles:audit` et `styles:extract -- --check` passent à `0` anomalie.
7. **Build et budgets** : `npm run lint`, `npm run test:web` (couverture >= planchers), `npm run build` et `npm run build:budgets` passent avec `0` erreur et `0` fuite lazy.
8. **E2E pertinents passés localement** : `npm run e2e:visuel` et `npm run e2e:a11y` verts dès qu'un écran ou un style est touché.
9. **Tests API verts sur PG 17** : `SOCLE_PG_URL_ESSAIS=... npm test` passe sans régression.
10. **Documentation, SBOM & paquets à jour** : `npm run sbom:generer -- --verifier`, `npm run moteurs:empaqueter -- --verifier`, `npm run chub:sdk -- --verifier` et `npm run docs:officielle:verifier` passent (reconstruire les PDF par `npm run docs:officielle:construire` avec `0 défaut(s)` dès qu'une source change).
