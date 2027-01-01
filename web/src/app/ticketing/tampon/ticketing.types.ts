/** Types propres à Ticketing Forecast (calqués sur `ops-tickets` et `FUNC_EP_TCK_*`). */

export type TicketingType = 'incident' | 'maintenance' | 'demande' | 'exercice';
export type TicketingSeverity = 'P1' | 'P2' | 'P3' | 'P4';
export type TicketingStatus = 'nouveau' | 'qualifie' | 'en_cours' | 'resolu' | 'clos';
export type TicketingEventType = 'creation' | 'commentaire' | 'statut' | 'diagnostic' | 'capitalisation_kb';
export type TicketingOpsNature = 'bug' | 'evolution' | 'alerte' | 'rapport_execution' | 'statut_sante' | 'preuve_terrain' | 'connaissance';
export type TicketingOpsFamily = 'pilotage' | 'maintenance' | 'mco' | 'supervision' | 'plateforme';
export type TicketingOpsActorType = 'humain' | 'outil' | 'agent_ia' | 'cron' | 'ci';

export interface TicketingRow {
  id: string;
  programId: string | null;
  deliverableId: string | null;
  kbArticleId: string | null;
  code: string;
  ticketType: TicketingType;
  severity: TicketingSeverity;
  status: TicketingStatus;
  component: string;
  title: string;
  description: string;
  rootCause: string;
  resolution: string;
  runbookCode: string;
  assignee: string | null;
  watchers: string[];
  tags: string[];
  firstResponseAt: string | null;
  externalIncidentId: string | null;
  externalIncidentCode: string | null;
  instanceId: string | null;
  sourceToolCode: string | null;
  taskId: string | null;
  openedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  revision: number;
}

export interface TicketingLinkedTask {
  id: string;
  title: string;
  status: 'todo' | 'doing' | 'blocked' | 'done';
  projectId: string | null;
  projectTitle: string | null;
  startDate: string | null;
  dueDate: string | null;
  plannedHours: number | null;
  spentHours: number;
  revision: number;
}

export interface TicketingEventRow {
  id: string;
  ticketId: string;
  eventType: TicketingEventType;
  author: string;
  message: string;
  fromStatus: TicketingStatus | null;
  toStatus: TicketingStatus | null;
  at: string;
}

export interface TicketingKbSummary {
  id: string;
  code: string;
  title: string;
  category: string;
  summary: string;
  tags: string[];
  score?: number;
}

export interface TicketingDetailData {
  ticket: TicketingRow;
  events: TicketingEventRow[];
  kbArticle: TicketingKbSummary | null;
  task: TicketingLinkedTask | null;
}

export interface TicketingSlaRow {
  id: string;
  severity: string;
  slaCibleHeures: number;
  total: number;
  ouverts: number;
  resolus: number;
  horsSlaOuverts: number;
  conformiteSlaPct: number;
  mttaMinutes: number;
  mttrMinutes: number;
  evenementsOpsTotal: number;
  evenementsIa: number;
  evenementsOutil: number;
  evenementsHumain: number;
}

export interface TicketingSlaData {
  global: TicketingSlaRow;
  severites: TicketingSlaRow[];
}

export interface TicketingUnifiedRow {
  sourceTable: 'EP_TCK_tickets' | 'EP_INC_tickets';
  id: string;
  code: string;
  severity: string;
  status: string;
  title: string;
  component: string;
  runbookCode: string;
  assignee: string;
  linkedTicketId: string | null;
  linkedIncidentId: string | null;
  linkedIncidentCode: string;
  isSynced: boolean;
  openedAt: string | null;
  resolvedAt: string | null;
}

export interface TicketingUnifiedData {
  total: number;
  ticketsCount: number;
  incidentsCount: number;
  unsyncedIncidentsCount: number;
  items: TicketingUnifiedRow[];
}

export interface TicketingSyncResult {
  checked: number;
  createdCount: number;
  created: Array<{ ticketId: string; ticketCode: string; incidentId: string; incidentCode: string }>;
}

export interface TicketingOpsEventInput {
  sourceOutil: string;
  famille: TicketingOpsFamily;
  categorie: TicketingOpsNature;
  severite: TicketingSeverity | 'INFO';
  titre: string;
  description?: string;
  composant?: string;
  cleDeduplication?: string;
  runbookCode?: string;
  acteur?: { type: TicketingOpsActorType; nom?: string };
}

export interface TicketingOpsReceipt {
  schema: string;
  nature: TicketingOpsNature;
  categorie: string;
  deduplique: boolean;
  ticketId: string | null;
  ticket: TicketingRow | null;
  suggestionsKb: TicketingKbSummary[];
  reactions: Array<Record<string, unknown>>;
  replayed: boolean;
}
