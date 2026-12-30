---
titre: Les limites connues (et celles levées)
chapeau: Ce que le moteur ne fait pas encore, ce qu'il choisit volontairement de laisser à l'hôte, et les six limites relevées en décembre 2026 qui ont été soldées lors du Lot 1.
origine: le chapitre 25 de RJSF-MR-01, établi de la même façon
---
## Comment lire ce chapitre

Les points initiaux ont été relevés le 25 décembre 2026. Le **26 décembre 2026 (Lot 1)**, les six limites techniques principales ont été résolues dans le code et verrouillées en CI. Ce chapitre distingue clairement ce qui est **soldé** de ce qui reste volontairement ouvert.

## Limites levées au Lot 1 (26 décembre 2026)

- **Deux calculs pour les mêmes chiffres — SOLDÉ.** Forecast exécute désormais 100 % des calculs d'enveloppes sur les onze pistons du schéma `"Financement"` (`base-de-donnees/installation/financement.mjs`). `10-financement-fn.sql` n'est plus qu'un adaptateur mince sans calcul, et `api/test/f-equivalence-croisee.test.mjs` verrouille en CI la concordance au centime près avec un moteur `F_` autonome.
- **Un relais qui gardait des utilitaires morts — SOLDÉ.** Les 17 fonctions et libellés inemployés de `api/src/modules/financement/api.mjs` ont été supprimés, et les lectures directes d'enveloppes, demandes, dépassements et retours par Object Management dans Budget et Mon projet de vie passent désormais par les accesseurs du relais N2 `financement`.
- **Des réglages sans mémoire — SOLDÉ.** La table `F_setting_history` (conservée entre mises à niveau) enregistre désormais l'ancienne valeur, la nouvelle valeur, l'auteur et l'horodatage à chaque appel de `changeSetting`, consultable via `calculations.listSettingHistory`.
- **Un journal qui ne se vide pas — SOLDÉ.** La procédure `F_PROC_purge_journal(p_retention_days DEFAULT 30)` et sa façade `storage.purgeJournal()` purgent `F_journal` en symétrie avec la rétention 30 jours de `F_receipts` (garde-fou `>= 1` jour).
- **Une langue par défaut silencieuse — SOLDÉ.** `f_assemble` expose `F_DEFAULT_LOCALE = 'en'`, `F_SUPPORTED_LOCALES = ['en', 'fr']`, `f_resolveLocale()`, `requestedLocale` et le drapeau `localeFallback` dès qu'une langue inconnue replie vers l'anglais.
- **Documentation `Tome 11` remise à l'heure — SOLDÉ.** Les cinq écarts relevés au 25 décembre 2026 (`F_procedures`, `F_objects`/`F_VIEW_integrity`, 24 leviers dont 23 routés, relais N2) ont été alignés dans `Tome 11` v1.1 et complétés en v1.2.

## Ce qui reste volontairement en l'état

### Des codes historiques compatibles avec Forecast

Le moteur ne nomme aucune application, et un contrôle bloquant le vérifie. Quatre **codes** d'origine (`patrimoine`, `ventilation`, `reglement`, `awaiting-life`) restent conservés par défaut pour assurer la compatibilité sans migration destructrice avec les données Forecast. Tout autre hôte peut les renommer à sa guise par la prise `F_EXT_T_vocabulary`.

### Ce qu'il ne cherche pas à faire

Certaines absences sont voulues. Le moteur n'a ni cycle, ni clôture, ni projection à dix ans, ni plafond par poste, ni mémoire partagée entre les écrans. Il ne gère pas les droits ni l'authentification (un hôte qui ouvre `changeFormula` contrôle les droits en amont). Tout cela appartient à l'hôte ou au Moteur du site.

:::retenir
Les six limites techniques relevées au 25 décembre 2026 sont soldées. Il ne reste que les frontières assumées : aucun droit, aucun cycle, aucun écran — le moteur fait le financement, tout le financement, et rien d'autre.
:::

:::detail
**Vérification CI :** `api/test/f-moteur-autonome-ci.test.mjs`, `api/test/f-equivalence-croisee.test.mjs`, `npm run controle:moteur -- --verifier`, `npm run base:verifier`.
:::
