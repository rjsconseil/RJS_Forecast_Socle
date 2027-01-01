import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { ProgrammeAcces } from './programme.acces';
import { ProgrammeStore } from './programme.store';

describe('Zone Tampon CHUB de Pilotage Programme V2 (ProgrammeAcces + ProgrammeStore)', () => {
  it('ProgrammeAcces route les opérations CHUB.PRG.* via ChubClient', async () => {
    const chub = {
      lireDonnees: vi.fn().mockResolvedValue({ items: [], recentRuns: [], checks: [], stats: {}, familles: [] }),
      executerDonnees: vi.fn().mockResolvedValue({ ok: true, linkedTicket: null, article: {}, ticket: {}, deliverable: {}, task: {}, risk: {} }),
    };
    TestBed.configureTestingModule({
      providers: [ProgrammeAcces, { provide: ChubClient, useValue: chub }],
    });
    const acces = TestBed.inject(ProgrammeAcces);

    await acces.cockpit();
    await acces.cockpit('prg_1');
    await acces.initialiser();
    await acces.synchroniserCorpus('prg_1');
    await acces.creerProgramme({ code: 'P2', title: 'Prog 2', vision: 'V' });
    await acces.creerChantier({ programId: 'prg_1', code: 'V6', title: 'Vague 6', nature: 'infra' });
    await acces.listerProjets('prg_1');
    await acces.cheminCritique('prg_1');
    await acces.detailProjet('pjt_1');
    await acces.creerProjet({ programId: 'prg_1', streamId: 'str_1', code: 'PRJ-1', title: 'P', priority: 'medium' });
    await acces.modifierProjet('pjt_1', 1, { priority: 'high' });
    await acces.listerTachesProjet({ programId: 'prg_1', projectId: 'pjt_1' });
    await acces.creerTacheProjet({ projectId: 'pjt_1', title: 'Jalon 1', isMilestone: true, weight: 2 });
    await acces.modifierTacheProjet('ptk_1', 1, { title: 'Jalon 1 maj' });
    await acces.transitionnerTacheProjet('ptk_1', 1, 'done', 'Fait');
    await acces.supprimerTacheProjet('ptk_1', 1);
    await acces.listerRisques({ programId: 'prg_1' });
    await acces.matriceRisques('prg_1');
    await acces.creerRisque({ programId: 'prg_1', title: 'R1', category: 'technique', probability: 3, impact: 4 });
    await acces.modifierRisque('rsk_1', 1, { probability: 2, status: 'attenue' });
    await acces.cloreRisque('rsk_1', 1, 'Clos');
    await acces.listerLivrables('prg_1');
    await acces.detailLivrable('dlv_1');
    await acces.creerLivrable({ projectId: 'pjt_1', code: 'C1', title: 'T', deliverableType: 'document_pdf' });
    await acces.modifierLivrable('dlv_1', 1, { maturityStage: 'eprouve_terrain' });
    await acces.creerSection('dlv_1', { sectionCode: 'S1', title: 'Sec', isExtension: true });
    await acces.modifierSection('sec_1', 1, { depthLevel: 'eprouve' });
    await acces.ajouterPreuve('dlv_1', { evidenceType: 'test_terrain', summary: 'OK', result: 'pass' });
    await acces.evaluerPromotion('dlv_1', 'C1', 1, true, 'ok');
    await acces.autoEvolutionLire('prg_1');
    await acces.listerLacunes('prg_1');
    await acces.creerLacune({ programId: 'prg_1', category: 'profondeur', severity: 'majeur', title: 'L' });
    await acces.resoudreLacune('gap_1', 1);
    await acces.listerDecisions('prg_1');
    await acces.creerDecision({ programId: 'prg_1', code: 'V7', title: 'D', proposal: 'P' });
    await acces.arbitrerDecision('dec_1', 1, 'valide', 'OK');
    await acces.listerTickets();
    await acces.detailTicket('tck_1');
    await acces.creerTicket({ ticketType: 'incident', severity: 'P1', component: 'api', title: 'Err' });
    await acces.transitionnerTicket('tck_1', 1, 'resolu', { rootCause: 'R', resolution: 'Fix' });
    await acces.commenterTicket('tck_1', 'Note');
    await acces.capitaliserTicketEnKb('tck_1');
    await acces.listerKb('mco');
    await acces.detailKb('kba_1');
    await acces.creerKb({ title: 'K', category: 'procedure', summary: 'S', content: 'C', tags: ['a'] });
    await acces.modifierKb('kba_1', 1, { status: 'publie' });
    await acces.exporterKb();
    await acces.listerTachesMco();
    await acces.creerTacheMco({ code: 'MCO-9', title: 'T', category: 'integrite', cadence: 'quotidien' });
    await acces.modifierTacheMco('mco_1', 1, { status: 'pause' });
    await acces.executerTacheMco('mco_1', { triggerMode: 'manuel', outcome: 'ok' });
    await acces.executerTacheMcoReelle('mco_1', { dryRun: true });
    await acces.supervisionLire();
    await acces.supervisionCapturer('check');
    await acces.listerOutils();
    await acces.catalogueFamilles();
    await acces.synchroniserManifesteOutils();
    await acces.enregistrerOutil({
      code: 'EXP-P9', title: 'Outil', categorie: 'exploitation', familyCode: 'maintenance', moteur: 'exploitation',
      schemaName: 'Operations', routePath: '/exp9', version: '1.0.0', protocolVersion: 'CHUB-1.0', status: 'planifie',
    });

    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.PRG.COCKPIT.LIRE', { programId: 'prg_1' });
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.PRG.PROJETS.CHEMIN_CRITIQUE', { programId: 'prg_1' });
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.PRG.RISQUES.MATRICE.LIRE', { programId: 'prg_1' });
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.PRG.OUTILS.CATALOGUE_FAMILLES');
    expect(chub.executerDonnees).toHaveBeenCalledWith('CHUB.PRG.TICKETS.CAPITALISER_KB', expect.objectContaining({ id: 'tck_1' }));
    expect(chub.executerDonnees).toHaveBeenCalledWith('CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE', {});
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.PRG.KB.EXPORTER');
  });

  it('ProgrammeStore orchestre les actions V2 et traduit les erreurs serveur sans crash', async () => {
    const mockAcces: Record<string, ReturnType<typeof vi.fn>> = {
      cockpit: vi.fn().mockResolvedValue({ initialise: false, programId: 'prg_1', programmes: [], syntheseProgramme: null, feuilleRoute: [], cheminCritique: [], risquesMatrice: null, statsExploitation: {}, derniersTickets: [], decisionsEnAttente: [], derniereNuit: null, processus: { rssMb: 10, heapUsedMb: 5, uptimeSeconds: 1, nodeVersion: 'v26' } }),
      initialiser: vi.fn().mockResolvedValue({ programId: 'prg_1', dejaInitialise: false }),
      synchroniserCorpus: vi.fn().mockResolvedValue({ verifies: 2 }),
      creerProgramme: vi.fn().mockResolvedValue({ programId: 'prg_2', program: { id: 'prg_2' } }),
      creerChantier: vi.fn().mockResolvedValue({ streamId: 'str_5', stream: {} }),
      listerProjets: vi.fn().mockResolvedValue({ items: [] }),
      cheminCritique: vi.fn().mockResolvedValue({ items: [] }),
      detailProjet: vi.fn().mockResolvedValue({ project: { id: 'pjt_1' }, stream: null, cheminCritique: null, tasks: [], deliverables: [], risks: [], decisions: [] }),
      creerProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_2', project: { id: 'pjt_2' } }),
      modifierProjet: vi.fn().mockResolvedValue({ project: {} }),
      listerTachesProjet: vi.fn().mockResolvedValue({ items: [] }),
      creerTacheProjet: vi.fn().mockResolvedValue({ taskId: 'ptk_1', task: { id: 'ptk_1' } }),
      modifierTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1' } }),
      transitionnerTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1' } }),
      supprimerTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1' }, deleted: true }),
      listerRisques: vi.fn().mockResolvedValue({ items: [] }),
      matriceRisques: vi.fn().mockResolvedValue({ programId: 'prg_1', synthese: { id: 'prg_1', risquesTotal: 0, risquesOuverts: 0, risquesCritiques: 0, risquesMajeurs: 0, risquesModeres: 0, risquesMaterialises: 0, risquesClos: 0, risquesMitiges: 0, tauxMitigationPct: 100, scoreExpositionMax: 0, scoreExpositionMoyen: 0 }, items: [] }),
      creerRisque: vi.fn().mockResolvedValue({ riskId: 'rsk_1', risk: { id: 'rsk_1' } }),
      modifierRisque: vi.fn().mockResolvedValue({ risk: { id: 'rsk_1' } }),
      cloreRisque: vi.fn().mockResolvedValue({ risk: { id: 'rsk_1' } }),
      listerLivrables: vi.fn().mockResolvedValue({ items: [] }),
      detailLivrable: vi.fn().mockResolvedValue({ deliverable: { id: 'dlv_1' }, sections: [] }),
      creerLivrable: vi.fn().mockResolvedValue({ deliverableId: 'dlv_1', deliverable: { id: 'dlv_1' } }),
      modifierLivrable: vi.fn().mockResolvedValue({ deliverable: {} }),
      creerSection: vi.fn().mockResolvedValue({ sectionId: 'sec_1', section: {} }),
      modifierSection: vi.fn().mockResolvedValue({ section: {} }),
      ajouterPreuve: vi.fn().mockResolvedValue({ evidenceId: 'evd_1' }),
      evaluerPromotion: vi.fn().mockResolvedValue({}),
      autoEvolutionLire: vi.fn().mockResolvedValue({ programId: 'prg_1', stats: { id: 'prg_1', total: 1, ouverts: 1, enCours: 0, resolus: 0, bloquants: 0, majeurs: 1, mineurs: 0, tauxResolutionPct: 0 }, items: [] }),
      listerLacunes: vi.fn().mockResolvedValue({ items: [] }),
      creerLacune: vi.fn().mockResolvedValue({ gapId: 'gap_1', gap: {} }),
      resoudreLacune: vi.fn().mockResolvedValue({ gap: {} }),
      listerDecisions: vi.fn().mockResolvedValue({ items: [] }),
      creerDecision: vi.fn().mockResolvedValue({ decisionId: 'dec_1' }),
      arbitrerDecision: vi.fn().mockResolvedValue({ decision: {} }),
      listerTickets: vi.fn().mockResolvedValue({ items: [] }),
      detailTicket: vi.fn().mockResolvedValue({ ticket: { id: 'tck_1' }, events: [], kbArticle: null }),
      creerTicket: vi.fn().mockResolvedValue({ ticketId: 'tck_1', ticket: { id: 'tck_1' } }),
      transitionnerTicket: vi.fn().mockResolvedValue({ ticket: {} }),
      commenterTicket: vi.fn().mockResolvedValue({ eventId: 'tev_1' }),
      capitaliserTicketEnKb: vi.fn().mockResolvedValue({ kbArticleId: 'kba_1', article: { id: 'kba_1' }, ticket: {} }),
      listerKb: vi.fn().mockResolvedValue({ items: [] }),
      detailKb: vi.fn().mockResolvedValue({ article: { id: 'kba_1' }, sourceTicket: null }),
      creerKb: vi.fn().mockResolvedValue({ kbArticleId: 'kba_1', article: { id: 'kba_1' } }),
      modifierKb: vi.fn().mockResolvedValue({ article: {} }),
      exporterKb: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-kb/1.0', exportedAt: '2026-12-27', total: 0, articles: [] }),
      listerTachesMco: vi.fn().mockResolvedValue({ items: [], recentRuns: [] }),
      creerTacheMco: vi.fn().mockResolvedValue({ taskId: 'mco_1', task: {} }),
      modifierTacheMco: vi.fn().mockResolvedValue({ task: { id: 'mco_1' } }),
      executerTacheMco: vi.fn().mockResolvedValue({ runId: 'run_1', run: {}, linkedTicket: null }),
      executerTacheMcoReelle: vi.fn().mockResolvedValue({ runId: 'run_2', run: {}, linkedTicket: null, execution: { commandKey: 'base:verifier', outcome: 'ok', exitCode: 0, durationMs: 10, summary: 'OK', output: '' } }),
      supervisionLire: vi.fn().mockResolvedValue({ processus: { rssMb: 10 }, derniereNuit: null, stats: {}, checks: [] }),
      supervisionCapturer: vi.fn().mockResolvedValue({ checkId: 'sup_1' }),
      listerOutils: vi.fn().mockResolvedValue({ items: [] }),
      catalogueFamilles: vi.fn().mockResolvedValue({ manifesteDisponible: true, manifestePath: '', versionPlateforme: 'v1.3', commitReference: 'abc', synchronises: 9, derives: 0, totalManifeste: 9, familles: [], items: [] }),
      synchroniserManifesteOutils: vi.fn().mockResolvedValue({ manifesteDisponible: true, synchronises: 9, derives: 0, misAJour: [], crees: [] }),
      enregistrerOutil: vi.fn().mockResolvedValue({ toolId: 'tol_1', tool: {} }),
    };

    TestBed.configureTestingModule({
      providers: [ProgrammeStore, { provide: ProgrammeAcces, useValue: mockAcces }],
    });
    const store = TestBed.inject(ProgrammeStore);

    expect(await store.initialiserProgramme()).toBe(true);
    expect(await store.synchroniserCorpus()).toEqual({ verifies: 2 });
    expect(await store.creerProgramme({ code: 'P2', title: 'Programme 2' })).toBe(true);
    expect(await store.creerChantier({ programId: 'prg_1', code: 'V6', title: 'V6', nature: 'infra' })).toBe(true);
    expect(await store.creerProjet({ programId: 'prg_1', streamId: 'str_5', code: 'PRJ-5', title: 'P5', priority: 'medium' })).not.toBeNull();
    expect(await store.lireDetailProjet('pjt_1')).not.toBeNull();
    expect(await store.creerTacheProjet({ projectId: 'pjt_1', title: 'T1' })).not.toBeNull();
    expect(await store.modifierTacheProjet('ptk_1', 1, { title: 'T1b' })).toBe(true);
    expect(await store.transitionnerTacheProjet('ptk_1', 1, 'doing')).toBe(true);
    expect(await store.supprimerTacheProjet('ptk_1', 1)).toBe(true);
    expect(await store.creerRisque({ programId: 'prg_1', title: 'R1', category: 'technique', probability: 3, impact: 3 })).not.toBeNull();
    expect(await store.modifierRisque('rsk_1', 1, { status: 'attenue' })).toBe(true);
    expect(await store.cloreRisque('rsk_1', 1)).toBe(true);
    expect(await store.lireDetailLivrable('dlv_1')).not.toBeNull();
    expect(await store.creerLivrable({ projectId: 'p1', code: 'C', title: 'T', deliverableType: 'document_pdf' })).not.toBeNull();
    expect(await store.modifierLivrable('dlv_1', 1, { title: 'T2' })).toBe(true);
    expect(await store.creerSection('dlv_1', { sectionCode: 'S1', title: 'Sec', isExtension: true })).toBe(true);
    expect(await store.modifierSection('sec_1', 1, { depthLevel: 'eprouve' })).toBe(true);
    expect(await store.ajouterPreuve('dlv_1', { evidenceType: 'test_terrain', summary: 'ok', result: 'pass' })).toBe(true);
    expect(await store.evaluerPromotion('dlv_1', 'C1', 1, true)).toBe(true);
    expect(await store.creerLacune({ programId: 'prg_1', category: 'profondeur', severity: 'majeur', title: 'G' })).toBe(true);
    expect(await store.resoudreLacune('gap_1', 1)).toBe(true);
    expect(await store.creerDecision({ programId: 'prg_1', code: 'V7', title: 'D', proposal: 'P' })).toBe(true);
    expect(await store.arbitrerDecision('dec_1', 1, 'valide', 'OK')).toBe(true);
    expect(await store.modifierProjet('pjt_1', 1, { priority: 'high' })).toBe(true);
    expect(await store.lireDetailTicket('tck_1')).not.toBeNull();
    expect(await store.creerTicket({ ticketType: 'incident', severity: 'P2', component: 'db', title: 'T' })).not.toBeNull();
    expect(await store.transitionnerTicket('tck_1', 1, 'resolu')).toBe(true);
    expect(await store.commenterTicket('tck_1', 'hi')).toBe(true);
    expect(await store.capitaliserTicketEnKb('tck_1')).not.toBeNull();
    expect(await store.lireDetailKb('kba_1')).not.toBeNull();
    expect(await store.creerKb({ title: 'K', category: 'runbook', summary: 'S', content: 'C' })).not.toBeNull();
    expect(await store.modifierKb('kba_1', 1, { status: 'archive' })).toBe(true);
    expect(await store.exporterKb()).not.toBeNull();
    expect(await store.creerTacheMco({ code: 'M', title: 'T', category: 'integrite', cadence: 'quotidien' })).toBe(true);
    expect(await store.modifierTacheMco('mco_1', 1, { status: 'pause' })).toBe(true);
    expect(await store.executerTacheMco('mco_1', { outcome: 'ok' })).not.toBeNull();
    expect(await store.executerTacheMcoReelle('mco_1', { dryRun: true })).not.toBeNull();
    expect(await store.capturerSupervision('test')).toBe(true);
    expect(await store.synchroniserManifesteOutils()).not.toBeNull();
    expect(await store.enregistrerOutil({
      code: 'X', title: 'T', categorie: 'exploitation', moteur: 'exploitation',
      schemaName: 'Operations', routePath: '/x', version: '1.0.0', protocolVersion: 'CHUB-1.0', status: 'planifie',
    })).toBe(true);

    // Toast notification
    store.notifier({ text: 'OK' });
    expect(store.toast()?.text).toBe('OK');
    store.effacerToast();
    expect(store.toast()).toBeNull();

    // Vérifier le chemin d'erreur sur chaque chargeur et exécuteur
    mockAcces['cockpit'].mockRejectedValueOnce(new Error('panne cockpit'));
    await store.chargerCockpit();
    expect(store.erreur()).toBeTruthy();

    mockAcces['listerTickets'].mockRejectedValueOnce(new Error('panne tickets'));
    await store.chargerTickets();
    mockAcces['listerKb'].mockRejectedValueOnce(new Error('panne kb'));
    await store.chargerKb();
    mockAcces['listerTachesMco'].mockRejectedValueOnce(new Error('panne mco'));
    await store.chargerExploitation();
    mockAcces['listerOutils'].mockRejectedValueOnce(new Error('panne outils'));
    await store.chargerOutils();
    mockAcces['listerProjets'].mockRejectedValueOnce(new Error('panne gouv'));
    await store.chargerGouvernance();
    mockAcces['initialiser'].mockRejectedValueOnce(new Error('panne init'));
    expect(await store.initialiserProgramme()).toBe(false);
  });
});
