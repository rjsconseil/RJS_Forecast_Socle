import { type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import '../platform/interfaces.gen';
import { texteDuSite } from '../core/textes';
import { suiteState } from '../suite-cadre';
import { SuiteEcran } from '../suite-cadre/essais/suite-ecran';
import { TICKETING_SUITE } from './ticketing.application';
import { TICKETING_ETATS } from './ticketing.etats';
import { TicketingCadrePage } from './cadre/ticketing-cadre.page';
import { TicketingAcces } from './tampon/ticketing.acces';
import { TicketingStore } from './tampon/ticketing.store';
import type {
  TicketingDetailData,
  TicketingOpsReceipt,
  TicketingRow,
  TicketingSlaData,
  TicketingUnifiedData,
} from './tampon/ticketing.types';
import { TicketingEcoutePage } from './vues/ticketing-ecoute.page';
import { TicketingFilePage } from './vues/ticketing-file.page';
import { TicketingSlaPage } from './vues/ticketing-sla.page';

const TICKET_MOCK: TicketingRow = {
  id: 'tck_1',
  programId: null,
  deliverableId: null,
  kbArticleId: null,
  code: 'TCK-001',
  ticketType: 'incident',
  severity: 'P1',
  status: 'resolu',
  component: 'postgresql',
  title: 'Latence sur le verrou',
  description: 'Symptôme constaté en exploitation',
  rootCause: 'Index absent',
  resolution: 'Index créé',
  runbookCode: 'I-03',
  assignee: 'sre@rjs.local',
  watchers: ['pilote@rjs.local'],
  tags: ['pg17'],
  firstResponseAt: '2026-12-10T09:05:00Z',
  externalIncidentId: null,
  externalIncidentCode: null,
  instanceId: null,
  sourceToolCode: null,
  taskId: 'tsk_1',
  openedAt: '2026-12-10T09:00:00Z',
  resolvedAt: '2026-12-10T09:30:00Z',
  closedAt: null,
  revision: 1,
};

const TICKET_OUVERT: TicketingRow = {
  ...TICKET_MOCK,
  id: 'tck_2',
  code: 'TCK-002',
  severity: 'P1',
  status: 'en_cours',
  title: 'Saturation mémoire',
  resolvedAt: null,
};

const DETAIL_MOCK: TicketingDetailData = {
  ticket: TICKET_MOCK,
  events: [
    {
      id: 'tev_1',
      ticketId: 'tck_1',
      eventType: 'creation',
      author: 'sre@rjs.local',
      message: 'Ticket ouvert',
      fromStatus: null,
      toStatus: 'nouveau',
      at: '2026-12-10T09:00:00Z',
    },
  ],
  kbArticle: null,
  task: {
    id: 'tsk_1',
    title: '[TCK-001] Latence sur le verrou',
    status: 'done',
    projectId: null,
    projectTitle: null,
    startDate: '2026-12-10',
    dueDate: '2026-12-12',
    plannedHours: 2,
    spentHours: 0,
    revision: 1,
  },
};

const SLA_MOCK: TicketingSlaData = {
  global: {
    id: 'global',
    severity: 'ALL',
    slaCibleHeures: 24,
    total: 2,
    ouverts: 1,
    resolus: 1,
    horsSlaOuverts: 1,
    conformiteSlaPct: 50,
    mttaMinutes: 5,
    mttrMinutes: 30,
    evenementsOpsTotal: 3,
    evenementsIa: 1,
    evenementsOutil: 1,
    evenementsHumain: 1,
  },
  severites: [
    {
      id: 'P1',
      severity: 'P1',
      slaCibleHeures: 4,
      total: 2,
      ouverts: 1,
      resolus: 1,
      horsSlaOuverts: 1,
      conformiteSlaPct: 50,
      mttaMinutes: 5,
      mttrMinutes: 30,
      evenementsOpsTotal: 2,
      evenementsIa: 1,
      evenementsOutil: 1,
      evenementsHumain: 0,
    },
  ],
};

const UNIFIES_MOCK: TicketingUnifiedData = {
  total: 2,
  ticketsCount: 1,
  incidentsCount: 1,
  unsyncedIncidentsCount: 1,
  items: [
    {
      sourceTable: 'EP_TCK_tickets',
      id: 'tck_1',
      code: 'TCK-001',
      severity: 'P1',
      status: 'resolu',
      title: 'Latence sur le verrou',
      component: 'postgresql',
      runbookCode: 'I-03',
      assignee: 'sre@rjs.local',
      linkedTicketId: 'tck_1',
      linkedIncidentId: null,
      linkedIncidentCode: '',
      isSynced: false,
      openedAt: '2026-12-10T09:00:00Z',
      resolvedAt: '2026-12-10T09:30:00Z',
    },
    {
      sourceTable: 'EP_INC_tickets',
      id: 'inc_1',
      code: 'INC-001',
      severity: 'P2',
      status: 'ouvert',
      title: 'Sauvegarde lente',
      component: 'backup',
      runbookCode: 'I-02',
      assignee: '',
      linkedTicketId: null,
      linkedIncidentId: 'inc_1',
      linkedIncidentCode: 'INC-001',
      isSynced: false,
      openedAt: '2026-12-10T08:00:00Z',
      resolvedAt: null,
    },
  ],
};

const RECU_OPS_MOCK: TicketingOpsReceipt = {
  schema: 'rjsf-ops-event/v1',
  nature: 'bug',
  categorie: 'bug',
  deduplique: false,
  ticketId: 'tck_3',
  ticket: { ...TICKET_OUVERT, id: 'tck_3', code: 'TCK-003', title: 'Erreur bus OPS' },
  suggestionsKb: [{ id: 'kba_1', code: 'KB-001', title: 'Runbook intégrité', category: 'runbook', summary: 'Procédure', tags: ['mco'] }],
  reactions: [],
  replayed: false,
};

function makeMockAcces() {
  return {
    listerTickets: vi.fn().mockResolvedValue({ items: [TICKET_MOCK, TICKET_OUVERT] }),
    detailTicket: vi.fn().mockResolvedValue(DETAIL_MOCK),
    creerTicket: vi.fn().mockResolvedValue({ ticketId: 'tck_3', ticket: { ...TICKET_OUVERT, id: 'tck_3', code: 'TCK-003' } }),
    modifierTicket: vi.fn().mockResolvedValue({ ticket: { ...TICKET_MOCK, revision: 2, assignee: 'lead@rjs.local' } }),
    transitionnerTicket: vi.fn().mockResolvedValue({ ticket: { ...TICKET_MOCK, status: 'clos', revision: 2 } }),
    commenterTicket: vi.fn().mockResolvedValue({ eventId: 'tev_2' }),
    capitaliserTicketEnKb: vi.fn().mockResolvedValue({
      kbArticleId: 'kba_1',
      article: { id: 'kba_1', code: 'KB-001', title: 'TCK-001', category: 'incident_resolu', summary: 'OK', tags: [] },
      ticket: { ...TICKET_MOCK, kbArticleId: 'kba_1' },
    }),
    lierIncident: vi.fn().mockResolvedValue({ ticket: { ...TICKET_MOCK, externalIncidentId: 'inc_1', externalIncidentCode: 'INC-001', revision: 2 } }),
    planifierTache: vi.fn().mockResolvedValue({ ticket: { ...TICKET_MOCK, revision: 2 }, task: DETAIL_MOCK.task! }),
    statistiquesSla: vi.fn().mockResolvedValue(SLA_MOCK),
    listerUnifies: vi.fn().mockResolvedValue(UNIFIES_MOCK),
    synchroniserIncidents: vi.fn().mockResolvedValue({ checked: 1, createdCount: 1, created: [] }),
    suggererKb: vi.fn().mockResolvedValue({ query: 'verrou', items: RECU_OPS_MOCK.suggestionsKb }),
    emettreEvenementOps: vi.fn().mockResolvedValue(RECU_OPS_MOCK),
  };
}

async function ouvrir<T>(page: Type<T>, acces = makeMockAcces()) {
  TestBed.configureTestingModule({
    imports: [page],
    providers: [
      provideRouter([]),
      TicketingStore,
      { provide: TicketingAcces, useValue: acces },
    ],
  });
  await TestBed.inject(TicketingStore).chargerTout();
  const ecran = new SuiteEcran(TestBed.createComponent(page));
  await ecran.pret();
  return { acces, ecran };
}

describe('Ticketing Forecast · le cadre autonome de la petite sœur', () => {
  it('montre sa lignée Forecast, ses onglets, son alerte P1 et synchronise les incidents', async () => {
    const { acces, ecran } = await ouvrir(TicketingCadrePage);
    expect(acces.listerTickets).toHaveBeenCalled();
    expect(ecran.tous('.suite-nav-link')).toHaveLength(TICKETING_SUITE.families[0].tools.length + (TICKETING_SUITE.families[0].linked?.length ?? 0));
    expect(ecran.un('.suite-lineage').textContent?.trim()).toBe('Forecast');
    expect(ecran.un('.astra-closing-banner a').getAttribute('href')).toBe('/ticketing');
    await ecran.appuyer('libelle.ticketing.btn.synchroniser');
    expect(acces.synchroniserIncidents).toHaveBeenCalled();
  });
});

describe('Ticketing Forecast · la file des tickets', () => {
  it('ouvre un ticket, met à jour sa qualification, sa tâche commune, son incident lié et le capitalise en KB', async () => {
    const { acces, ecran } = await ouvrir(TicketingFilePage);
    await ecran.ouvrir('tbody tr');
    expect(acces.detailTicket).toHaveBeenCalledWith('tck_1');
    expect(ecran.tiroir?.textContent).toContain('tsk_1');

    await ecran.remplir('tck-task-due', '2026-12-20');
    await ecran.appuyer('libelle.ticketing.detail.maj-tache');
    expect(acces.planifierTache).toHaveBeenCalledWith('tck_1', 1, expect.objectContaining({ dueDate: '2026-12-20' }));

    await ecran.remplir('tck-assignee', 'lead@rjs.local');
    await ecran.appuyer('libelle.ticketing.detail.enregistrer-suivi');
    expect(acces.modifierTicket).toHaveBeenCalledWith('tck_1', 1, expect.objectContaining({ assignee: 'lead@rjs.local' }));

    await ecran.remplir('tck-inc-id', 'inc_1');
    await ecran.appuyer('libelle.ticketing.detail.lier-incident-btn');
    expect(acces.lierIncident).toHaveBeenCalledWith('tck_1', 1, expect.objectContaining({ incidentId: 'inc_1' }));

    await ecran.remplir('tck-comment', 'Diagnostic validé');
    await ecran.appuyer('libelle.ticketing.detail.commenter');
    expect(acces.commenterTicket).toHaveBeenCalledWith('tck_1', 'Diagnostic validé', 'commentaire');

    await ecran.appuyer('libelle.ticketing.detail.capitaliser');
    expect(acces.capitaliserTicketEnKb).toHaveBeenCalledWith('tck_1');
  });

  it('crée un ticket avec suggestions KB et échéance de tâche', async () => {
    const { acces, ecran } = await ouvrir(TicketingFilePage);
    await ecran.appuyer('libelle.ticketing.file.creer');
    await ecran.remplir('new-tck-title', 'Panne verrou PG');
    await ecran.remplir('new-tck-due', '2026-12-25');
    await ecran.enregistrer();
    expect(acces.suggererKb).toHaveBeenCalled();
    expect(acces.creerTicket).toHaveBeenCalledWith(expect.objectContaining({ title: 'Panne verrou PG', dueDate: '2026-12-25' }));
  });
});

describe('Ticketing Forecast · SLA & Écoute OPS-EVENT', () => {
  it('affiche les objectifs SLA, filtre la vue unifiée et synchronise les incidents', async () => {
    const { acces, ecran } = await ouvrir(TicketingSlaPage);
    expect(ecran.texte).toContain('INC-001');
    await ecran.filtrer(0, 'EP_INC_tickets');
    expect(ecran.tous('tbody tr')).toHaveLength(2); // 1 ligne P1 SLA + 1 ligne unifiée INC-001
    await ecran.appuyer('libelle.ticketing.btn.synchroniser');
    expect(acces.synchroniserIncidents).toHaveBeenCalled();
  });

  it('émet une enveloppe RJSF-OPS-EVENT v1.0 et affiche le reçu et les suggestions KB', async () => {
    const { acces, ecran } = await ouvrir(TicketingEcoutePage);
    await ecran.remplir('ops-titre', 'Erreur bus OPS');
    await ecran.appuyer('libelle.ticketing.ecoute.envoyer');
    expect(acces.emettreEvenementOps).toHaveBeenCalledWith(expect.objectContaining({ titre: 'Erreur bus OPS' }));
    expect(ecran.texte).toContain('TCK-003');
    expect(ecran.texte).toContain('KB-001');
  });
});

describe('Ticketing Forecast · les refus', () => {
  it('un refus du serveur se lit et ne laisse jamais une action en cours', async () => {
    const { acces } = await ouvrir(TicketingFilePage);
    const store = TestBed.inject(TicketingStore);
    for (const geste of Object.values(acces)) geste.mockRejectedValue(new Error('refus'));
    const gestes: (() => Promise<unknown>)[] = [
      () => store.chargerTout(),
      () => store.chargerTickets(),
      () => store.chargerSlaEtUnifies(),
      () => store.lireDetailTicket('tck_1'),
      () => store.modifierTicket('tck_1', 1, { assignee: 'x' }),
      () => store.transitionnerTicket('tck_1', 1, 'clos'),
      () => store.commenterTicket('tck_1', 'x'),
      () => store.capitaliserTicketEnKb('tck_1'),
      () => store.lierIncident('tck_1', 1, { incidentId: 'inc_1' }),
      () => store.planifierTache('tck_1', 1, { dueDate: '2026-12-20' }),
      () => store.synchroniserIncidents(),
    ];
    for (const geste of gestes) {
      store.erreur.set(null);
      await geste();
      expect(store.erreur()).toBeTruthy();
      expect(store.actionEnCours() || store.chargement()).toBe(false);
    }
    expect(store.tickets()).toHaveLength(2);
    await store.suggererKb('verrou');
    expect(store.kbSuggestions()).toEqual([]);
  });
});

describe('Ticketing Forecast · les cas de la file', () => {
  const NU: TicketingRow = {
    ...TICKET_OUVERT, status: 'nouveau', severity: 'P3', ticketType: 'incident', tags: [], assignee: null, watchers: [], description: '', rootCause: '',
    resolution: '', runbookCode: '', taskId: null, firstResponseAt: null, kbArticleId: 'kba_1',
  };

  it('cherche et filtre par état, gravité et type ; une file vide le dit', async () => {
    const { ecran } = await ouvrir(TicketingFilePage);
    await ecran.filtrer(0, 'en_cours');
    expect(ecran.tous('tbody tr')).toHaveLength(1);
    await ecran.filtrer(0, '');
    await ecran.filtrer(1, 'P1');
    await ecran.filtrer(2, 'incident');
    expect(ecran.tous('tbody tr')).toHaveLength(2);
    await ecran.chercher('mémoire');
    expect(ecran.textes('tbody .suite-code')).toEqual(['TCK-002']);
    await ecran.chercher('introuvable');
    expect(ecran.texte).toContain(texteDuSite('libelle.ticketing.file.vide'));
  });

  it('un ticket ancien, sans tâche, en reçoit une ; son article et ses changements d’état se lisent', async () => {
    const acces = makeMockAcces();
    acces.listerTickets.mockResolvedValue({ items: [NU] });
    acces.statistiquesSla.mockResolvedValue({ ...SLA_MOCK, global: { ...SLA_MOCK.global, total: 0, resolus: 0, horsSlaOuverts: 0 } });
    acces.detailTicket.mockResolvedValue({
      ticket: NU,
      events: [{ ...DETAIL_MOCK.events[0], author: '', fromStatus: 'nouveau', toStatus: 'qualifie', message: 'nouveau → qualifie' }],
      kbArticle: RECU_OPS_MOCK.suggestionsKb[0],
      task: null,
    });
    const { ecran } = await ouvrir(TicketingFilePage, acces);
    await ecran.ouvrir('tbody tr');
    expect(ecran.tiroir?.textContent).toContain('KB-001');
    expect(ecran.tiroir?.textContent).not.toContain('nouveau → qualifie');
    await ecran.appuyer('libelle.ticketing.detail.creer-tache');
    expect(acces.planifierTache).toHaveBeenCalledWith('tck_2', 1, { startDate: null, dueDate: null });
    await ecran.appuyer('libelle.ticketing.detail.enregistrer-suivi');
    expect(acces.modifierTicket).toHaveBeenCalledWith('tck_2', 1, expect.objectContaining({ assignee: null, tags: [], watchers: [] }));
    await ecran.appuyer('libelle.ticketing.detail.passer-a', { etat: suiteState(TICKETING_ETATS.ticket, 'qualifie').label });
    expect(acces.transitionnerTicket).toHaveBeenCalledWith('tck_2', 1, 'qualifie', { rootCause: '', resolution: '' });
  });

  it('une création refusée laisse la saisie ouverte', async () => {
    const acces = makeMockAcces();
    acces.creerTicket.mockRejectedValue(new Error('refus'));
    const { ecran } = await ouvrir(TicketingFilePage, acces);
    await ecran.appuyer('libelle.ticketing.file.creer');
    await ecran.remplir('new-tck-title', 'Panne');
    await ecran.remplir('new-tck-comp', '');
    await ecran.enregistrer();
    expect(acces.creerTicket).toHaveBeenCalledWith(expect.objectContaining({ component: 'plateforme', assignee: null, dueDate: null }));
    expect(ecran.tiroir).not.toBeNull();
  });

  it('un événement déjà connu ne crée pas de second ticket, et le reçu le dit', async () => {
    const acces = makeMockAcces();
    acces.emettreEvenementOps.mockResolvedValue({ ...RECU_OPS_MOCK, deduplique: true, ticket: null, ticketId: null, suggestionsKb: [] });
    const { ecran } = await ouvrir(TicketingEcoutePage, acces);
    await ecran.remplir('ops-titre', 'Déjà vu');
    await ecran.remplir('ops-source', '');
    await ecran.remplir('ops-comp', '');
    await ecran.remplir('ops-dedup', 'cle-1');
    await ecran.remplir('ops-acteur-nom', 'Agent');
    await ecran.appuyer('libelle.ticketing.ecoute.envoyer');
    expect(acces.emettreEvenementOps).toHaveBeenCalledWith(expect.objectContaining({
      sourceOutil: 'ticketing-forecast', composant: 'plateforme', cleDeduplication: 'cle-1', acteur: expect.objectContaining({ nom: 'Agent' }),
    }));
    expect(ecran.texte).toContain(texteDuSite('libelle.ticketing.ecoute.deduplique'));
    expect(ecran.texte).toContain(texteDuSite('libelle.ticketing.ecoute.sans-ticket'));
  });
});

describe('Ticketing Forecast · le cadre quand tout va bien', () => {
  it('sans P1, il signale les délais dépassés ; sans retard, il dit que tout est nominal', async () => {
    const acces = makeMockAcces();
    acces.listerTickets.mockResolvedValue({ items: [] });
    const { ecran } = await ouvrir(TicketingCadrePage, acces);
    expect(ecran.texte).toContain(texteDuSite('libelle.ticketing.alerte.sla-titre'));
    acces.statistiquesSla.mockResolvedValue({ ...SLA_MOCK, global: { ...SLA_MOCK.global, total: 0, horsSlaOuverts: 0 } });
    await (ecran.fixture.componentInstance as unknown as { store: TicketingStore }).store.chargerTout();
    await ecran.pret();
    expect(ecran.texte).toContain(texteDuSite('libelle.ticketing.focus.nominal'));
  });
});
