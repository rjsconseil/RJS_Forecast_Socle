// MOTEUR DE FINANCEMENT F7 — Contrôle des enveloppes et de ce qui vit autour d'elles : ce que les règles garantissent est-il vrai dans les données ?
import { f_totalOf } from './f_rules.mjs';

export function f_createProbe({ registry: { text, codes }, objects, rules, organs }) {
  function* anomaliesOf(view, envelope) {
    const { decisions } = organs;
    const { id, status, abandonedAt = null } = envelope;
    if ((status === codes.envelopeStatus.abandoned) !== Boolean(abandonedAt)) yield { id, message: text('check.status', { status, date: abandonedAt ?? 'null' }) };

    const pending = decisions.overrunsOf(view, id).filter(decisions.isOverrunPending);
    if (pending.length > 1 && !rules.rulesOf(envelope).allowMultiplePendingOverruns) yield { id, message: text('check.overruns', { count: pending.length }) };

    const sources = Object.values(envelope.sources ?? {});
    if (rules.isMultiSource(envelope) !== sources.length > 0 || (sources.length > 0 && f_totalOf(sources) !== envelope.amountCents)) {
      yield { id, message: text('check.sources', { source: envelope.fundingSource, count: sources.length }) };
    }

    const requesters = new Set();
    for (const request of decisions.requestsOf(view, id).filter(decisions.isOpenRequest)) {
      const requester = `${request.requesterType}:${request.requesterId}`;
      if (requesters.has(requester)) yield { id: request.id, message: text('check.requests', { requester, envelope: id }) };
      requesters.add(requester);
      const overrun = request.overrunId ? objects.get(view, 'envelopeOverrun', request.overrunId) : null;
      const linked = !request.overrunId || (overrun?.envelopeId === id && (overrun.requestId ?? request.id) === request.id);
      if (!linked) yield { id: request.id, message: text('check.link', { overrun: request.overrunId }) };
    }
  }

  return function probe(view) {
    const envelopes = objects.list(view, 'envelope');
    return { label: text('check.envelopes'), seen: envelopes.length, anomalies: envelopes.flatMap((envelope) => [...anomaliesOf(view, envelope)]) };
  };
}
