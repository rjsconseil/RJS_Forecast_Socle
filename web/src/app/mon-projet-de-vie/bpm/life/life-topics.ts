import type { Params } from '@angular/router';
import { textesALaLecture } from '../../../core/rjsf-texte/textes';
import type { LifeVoletKey } from '../data/bpm-life.models';
import { OBJECTIVE_FRAGMENTS } from '../objectives/objectives-model';

type LifeTopic = {
  key: LifeVoletKey | 'echeances' | 'financement';
  path: string;
  label: string;
  lead: string;
};

export const LIFE_TOPIC_GROUPS: { label: string; topics: LifeTopic[] }[] = textesALaLecture([
  { label: 'libelle.quotidien.vues.budget-du-cycle', topics: [
    { key: 'cycle', path: 'cycle', label: 'libelle.quotidien.vues.cycle-en-cours', lead: 'libelle.bpm.life-topics.comparez-les-entrees-recues-les-depenses' },
    { key: 'echeances', path: 'echeances', label: 'libelle.bpm.life-topics.prochains-reglements', lead: 'libelle.bpm.life-topics.retrouvez-les-retards-et-les-echeances' },
    { key: 'indispensable', path: 'charges-indispensables', label: 'libelle.bpm.life-topics.charges-indispensables', lead: 'libelle.bpm.life-topics.verifiez-les-depenses-prioritaires-les-dates' },
    { key: 'courante', path: 'charges-courantes', label: 'libelle.bpm.life-topics.charges-courantes', lead: 'libelle.bpm.life-topics.suivez-vos-depenses-du-quotidien-et' },
  ] },
  { label: 'Projets', topics: [
    { key: 'financement', path: 'financement', label: 'libelle.bpm.life-topics.financement-des-projets', lead: 'libelle.bpm.life-topics.attribuez-les-enveloppes-et-decidez-des' },
    { key: 'projets', path: 'projets-finances', label: 'libelle.navigation.ecrans.projets-finances', lead: 'libelle.navigation.ecrans.retrouvez-projet-par-projet-le-budget' },
  ] },
  { label: 'libelle.bpm.life-topics.resultats-et-patrimoine', topics: [
    { key: 'resultats', path: 'bilans', label: 'libelle.quotidien.vues.resultats-des-cycles', lead: 'libelle.bpm.life-topics.comparez-les-resultats-des-cycles-a' },
    { key: 'patrimoine', path: 'patrimoine', label: 'libelle.bpm.life-topics.patrimoine-accumule', lead: 'libelle.bpm.life-topics.retrouvez-le-stock-enregistre-les-resultats' },
  ] },
]);

export const LIFE_TOPICS = LIFE_TOPIC_GROUPS.flatMap(group => group.topics);

/** Rétablit la destination des anciens favoris de pilotage, y compris les saisies déjà ouvertes. */
export function lifePilotageDestination(query: Params, fragment: string | null) {
  const { expanded, filter, ...queryParams } = query;
  const topicKey = fragment?.startsWith('life-volet-') ? fragment.slice('life-volet-'.length) : String(expanded ?? '').split(',')[0];
  const topic = LIFE_TOPICS.find(item => item.key === topicKey);
  const destinations: Record<string, [string, string?]> = {
    'life-cycle-title': ['cloture', 'life-cycle-title'],
    'life-actions-title': ['echeances', 'life-due-title'],
    'life-due': ['echeances', 'life-due-title'],
    'life-due-title': ['echeances', 'life-due-title'],
    'life-decisions': ['financement', 'project-decisions-title'],
    'life-decisions-title': ['financement', 'project-decisions-title'],
    'life-funding': ['financement', 'funding-path-title'],
    'life-funding-title': ['financement', 'funding-path-title'],
    'lpl-title': ['financement', 'funding-path-title'],
    'life-budget-type': ['budget-type'],
    'life-closing-title': ['cloture', 'life-closing-title'],
    'life-outlook-title': ['', 'life-outlook-title'],
  };
  if (queryParams['entry'] || queryParams['ligne']) {
    const path = topic && ['cycle', 'indispensable', 'courante', 'projets', 'patrimoine'].includes(topic.key) ? topic.path : 'cycle';
    return { path: '/projet-de-vie/' + path, queryParams, fragment: undefined };
  }
  if (fragment && OBJECTIVE_FRAGMENTS.includes(fragment)) return { path: '/vision', queryParams, fragment };
  const [path, anchor] = destinations[fragment ?? ''] ?? [topic?.path ?? '', undefined];
  return { path: path ? '/projet-de-vie/' + path : '/projet-de-vie', queryParams, fragment: anchor };
}
