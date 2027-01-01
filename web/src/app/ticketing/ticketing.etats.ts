import { SUITE_SEVERITIES, type SuiteStates } from '../suite-cadre';
import type {
  TicketingEventRow,
  TicketingOpsActorType,
  TicketingOpsFamily,
  TicketingOpsNature,
  TicketingRow,
  TicketingUnifiedRow,
} from './tampon/ticketing.types';

/** Les états de Ticketing Forecast : un seul endroit pour leurs libellés et leurs teintes. */
export const TICKETING_ETATS = {
  gravite: SUITE_SEVERITIES satisfies SuiteStates<TicketingRow['severity']>,
  typeTicket: {
    incident: { key: 'libelle.ticketing.etat.type.incident' },
    maintenance: { key: 'libelle.ticketing.etat.type.maintenance' },
    demande: { key: 'libelle.ticketing.etat.type.demande' },
    exercice: { key: 'libelle.ticketing.etat.type.exercice' },
  } satisfies SuiteStates<TicketingRow['ticketType']>,
  ticket: {
    nouveau: { key: 'libelle.ticketing.etat.ticket.nouveau', tone: 'warn' },
    qualifie: { key: 'libelle.ticketing.etat.ticket.qualifie', tone: 'warn' },
    en_cours: { key: 'libelle.ticketing.etat.ticket.en-cours', tone: 'info' },
    resolu: { key: 'libelle.ticketing.etat.ticket.resolu', tone: 'ok' },
    clos: { key: 'libelle.ticketing.etat.ticket.clos', tone: 'neutral' },
  } satisfies SuiteStates<TicketingRow['status']>,
  evenement: {
    creation: { key: 'libelle.ticketing.etat.evenement.creation' },
    commentaire: { key: 'libelle.ticketing.etat.evenement.commentaire' },
    statut: { key: 'libelle.ticketing.etat.evenement.statut', tone: 'info' },
    diagnostic: { key: 'libelle.ticketing.etat.evenement.diagnostic' },
    capitalisation_kb: { key: 'libelle.ticketing.etat.evenement.capitalisation-kb', tone: 'ok' },
  } satisfies SuiteStates<TicketingEventRow['eventType']>,
  sourceUnifiee: {
    EP_TCK_tickets: { key: 'libelle.ticketing.etat.source.ticket', tone: 'info' },
    EP_INC_tickets: { key: 'libelle.ticketing.etat.source.incident', tone: 'warn' },
  } satisfies SuiteStates<TicketingUnifiedRow['sourceTable']>,
  natureOps: {
    bug: { key: 'libelle.ticketing.etat.nature.bug', tone: 'danger' },
    alerte: { key: 'libelle.ticketing.etat.nature.alerte', tone: 'warn' },
    evolution: { key: 'libelle.ticketing.etat.nature.evolution', tone: 'info' },
    rapport_execution: { key: 'libelle.ticketing.etat.nature.rapport-execution', tone: 'neutral' },
    statut_sante: { key: 'libelle.ticketing.etat.nature.statut-sante', tone: 'ok' },
    preuve_terrain: { key: 'libelle.ticketing.etat.nature.preuve-terrain', tone: 'ok' },
    connaissance: { key: 'libelle.ticketing.etat.nature.connaissance', tone: 'accent' },
  } satisfies SuiteStates<TicketingOpsNature>,
  familleOps: {
    pilotage: { key: 'libelle.ticketing.etat.famille.pilotage' },
    maintenance: { key: 'libelle.ticketing.etat.famille.maintenance' },
    mco: { key: 'libelle.ticketing.etat.famille.mco' },
    supervision: { key: 'libelle.ticketing.etat.famille.supervision' },
    plateforme: { key: 'libelle.ticketing.etat.famille.plateforme' },
  } satisfies SuiteStates<TicketingOpsFamily>,
  acteurOps: {
    humain: { key: 'libelle.ticketing.etat.acteur.humain' },
    outil: { key: 'libelle.ticketing.etat.acteur.outil' },
    agent_ia: { key: 'libelle.ticketing.etat.acteur.agent-ia' },
    cron: { key: 'libelle.ticketing.etat.acteur.cron' },
    ci: { key: 'libelle.ticketing.etat.acteur.ci' },
  } satisfies SuiteStates<TicketingOpsActorType>,
} as const;
