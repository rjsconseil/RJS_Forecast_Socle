// Application N3 « Connaissance Forecast » (Moteur #2 : Jambe 2 · schéma "Knowledge").
//
// Petite sœur de la fratrie Forecast (Arbre généalogique de la suite Forecast) :
//   - Orchestrateur N3 mince branché sur le middleware N2 transverse `ops-savoir` (et `ops-tickets` pour la référence ticket source) ;
//   - Son modèle de données à elle, dans son schéma : `KB_spaces`, `KB_articles` et `KB_revisions` (déclarées par son N2 `ops-savoir`,
//     avec lecture à la demande `onDemand: true` sur les articles et révisions) ;
//   - Espace de nommage CHUB dédié `CHUB.CON.*` sur `/api/connaissance/*`.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';

export default {
  id: 'connaissance',
  label: 'Connaissance Forecast',
  level: 3,
  dependsOn: ['ops-savoir', 'ops-tickets'],
  servicesAppeles: ['ops-savoir', 'ops-tickets'],
  signature: 'sig:app:connaissance',
  profilServices: {},

  setup(socle) {
    const savoir = () => socle.modules['ops-savoir'];
    const tickets = () => socle.modules['ops-tickets'];

    const exige = (ctx) => {
      if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis.');
      return ctx;
    };

    return {
      listerEspaces(ctx, query = {}) {
        exige(ctx);
        return savoir().listerEspaces(ctx, query);
      },

      detailEspace(ctx, id) {
        exige(ctx);
        return savoir().detailEspace(ctx, id);
      },

      creerEspace(ctx, input = {}) {
        exige(ctx);
        return savoir().creerEspace(ctx, input);
      },

      modifierEspace(ctx, id, input = {}) {
        exige(ctx);
        return savoir().modifierEspace(ctx, id, input);
      },

      listerArticles(ctx, query = {}) {
        exige(ctx);
        return savoir().listerKb(ctx, query);
      },

      async detailArticle(ctx, id) {
        exige(ctx);
        const det = await savoir().detailKb(ctx, id);
        const sourceTicket = det.article.sourceTicketId
          ? tickets().lireTicketSiPresent(ctx, det.article.sourceTicketId)
          : null;
        return { ...det, sourceTicket };
      },

      creerArticle(ctx, input = {}) {
        exige(ctx);
        return savoir().creerKb(ctx, input);
      },

      modifierArticle(ctx, id, input = {}) {
        exige(ctx);
        return savoir().modifierKb(ctx, id, input);
      },

      listerRevisions(ctx, articleId) {
        exige(ctx);
        return savoir().listerRevisionsKb(ctx, articleId);
      },

      comparerRevisions(ctx, articleId, query = {}) {
        exige(ctx);
        return savoir().comparerRevisionsKb(ctx, articleId, query);
      },

      restaurerRevision(ctx, articleId, input = {}) {
        exige(ctx);
        return savoir().restaurerRevisionKb(ctx, articleId, input);
      },

      rechercherArticles(ctx, query = {}) {
        exige(ctx);
        return savoir().rechercherKbSql(ctx, query);
      },

      exporterArticles(ctx, query = {}) {
        exige(ctx);
        return savoir().exporterKb(ctx, query);
      },
    };
  },

  routes(socle) {
    const app = () => socle.modules.connaissance;
    return [
      // Espaces wiki (petits sites)
      ['GET', '/api/connaissance/espaces', ({ ctx, query }) => app().listerEspaces(ctx, Object.fromEntries(query))],
      ['POST', '/api/connaissance/espaces', ({ ctx, body }) => app().creerEspace(ctx, body)],
      ['GET', '/api/connaissance/espaces/:id', ({ ctx, params }) => app().detailEspace(ctx, params.id)],
      ['PUT', '/api/connaissance/espaces/:id', ({ ctx, params, body }) => app().modifierEspace(ctx, params.id, body)],
      // Articles, révisions, diff, restauration, recherche plein texte SQL et export
      ['GET', '/api/connaissance/recherche', ({ ctx, query }) => app().rechercherArticles(ctx, Object.fromEntries(query))],
      ['GET', '/api/connaissance/export', ({ ctx, query }) => app().exporterArticles(ctx, Object.fromEntries(query))],
      ['GET', '/api/connaissance/articles', ({ ctx, query }) => app().listerArticles(ctx, Object.fromEntries(query))],
      ['POST', '/api/connaissance/articles', ({ ctx, body }) => app().creerArticle(ctx, body)],
      ['GET', '/api/connaissance/articles/:id', ({ ctx, params }) => app().detailArticle(ctx, params.id)],
      ['PUT', '/api/connaissance/articles/:id', ({ ctx, params, body }) => app().modifierArticle(ctx, params.id, body)],
      ['GET', '/api/connaissance/articles/:id/revisions', ({ ctx, params }) => app().listerRevisions(ctx, params.id)],
      ['GET', '/api/connaissance/articles/:id/diff', ({ ctx, params, query }) => app().comparerRevisions(ctx, params.id, Object.fromEntries(query))],
      ['POST', '/api/connaissance/articles/:id/restaurer', ({ ctx, params, body }) => app().restaurerRevision(ctx, params.id, body)],
    ];
  },
};
