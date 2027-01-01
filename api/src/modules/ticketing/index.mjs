// Application N3 « Ticketing Forecast » (Moteur #2 : Jambe 2 · schéma "Ticketing").
//
// Petite sœur de la fratrie Forecast (Arbre généalogique de la suite Forecast) :
//   - Orchestrateur N3 mince branché sur sa Ligne de Service N2 `ops-tickets` et le transverse `ops-savoir` ;
//   - Son modèle de données à elle, dans son schéma : `TCK_tickets` et `TCK_events`, déclarées et écrites par son N2 `ops-tickets` ;
//   - Zéro calcul métier en JavaScript (SLA, MTTA, MTTR et unification incidents portés par PostgreSQL 17) ;
//   - Espace de nommage CHUB dédié `CHUB.TCK.*` sur `/api/ticketing/*`.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';

const PAGES = ['/api/ticketing'];
const LOTS_APRES = { lotsApres: ['epTckSla', 'tasks', 'projects'] };

export default {
  id: 'ticketing',
  label: 'Ticketing Forecast',
  level: 3,
  dependsOn: ['core', 'ops-tickets', 'ops-savoir'],
  servicesAppeles: ['ops-tickets', 'ops-savoir'],
  signature: 'sig:app:ticketing',
  profilServices: {},
  consommationsLectures: [
    { nom: 'epTckSla', pages: PAGES },
    { nom: 'tasks', pages: PAGES },
    { nom: 'projects', pages: PAGES },
  ],

  setup(socle) {
    const tickets = () => socle.modules['ops-tickets'];
    const savoir = () => socle.modules['ops-savoir'];

    const exige = (ctx) => {
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis.');
      return ctx;
    };

    return {
      listerTickets(ctx, query = {}) {
        exige(ctx);
        return tickets().listerTickets(ctx, query);
      },

      detailTicket(ctx, id) {
        exige(ctx);
        return tickets().detailTicket(ctx, id);
      },

      creerTicket(ctx, input = {}) {
        exige(ctx);
        return tickets().creerTicket(ctx, input);
      },

      modifierTicket(ctx, id, input = {}) {
        exige(ctx);
        return tickets().modifierTicket(ctx, id, input);
      },

      transitionnerTicket(ctx, id, input = {}) {
        exige(ctx);
        return tickets().transitionnerTicket(ctx, id, input);
      },

      commenterTicket(ctx, id, input = {}) {
        exige(ctx);
        return tickets().commenterTicket(ctx, id, input);
      },

      capitaliserTicketEnKb(ctx, id, input = {}) {
        exige(ctx);
        return tickets().capitaliserTicketEnKb(ctx, id, input);
      },

      lierIncident(ctx, id, input = {}) {
        exige(ctx);
        return tickets().lierIncident(ctx, id, input);
      },

      planifierTache(ctx, id, input = {}) {
        exige(ctx);
        return tickets().planifierTacheTicket(ctx, id, input);
      },

      statistiquesSla(ctx) {
        exige(ctx);
        return tickets().statistiquesSla(ctx);
      },

      listerTicketsUnifies(ctx, query = {}) {
        exige(ctx);
        return tickets().listerTicketsUnifies(ctx, query);
      },

      synchroniserAvecIncidents(ctx, input = {}) {
        exige(ctx);
        return tickets().synchroniserAvecIncidents(ctx, input);
      },

      emettreEvenementOps(ctx, input = {}) {
        exige(ctx);
        return tickets().emettreEvenementOps(ctx, input);
      },

      suggererKb(ctx, query = {}) {
        exige(ctx);
        return savoir().suggererKb(ctx, query);
      },
    };
  },

  routes(socle) {
    const t = () => socle.modules.ticketing;
    return [
      ['GET', '/api/ticketing/sla', ({ ctx }) => t().statistiquesSla(ctx)],
      ['GET', '/api/ticketing/unifies', ({ ctx, query }) => t().listerTicketsUnifies(ctx, Object.fromEntries(query))],
      ['POST', '/api/ticketing/synchroniser-incidents', ({ ctx, body }) => t().synchroniserAvecIncidents(ctx, body), LOTS_APRES],
      ['GET', '/api/ticketing/suggestions-kb', ({ ctx, query }) => t().suggererKb(ctx, Object.fromEntries(query))],
      ['POST', '/api/ticketing/events', ({ ctx, body }) => t().emettreEvenementOps(ctx, body), LOTS_APRES],
      ['GET', '/api/ticketing/tickets', ({ ctx, query }) => t().listerTickets(ctx, Object.fromEntries(query))],
      ['POST', '/api/ticketing/tickets', ({ ctx, body }) => t().creerTicket(ctx, body), LOTS_APRES],
      ['GET', '/api/ticketing/tickets/:id', ({ ctx, params }) => t().detailTicket(ctx, params.id)],
      ['PUT', '/api/ticketing/tickets/:id', ({ ctx, params, body }) => t().modifierTicket(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/ticketing/tickets/:id/statut', ({ ctx, params, body }) => t().transitionnerTicket(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/ticketing/tickets/:id/commentaires', ({ ctx, params, body }) => t().commenterTicket(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/ticketing/tickets/:id/capitaliser-kb', ({ ctx, params, body }) => t().capitaliserTicketEnKb(ctx, params.id, body), LOTS_APRES],
      ['POST', '/api/ticketing/tickets/:id/lier-incident', ({ ctx, params, body }) => t().lierIncident(ctx, params.id, body)],
      ['POST', '/api/ticketing/tickets/:id/tache', ({ ctx, params, body }) => t().planifierTache(ctx, params.id, body), LOTS_APRES],
    ];
  },
};
