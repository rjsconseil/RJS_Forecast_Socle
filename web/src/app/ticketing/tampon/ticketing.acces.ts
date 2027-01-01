import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import type {
  TicketingDetailData,
  TicketingKbSummary,
  TicketingOpsEventInput,
  TicketingOpsReceipt,
  TicketingRow,
  TicketingSlaData,
  TicketingStatus,
  TicketingSyncResult,
  TicketingType,
  TicketingUnifiedData,
} from './ticketing.types';

/**
 * Passerelle CHUB exclusive de Ticketing Forecast (`CHUB.TCK.*`).
 * Aucune route HTTP directe, aucun appel vers `CHUB.PRG.*`.
 */
@Injectable({ providedIn: 'root' })
export class TicketingAcces {
  private readonly chub = inject(ChubClient);

  listerTickets(filtres: { status?: string; severity?: string; ticketType?: string } = {}): Promise<{ items: TicketingRow[] }> {
    const params: Record<string, string> = {};
    if (filtres.status) params['status'] = filtres.status;
    if (filtres.severity) params['severity'] = filtres.severity;
    if (filtres.ticketType) params['ticketType'] = filtres.ticketType;
    return this.chub.lireDonnees('CHUB.TCK.TICKETS.LISTER', params);
  }

  detailTicket(id: string): Promise<TicketingDetailData> {
    return this.chub.lireDonnees('CHUB.TCK.TICKETS.DETAIL.LIRE', { id });
  }

  creerTicket(input: {
    ticketType: TicketingType;
    severity: TicketingRow['severity'];
    component: string;
    title: string;
    description?: string;
    runbookCode?: string;
    assignee?: string | null;
    watchers?: string[];
    tags?: string[];
    startDate?: string | null;
    dueDate?: string | null;
    plannedHours?: number | null;
  }): Promise<{ ticketId: string; ticket: TicketingRow }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.CREER', { ...input });
  }

  modifierTicket(
    id: string,
    expectedRevision: number,
    patch: {
      title?: string;
      description?: string;
      severity?: TicketingRow['severity'];
      component?: string;
      runbookCode?: string;
      assignee?: string | null;
      watchers?: string[];
      tags?: string[];
    },
  ): Promise<{ ticket: TicketingRow }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  transitionnerTicket(
    id: string,
    expectedRevision: number,
    status: TicketingStatus,
    details: { rootCause?: string; resolution?: string; comment?: string } = {},
  ): Promise<{ ticket: TicketingRow }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.TRANSITIONNER', { id, status, ...details }, { expectedRevision });
  }

  commenterTicket(id: string, message: string, eventType: 'commentaire' | 'diagnostic' = 'commentaire'): Promise<{ eventId: string }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.COMMENTER', { id, message, eventType });
  }

  capitaliserTicketEnKb(id: string): Promise<{ kbArticleId: string; article: TicketingKbSummary; ticket: TicketingRow }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.CAPITALISER_KB', { id });
  }

  lierIncident(
    id: string,
    expectedRevision: number,
    input: { incidentId: string; incidentCode?: string; runbookCode?: string },
  ): Promise<{ ticket: TicketingRow }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.LIER_INCIDENT', { id, ...input }, { expectedRevision });
  }

  planifierTache(
    id: string,
    expectedRevision: number,
    input: { startDate?: string | null; dueDate?: string | null; plannedHours?: number | null; projectId?: string | null },
  ): Promise<{ ticket: TicketingRow; task: import('./ticketing.types').TicketingLinkedTask }> {
    return this.chub.executerDonnees('CHUB.TCK.TICKETS.PLANIFIER_TACHE', { id, ...input }, { expectedRevision });
  }

  statistiquesSla(): Promise<TicketingSlaData> {
    return this.chub.lireDonnees('CHUB.TCK.SLA.LIRE');
  }

  listerUnifies(query: { sourceTable?: string; onlyUnsynced?: string } = {}): Promise<TicketingUnifiedData> {
    const params: Record<string, string> = {};
    if (query.sourceTable) params['sourceTable'] = query.sourceTable;
    if (query.onlyUnsynced) params['onlyUnsynced'] = query.onlyUnsynced;
    return this.chub.lireDonnees('CHUB.TCK.UNIFIES.LIRE', params);
  }

  synchroniserIncidents(): Promise<TicketingSyncResult> {
    return this.chub.executerDonnees('CHUB.TCK.SYNCHRONISER_INCIDENTS', {});
  }

  suggererKb(q: string, limite = 4): Promise<{ query: string; items: TicketingKbSummary[] }> {
    return this.chub.lireDonnees('CHUB.TCK.KB.SUGGERER', { q, limite: String(limite) });
  }

  emettreEvenementOps(input: TicketingOpsEventInput): Promise<TicketingOpsReceipt> {
    return this.chub.executerDonnees('CHUB.TCK.EVENEMENTS.EMETTRE', {
      schema: 'rjsf-ops-event/v1',
      ...input,
    });
  }
}
