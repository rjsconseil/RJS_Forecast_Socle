import { texteDuSite, textesALaLecture } from '../../../core/rjsf-texte/textes';
/** Repères BPM : des liens de travail entre les pages, complémentaires au plan de navigation. */
export interface BpmCompanionLink { label: string; path: string; period?: boolean; query?: Record<string, string>; fragment?: string }
export interface BpmCompanion { phase: string; scope: string; purpose: string; links: BpmCompanionLink[] }
const link = (label: string, path: string, period = false, fragment?: string): BpmCompanionLink => ({ label, path, period, fragment });
const register = link('libelle.bpm.compass-model.retrouver-les-flux', '/tableau-de-bord/entrees', true);
const cycle = link('libelle.bpm.compass-model.suivre-le-cycle', '/projet-de-vie/cloture', true);
const wealth = link('libelle.bpm.compass-model.suivre-le-patrimoine', '/vision', false, 'wealth-project-flows');
const projects = link('libelle.bpm.life-volets.ouvrir-les-projets', '/projet-de-vie/projets');
const due = link('libelle.bpm.compass-model.regler-les-echeances', '/projet-de-vie/echeances', true);
const funding = link('libelle.bpm.compass-model.preparer-les-enveloppes', '/projet-de-vie/financement');
const forecast = link('libelle.bpm.compass-model.anticiper-les-prochains-cycles', '/meteo/previsions', false, 'bpm-outlook');
const companion = (phase: string, scope: string, purpose: string, ...links: BpmCompanionLink[]): BpmCompanion => ({ phase, scope, purpose, links });

export const BPM_COMPANIONS: Record<string, BpmCompanion> = textesALaLecture({
  '/meteo': companion('Observer', 'libelle.bpm.compass-model.les-3-sections-de-votre-projet', 'libelle.bpm.compass-model.reperez-les-alertes-puis-rejoignez-directement', cycle, projects, wealth),
  '/meteo/projet-de-vie': companion('Observer', 'libelle.bpm.compass-model.01-budget-et-cycles', 'libelle.bpm.compass-model.les-depenses-du-quotidien-et-les', due, cycle),
  '/meteo/gestion-de-projet': companion('Observer', 'libelle.bpm.compass-model.02-projets-et-taches', 'Un projet se prépare par son enveloppe ; ses tâches portent les achats et les gains.', funding, link('libelle.bpm.compass-model.debloquer-les-taches', '/app/taches', false)),
  '/meteo/patrimoine': companion('Observer', 'libelle.bpm.compass-model.03-stock-et-avenir', 'libelle.bpm.compass-model.le-patrimoine-cumule-les-resultats-clos', wealth, forecast),
  '/meteo/previsions': companion('Anticiper', 'libelle.bpm.compass-model.echeances-connues-hypotheses-explicites', 'libelle.bpm.compass-model.les-previsions-utilisent-les-mouvements-annonces', due, link('libelle.bpm.compass-model.replanifier-au-calendrier', '/calendrier-budget')),
  '/meteo/tendances': companion('Comprendre', 'libelle.bpm.life-volets.historique-des-cycles', 'libelle.bpm.compass-model.comparez-les-resultats-des-cycles-puis', link('libelle.bpm.compass-model.ouvrir-les-bilans', '/projet-de-vie/bilans'), link('libelle.bpm.compass-model.ajuster-le-budget-type', '/projet-de-vie/budget-type')),
  '/meteo/lecture': companion('Comprendre', 'libelle.bpm.compass-model.une-regle-pour-toutes-les-sections', 'libelle.bpm.compass-model.chaque-alerte-renvoie-aux-chiffres-et', link('Revenir à la météo', '/meteo'), forecast),
  '/tableau-de-bord': companion('Comprendre', 'libelle.bpm.compass-model.realise-et-prevu-du-cycle-consulte', 'Le réalisé comprend uniquement les flux validés ; les projets restent identifiables dans leur cycle d’imputation.', cycle, forecast),
  '/tableau-de-bord/entrees': companion('Vérifier', 'libelle.bpm.compass-model.flux-du-cycle-consulte', 'libelle.bpm.compass-model.retrouvez-chaque-origine-une-trace-dannonce', cycle, wealth),
  '/projet-de-vie': companion('Conduire', 'libelle.bpm.compass-model.01-le-budget-de-votre-projet', 'libelle.bpm.compass-model.securisez-les-depenses-indispensables-arbitrez-le', forecast, register),
  '/projet-de-vie/cycle': companion('Suivre', 'libelle.bpm.compass-model.budget-du-cycle-consulte', 'libelle.bpm.compass-model.les-entrees-et-depenses-validees-determinent', due, cycle),
  '/projet-de-vie/charges-indispensables': companion('Régler', 'libelle.bpm.compass-model.depenses-prioritaires', 'libelle.bpm.compass-model.les-retards-et-les-prochaines-echeances', due, link('libelle.bpm.compass-model.ajuster-les-recurrences', '/projet-de-vie/budget-type')),
  '/projet-de-vie/charges-courantes': companion('Ajuster', 'libelle.bpm.compass-model.budget-du-quotidien', 'libelle.bpm.compass-model.le-disponible-tient-compte-des-provisions', link('libelle.bpm.compass-model.consulter-les-plafonds', '/plafonds', true), forecast),
  '/projet-de-vie/projets-finances': companion('Suivre', 'libelle.bpm.life-management.enveloppes-par-projet', 'libelle.bpm.compass-model.les-montants-regles-depuis-lattribution-et', funding, projects),
  '/projet-de-vie/patrimoine': companion('Construire', 'libelle.bpm.compass-model.stock-et-effet-du-cycle', 'libelle.bpm.compass-model.les-clotures-et-les-mouvements-imputes', link('libelle.bpm.compass-model.consulter-les-bilans', '/projet-de-vie/bilans', true), wealth),
  '/projet-de-vie/echeances': companion('Valider', 'libelle.bpm.compass-model.paiements-et-encaissements-attendus', 'libelle.bpm.compass-model.verifiez-le-montant-la-date-reelle', register, forecast),
  '/projet-de-vie/budget-type': companion('Préparer', 'libelle.bpm.compass-model.recurrences-aucun-paiement-automatique', 'Préparez les revenus et charges réguliers ; chaque échéance reste à valider.', due, link('libelle.bpm.compass-model.fixer-les-plafonds', '/plafonds')),
  '/projet-de-vie/cloture': companion('Clôturer', 'libelle.bpm.compass-model.cycle-consulte-resultat-verse-une-seule', 'libelle.bpm.compass-model.controlez-les-imputations-des-projets-avant', register, wealth),
  '/projet-de-vie/bilans': companion('Comprendre', 'libelle.bpm.compass-model.cycles-clos-et-traces-conservees', 'libelle.bpm.compass-model.chaque-bilan-distingue-le-resultat-du', cycle, wealth),
  '/app/reglages/cycle': companion('Préparer', 'libelle.bpm.compass-model.bornes-du-cycle-budgetaire', 'libelle.bpm.compass-model.lancrage-determine-a-quel-cycle-appartient', cycle, register),
  '/calendrier-budget': companion('Planifier', 'libelle.bpm.compass-model.dates-annoncees-et-reglements', 'Déplacer une échéance change sa prévision ; seule la validation décide de son imputation.', due, forecast),
  '/calendrier-budget/agenda': companion('Planifier', 'libelle.bpm.compass-model.evenements-du-projet-de-vie', 'libelle.bpm.compass-model.ouvrez-levenement-pour-retrouver-son-operation', due, register),
  '/plafonds': companion('Cadrer', 'libelle.bpm.compass-model.postes-du-budget-de-vie', 'libelle.bpm.compass-model.les-plafonds-guident-vos-arbitrages-les', register, link('libelle.bpm.compass-model.preparer-les-recurrences', '/projet-de-vie/budget-type')),
  '/app/reglages/postes': companion('Organiser', 'libelle.bpm.compass-model.postes-de-depenses-et-sources-de', 'libelle.bpm.compass-model.les-memes-postes-servent-aux-depenses', link('libelle.bpm.compass-model.fixer-leurs-plafonds', '/plafonds'), register),
  '/projet-de-vie/projets': companion('Réaliser', 'libelle.bpm.compass-model.02-tous-les-projets-de-la', 'libelle.bpm.compass-model.attribuez-une-enveloppe-repartissez-la-sur', cycle, wealth),
  '/projet-de-vie/financement': companion('Préparer', 'libelle.bpm.compass-model.enveloppes-et-parts-sans-debit', 'libelle.bpm.compass-model.une-attribution-reserve-des-moyens-la', link('libelle.bpm.compass-model.repartir-sur-les-taches', '/app/taches'), forecast),
  '/app/taches': companion('Avancer', 'libelle.bpm.compass-model.taches-de-tous-les-projets', 'libelle.bpm.compass-model.rattachez-la-tache-accordez-sa-part', projects, funding),
  '/app/taches/rattacher': companion('Organiser', 'libelle.bpm.compass-model.taches-disponibles', 'Rattacher une tâche prépare le travail ; attribuez ensuite sa part avant de régler ses achats.', projects, link('libelle.bpm.compass-model.ouvrir-les-taches', '/app/taches')),
  '/app/gestion-projet/planning': companion('Planifier', 'libelle.bpm.compass-model.travail-et-echeances-des-projets', 'libelle.bpm.compass-model.reliez-la-date-dune-tache-a', link('libelle.bpm.compass-model.ouvrir-les-taches', '/app/taches'), forecast),
  '/app/gestion-projet/planning/agenda': companion('Planifier', 'libelle.bpm.compass-model.evenements-des-projets', 'libelle.bpm.compass-model.replanifiez-le-travail-et-verifiez-les', projects, forecast),
  '/vision': companion('Construire', 'libelle.bpm.compass-model.03-stock-cumule-sans-remise-a', 'Les résultats clos alimentent le stock ; les achats et gains imputés au patrimoine le font évoluer directement.', cycle, forecast),
  '/vision/projection': companion('Anticiper', 'libelle.bpm.compass-model.scenario-a-long-terme', 'libelle.bpm.compass-model.la-projection-est-une-hypothese-comparez', forecast, wealth),
  '/vision/reperes': companion('Cadrer', 'libelle.bpm.compass-model.objectifs-depargne-aucun-mouvement', 'Un objectif fixe un cap ; il ne réserve ni ne prélève d’argent.', cycle, wealth),
  '/app/reglages/patrimoine': companion('Préparer', 'libelle.bpm.compass-model.stock-de-depart-et-date-douverture', 'libelle.bpm.compass-model.le-stock-initial-est-le-point', wealth, link('libelle.bpm.compass-model.ouvrir-les-bilans', '/projet-de-vie/bilans')),
  '/app/gestion-projet/nouveau': companion('Préparer', 'libelle.bpm.compass-model.projet-de-la-vie', 'libelle.bpm.compass-model.lenveloppe-prepare-les-moyens-creez-ensuite', projects, funding),
  '/app/taches/nouvelle': companion('Préparer', 'libelle.bpm.compass-model.tache-de-projet', 'Une tâche peut attendre son rattachement ; ses achats nécessitent une part de budget.', link('libelle.bpm.compass-model.rattacher-les-taches', '/app/taches/rattacher'), projects),
});

/** Les repères stockent des clés du contenu commun ; elles sont lues au moment de l'affichage (textes en vigueur). */
const lu = (c: BpmCompanion): BpmCompanion => ({ ...c, scope: texteDuSite(c.scope), purpose: texteDuSite(c.purpose), links: c.links.map((l) => ({ ...l, label: texteDuSite(l.label) })) });

export function bpmCompanion(path: string): BpmCompanion | null {
  const trouve = repereDe(path);
  return trouve ? lu(trouve) : null;
}

function repereDe(path: string): BpmCompanion | null {
  const clean = path.split(/[?#]/)[0].replace(/\/$/, '');
  if (BPM_COMPANIONS[clean]) return BPM_COMPANIONS[clean];
  if (/^\/app\/gestion-projet\/[^/]+(?:\/(budget|taches))?$/.test(clean)) {
    return companion('Réaliser', texteDuSite('libelle.bpm.compass-model.projet-taches-flux-valides'), texteDuSite('libelle.bpm.compass-model.lenveloppe-et-les-parts-ne-debitent'), cycle, wealth);
  }
  if (clean.startsWith('/argent/postes/')) return companion('Vérifier', 'Détail d’un poste', texteDuSite('libelle.bpm.compass-model.retrouvez-les-depenses-et-leur-origine'), register, link(texteDuSite('libelle.bpm.compass-model.ajuster-le-plafond'), '/plafonds/reglages', true));
  return null;
}

/** Les commandes ouvertes et filtres de l'écran ne voyagent pas vers une autre page. */
export function companionQuery(link: BpmCompanionLink, query: Record<string, string>): Record<string, string> {
  return { ...(link.period && /^\d{4}-\d{2}$/.test(query['period'] ?? '') ? { period: query['period'] } : {}), ...link.query };
}
