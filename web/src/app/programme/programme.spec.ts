import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ProgrammeCadrePage } from './cadre/programme-cadre.page';
import { ProgrammeAcces } from './tampon/programme.acces';
import { ProgrammeStore } from './tampon/programme.store';
import type { ProgramCockpitData } from './tampon/programme.types';
import { ProgrammeCockpitPage } from './vues/programme-cockpit.page';
import { ProgrammeExploitationPage } from './vues/programme-exploitation.page';
import { ProgrammeGouvernancePage } from './vues/programme-gouvernance.page';
import { ProgrammeKbPage } from './vues/programme-kb.page';
import { ProgrammePortailPage } from './vues/programme-portail.page';
import { ProgrammeTicketsPage } from './vues/programme-tickets.page';

const COCKPIT_MOCK: ProgramCockpitData = {
  initialise: true,
  programId: 'prg_1',
  programmes: [{ id: 'prg_1', code: 'PRG-EXP-2026', title: 'Programme Exploitation', vision: '', status: 'actif', targetRepoDir: '', officialRepoDir: '', revision: 1 }],
  syntheseProgramme: {
    id: 'prg_1', code: 'PRG-EXP-2026', title: 'Programme Exploitation', status: 'actif',
    vaguesTotal: 5, projetsTotal: 8, projetsTermines: 1, livrablesTotal: 8, livrablesSynchronises: 6,
    livrablesPretsPromotion: 1, livrablesPromus: 0, maturiteMoyenneDixieme: 42, evidencesPassTotal: 2,
    gapsOuvertsTotal: 3, gapsAutoEvolutionOuverts: 1, decisionsEnAttente: 1, decisionsValidees: 5, avancementProgrammePct: 25,
  },
  feuilleRoute: [
    { id: 'str_0', programId: 'prg_1', code: 'V0', title: 'Fondation', nature: 'gouvernance', waveOrder: 0, status: 'termine', projetsTotal: 2, projetsTermines: 2, projetsEnCours: 0, projetsBloques: 0, livrablesTotal: 2, avancementPct: 100 },
    { id: 'str_1', programId: 'prg_1', code: 'V1', title: 'Installation', nature: 'infra', waveOrder: 1, status: 'en_cours', projetsTotal: 2, projetsTermines: 0, projetsEnCours: 1, projetsBloques: 0, livrablesTotal: 2, avancementPct: 25 },
    { id: 'str_2', programId: 'prg_1', code: 'V2', title: 'Observabilité', nature: 'app_n3', waveOrder: 2, status: 'planifie', projetsTotal: 1, projetsTermines: 0, projetsEnCours: 0, projetsBloques: 0, livrablesTotal: 1, avancementPct: 0 },
  ],
  statsExploitation: {
    id: 'global', ticketsTotal: 2, ticketsOuverts: 1, ticketsP1Ouverts: 1, ticketsP2Ouverts: 0,
    ticketsResolus: 1, ticketsClos: 0, ticketsCapitalisesKb: 1, tauxCapitalisationKbPct: 100, mttrMinutes: 15,
    kbTotal: 4, kbPublies: 4, mcoTachesActives: 9, mcoTachesEnRetard: 0, mcoRunsTotal: 5, mcoRunsOk: 4,
    mcoTauxReussitePct: 80, outilsTotal: 7, outilsOperationnels: 4, sondesTotal: 3, sondesOk: 3,
    disponibilitePct: 100, dernierStatutSupervision: 'ok',
  },
  derniersTickets: [
    { id: 'tck_1', programId: 'prg_1', deliverableId: null, kbArticleId: null, code: 'TCK-001', ticketType: 'incident', severity: 'P1', status: 'en_cours', component: 'moteur-2', title: 'Pic latence', description: 'Détail', rootCause: '', resolution: '', runbookCode: 'I-07', openedAt: '2026-12-27T08:00:00Z', resolvedAt: null, closedAt: null, revision: 1 },
  ],
  decisionsEnAttente: [
    { id: 'dec_1', programId: 'prg_1', code: 'V6', title: 'Cible hébergement', proposal: 'Mac + Docker', decisionStatus: 'en_attente', decidedAt: null, rationale: '', revision: 1 },
  ],
  derniereNuit: { le: '2026-12-27', etat: 'ok', dureeMs: 1200, anomalies: 0, sauvegarde: 'dump', restaurationReussie: true },
  processus: { rssMb: 128, heapUsedMb: 64, uptimeSeconds: 3600, nodeVersion: 'v26.13.1' },
};

function makeMockAcces() {
  return {
    cockpit: vi.fn().mockResolvedValue(COCKPIT_MOCK),
    initialiser: vi.fn().mockResolvedValue({ programId: 'prg_1', dejaInitialise: false }),
    synchroniserCorpus: vi.fn().mockResolvedValue({ verifies: 18 }),
    creerProgramme: vi.fn().mockResolvedValue({ programId: 'prg_2', program: { id: 'prg_2' } }),
    creerChantier: vi.fn().mockResolvedValue({ streamId: 'str_5', stream: {} }),
    listerProjets: vi.fn().mockResolvedValue({
      items: [
        { id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', level: 'N3', priority: 'P0', ownerRole: 'Resp', status: 'en_cours', dependsOn: [], promptRef: '', revision: 1 },
        { id: 'pjt_2', programId: 'prg_1', streamId: 'str_1', code: 'INST-01', title: 'Install', level: 'N3', priority: 'P1', ownerRole: 'Ops', status: 'bloque', dependsOn: [], promptRef: '', revision: 1 },
      ],
    }),
    creerProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_3', project: {} }),
    modifierProjet: vi.fn().mockResolvedValue({ project: {} }),
    listerLivrables: vi.fn().mockResolvedValue({
      items: [
        { id: 'dlv_1', programId: 'prg_1', projectId: 'pjt_1', code: 'RJSF-ME-01', title: 'Installation', deliverableType: 'document_pdf', maturityStage: 'ebauche_pdf', validationStatus: 'brouillon', sourcePath: '', pdfPath: '', sha256Source: '', sha256Pdf: '', pagesCount: 10, syncStatus: 'synchronise', lastSyncedAt: null, revision: 1, score: { id: 'dlv_1', sectionsTotal: 1, sectionsDetaillees: 1, evidencesPass: 1, gapsOuverts: 0, gapsBloquants: 0, criteresTotal: 8, criteresValides: 8, pretPromotion: true, scoreDixieme: 85 } },
        { id: 'dlv_2', programId: 'prg_1', projectId: 'pjt_1', code: 'RJSF-ME-02', title: 'MCO', deliverableType: 'document_pdf', maturityStage: 'pret_promotion', validationStatus: 'valide', sourcePath: '', pdfPath: '', sha256Source: '', sha256Pdf: '', pagesCount: 12, syncStatus: 'promu', lastSyncedAt: null, revision: 1, score: null },
      ],
    }),
    detailLivrable: vi.fn().mockResolvedValue({
      deliverable: { id: 'dlv_1', code: 'RJSF-ME-01', title: 'Installation', maturityStage: 'ebauche_pdf', syncStatus: 'synchronise', revision: 1 },
      score: null,
      sections: [{ id: 'sec_1', deliverableId: 'dlv_1', sectionCode: 'S1', title: 'Installation Mac', depthLevel: 'contour', isExtension: true, notes: '', revision: 1 }],
      evidences: [{ id: 'evd_1', deliverableId: 'dlv_1', evidenceType: 'test_terrain', summary: 'Vérifié', commandOrRef: 'npm run base:verifier', result: 'pass', recordedAt: '2026-12-27T08:00:00Z' }],
      gaps: [],
      checks: [{ id: 'chk_1', deliverableId: 'dlv_1', criterionCode: 'C1', label: 'Périmètre', passed: false, checkedAt: null, comment: '', revision: 1 }],
      tickets: [],
      kbArticles: [],
    }),
    creerLivrable: vi.fn().mockResolvedValue({ deliverableId: 'dlv_3', deliverable: { id: 'dlv_3' } }),
    modifierLivrable: vi.fn().mockResolvedValue({ deliverable: {} }),
    creerSection: vi.fn().mockResolvedValue({ sectionId: 'sec_2', section: {} }),
    modifierSection: vi.fn().mockResolvedValue({ section: {} }),
    ajouterPreuve: vi.fn().mockResolvedValue({ evidenceId: 'evd_2' }),
    evaluerPromotion: vi.fn().mockResolvedValue({}),
    autoEvolutionLire: vi.fn().mockResolvedValue({
      programId: 'prg_1',
      stats: { id: 'prg_1', total: 1, ouverts: 1, enCours: 0, resolus: 0, bloquants: 1, majeurs: 0, mineurs: 0, tauxResolutionPct: 0 },
      items: [{ id: 'gap_1', programId: 'prg_1', deliverableId: null, category: 'evolution_outil_prg', severity: 'bloquant', title: 'Auto-évolution', description: 'Détail', status: 'ouvert', resolvedAt: null, revision: 1 }],
    }),
    listerLacunes: vi.fn().mockResolvedValue({ items: [{ id: 'gap_1', programId: 'prg_1', deliverableId: null, category: 'evolution_outil_prg', severity: 'bloquant', title: 'Auto-évolution', description: 'Détail', status: 'ouvert', resolvedAt: null, revision: 1 }] }),
    creerLacune: vi.fn().mockResolvedValue({ gapId: 'gap_2', gap: {} }),
    resoudreLacune: vi.fn().mockResolvedValue({ gap: {} }),
    listerDecisions: vi.fn().mockResolvedValue({ items: COCKPIT_MOCK.decisionsEnAttente }),
    creerDecision: vi.fn().mockResolvedValue({ decisionId: 'dec_2' }),
    arbitrerDecision: vi.fn().mockResolvedValue({ decision: {} }),
    listerTickets: vi.fn().mockResolvedValue({ items: COCKPIT_MOCK.derniersTickets }),
    detailTicket: vi.fn().mockResolvedValue({
      ticket: { ...COCKPIT_MOCK.derniersTickets[0], status: 'resolu' },
      events: [{ id: 'tev_1', ticketId: 'tck_1', eventType: 'statut', author: 'ops', message: 'Résolu', fromStatus: 'en_cours', toStatus: 'resolu', at: '2026-12-27T08:00:00Z' }],
      kbArticle: null,
    }),
    creerTicket: vi.fn().mockResolvedValue({ ticketId: 'tck_2', ticket: COCKPIT_MOCK.derniersTickets[0] }),
    transitionnerTicket: vi.fn().mockResolvedValue({ ticket: COCKPIT_MOCK.derniersTickets[0] }),
    commenterTicket: vi.fn().mockResolvedValue({ eventId: 'tev_2' }),
    capitaliserTicketEnKb: vi.fn().mockResolvedValue({ kbArticleId: 'kba_1', article: { id: 'kba_1', code: 'KB-004', title: 'Incident' }, ticket: COCKPIT_MOCK.derniersTickets[0] }),
    listerKb: vi.fn().mockResolvedValue({ items: [{ id: 'kba_1', programId: 'prg_1', deliverableId: null, code: 'KB-001', title: 'Runbook intégrité', category: 'runbook', status: 'publie', summary: 'Vérif', content: 'Étapes', tags: ['mco'], sourceTicketId: 'tck_1', sourceTicketCode: 'TCK-001', publishedAt: '2026-12-27T08:00:00Z', revision: 1 }] }),
    detailKb: vi.fn().mockResolvedValue({ article: { id: 'kba_1', code: 'KB-001', title: 'Runbook intégrité', category: 'runbook', status: 'publie', summary: 'Vérif', content: 'Étapes', tags: ['mco'], sourceTicketId: 'tck_1', sourceTicketCode: 'TCK-001', revision: 1 }, sourceTicket: COCKPIT_MOCK.derniersTickets[0] }),
    creerKb: vi.fn().mockResolvedValue({ kbArticleId: 'kba_2', article: { id: 'kba_2' } }),
    modifierKb: vi.fn().mockResolvedValue({ article: {} }),
    exporterKb: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-kb/1.0', exportedAt: '2026-12-27T08:00:00Z', total: 1, articles: [] }),
    listerTachesMco: vi.fn().mockResolvedValue({
      items: [{ id: 'mco_1', programId: 'prg_1', code: 'MCO-01', title: 'Intégrité 4 schémas', category: 'integrite', cadence: 'quotidien', commandHint: 'npm run base:verifier', runbookCode: 'I-03', status: 'active', autoOpenTicketOnFail: true, lastRunAt: null, lastOutcome: 'warning', nextDueAt: '2026-12-28', revision: 1 }],
      recentRuns: [{ id: 'run_1', taskId: 'mco_1', linkedTicketId: 'tck_1', triggerMode: 'manuel', outcome: 'fail', durationMs: 250, summary: 'Échec simulé', ranAt: '2026-12-27T08:05:00Z' }],
    }),
    creerTacheMco: vi.fn().mockResolvedValue({ taskId: 'mco_2', task: {} }),
    executerTacheMco: vi.fn().mockResolvedValue({ runId: 'run_2', run: {}, linkedTicket: COCKPIT_MOCK.derniersTickets[0] }),
    executerTacheMcoReelle: vi.fn().mockResolvedValue({ runId: 'run_3', run: {}, linkedTicket: null, execution: { commandKey: 'base:verifier', outcome: 'ok', exitCode: 0, durationMs: 25, summary: 'Intégrité OK', output: 'anomalies: 0' } }),
    supervisionLire: vi.fn().mockResolvedValue({ processus: COCKPIT_MOCK.processus, derniereNuit: COCKPIT_MOCK.derniereNuit, stats: COCKPIT_MOCK.statsExploitation, checks: [{ id: 'sup_1', status: 'ok', source: 'manuel', moteurPrincipalOk: true, moteurExploitationOk: true, rssMb: 128, pgConnections: 2, summary: 'Sonde OK', capturedAt: '2026-12-27T08:00:00Z' }] }),
    supervisionCapturer: vi.fn().mockResolvedValue({ checkId: 'sup_2' }),
    listerOutils: vi.fn().mockResolvedValue({
      items: [
        { id: 'tol_1', code: 'EXP-P0', title: 'Pilotage Programme', categorie: 'programme', moteur: 'exploitation', schemaName: 'Program', routePath: '/programme', version: '1.0.0', protocolVersion: 'CHUB-1.0', status: 'operationnel', description: 'Poste', capabilities: ['CHUB.PRG.*'], revision: 1 },
        { id: 'tol_2', code: 'EXP-P2', title: 'Observabilité', categorie: 'exploitation', moteur: 'exploitation', schemaName: 'Operations', routePath: '/observabilite', version: '0.1.0', protocolVersion: 'CHUB-1.0', status: 'en_cours', description: 'Obs', capabilities: [], revision: 1 },
      ],
    }),
    enregistrerOutil: vi.fn().mockResolvedValue({ toolId: 'tol_3', tool: {} }),
  };
}

describe('Cadre 2 (Pilotage Programme & Exploitation) · parcours complets des vues 2.0–2.5', () => {
  it('ProgrammeCadrePage monte SuiteShell avec les 6 entrées et charge les données', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeCadrePage],
      providers: [provideRouter([]), { provide: ProgrammeAcces, useValue: acces }],
    });
    const fixture = TestBed.createComponent(ProgrammeCadrePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(acces.cockpit).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelectorAll('.suite-nav-link').length).toBe(6);
    expect(fixture.nativeElement.querySelectorAll('.suite-engines rjs-suite-badge').length).toBe(2);
  });

  it('2.0 Cockpit navigue au clic sur une carte KPI', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeCockpitPage],
      providers: [provideRouter([]), ProgrammeStore, { provide: ProgrammeAcces, useValue: acces }],
    });
    const store = TestBed.inject(ProgrammeStore);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await store.chargerTout();

    const f = TestBed.createComponent(ProgrammeCockpitPage);
    f.detectChanges();
    const cards = f.nativeElement.querySelectorAll('.suite-kpi-card');
    expect(cards.length).toBe(6);
    (cards[1] as HTMLElement).click();
    expect(navSpy).toHaveBeenCalledWith('/programme/tickets');
    // Création d'un second programme depuis le tiroir 2.0.1
    const rootC = f.nativeElement as HTMLElement;
    (rootC.querySelector('.prg-btn-primary') as HTMLButtonElement).click();
    f.detectChanges();
    const pCode = rootC.querySelector('#new-prg-code') as HTMLInputElement;
    const pTitle = rootC.querySelector('#new-prg-title') as HTMLInputElement;
    pCode.value = 'PRG-02'; pCode.dispatchEvent(new Event('input'));
    pTitle.value = 'Programme 2'; pTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    (rootC.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerProgramme).toHaveBeenCalled();
  });

  it('2.1 Gouvernance couvre les 4 onglets, le tiroir livrable/porte 8/8/preuve et les tiroirs de création', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeGouvernancePage],
      providers: [provideRouter([]), ProgrammeStore, { provide: ProgrammeAcces, useValue: acces }],
    });
    const store = TestBed.inject(ProgrammeStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ProgrammeGouvernancePage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    // Ouvrir détail livrable + avancer maturité + avancer section + ajouter section + cocher critère + ajouter preuve
    (root.querySelector('tbody tr') as HTMLElement).click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.detailLivrable).toHaveBeenCalledWith('dlv_1');
    const secCodeIn = root.querySelector('#sec-code') as HTMLInputElement;
    const secTitleIn = root.querySelector('#sec-title') as HTMLInputElement;
    secCodeIn.value = 'S2'; secCodeIn.dispatchEvent(new Event('input'));
    secTitleIn.value = 'Section 2'; secTitleIn.dispatchEvent(new Event('input'));
    const evdInput = root.querySelector('#evd-summary') as HTMLInputElement;
    evdInput.value = 'Test terrain Mac';
    evdInput.dispatchEvent(new Event('input'));
    f.detectChanges();
    for (const b of [...root.querySelectorAll<HTMLButtonElement>('aside .prg-btn')]) {
      if (!b.disabled) b.click();
    }
    await f.whenStable();
    expect(acces.creerSection).toHaveBeenCalled();
    expect(acces.modifierSection).toHaveBeenCalled();
    expect(acces.evaluerPromotion).toHaveBeenCalled();
    expect(acces.ajouterPreuve).toHaveBeenCalled();
    // Fermer le tiroir livrable avant de tester les onglets + création
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();

    // Basculer entre les 5 onglets (livrables, projets, arbitrages, lacunes, auto-évolution)
    const tabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(5);
    tabs[1].click(); // projets
    f.detectChanges();
    expect(root.textContent).toContain('PRG-00');
    tabs[2].click(); // arbitrages
    f.detectChanges();
    expect(root.textContent).toContain('Cible hébergement');
    tabs[4].click(); // auto-évolution P0
    f.detectChanges();
    expect(root.textContent).toContain('Auto-évolution');
    tabs[3].click(); // lacunes
    f.detectChanges();
    // Ouvrir tiroir création lacune et soumettre
    const btnCreate = root.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement;
    btnCreate.click();
    f.detectChanges();
    const gapInput = root.querySelector('#gap-title') as HTMLInputElement;
    gapInput.value = 'Nouvelle lacune';
    gapInput.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerLacune).toHaveBeenCalled();
  });

  it('2.2 Tickets & 2.3 KB : workflow complet, commentaire, capitalisation KB, statut KB et export JSON', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeTicketsPage, ProgrammeKbPage],
      providers: [provideRouter([]), ProgrammeStore, { provide: ProgrammeAcces, useValue: acces }],
    });
    const store = TestBed.inject(ProgrammeStore);
    await store.chargerTout();

    // 2.2 Tickets
    const fTck = TestBed.createComponent(ProgrammeTicketsPage);
    fTck.detectChanges();
    const rootT = fTck.nativeElement as HTMLElement;
    (rootT.querySelector('tbody tr') as HTMLElement).click();
    await fTck.whenStable();
    fTck.detectChanges();
    // Capitaliser en KB
    const btnCap = rootT.querySelector('aside .prg-btn-ok') as HTMLButtonElement;
    btnCap.click();
    await fTck.whenStable();
    expect(acces.capitaliserTicketEnKb).toHaveBeenCalledWith('tck_1');
    // Commenter
    const cInput = rootT.querySelector('#tck-comment') as HTMLInputElement;
    cInput.value = 'Diagnostic confirmé';
    cInput.dispatchEvent(new Event('input'));
    fTck.detectChanges();
    const allBtns = [...rootT.querySelectorAll<HTMLButtonElement>('aside button.prg-btn')];
    allBtns.at(-1)?.click();
    await fTck.whenStable();
    expect(acces.commenterTicket).toHaveBeenCalled();
    // Créer ticket
    (rootT.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement).click();
    fTck.detectChanges();
    const tInput = rootT.querySelector('#new-tck-title') as HTMLInputElement;
    tInput.value = 'Incident disque';
    tInput.dispatchEvent(new Event('input'));
    fTck.detectChanges();
    [...rootT.querySelectorAll<HTMLButtonElement>('aside .prg-btn-primary')].at(-1)?.click();
    await fTck.whenStable();
    expect(acces.creerTicket).toHaveBeenCalled();

    // 2.3 KB : détail, archivage, création et export JSON
    const fKb = TestBed.createComponent(ProgrammeKbPage);
    fKb.detectChanges();
    const rootK = fKb.nativeElement as HTMLElement;
    (rootK.querySelector('.prg-card-clickable') as HTMLElement).click();
    await fKb.whenStable();
    fKb.detectChanges();
    (rootK.querySelector('aside .prg-btn-warn') as HTMLButtonElement).click();
    await fKb.whenStable();
    expect(acces.modifierKb).toHaveBeenCalled();

    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:kb');
    URL.revokeObjectURL = vi.fn();
    try {
      const tbBtns = rootK.querySelectorAll<HTMLButtonElement>('.suite-toolbar-actions button');
      tbBtns[0].click(); // export JSON
      await fKb.whenStable();
      expect(acces.exporterKb).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('2.4 Exploitation MCO & 2.5 Portail Outils : exécution OK/fail/nuit, sonde, création tâche MCO et outil', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeExploitationPage, ProgrammePortailPage],
      providers: [provideRouter([]), ProgrammeStore, { provide: ProgrammeAcces, useValue: acces }],
    });
    const store = TestBed.inject(ProgrammeStore);
    await store.chargerTout();

    // 2.4 Exploitation
    const fExp = TestBed.createComponent(ProgrammeExploitationPage);
    fExp.detectChanges();
    const rootE = fExp.nativeElement as HTMLElement;
    (rootE.querySelector('.prg-btn-ok') as HTMLButtonElement).click();
    (rootE.querySelector('.prg-btn-danger') as HTMLButtonElement).click();
    const btnReel = rootE.querySelector('tbody .prg-btn-primary') as HTMLButtonElement;
    btnReel.click();
    await fExp.whenStable();
    expect(acces.executerTacheMco).toHaveBeenCalledWith('mco_1', { triggerMode: 'manuel', outcome: 'ok' });
    expect(acces.executerTacheMco).toHaveBeenCalledWith('mco_1', { triggerMode: 'manuel', outcome: 'fail' });
    expect(acces.executerTacheMcoReelle).toHaveBeenCalledWith('mco_1', {});
    // Créer tâche MCO
    const topBtns = rootE.querySelectorAll<HTMLButtonElement>(':scope > .prg-actions > button');
    topBtns[0].click(); // capture sonde
    topBtns[1].click(); // ouvrir tiroir tâche MCO
    fExp.detectChanges();
    const mCode = rootE.querySelector('#mco-code') as HTMLInputElement;
    const mTitle = rootE.querySelector('#mco-title') as HTMLInputElement;
    mCode.value = 'MCO-99';
    mCode.dispatchEvent(new Event('input'));
    mTitle.value = 'Audit PG';
    mTitle.dispatchEvent(new Event('input'));
    fExp.detectChanges();
    (rootE.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await fExp.whenStable();
    expect(acces.supervisionCapturer).toHaveBeenCalled();
    expect(acces.creerTacheMco).toHaveBeenCalled();

    // 2.5 Portail Outils
    const fPort = TestBed.createComponent(ProgrammePortailPage);
    fPort.detectChanges();
    const rootP = fPort.nativeElement as HTMLElement;
    expect(rootP.textContent).toContain('EXP-P0');
    (rootP.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement).click();
    fPort.detectChanges();
    const pCode = rootP.querySelector('#tol-code') as HTMLInputElement;
    const pTitle = rootP.querySelector('#tol-title') as HTMLInputElement;
    const pRoute = rootP.querySelector('#tol-route') as HTMLInputElement;
    pCode.value = 'EXP-P9'; pCode.dispatchEvent(new Event('input'));
    pTitle.value = 'Nouvel outil'; pTitle.dispatchEvent(new Event('input'));
    pRoute.value = '/exp-p9'; pRoute.dispatchEvent(new Event('input'));
    fPort.detectChanges();
    (rootP.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await fPort.whenStable();
    expect(acces.enregistrerOutil).toHaveBeenCalled();
  });
});
