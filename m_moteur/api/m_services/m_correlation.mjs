// Corrélation bout-en-bout (`x-request-id` / `traceparent`) entre la couche HTTP, les logs structurés et PostgreSQL.
// Utilise `AsyncLocalStorage` (natif Node.js) : aucun paramètre supplémentaire à propager dans les signatures métier.
import { AsyncLocalStorage } from 'node:async_hooks';

const correlationStore = new AsyncLocalStorage();

/** Exécute `fn` dans un contexte de corrélation requête HTTP → journaux → PostgreSQL. */
export function withCorrelation(context, fn) {
  return correlationStore.run(context, fn);
}

/** Retourne `{ reqId, traceId }` pour la requête en cours, ou `null` hors requête HTTP. */
export function currentCorrelation() {
  return correlationStore.getStore() ?? null;
}

/**
 * Construit un identifiant `application_name` sûr pour PostgreSQL (`NAMEDATALEN` = 63 octets max)
 * afin de corréler directement `pg_stat_activity` et les logs SQL lents avec `x-request-id`.
 */
export function pgApplicationName() {
  const ctx = correlationStore.getStore();
  if (!ctx?.reqId) return null;
  const safe = String(ctx.reqId).replace(/[^A-Za-z0-9._:-]/g, '').slice(0, 58);
  return safe ? `rjs:${safe}` : null;
}
