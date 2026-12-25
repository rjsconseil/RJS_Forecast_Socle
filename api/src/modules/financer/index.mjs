// Financement (application de niveau 3) : la vitrine du moteur de Financement `F_`.
//
// Elle ne tient ni table ni règle : elle appelle le module Financement (niveau 2), qui relaie au moteur, comme le font BPM et
// Budget Famille. Ses appels sont signés (`sig:app:financer`) et le module de niveau 2 suit les comportements qu'elle a réglés
// (page /admin/Financement). Elle présente ce que le moteur sait faire : ses deux parties, ses organes, ses pistons et ses leviers,
// puis les enveloppes du compte telles que le moteur les lit. Elle n'écrit rien : les enveloppes s'ouvrent dans les applications
// qui financent quelque chose (un projet de la vie, un projet du foyer).
const PAGES = ['/api/financer'];

/** Une enveloppe vue par la vitrine : ce qu'elle finance, son état et ses chiffres principaux, tels que le moteur les rend. */
const vueDEnveloppe = ({ envelope, figures, target }) => ({
  id: envelope.id, revision: envelope.revision, targetType: envelope.targetType, cible: target?.title ?? target?.label ?? null,
  status: envelope.status, statusLabel: figures.statusLabel, fundingSource: envelope.fundingSource, shared: Boolean(envelope.shared),
  amountCents: envelope.amountCents, ceilingCents: figures.ceilingCents, engagedCents: figures.engagedCents, paidCents: figures.paidCents,
  availableCents: figures.availableCents, state: figures.state,
});

export default {
  id: 'financer',
  label: 'Financement',
  level: 3,
  dependsOn: ['users', 'financement'],
  signature: 'sig:app:financer',
  servicesAppeles: ['financement'],
  // Les comportements du module Financement pour cette application : ceux du module, sans exception.
  profilServices: {},
  reads: ['user'],
  consommationsLectures: ['fnEnveloppes', 'fnVentilations', 'fnSources', 'fnAbandon'].map((nom) => ({ nom, pages: PAGES })),
  parameters: [{
    key: 'financer.montrerPistons', group: 'Financement (application)', type: 'boolean', scope: 'global', default: true,
    label: 'Montrer les pistons du moteur',
    description: 'Oui : la vitrine montre, pour chaque organe, ses étages, ses prises, ses gardes et ses leviers. Non : seulement les organes.',
  }],
  setup(socle) {
    const financement = () => socle.modules.financement;
    return {
      /** Le moteur branché : ses parties, ses organes et, si le réglage le permet, leurs pistons. */
      moteur(ctx) {
        const description = financement().decrireMoteur();
        const montrer = socle.parameters.value(socle.stateOf(ctx), 'financer.montrerPistons');
        return montrer ? description : { ...description, organs: description.organs.map(({ pistons: _pistons, ...organe }) => organe) };
      },
      /** Les enveloppes personnelles du compte, avec les chiffres que la base calcule. */
      async enveloppes(ctx) {
        return { enveloppes: (await financement().listEnvelopes(ctx)).map(vueDEnveloppe) };
      },
      /** Une enveloppe en entier : ses chiffres, ses sous-éléments, ses dépassements, ses demandes et ses retours. */
      enveloppe: (ctx, id) => financement().readEnvelope(ctx, id),
    };
  },
  routes: (socle) => [
    ['GET', '/api/financer/moteur', ({ ctx }) => socle.modules.financer.moteur(ctx)],
    ['GET', '/api/financer/enveloppes', ({ ctx }) => socle.modules.financer.enveloppes(ctx)],
    ['GET', '/api/financer/enveloppes/:id', ({ ctx, params }) => socle.modules.financer.enveloppe(ctx, params.id)],
  ],
};
