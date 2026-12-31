// Routes HTTP additives du middleware transverse Financement (`/api/financement/*`).
export function financementRoutes(socle) {
  const s = socle.modules.financement;
  const LOTS_FN = { lotsApres: ['fnEnveloppes', 'fnVentilations', 'fnSources', 'fnAbandon', 'fnReglements'] };
  return [
    ['GET', '/api/financement/targets', () => s.listTargets()],
    ['GET', '/api/financement/envelopes', ({ ctx, query }) => s.listEnvelopes(ctx, Object.fromEntries(query))],
    ['POST', '/api/financement/envelopes', ({ ctx, body }) => s.createEnvelope(ctx, body), LOTS_FN],
    ['GET', '/api/financement/envelopes/:id', ({ ctx, params }) => s.readEnvelope(ctx, params.id)],
    ['PUT', '/api/financement/envelopes/:id', ({ ctx, params, body }) => s.updateEnvelope(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/envelopes/:id/abandon', ({ ctx, params, body }) => s.abandonEnvelope(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/envelopes/:id/release', ({ ctx, params, body }) => s.releaseEnvelope(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/envelopes/:id/resume', ({ ctx, params, body }) => s.resumeEnvelope(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/envelopes/:id/close', ({ ctx, params, body }) => s.closeEnvelope(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/envelopes/:id/requests', ({ ctx, params, body }) => s.createRequest(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/requests/:id/decide', ({ ctx, params, body }) => s.decideRequest(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/envelopes/:id/overruns', ({ ctx, params, body }) => s.createOverrun(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/overruns/:id/decide', ({ ctx, params, body }) => s.decideOverrun(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/overruns/bill', ({ ctx, body }) => s.billOverruns(ctx, body), LOTS_FN],
    ['PUT', '/api/financement/envelopes/:id/returns', ({ ctx, params, body }) => s.setReturn(ctx, params.id, body), LOTS_FN],
    ['POST', '/api/financement/returns/:id/trigger', ({ ctx, params, body }) => s.triggerReturn(ctx, params.id, body), LOTS_FN],
  ];
}
