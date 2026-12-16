// Types des cibles sémantiques neutres (DEC-03), partagés entre l'API et les interfaces Web.
export type SemanticPage =
  | 'home'
  | 'mouvements'
  | 'calendrier'
  | 'projets'
  | 'taches'
  | 'budget'
  | 'plafonds'
  | 'patrimoine'
  | 'objectif'
  | 'echeances-objectifs'
  | 'cloture'
  | 'cloture-reglages'
  | 'bilans'
  | 'echeances'
  | 'financement'
  | 'meteo'
  | 'meteo-projet-de-vie'
  | 'meteo-gestion-de-projet'
  | 'meteo-patrimoine';

export type SemanticTarget =
  | { kind: 'page'; page: SemanticPage; fragment?: string }
  | { kind: 'line'; id: string; coreProjectId?: string | null; page?: 'mouvements' | 'echeances' }
  | { kind: 'project'; coreProjectId: string; tab?: 'budget' | 'taches'; lineId?: string; taskId?: string }
  | { kind: 'task'; id: string; projectId?: string | null }
  | { kind: 'center'; id: string }
  | { kind: 'decisions'; fragment?: string }
  | { kind: 'goal'; id?: string }
  | { kind: 'core-project'; id: string }
  | { kind: 'core-tasks'; taskId?: string };

export const SEMANTIC_PAGES: readonly SemanticPage[];
export const SEMANTIC_TARGET_KINDS: readonly SemanticTarget['kind'][];
export function isValidTargetTemplate(cible: unknown): cible is SemanticTarget;
export function interpolateTarget(template: SemanticTarget | null | undefined, fillFn: (s: string) => string): SemanticTarget | null;
