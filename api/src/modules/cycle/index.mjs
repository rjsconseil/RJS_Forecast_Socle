// Middleware technique « Cycle et temps » : périodes du cycle, politique de clôture et cadences.
// Il ne porte aucun objet : ce sont les règles du temps que les middlewares métier partagent (Budget pour
// ses périodes et récurrences, Patrimoine pour ses apports). Le sortir de Budget rend ces deux middlewares
// indépendants l'un de l'autre. Une application y accède par la façade du middleware métier qu'elle utilise.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { entierPositif, isCalendarDate, nombreDAdresse, oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { codesDe } from '../../../../shared/produit/etats.mjs';
import { today, periodContaining, periodByIndex } from './periods.mjs';
import { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents } from './cadences.mjs';

const FREQUENCES_CYCLE = codesDe('frequenceCycle');
const FREQUENCES_AUTORISEES_CHOIX = Object.freeze(['monthly', 'monthly,quarterly', 'weekly,biweekly,monthly,quarterly']);

/** Lecture d'essai : la période qui contient une date pour un jour d'ancrage et une cadence, ses voisines et les cadences. */
export function cycleProbe({ anchorDay = 1, date = today(), amountCents = 0, frequency = 'monthly' } = {}) {
  if (!entierPositif(anchorDay) || anchorDay > 28) fail('VALIDATION', 'Le jour d’ancrage va de 1 à 28.', { field: 'anchorDay' });
  if (!isCalendarDate(date)) fail('VALIDATION', 'Date attendue au format AAAA-MM-JJ.', { field: 'date' });
  if (amountCents !== 0 && !entierPositif(amountCents)) fail('VALIDATION', 'Montant invalide.', { field: 'amount' });
  const freq = oneOf('frequency', frequency, FREQUENCES_CYCLE, 'monthly');
  const current = periodContaining(date, anchorDay, freq);
  return {
    today: today(),
    anchorDay,
    frequency: freq,
    date,
    current,
    periods: [-2, -1, 0, 1, 2, 3].map((shift) => ({ ...periodByIndex(current.index + shift, anchorDay, freq), shift })),
    cadences: CADENCES.map((id) => ({ id, label: CADENCE_LABEL[id], perYear: PER_YEAR[id], monthlyAverageCents: monthlyAverageCents(amountCents, id), yearlyCents: amountCents * PER_YEAR[id] })),
  };
}

/** Une application tient-elle des clôtures ? Chacune le règle pour elle. */
const GESTION_ACTIVE_PARAMETER = 'cycle.gestionCycleActive';
const CADENCE_DEFAUT_PARAMETER = 'cycle.cadenceCycleDefaut';
const CADENCES_AUTORISEES_PARAMETER = 'cycle.cadencesAutorisees';

export default {
  id: 'cycle',
  alias: ['cycles'],
  label: 'Cycle et temps',
  level: 2,
  role: 'technique',
  dependsOn: [],
  parameters: [
    {
      key: GESTION_ACTIVE_PARAMETER, group: 'Cycle et temps', type: 'boolean', scope: 'global', default: true, modulableParApplication: true,
      label: 'Clôture des cycles',
      description: 'Oui : un cycle terminé attend sa clôture, puis ses chiffres sont figés. Non : les mouvements se rangent toujours par cycle, mais aucun cycle n’est à clôturer ni ne se clôture. Le jour où commence un cycle reste un choix de chaque personne ou foyer.',
    },
    {
      key: CADENCE_DEFAUT_PARAMETER, group: 'Cycle et temps', type: 'text', scope: 'global', default: 'monthly', modulableParApplication: true,
      choices: [...FREQUENCES_CYCLE],
      choiceLabels: { monthly: 'Mensuelle', weekly: 'Hebdomadaire', biweekly: 'Bimensuelle (14 jours)', quarterly: 'Trimestrielle' },
      label: 'Cadence de cycle par défaut',
      description: 'La durée d’un cycle proposée lors de la configuration initiale. Une fois la première période close, la cadence d’un cycle est figée.',
    },
    {
      key: CADENCES_AUTORISEES_PARAMETER, group: 'Cycle et temps', type: 'text', scope: 'global', default: 'monthly', modulableParApplication: true,
      choices: [...FREQUENCES_AUTORISEES_CHOIX],
      choiceLabels: {
        monthly: 'Mensuelle uniquement',
        'monthly,quarterly': 'Mensuelle et trimestrielle',
        'weekly,biweekly,monthly,quarterly': 'Toutes (semaine, 14 jours, mois, trimestre)',
      },
      label: 'Cadences de cycle autorisées',
      description: 'Ensemble des fréquences de cycle qu’une application est autorisée à configurer.',
    },
  ],
  setup(socle) {
    /** Vrai si l'application qui appelle tient des clôtures ; sans application, le réglage commun. */
    const clotureActive = (etat) => socle.configService(etat)[GESTION_ACTIVE_PARAMETER] !== false;
    const cadenceDefaut = (etat) => socle.configService(etat)[CADENCE_DEFAUT_PARAMETER] ?? 'monthly';
    const cadencesAutorisees = (etat) => String(socle.configService(etat)[CADENCES_AUTORISEES_PARAMETER] ?? 'monthly').split(',').map((s) => s.trim()).filter(Boolean);
    return {
      probe: cycleProbe,
      clotureActive,
      cadenceDefaut,
      cadencesAutorisees,
      exigerCloture(etat) {
        if (!clotureActive(etat)) fail('FORBIDDEN_BY_RULE', 'La clôture des cycles est désactivée pour cette application.', { parameter: GESTION_ACTIVE_PARAMETER });
      },
      exigerCadenceAutorisee(etat, frequency) {
        const f = frequency ?? cadenceDefaut(etat);
        const autorisees = cadencesAutorisees(etat);
        if (!autorisees.includes(f)) {
          fail('FORBIDDEN_BY_RULE', `La cadence de cycle « ${f} » n’est pas autorisée pour cette application (autorisées : ${autorisees.join(', ')}).`, { field: 'frequency', parameter: CADENCES_AUTORISEES_PARAMETER, allowed: autorisees });
        }
        return f;
      },
    };
  },
  routes: () => [
    // Interface de test du middleware : lecture pure, aucun objet, aucun user requis.
    ['GET', '/api/cycle', async ({ query }) => cycleProbe({
      anchorDay: nombreDAdresse(query.get('anchorDay'), 1),
      date: query.get('date') || today(),
      amountCents: Math.round(nombreDAdresse(query.get('amount'), 0) * 100),
      frequency: query.get('frequency') || 'monthly',
    })],
  ],
};
