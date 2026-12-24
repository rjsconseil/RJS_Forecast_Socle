// Middleware technique « Cycle et temps » : périodes du cycle, politique de clôture et cadences.
// Il ne porte aucun objet : ce sont les règles du temps que les middlewares métier partagent (Budget pour
// ses périodes et récurrences, Patrimoine pour ses apports). Le sortir de Budget rend ces deux middlewares
// indépendants l'un de l'autre. Une application y accède par la façade du middleware métier qu'elle utilise.
import { fail } from '../../moteur/m_erreurs.mjs';
import { entierPositif, isCalendarDate, nombreDAdresse } from '../../moteur/m_validation.mjs';
import { today, periodContaining, periodByIndex } from './periods.mjs';
import { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents } from './cadences.mjs';

/** Lecture d'essai : la période qui contient une date pour un jour d'ancrage, ses voisines et les cadences. */
export function cycleProbe({ anchorDay = 1, date = today(), amountCents = 0 } = {}) {
  if (!entierPositif(anchorDay) || anchorDay > 28) fail('VALIDATION', 'Le jour d’ancrage va de 1 à 28.', { field: 'anchorDay' });
  if (!isCalendarDate(date)) fail('VALIDATION', 'Date attendue au format AAAA-MM-JJ.', { field: 'date' });
  if (amountCents !== 0 && !entierPositif(amountCents)) fail('VALIDATION', 'Montant invalide.', { field: 'amount' });
  const current = periodContaining(date, anchorDay);
  return {
    today: today(),
    anchorDay,
    date,
    current,
    periods: [-2, -1, 0, 1, 2, 3].map((shift) => ({ ...periodByIndex(current.index + shift, anchorDay), shift })),
    cadences: CADENCES.map((id) => ({ id, label: CADENCE_LABEL[id], perYear: PER_YEAR[id], monthlyAverageCents: monthlyAverageCents(amountCents, id), yearlyCents: amountCents * PER_YEAR[id] })),
  };
}

/** Une application tient-elle des clôtures ? Chacune le règle pour elle. */
const GESTION_ACTIVE_PARAMETER = 'cycle.gestionCycleActive';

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
  ],
  setup(socle) {
    /** Vrai si l'application qui appelle tient des clôtures ; sans application, le réglage commun. */
    const clotureActive = (etat) => socle.configService(etat)[GESTION_ACTIVE_PARAMETER] !== false;
    return {
      probe: cycleProbe,
      clotureActive,
      exigerCloture(etat) {
        if (!clotureActive(etat)) fail('FORBIDDEN_BY_RULE', 'La clôture des cycles est désactivée pour cette application.', { parameter: GESTION_ACTIVE_PARAMETER });
      },
    };
  },
  routes: () => [
    // Interface de test du middleware : lecture pure, aucun objet, aucun user requis.
    ['GET', '/api/cycle', async ({ query }) => cycleProbe({
      anchorDay: nombreDAdresse(query.get('anchorDay'), 1),
      date: query.get('date') || today(),
      amountCents: Math.round(nombreDAdresse(query.get('amount'), 0) * 100),
    })],
  ],
};
