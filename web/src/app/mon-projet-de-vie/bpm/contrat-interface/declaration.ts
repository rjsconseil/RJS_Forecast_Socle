/**
 * Contrat d'interface, partie DÉCLARATION : ce qu'une interface spécifique emploie pour se déclarer (catalogue des
 * écrans métier de BPM, traduction de leurs adresses dans l'interface). Chargé au démarrage avec la déclaration de
 * l'application : il reste léger. Les briques des écrans sont dans `composants.ts` et `connexion.ts`, chargé avec les pages.
 *
 * Le contrat d'interface (`bpm/contrat-interface/`) est la façon standard d'utiliser le back office, telle que
 * l'interface standard (BPM-Astra) la donne. Une interface spécifique (Mon projet de vie…) n'atteint les écrans métier,
 * les lectures, les commandes et les modèles de BPM QUE par lui : elle ne lit jamais `bpm/` en profondeur et n'appelle
 * jamais l'API elle-même (test api/test/application-isolation.test.mjs). Il est figé dans la photo du contrat du
 * grand noyau (`npm run contrat`). Seule l'interface standard le fait évoluer : une PR qui le modifie ne touche aucune
 * interface spécifique (`scripts/mode-pr.mjs`). Une fonction absente se demande d'abord à l'interface standard
 * (PR à part), puis s'emploie.
 */
export { BPM_SCREEN_ROUTES, BPM_SCREEN_SECTIONS, BPM_SCREEN_WORKSPACES, projectLink } from '../bpm.screens';
export { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../ui/bpm-page-path';
