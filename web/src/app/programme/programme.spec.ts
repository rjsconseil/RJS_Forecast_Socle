import { texteDuSite } from '../core/textes';
import { TestBed } from '@angular/core/testing';
import { PROGRAMME_SUITE } from './programme.application';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import type { Type } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import '../platform/interfaces.gen';
import { SuiteEcran } from '../suite-cadre/essais/suite-ecran';
import { ProgrammeCadrePage } from './cadre/programme-cadre.page';
import { ProgrammeAcces } from './tampon/programme.acces';
import { ProgrammeStore } from './tampon/programme.store';
import type { ProgramCockpitData } from './tampon/programme.types';
import { ProgrammeCockpitPage } from './vues/programme-cockpit.page';
import { ProgrammeExploitationPage } from './vues/programme-exploitation.page';
import { ProgrammeGouvernancePage } from './vues/programme-gouvernance.page';
import { ProgrammeKbPage } from './vues/programme-kb.page';
import { ProgrammePortailPage } from './vues/programme-portail.page';
import { ProgrammeProjetDetailPage } from './vues/programme-projet-detail.page';
import { ProgrammeProjetsPage } from './vues/programme-projets.page';
import { ProgrammeTicketsPage } from './vues/programme-tickets.page';

const COCKPIT_MOCK: ProgramCockpitData = {
  initialise: true,
  programId: 'prg_1',
  programmes: [{ id: 'prg_1', code: 'PRG-EXP-2026', title: 'Programme Exploitation', vision: '', status: 'actif', targetRepoDir: '', officialRepoDir: '', revision: 1 }],
  syntheseProgramme: {
    id: 'prg_1', code: 'PRG-EXP-2026', title: 'Programme Exploitation', status: 'actif',
    vaguesTotal: 6, projetsTotal: 25, projetsTermines: 15, livrablesTotal: 18, livrablesSynchronises: 12,
    livrablesPretsPromotion: 1, livrablesPromus: 0, maturiteMoyenneDixieme: 65, evidencesPassTotal: 2,
    gapsOuvertsTotal: 3, gapsAutoEvolutionOuverts: 1, decisionsEnAttente: 1, decisionsValidees: 6, avancementProgrammePct: 60,
  },
  feuilleRoute: [
    { id: 'str_0', programId: 'prg_1', code: 'V0', title: 'Fondation', nature: 'gouvernance', waveOrder: 0, status: 'termine', projetsTotal: 2, projetsTermines: 2, projetsEnCours: 0, projetsBloques: 0, livrablesTotal: 2, avancementPct: 100 },
    { id: 'str_1', programId: 'prg_1', code: 'V1', title: 'Installation', nature: 'infra', waveOrder: 1, status: 'en_cours', projetsTotal: 2, projetsTermines: 0, projetsEnCours: 1, projetsBloques: 0, livrablesTotal: 2, avancementPct: 25 },
    { id: 'str_2', programId: 'prg_1', code: 'V2', title: 'Observabilité', nature: 'app_n3', waveOrder: 2, status: 'planifie', projetsTotal: 1, projetsTermines: 0, projetsEnCours: 0, projetsBloques: 0, livrablesTotal: 1, avancementPct: 0 },
  ],
  cheminCritique: [
    {
      id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', priority: 'high', status: 'active',
      tachesTotal: 3, tachesTerminees: 2, tachesEnCours: 1, tachesBloquees: 0, jalonsTotal: 2, jalonsEnRetard: 0,
      avancementPonderePct: 80, livrablesTotal: 2, dependancesBloquantes: 0,
      risquesOuverts: 1, risqueScoreMax: 16, santeProjet: 'vigilance',
    },
    {
      id: 'pjt_2', programId: 'prg_1', streamId: 'str_1', code: 'INST-01', title: 'Install', priority: 'medium', status: 'paused',
      tachesTotal: 1, tachesTerminees: 0, tachesEnCours: 0, tachesBloquees: 1, jalonsTotal: 1, jalonsEnRetard: 1,
      avancementPonderePct: 0, livrablesTotal: 1, dependancesBloquantes: 1,
      risquesOuverts: 0, risqueScoreMax: 0, santeProjet: 'critique',
    },
  ],
  risquesMatrice: {
    id: 'prg_1', risquesTotal: 2, risquesOuverts: 2, risquesCritiques: 1, risquesMajeurs: 1, risquesModeres: 0,
    risquesMaterialises: 0, risquesClos: 0, risquesMitiges: 1, tauxMitigationPct: 50, scoreExpositionMax: 16, scoreExpositionMoyen: 12,
  },
  statsExploitation: {
    id: 'global', ticketsTotal: 2, ticketsOuverts: 1, ticketsP1Ouverts: 1, ticketsP2Ouverts: 0,
    ticketsResolus: 1, ticketsClos: 0, ticketsCapitalisesKb: 1, tauxCapitalisationKbPct: 100, mttrMinutes: 15,
    kbTotal: 4, kbPublies: 4, mcoTachesActives: 9, mcoTachesEnRetard: 0, mcoRunsTotal: 5, mcoRunsOk: 4,
    mcoTauxReussitePct: 80, outilsTotal: 13, outilsOperationnels: 13, sondesTotal: 3, sondesOk: 3,
    disponibilitePct: 100, dernierStatutSupervision: 'ok',
  },
  derniersTickets: [
    { id: 'tck_1', programId: 'prg_1', deliverableId: null, kbArticleId: null, code: 'TCK-001', ticketType: 'incident', severity: 'P1', status: 'en_cours', component: 'moteur-2', title: 'Pic latence', description: 'Détail', rootCause: '', resolution: '', runbookCode: 'I-07', openedAt: '2026-12-27T08:00:00Z', resolvedAt: null, closedAt: null, revision: 1 },
  ],
  decisionsEnAttente: [
    { id: 'dec_1', programId: 'prg_1', code: 'V6', title: 'Cible hébergement', proposal: 'Mac + Docker', decisionStatus: 'en_attente', decidedAt: null, rationale: '', revision: 1 },
  ],
  budget: {
    id: 'total|prg_1', programId: 'prg_1', projectId: null, projetsDotes: 1, projetsEnDepassement: 0, ceilingCents: 500_000, paidCents: 120_000,
    engagedCents: 200_000, remainingCents: 380_000, uncommittedCents: 300_000, pendingCents: 0, consommePct: 24, state: 'ok', startDate: null, dueDate: '2027-03-31',
  },
  attention: [
    { id: 'jalon|ptk_1', programId: 'prg_1', rang: 1, total: 2, nature: 'jalon', sourceId: 'ptk_1', projectId: 'pjt_2', code: 'PTK-001', title: 'Mise en service', projectTitle: 'Install', dueDate: '2026-12-20', joursRetard: 12, amountCents: null, score: null },
    { id: 'decision|dec_1', programId: 'prg_1', rang: 2, total: 2, nature: 'decision', sourceId: 'dec_1', projectId: null, code: 'V6', title: 'Cible hébergement', projectTitle: null, dueDate: null, joursRetard: null, amountCents: null, score: null },
  ],
  prochaineEtape: { id: 'etape|prg_1', programId: 'prg_1', rang: 0, total: 0, nature: 'etape', sourceId: 'ptk_2', projectId: 'pjt_1', code: 'PTK-002', title: 'Recette', projectTitle: 'Pilotage', dueDate: '2027-01-15', joursRetard: null, amountCents: null, score: null },
  derniereNuit: { le: '2026-12-27', etat: 'ok', dureeMs: 1200, anomalies: 0, sauvegarde: 'dump', restaurationReussie: true },
  processus: { rssMb: 128, heapUsedMb: 64, uptimeSeconds: 3600, nodeVersion: 'v26.13.1' },
};

function makeMockAcces() {
  return {
    cockpit: vi.fn().mockResolvedValue(COCKPIT_MOCK),
    cycle: vi.fn().mockResolvedValue({
      context: { period: { label: 'Janvier 2027' }, budgets: [{}] },
      figures: { 'bpm.soldeAttendu': { valueCents: 45_000, unavailableReason: null }, 'bpm.patrimoineDisponible': { valueCents: null, unavailableReason: 'Aucun capital de départ' } },
    }),
    initialiser: vi.fn().mockResolvedValue({ programId: 'prg_1', dejaInitialise: false }),
    synchroniserCorpus: vi.fn().mockResolvedValue({ verifies: 18 }),
    creerProgramme: vi.fn().mockResolvedValue({ programId: 'prg_2', program: { id: 'prg_2' } }),
    creerChantier: vi.fn().mockResolvedValue({ streamId: 'str_6', stream: {} }),
    listerProjets: vi.fn().mockResolvedValue({
      items: [
        { id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', level: 'N3', priority: 'high', ownerRole: 'Resp', status: 'active', dependsOn: ['MOTEUR-02'], promptRef: 'PR #346', revision: 1, budget: { ...COCKPIT_MOCK.budget!, id: 'pjt_1', projectId: 'pjt_1', state: 'deficit' } },
        { id: 'pjt_2', programId: 'prg_1', streamId: 'str_1', code: 'INST-01', title: 'Install', level: 'N3', priority: 'medium', ownerRole: 'Ops', status: 'paused', dependsOn: [], promptRef: 'PR #350', revision: 1 },
        { id: 'prj_3', programId: 'prg_1', streamId: null, code: '', title: 'Ouvert ailleurs', level: '', priority: 'low', ownerRole: '', status: 'planned', dependsOn: [], promptRef: '', revision: 1 },
      ],
      total: COCKPIT_MOCK.budget,
    }),
    cheminCritique: vi.fn().mockResolvedValue({ items: COCKPIT_MOCK.cheminCritique }),
    detailProjet: vi.fn().mockResolvedValue({
      project: { id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', level: 'N3', priority: 'high', ownerRole: 'Resp', status: 'active', dependsOn: ['MOTEUR-02'], promptRef: 'PR #346', revision: 1 },
      stream: COCKPIT_MOCK.feuilleRoute[0],
      cheminCritique: COCKPIT_MOCK.cheminCritique![0],
      tasks: [
        { id: 'ptk_1', programId: 'prg_1', projectId: 'pjt_1', dependsOnTaskId: null, code: 'PTK-001', title: 'Refonte MPV', owner: 'UI', status: 'todo', priority: 'medium', dueDate: '2026-12-28', weight: 3, isMilestone: true, description: '', revision: 1 },
      ],
      deliverables: [
        { id: 'dlv_1', programId: 'prg_1', projectId: 'pjt_1', code: 'RJSF-ME-01', title: 'Installation', deliverableType: 'document_pdf', maturityStage: 'ebauche_pdf', validationStatus: 'brouillon', sourcePath: 'src.md', pdfPath: 'doc.pdf', sha256Source: '', sha256Pdf: '', pagesCount: 10, syncStatus: 'synchronise', lastSyncedAt: null, revision: 1, score: { id: 'dlv_1', sectionsTotal: 1, sectionsDetaillees: 1, evidencesPass: 1, gapsOuverts: 0, gapsBloquants: 0, criteresTotal: 8, criteresValides: 8, pretPromotion: true, scoreDixieme: 85 } },
      ],
      risks: [
        { id: 'rsk_1', programId: 'prg_1', projectId: 'pjt_1', code: 'RSK-001', title: 'Risque Game Day', category: 'exploitation', probability: 4, impact: 4, status: 'identifie', mitigationPlan: 'Planifier Game Day', owner: 'SRE', closedAt: null, revision: 1 },
      ],
      decisions: COCKPIT_MOCK.decisionsEnAttente,
    }),
    creerProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_3', project: { id: 'pjt_3' } }),
    modifierProjet: vi.fn().mockResolvedValue({ project: {} }),
    listerTachesProjet: vi.fn().mockResolvedValue({ items: [] }),
    creerTacheProjet: vi.fn().mockResolvedValue({ taskId: 'ptk_2', task: { id: 'ptk_2' } }),
    modifierTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1' } }),
    transitionnerTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1', status: 'doing' } }),
    supprimerTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1', status: 'todo', projectId: null }, detached: true }),
    listerRisques: vi.fn().mockResolvedValue({ items: [] }),
    matriceRisques: vi.fn().mockResolvedValue({
      programId: 'prg_1',
      synthese: COCKPIT_MOCK.risquesMatrice,
      items: [
        { id: 'rsk_1', programId: 'prg_1', projectId: 'pjt_1', code: 'RSK-001', title: 'Risque Game Day', category: 'exploitation', probability: 4, impact: 4, status: 'identifie', mitigationPlan: 'Planifier', owner: 'SRE', closedAt: null, revision: 1 },
      ],
    }),
    creerRisque: vi.fn().mockResolvedValue({ riskId: 'rsk_2', risk: { id: 'rsk_2' } }),
    modifierRisque: vi.fn().mockResolvedValue({ risk: { id: 'rsk_1' } }),
    cloreRisque: vi.fn().mockResolvedValue({ risk: { id: 'rsk_1', status: 'clos' } }),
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
    listerKb: vi.fn().mockResolvedValue({ items: [{ id: 'kba_1', programId: 'prg_1', deliverableId: null, code: 'KB-001', title: 'Runbook intégrité', category: 'runbook', status: 'publie', summary: 'Vérif', content: '## Étapes\n- Contrôle PG', tags: ['mco'], sourceTicketId: 'tck_1', sourceTicketCode: 'TCK-001', publishedAt: '2026-12-27T08:00:00Z', revision: 1 }] }),
    detailKb: vi.fn().mockResolvedValue({ article: { id: 'kba_1', code: 'KB-001', title: 'Runbook intégrité', category: 'runbook', status: 'publie', summary: 'Vérif', content: '## Étapes\n- Contrôle PG', tags: ['mco'], sourceTicketId: 'tck_1', sourceTicketCode: 'TCK-001', revision: 1 }, sourceTicket: COCKPIT_MOCK.derniersTickets[0] }),
    creerKb: vi.fn().mockResolvedValue({ kbArticleId: 'kba_2', article: { id: 'kba_2' } }),
    modifierKb: vi.fn().mockResolvedValue({ article: {} }),
    exporterKb: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-kb/1.0', exportedAt: '2026-12-27T08:00:00Z', total: 1, articles: [] }),
    listerTachesMco: vi.fn().mockResolvedValue({
      items: [{ id: 'mco_1', programId: 'prg_1', code: 'MCO-01', title: 'Intégrité 4 schémas', category: 'integrite', cadence: 'quotidien', commandHint: 'npm run base:verifier', runbookCode: 'I-03', status: 'active', autoOpenTicketOnFail: true, lastRunAt: null, lastOutcome: 'warning', nextDueAt: '2026-12-28', revision: 1 }],
      recentRuns: [{ id: 'run_1', taskId: 'mco_1', linkedTicketId: 'tck_1', triggerMode: 'manuel', outcome: 'fail', durationMs: 250, summary: 'Échec simulé', ranAt: '2026-12-27T08:05:00Z' }],
    }),
    creerTacheMco: vi.fn().mockResolvedValue({ taskId: 'mco_2', task: {} }),
    modifierTacheMco: vi.fn().mockResolvedValue({ task: { id: 'mco_1', status: 'pause' } }),
    executerTacheMco: vi.fn().mockResolvedValue({ runId: 'run_2', run: {}, linkedTicket: COCKPIT_MOCK.derniersTickets[0] }),
    executerTacheMcoReelle: vi.fn().mockResolvedValue({ runId: 'run_3', run: {}, linkedTicket: null, execution: { commandKey: 'base:verifier', outcome: 'ok', exitCode: 0, durationMs: 25, summary: 'Intégrité OK', output: 'anomalies: 0' } }),
    supervisionLire: vi.fn().mockResolvedValue({ processus: COCKPIT_MOCK.processus, derniereNuit: COCKPIT_MOCK.derniereNuit, stats: COCKPIT_MOCK.statsExploitation, checks: [{ id: 'sup_1', status: 'ok', source: 'manuel', moteurPrincipalOk: true, moteurExploitationOk: true, rssMb: 128, pgConnections: 2, summary: 'Sonde OK', capturedAt: '2026-12-27T08:00:00Z' }] }),
    supervisionCapturer: vi.fn().mockResolvedValue({ checkId: 'sup_2' }),
    listerOutils: vi.fn().mockResolvedValue({
      items: [
        { id: 'tol_1', code: 'OUT-MNT-01', title: 'Installation & Configuration', categorie: 'exploitation', familyCode: 'maintenance', moteur: 'exploitation', schemaName: 'Operations', routePath: '/exploitation/installation', version: '1.0.0', protocolVersion: 'CHUB-1.0', status: 'operationnel', description: 'Install', capabilities: ['CHUB.EXP.INSTALL.*'], chubPrefix: 'CHUB.EXP.INSTALL.*', specFolder: '1_Maintenance/OUT-MNT-01', specPdfPath: 'docs/a.pdf', specSourcePath: 'docs/a.md', specVersion: '1.0', specShaStatus: 'synchronise', specPages: 6, revision: 1 },
        { id: 'tol_2', code: 'EXP-P0', title: 'Pilotage Programme', categorie: 'programme', familyCode: 'programme', moteur: 'exploitation', schemaName: 'Program', routePath: '/programme', version: '2.0.0', protocolVersion: 'CHUB-1.0', status: 'operationnel', description: 'Poste', capabilities: ['CHUB.PRG.*'], revision: 1 },
      ],
    }),
    catalogueFamilles: vi.fn().mockResolvedValue({
      manifesteDisponible: true,
      manifestePath: 'docs/Documentation_Officielle/99_Sources/manifeste-outils.json',
      versionPlateforme: 'v1.3',
      commitReference: 'c342074f',
      synchronises: 9,
      derives: 0,
      totalManifeste: 9,
      familles: [
        {
          id: 'maintenance', ordre: 1, dossier: '1_Maintenance', libelle: 'Maintenance & Déploiement', description: '3 outils',
          outils: [{ id: 'tol_1', code: 'OUT-MNT-01', title: 'Installation & Configuration', categorie: 'exploitation', familyCode: 'maintenance', moteur: 'exploitation', schemaName: 'Operations', routePath: '/exploitation/installation', version: '1.0.0', protocolVersion: 'CHUB-1.0', status: 'operationnel', description: 'Install', capabilities: ['CHUB.EXP.INSTALL.*'], chubPrefix: 'CHUB.EXP.INSTALL.*', specFolder: '1_Maintenance/OUT-MNT-01', specPdfPath: 'docs/a.pdf', specSourcePath: 'docs/a.md', specVersion: '1.0', specShaStatus: 'synchronise', specPages: 6, revision: 1 }],
        },
        {
          id: 'metier', ordre: 4, dossier: 'Applications_Metier', libelle: 'Applications Métier', description: 'Apps',
          outils: [{ id: 'tol_2', code: 'EXP-P0', title: 'Pilotage Programme', categorie: 'programme', familyCode: 'programme', moteur: 'exploitation', schemaName: 'Program', routePath: '/programme', version: '2.0.0', protocolVersion: 'CHUB-1.0', status: 'operationnel', description: 'Poste', capabilities: ['CHUB.PRG.*'], revision: 1 }],
        },
      ],
      items: [],
    }),
    synchroniserManifesteOutils: vi.fn().mockResolvedValue({ manifesteDisponible: true, synchronises: 9, derives: 0, misAJour: ['OUT-MNT-01'], crees: [] }),
    enregistrerOutil: vi.fn().mockResolvedValue({ toolId: 'tol_3', tool: {} }),
    suggererKb: vi.fn().mockResolvedValue({ query: 'test', items: [] }),
    rechercherKbSql: vi.fn().mockResolvedValue({ query: 'runbook', mode: 'sql_tsvector', items: [] }),
    ganttProjets: vi.fn().mockResolvedValue({ items: [], total: 0, hasAnyCycle: false, criticalTasks: 0 }),
    statistiquesSlaTickets: vi.fn().mockResolvedValue({
      global: { id: 'global', severity: 'ALL', slaCibleHeures: 24, total: 1, ouverts: 1, resolus: 0, horsSlaOuverts: 0, conformiteSlaPct: 100, mttrMinutes: 30, evenementsOpsTotal: 1, evenementsIa: 1, evenementsOutil: 0, evenementsHumain: 0 },
      severites: [],
    }),
    budgetProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_1', projectCode: 'PRG-00', hasEnvelope: false, envelope: null, figures: null }),
    creerEnveloppeProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_1', envelopeId: 'env_1', envelope: { id: 'env_1', status: 'active', fundingSource: 'cycle', amountCents: 150000, revision: 1 }, figures: { ceilingCents: 150000, engagedCents: 0, paidCents: 0, availableCents: 150000, remainingCents: 150000, state: 'active', statusLabel: 'Active' } }),
    escaladerRisque: vi.fn().mockResolvedValue({ risk: { id: 'rsk_1', status: 'materialise' }, ticketId: 'tck_esc', ticket: { id: 'tck_esc', code: 'TCK-100' }, deduplique: false }),
    exporterDecisionMarkdown: vi.fn().mockResolvedValue({ decisionId: 'dec_1', code: 'V1', filename: 'ADR-V1.md', markdown: '# ADR V1' }),
  };
}

/** Ouvre un outil, ses données lues. */
async function ouvrir<T>(page: Type<T>, acces = makeMockAcces(), params: Record<string, string> = {}) {
  TestBed.configureTestingModule({
    imports: [page],
    providers: [
      provideRouter([]),
      ProgrammeStore,
      { provide: ProgrammeAcces, useValue: acces },
      ...(Object.keys(params).length
        ? [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(params), queryParamMap: convertToParamMap({}) }, paramMap: of(convertToParamMap(params)), queryParamMap: of(convertToParamMap({})) } }]
        : []),
    ],
  });
  await TestBed.inject(ProgrammeStore).chargerTout();
  const ecran = new SuiteEcran(TestBed.createComponent(page));
  await ecran.pret();
  return { acces, ecran };
}

describe('Pilotage Programme · le cadre rempli par sa fiche', () => {
  it('montre ses familles, ses pastilles, ses moteurs et l’alerte du moment', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeCadrePage);
    expect(acces.cockpit).toHaveBeenCalled();
    expect(ecran.tous('.suite-families li')).toHaveLength(PROGRAMME_SUITE.families.length);
    expect(ecran.tous('.suite-nav-link')).toHaveLength(4);
    expect(ecran.tous('.suite-engines li')).toHaveLength(1);
    expect(ecran.un('.astra-closing-banner a').getAttribute('href')).toBe('/programme/tickets');
    await ecran.appuyer('libelle.programme.synchroniser-corpus');
    expect(acces.synchroniserCorpus).toHaveBeenCalled();
    expect(acces.synchroniserManifesteOutils).toHaveBeenCalled();
  });

  it('« Nouveau » crée les six objets depuis n’importe quel outil, et le dit', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeCadrePage);
    for (const lettre of ['P', 'J', 'R', 'T', 'K', 'M']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '+', cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: lettre, cancelable: true }));
      await ecran.pret();
      await ecran.remplir('qc-title', `Rapide ${lettre}`);
      await ecran.enregistrer();
      expect(ecran.tiroir).toBeNull();
      expect(ecran.un('.astra-toast a').getAttribute('href')).toMatch(/^\/programme\//);
    }
    for (const creation of [acces.creerProjet, acces.creerTacheProjet, acces.creerRisque, acces.creerTicket, acces.creerKb, acces.creerTacheMco]) {
      expect(creation).toHaveBeenCalledTimes(1);
    }
  });

  it('une création refusée garde la saisie et dit pourquoi', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeCadrePage);
    acces.creerTicket.mockRejectedValueOnce(new Error('refusé'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+', cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', cancelable: true }));
    await ecran.pret();
    await ecran.remplir('qc-title', 'Panne');
    await ecran.enregistrer();
    expect(ecran.un<HTMLInputElement>('#qc-title').value).toBe('Panne');
    expect(ecran.tous('[role="alert"]', ecran.tiroir!)).toHaveLength(1);
  });

  it('vide, propose de se remplir ; sans ticket critique, alerte sur les risques', async () => {
    const acces = makeMockAcces();
    const sansP1 = { ...COCKPIT_MOCK, statsExploitation: { ...COCKPIT_MOCK.statsExploitation, ticketsP1Ouverts: 0 } };
    acces.cockpit.mockResolvedValue({ ...sansP1, initialise: false });
    const { ecran } = await ouvrir(ProgrammeCadrePage, acces);
    expect(ecran.tous('.astra-closing-banner')).toHaveLength(0);
    acces.cockpit.mockResolvedValue(sansP1);
    await ecran.appuyer('libelle.programme.initialiser');
    expect(acces.initialiser).toHaveBeenCalled();
    expect(ecran.tous('.suite-empty-state')).toHaveLength(0);
    expect(ecran.un('.astra-closing-banner a').getAttribute('href')).toBe('/programme/gouvernance');
  });
});

describe('Pilotage Programme · la famille Pilotage', () => {
  it('sans cycle ouvert ni budget, le cockpit le dit au lieu d’inventer un chiffre', async () => {
    const acces = makeMockAcces();
    acces.cycle.mockRejectedValue(new Error('NOT_FOUND'));
    acces.cockpit.mockResolvedValue({ ...COCKPIT_MOCK, budget: null, attention: [], prochaineEtape: null });
    const { ecran } = await ouvrir(ProgrammeCockpitPage, acces);
    expect(ecran.texte).toContain(texteDuSite('libelle.programme.cockpit.cycle-absent'));
    expect(ecran.texte).toContain(texteDuSite('libelle.programme.cockpit.rien-a-traiter'));
    expect(ecran.texte).toContain(texteDuSite('libelle.programme.etat.budget.aucun'));
    expect(ecran.tous('[role="alert"]')).toHaveLength(0);
  });

  it('le cockpit mène à l’outil de chaque chiffre, montre le chemin critique et crée un programme', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeCockpitPage);
    expect(ecran.tous('.suite-kpi-card')).toHaveLength(6);
    expect(ecran.tous<HTMLAnchorElement>('.suite-kpi-link').map((lien) => lien.getAttribute('href'))).toContain('/programme/tickets');
    expect(ecran.texte).toContain('PRG-00');
    expect(ecran.texte).toContain('Janvier 2027');
    expect(ecran.texte).toContain('Aucun capital de départ');
    expect(ecran.texte).toContain(texteDuSite('libelle.programme.cockpit.retard', { jours: 12 }));
    expect(ecran.texte).toContain('Recette');
    await ecran.appuyer('libelle.programme.cockpit.creer-programme');
    expect(ecran.geste('libelle.commun.enregistrer').disabled).toBe(true);
    await ecran.remplir('new-prg-code', 'PRG-02');
    await ecran.remplir('new-prg-title', 'Programme 2');
    await ecran.enregistrer();
    expect(acces.creerProgramme).toHaveBeenCalled();
  });

  it('les projets se lisent en liste, par statut, par vague ou en calendrier ; les filtres valent pour les trois premières', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeProjetsPage);
    const naviguer = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(ecran.tous('[role="tab"]')).toHaveLength(4);
    await ecran.ouvrir('tbody tr');
    expect(naviguer).toHaveBeenCalledWith('/programme/projets/pjt_1');

    await ecran.onglet(1);
    expect(ecran.tous('.kanban-col')).toHaveLength(4);
    // Un projet sans code ni vague, ouvert depuis Mon Projet de Vie, a sa place dans sa colonne.
    expect(ecran.tous('.kanban-col')[0].textContent).toContain('Ouvert ailleurs');

    await ecran.onglet(2);
    expect(ecran.tous('.frise-row')).toHaveLength(3);
    expect(ecran.texte).toContain(texteDuSite('libelle.programme.projets.sans-vague'));
    await ecran.filtrer(0, 'str_0');
    await ecran.filtrer(1, 'active');
    expect(ecran.tous('.frise-row')).toHaveLength(1);

    await ecran.onglet(3);
    expect(acces.ganttProjets).toHaveBeenCalled();
    expect(ecran.tous('rjs-suite-toolbar')).toHaveLength(0);
  });

  it('une vague et un projet se créent depuis la liste', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeProjetsPage);
    await ecran.appuyer('libelle.programme.gouv.creer-vague');
    await ecran.remplir('w-title', 'Vague V7');
    await ecran.enregistrer();
    expect(acces.creerChantier).toHaveBeenCalled();
    await ecran.appuyer('libelle.programme.gouv.creer-projet');
    await ecran.remplir('p-title', 'Nouveau projet V5');
    await ecran.enregistrer();
    expect(acces.creerProjet).toHaveBeenCalled();
  });

  it('la fiche d’un projet fait avancer ses tâches ; son état s’en déduit', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeProjetDetailPage, makeMockAcces(), { id: 'pjt_1' });
    expect(acces.detailProjet).toHaveBeenCalledWith('pjt_1');
    expect(ecran.texte).toContain('PTK-001');
    await ecran.appuyer('libelle.programme.projets.tache-demarrer');
    expect(acces.transitionnerTacheProjet).toHaveBeenCalledWith('ptk_1', 1, 'doing', undefined);
    await ecran.appuyer('libelle.programme.projets.tache-prioriser');
    await ecran.appuyer('libelle.programme.projets.tache-retirer');
    expect(acces.supprimerTacheProjet).toHaveBeenCalledWith('ptk_1', 1);

    await ecran.appuyer('libelle.programme.projets.tache-creer');
    await ecran.remplir('pd-title', 'Nouveau jalon');
    ecran.un('rjs-suite-check input', ecran.tiroir!).click();
    await ecran.enregistrer();
    expect(acces.creerTacheProjet).toHaveBeenCalledWith(expect.objectContaining({ title: 'Nouveau jalon', isMilestone: true }));
  });

  it('la fiche d’un projet montre ses livrables, ses décisions, ses risques et son budget', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeProjetDetailPage, makeMockAcces(), { id: 'pjt_1' });
    await ecran.onglet(1);
    expect(ecran.texte).toContain('RJSF-ME-01');
    await ecran.onglet(3);
    expect(ecran.texte).toContain('Cible hébergement');
    await ecran.onglet(2);
    await ecran.appuyer('libelle.programme.risques.clore');
    expect(acces.cloreRisque).toHaveBeenCalledWith('rsk_1', 1, undefined);
    await ecran.appuyer('libelle.programme.risques.creer');
    await ecran.remplir('pd-title', 'Risque fiche');
    await ecran.enregistrer();
    expect(acces.creerRisque).toHaveBeenCalled();
    await ecran.onglet(4);
    await ecran.remplir('env-amount', '1500');
    await ecran.appuyer('libelle.programme.budget.creer');
    expect(acces.creerEnveloppeProjet).toHaveBeenCalled();
  });

  it('un livrable s’ouvre pour ses sections, sa porte de sortie et ses preuves', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeGouvernancePage);
    await ecran.ouvrir('tbody tr');
    expect(acces.detailLivrable).toHaveBeenCalledWith('dlv_1');
    await ecran.remplir('sec-code', 'S2');
    await ecran.remplir('sec-title', 'Section 2');
    await ecran.appuyer('libelle.programme.gouv.ajouter-section');
    expect(acces.creerSection).toHaveBeenCalled();
    await ecran.appuyer('libelle.programme.porte.a-valider');
    expect(acces.evaluerPromotion).toHaveBeenCalled();
    await ecran.remplir('evd-summary', 'Test terrain Mac');
    await ecran.appuyer('libelle.programme.gouv.ajouter-preuve');
    expect(acces.ajouterPreuve).toHaveBeenCalled();
    for (const geste of ecran.tous<HTMLButtonElement>('.suite-actions .suite-btn', ecran.tiroir!).slice(0, 2)) geste.click();
    await ecran.pret();
    expect(acces.modifierLivrable).toHaveBeenCalled();
    expect(acces.modifierSection).toHaveBeenCalled();
    await ecran.fermer();
    expect(ecran.tiroir).toBeNull();
  });

  it('la gouvernance tient six registres ; la matrice des risques compte 25 cases', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeGouvernancePage);
    expect(ecran.tous('[role="tab"]')).toHaveLength(6);
    await ecran.onglet(1);
    expect(ecran.texte).toContain('PRG-00');
    await ecran.onglet(3);
    await ecran.appuyer('libelle.programme.gouv.resoudre-lacune');
    expect(acces.resoudreLacune).toHaveBeenCalled();
    await ecran.onglet(4);
    expect(ecran.texte).toContain('Auto-évolution');
    await ecran.onglet(5);
    expect(ecran.tous('.matrice td')).toHaveLength(25);
    await ecran.appuyer('libelle.programme.risques.attenuer');
    await ecran.appuyer('libelle.programme.risques.escalader');
    await ecran.appuyer('libelle.programme.risques.clore');
    expect(acces.modifierRisque).toHaveBeenCalled();
    expect(acces.escaladerRisque).toHaveBeenCalled();
    expect(acces.cloreRisque).toHaveBeenCalled();
    await ecran.onglet(2);
    await ecran.appuyer('libelle.programme.gouv.valider-decision');
    await ecran.appuyer('libelle.programme.gouv.ajourner-decision');
    expect(acces.arbitrerDecision).toHaveBeenCalledTimes(2);
  });

  it('chaque registre de la gouvernance crée son objet', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeGouvernancePage);
    const creer = async (onglet: number, champ: string, bouton = 0) => {
      await ecran.onglet(onglet);
      await ecran.ouvrir('.suite-phase-actions button', bouton);
      await ecran.remplir(champ, 'Essai');
    };
    await creer(5, 'rsk-title');
    await ecran.enregistrer();
    await creer(2, 'dec-title');
    await ecran.enregistrer();
    await creer(1, 'str-title', 1);
    await ecran.enregistrer();
    await creer(3, 'gap-title');
    await ecran.enregistrer();
    await creer(0, 'dlv-title');
    // Le projet du livrable est choisi, jamais supposé.
    expect(ecran.geste('libelle.commun.enregistrer').disabled).toBe(true);
    await ecran.remplir('dlv-project', 'pjt_2');
    await ecran.enregistrer();
    expect(acces.creerLivrable).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'pjt_2', title: 'Essai' }));
    for (const creation of [acces.creerRisque, acces.creerDecision, acces.creerChantier, acces.creerLacune]) expect(creation).toHaveBeenCalledTimes(1);
  });

  it('le portail range les outils par famille, ouvre leur fiche et en enregistre un', async () => {
    const { acces, ecran } = await ouvrir(ProgrammePortailPage);
    expect(ecran.texte).toContain('OUT-MNT-01');
    await ecran.filtrer(0, 'maintenance');
    expect(ecran.tous('.suite-card')).toHaveLength(1);
    await ecran.appuyer('libelle.programme.portail.spec-bouton');
    expect(ecran.tiroir?.textContent).toContain('docs/a.pdf');
    await ecran.fermer();
    await ecran.appuyer('libelle.programme.portail.synchroniser');
    expect(acces.synchroniserManifesteOutils).toHaveBeenCalled();
    await ecran.appuyer('libelle.programme.portail.enregistrer');
    await ecran.remplir('tol-code', 'EXP-P9');
    await ecran.remplir('tol-title', 'Nouvel outil');
    await ecran.remplir('tol-route', '/exp-p9');
    await ecran.enregistrer();
    expect(acces.enregistrerOutil).toHaveBeenCalled();
  });
});

describe('Pilotage Programme · la famille Opérations', () => {
  it('un ticket s’ouvre, se commente, se range dans la base de connaissance et se crée', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeTicketsPage);
    await ecran.ouvrir('tbody tr');
    await ecran.remplir('tck-comment', 'Diagnostic confirmé');
    await ecran.appuyer('libelle.programme.tickets.commenter');
    expect(acces.commenterTicket).toHaveBeenCalled();
    await ecran.appuyer('libelle.programme.tickets.capitaliser');
    expect(acces.capitaliserTicketEnKb).toHaveBeenCalledWith('tck_1');
    if (ecran.tiroir) await ecran.fermer();
    await ecran.appuyer('libelle.programme.tickets.creer');
    await ecran.remplir('new-tck-title', 'Incident disque');
    await ecran.enregistrer();
    expect(acces.creerTicket).toHaveBeenCalled();
  });

  it('un article se lit mis en forme, se corrige, s’archive et se crée', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeKbPage);
    await ecran.ouvrir('.suite-row-click');
    expect(ecran.tous('rjs-suite-markdown-view')).toHaveLength(1);
    await ecran.appuyer('libelle.programme.kb.editer');
    await ecran.remplir('kb-title', 'Runbook intégrité v2');
    await ecran.enregistrer();
    expect(acces.modifierKb).toHaveBeenCalledWith('kba_1', 1, expect.objectContaining({ title: 'Runbook intégrité v2' }));
    if (!ecran.tiroir) await ecran.ouvrir('.suite-row-click');
    await ecran.appuyer('libelle.programme.kb.archiver');
    expect(acces.modifierKb).toHaveBeenLastCalledWith('kba_1', 1, { status: 'archive' });
    if (ecran.tiroir) await ecran.fermer();

    await ecran.appuyer('libelle.programme.kb.creer');
    expect(ecran.un<HTMLInputElement>('#kb-title').value).toBe('');
    await ecran.remplir('kb-title', 'Nouvelle procédure');
    await ecran.remplir('kb-sum', 'Synthèse');
    await ecran.remplir('kb-body', '## Étapes');
    await ecran.enregistrer();
    expect(acces.creerKb).toHaveBeenCalled();
  });

  it('la base de connaissance se cherche dans le texte des articles et s’exporte', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeKbPage);
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:kb');
    URL.revokeObjectURL = vi.fn();
    try {
      await ecran.chercher('sauvegardes');
      await ecran.appuyer('libelle.programme.kb.chercher-sql');
      await ecran.appuyer('libelle.programme.kb.exporter');
      expect(acces.rechercherKbSql).toHaveBeenCalled();
      expect(acces.exporterKb).toHaveBeenCalled();
      expect(URL.createObjectURL).toHaveBeenCalled();
    } finally {
      Object.assign(URL, { createObjectURL, revokeObjectURL });
    }
  });

  it('une tâche planifiée se note, se met en pause, et ne lance une vraie commande qu’après confirmation', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeExploitationPage);
    const commande = { commande: 'npm run base:verifier' };
    await ecran.ouvrir('tbody tr');
    await ecran.appuyer('libelle.programme.exp.executer-ok');
    expect(acces.executerTacheMco).toHaveBeenCalledWith('mco_1', { triggerMode: 'manuel', outcome: 'ok' });
    await ecran.appuyer('libelle.programme.exp.executer-echec');
    expect(acces.executerTacheMco).toHaveBeenCalledWith('mco_1', { triggerMode: 'manuel', outcome: 'fail' });
    await ecran.appuyer('libelle.programme.exp.executer-reel', commande);
    expect(acces.executerTacheMcoReelle).not.toHaveBeenCalled();
    await ecran.appuyer('libelle.programme.exp.confirmer-reel', commande);
    expect(acces.executerTacheMcoReelle).toHaveBeenCalledWith('mco_1', {});
    expect(ecran.tiroir?.textContent).toContain('anomalies: 0');
    await ecran.appuyer('libelle.programme.exp.pause');
    expect(acces.modifierTacheMco).toHaveBeenCalledWith('mco_1', 1, { status: 'pause' });
  });

  it('le calendrier range les tâches par cadence ; une sonde et une tâche s’ajoutent', async () => {
    const { acces, ecran } = await ouvrir(ProgrammeExploitationPage);
    await ecran.onglet(1);
    expect(ecran.tous('.suite-grid-2 .suite-row-click')).toHaveLength(1);
    await ecran.appuyer('libelle.programme.exp.capturer-sonde');
    expect(acces.supervisionCapturer).toHaveBeenCalled();
    await ecran.appuyer('libelle.programme.exp.creer-mco');
    await ecran.remplir('mco-code', 'MCO-99');
    await ecran.remplir('mco-title', 'Audit PG');
    await ecran.enregistrer();
    expect(acces.creerTacheMco).toHaveBeenCalled();
  });
});
