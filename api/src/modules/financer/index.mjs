// Financement (application de niveau 3) : la vitrine du moteur de Financement `F_`.
//
// Elle ne tient ni table ni règle : elle appelle le module Financement (niveau 2), qui relaie au moteur, comme le font BPM et
// Budget Famille. Ses appels sont signés (`sig:app:financer`) et le module de niveau 2 suit les comportements qu'elle a réglés
// (page /admin/Financement). Elle présente ce que le moteur sait faire : ses deux parties, ses organes, ses pistons et ses leviers,
// puis les enveloppes du compte telles que le moteur les lit. Elle n'écrit rien : les enveloppes s'ouvrent dans les applications
// qui financent quelque chose (un projet de la vie, un projet du foyer).
import { FICHES } from '../../../../m_moteur/shared/m_registrations.mjs';

const PAGES = ['/api/financer'];

/** Une enveloppe vue par la vitrine : ce qu'elle finance, son état et ses chiffres principaux, tels que le moteur les rend. */
const vueDEnveloppe = ({ envelope, figures, target }) => ({
  id: envelope.id, revision: envelope.revision, targetType: envelope.targetType, cible: target?.title ?? target?.label ?? null,
  status: envelope.status, statusLabel: figures.statusLabel, fundingSource: envelope.fundingSource, shared: Boolean(envelope.shared),
  projectKind: figures.projectKind ?? 'consumption',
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
      /** Les cibles branchées (`F_EXT_C_targets`) et les leviers du module Financement résolus par application N3. */
      regles(ctx) {
        const state = socle.stateOf(ctx);
        const modFin = socle.registry.modules.get('financement');
        const defs = (modFin?.parameters ?? []).filter((p) => p.modulableParApplication);
        const applications = FICHES.map((f) => ({ id: f.id, libelle: f.libelle }));
        const parametres = defs.map((def) => {
          const eff = socle.parameters.effective(state, def.key);
          const parApplication = applications.map((app) => {
            const surcharge = state.appModuleParams?.[`${app.id}::financement::${def.key}`];
            const valeur = surcharge ? surcharge.value : eff.value;
            return { appId: app.id, libelle: app.libelle, valeur, surcharge: Boolean(surcharge) };
          });
          return {
            key: def.key,
            label: def.label,
            description: def.description,
            type: def.type,
            valeurDefaut: eff.value,
            choiceLabels: def.choiceLabels ?? null,
            parApplication,
          };
        });
        return { cibles: financement().listTargets(), parametres };
      },
      /** Les enveloppes personnelles du compte, filtrables par état, type de cible ou source, avec les chiffres de la base. */
      async enveloppes(ctx, query = {}) {
        const toutes = (await financement().listEnvelopes(ctx)).map(vueDEnveloppe);
        const statut = query.status ? String(query.status).trim() : null;
        const type = query.targetType ? String(query.targetType).trim() : null;
        const source = query.fundingSource ? String(query.fundingSource).trim() : null;
        const enveloppes = toutes.filter((e) => (
          (!statut || e.status === statut)
          && (!type || e.targetType === type)
          && (!source || e.fundingSource === source)
        ));
        return { enveloppes };
      },
      /** Une enveloppe en entier : ses chiffres, ses sous-éléments, ses sources, ses dépassements, ses demandes et ses retours. */
      enveloppe: (ctx, id) => financement().readEnvelope(ctx, id),
      /** Simulation sans écriture de l'abandon d'une enveloppe (reprise sur budget/patrimoine, sort des dépassements). */
      async apercuAbandon(ctx, id) {
        const detail = await financement().readEnvelope(ctx, id);
        return {
          envelopeId: detail.envelope.id,
          status: detail.envelope.status,
          statusLabel: detail.figures.statusLabel,
          target: detail.target,
          abandonPreview: detail.abandonPreview,
        };
      },
      /** Arbitrage opérationnel d'un dépassement en attente (`approve` / `refuse` / `cancel`) relayé au moteur `F_`. */
      arbitrerDepassement: (ctx, id, body) => financement().decideOverrun(ctx, id, body),
      /** Facturation des dépassements accordés dans leur enveloppe (idempotent, relayé au moteur `F_`). */
      facturerDepassements: (ctx, body) => financement().billOverruns(ctx, body ?? {}),
      /** Arbitrage d'une demande d'allocation sur enveloppe (`approve` / `refuse` / `cancel`) relayé au moteur `F_`. */
      arbitrerDemande: (ctx, id, body) => financement().decideRequest(ctx, id, body),
      /** Déclenchement d'un retour financé programmé sur une enveloppe, relayé au moteur `F_`. */
      declencherRetour: (ctx, id, body) => financement().triggerReturn(ctx, id, body ?? {}),
      /** Libération d'une enveloppe active (réversible via reprise), relayée au moteur `F_`. */
      libererEnveloppe: (ctx, id, body) => financement().releaseEnvelope(ctx, id, body ?? {}),
      /** Reprise d'une enveloppe libérée ou abandonnée, relayée au moteur `F_`. */
      reprendreEnveloppe: (ctx, id, body) => financement().resumeEnvelope(ctx, id, body ?? {}),
      /** Clôture définitive d'une enveloppe, relayée au moteur `F_`. */
      cloturerEnveloppe: (ctx, id, body) => financement().closeEnvelope(ctx, id, body ?? {}),
    };
  },
  routes: (socle) => {
    const LOTS_FINANCER = { lotsApres: ['fnEnveloppes', 'fnVentilations', 'fnSources', 'fnAbandon'] };
    return [
      ['GET', '/api/financer/moteur', ({ ctx }) => socle.modules.financer.moteur(ctx)],
      ['GET', '/api/financer/regles', ({ ctx }) => socle.modules.financer.regles(ctx)],
      ['GET', '/api/financer/enveloppes', ({ ctx, query }) => socle.modules.financer.enveloppes(ctx, Object.fromEntries(query))],
      ['GET', '/api/financer/enveloppes/:id', ({ ctx, params }) => socle.modules.financer.enveloppe(ctx, params.id)],
      ['POST', '/api/financer/enveloppes/:id/apercu-abandon', ({ ctx, params }) => socle.modules.financer.apercuAbandon(ctx, params.id), LOTS_FINANCER],
      ['POST', '/api/financer/enveloppes/:id/liberer', ({ ctx, params, body }) => socle.modules.financer.libererEnveloppe(ctx, params.id, body), LOTS_FINANCER],
      ['POST', '/api/financer/enveloppes/:id/reprendre', ({ ctx, params, body }) => socle.modules.financer.reprendreEnveloppe(ctx, params.id, body), LOTS_FINANCER],
      ['POST', '/api/financer/enveloppes/:id/cloturer', ({ ctx, params, body }) => socle.modules.financer.cloturerEnveloppe(ctx, params.id, body), LOTS_FINANCER],
      ['POST', '/api/financer/depassements/:id/arbitrer', ({ ctx, params, body }) => socle.modules.financer.arbitrerDepassement(ctx, params.id, body), LOTS_FINANCER],
      ['POST', '/api/financer/depassements/facturer', ({ ctx, body }) => socle.modules.financer.facturerDepassements(ctx, body), LOTS_FINANCER],
      ['POST', '/api/financer/demandes/:id/arbitrer', ({ ctx, params, body }) => socle.modules.financer.arbitrerDemande(ctx, params.id, body), LOTS_FINANCER],
      ['POST', '/api/financer/retours/:id/declencher', ({ ctx, params, body }) => socle.modules.financer.declencherRetour(ctx, params.id, body), LOTS_FINANCER],
    ];
  },
};
