/**
 * Contrat d'interface, partie DÉCLARATION : ce qu'une interface spécifique emploie pour se déclarer (catalogue des
 * écrans métier de BPM, traduction de leurs adresses dans l'interface). Chargé au démarrage avec la déclaration de
 * l'application : il reste léger. Les briques des écrans sont dans `composants.ts` et `connexion.ts`, chargés avec les pages.
 *
 * Chaque interface (ici Mon projet de vie) possède sa propre copie souveraine de `bpm/` : ses pages et son cadre
 * n'importent que ses points d'entrée `declaration.ts`, `connexion.ts` et `composants.ts`, jamais l'archive `bpm/` ni
 * `astra/`, et seule la couche `connexion` parle HTTP (`api/test/application-isolation.test.mjs`). Le seul invariant
 * partagé entre interfaces est le contrat HTTP additif (`npm run contrat`, `api/scripts/contrat-additif.mjs`).
 */
export { BPM_SCREEN_ROUTES, BPM_SCREEN_SECTIONS, BPM_SCREEN_WORKSPACES, projectLink } from '../bpm.screens';
export { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../ui/bpm-page-path';
