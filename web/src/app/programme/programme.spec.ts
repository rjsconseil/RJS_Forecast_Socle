import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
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
      id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', priority: 'P0', status: 'en_cours',
      tachesTotal: 3, tachesTerminees: 2, tachesEnCours: 1, tachesBloquees: 0, jalonsTotal: 2, jalonsEnRetard: 0,
      avancementPonderePct: 80, livrablesTotal: 2, dependancesBloquantes: 0,
      risquesOuverts: 1, risqueScoreMax: 16, santeProjet: 'vigilance',
    },
    {
      id: 'pjt_2', programId: 'prg_1', streamId: 'str_1', code: 'INST-01', title: 'Install', priority: 'P1', status: 'bloque',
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
  derniereNuit: { le: '2026-12-27', etat: 'ok', dureeMs: 1200, anomalies: 0, sauvegarde: 'dump', restaurationReussie: true },
  processus: { rssMb: 128, heapUsedMb: 64, uptimeSeconds: 3600, nodeVersion: 'v26.13.1' },
};

function makeMockAcces() {
  return {
    cockpit: vi.fn().mockResolvedValue(COCKPIT_MOCK),
    initialiser: vi.fn().mockResolvedValue({ programId: 'prg_1', dejaInitialise: false }),
    synchroniserCorpus: vi.fn().mockResolvedValue({ verifies: 18 }),
    creerProgramme: vi.fn().mockResolvedValue({ programId: 'prg_2', program: { id: 'prg_2' } }),
    creerChantier: vi.fn().mockResolvedValue({ streamId: 'str_6', stream: {} }),
    listerProjets: vi.fn().mockResolvedValue({
      items: [
        { id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', level: 'N3', priority: 'P0', ownerRole: 'Resp', status: 'en_cours', dependsOn: ['MOTEUR-02'], promptRef: 'PR #346', revision: 1 },
        { id: 'pjt_2', programId: 'prg_1', streamId: 'str_1', code: 'INST-01', title: 'Install', level: 'N3', priority: 'P1', ownerRole: 'Ops', status: 'bloque', dependsOn: [], promptRef: 'PR #350', revision: 1 },
      ],
    }),
    cheminCritique: vi.fn().mockResolvedValue({ items: COCKPIT_MOCK.cheminCritique }),
    detailProjet: vi.fn().mockResolvedValue({
      project: { id: 'pjt_1', programId: 'prg_1', streamId: 'str_0', code: 'PRG-00', title: 'Pilotage', level: 'N3', priority: 'P0', ownerRole: 'Resp', status: 'en_cours', dependsOn: ['MOTEUR-02'], promptRef: 'PR #346', revision: 1 },
      stream: COCKPIT_MOCK.feuilleRoute[0],
      cheminCritique: COCKPIT_MOCK.cheminCritique![0],
      tasks: [
        { id: 'ptk_1', programId: 'prg_1', projectId: 'pjt_1', dependsOnTaskId: null, code: 'PTK-001', title: 'Refonte MPV', owner: 'UI', status: 'a_faire', priority: 'P1', dueDate: '2026-12-28', weight: 3, isMilestone: true, notes: '', completedAt: null, revision: 1 },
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
    transitionnerTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1', status: 'en_cours' } }),
    supprimerTacheProjet: vi.fn().mockResolvedValue({ task: { id: 'ptk_1', status: 'annule' }, deleted: true }),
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
    rechercherGlobal: vi.fn().mockResolvedValue({ query: 'moteur', total: 1, items: [{ entityType: 'kb', id: 'kba_1', code: 'KB-001', title: 'Runbook', subtitle: 'doc', route: '/programme/connaissance', status: 'publie' }] }),
    suggererKb: vi.fn().mockResolvedValue({ query: 'test', items: [] }),
    rechercherKbSql: vi.fn().mockResolvedValue({ query: 'runbook', mode: 'sql_tsvector', items: [] }),
    ganttProjets: vi.fn().mockResolvedValue({ items: [], total: 0, hasAnyCycle: false, criticalTasks: 0 }),
    statistiquesSlaTickets: vi.fn().mockResolvedValue({
      global: { id: 'global', severity: 'ALL', slaCibleHeures: 24, total: 1, ouverts: 1, resolus: 0, horsSlaOuverts: 0, conformiteSlaPct: 100, mttrMinutes: 30, evenementsOpsTotal: 1, evenementsIa: 1, evenementsOutil: 0, evenementsHumain: 0 },
      severites: [],
    }),
    emettreEvenementOps: vi.fn().mockResolvedValue({ schema: 'rjsf-ops-event/v1', deduplique: false, ticketId: 'tck_ops', ticket: { id: 'tck_ops', code: 'TCK-099', title: 'Bug' }, suggestionsKb: [] }),
    budgetProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_1', projectCode: 'PRG-00', hasEnvelope: false, envelope: null, figures: null }),
    creerEnveloppeProjet: vi.fn().mockResolvedValue({ projectId: 'pjt_1', envelopeId: 'env_1', envelope: { id: 'env_1', status: 'active', fundingSource: 'cycle', amountCents: 150000, revision: 1 }, figures: { ceilingCents: 150000, engagedCents: 0, paidCents: 0, availableCents: 150000, remainingCents: 150000, state: 'active', statusLabel: 'Active' } }),
    escaladerRisque: vi.fn().mockResolvedValue({ risk: { id: 'rsk_1', status: 'materialise' }, ticketId: 'tck_esc', ticket: { id: 'tck_esc', code: 'TCK-100' }, deduplique: false }),
    exporterDecisionMarkdown: vi.fn().mockResolvedValue({ decisionId: 'dec_1', code: 'V1', filename: 'ADR-V1.md', markdown: '# ADR V1' }),
  };
}

describe('Cadre 2 V2 (Pilotage Programme & Exploitation · grammaire Mon projet de vie)', () => {
  it('ProgrammeCadrePage monte SuiteShell MPV avec 7 entrées, 5 étapes et tiroir de création rapide', async () => {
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
    expect(fixture.nativeElement.querySelectorAll('.suite-nav-link').length).toBe(7);
    expect(fixture.nativeElement.querySelectorAll('.astra-part-steps li').length).toBe(5);
    expect(fixture.nativeElement.querySelectorAll('.suite-engines rjs-suite-badge').length).toBe(2);
    expect(fixture.nativeElement.querySelector('.astra-closing-banner')).not.toBeNull();

    // Tester les 6 formulaires du tiroir "+ Nouveau" (project, task, risk, ticket, kb, mco) + synchroniserTout
    const root = fixture.nativeElement as HTMLElement;
    const headerBtns = root.querySelectorAll<HTMLButtonElement>('.suite-titlebar-commands .prg-btn');
    headerBtns[1].click(); // Synchroniser les manifestes (index 0 = Recherche ⌘K)
    await fixture.whenStable();
    expect(acces.synchroniserCorpus).toHaveBeenCalled();
    expect(acces.synchroniserManifesteOutils).toHaveBeenCalled();

    const kinds = ['project', 'task', 'risk', 'ticket', 'kb', 'mco'] as const;
    for (const kind of kinds) {
      const btnNew = root.querySelector('.astra-new-button') as HTMLButtonElement;
      btnNew.click();
      fixture.detectChanges();
      const idx = kinds.indexOf(kind);
      const item = root.querySelectorAll<HTMLButtonElement>('.astra-new-menu button')[idx];
      item.click();
      fixture.detectChanges();
      const inputTitle = root.querySelector('aside input[id$="-title"]') as HTMLInputElement;
      inputTitle.value = `Rapide ${kind}`;
      inputTitle.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
      await fixture.whenStable();
      fixture.detectChanges();
    }
    expect(acces.creerProjet).toHaveBeenCalled();
    expect(acces.creerTacheProjet).toHaveBeenCalled();
    expect(acces.creerRisque).toHaveBeenCalled();
    expect(acces.creerTicket).toHaveBeenCalled();
    expect(acces.creerKb).toHaveBeenCalled();
    expect(acces.creerTacheMco).toHaveBeenCalled();
  });

  it('ProgrammeCadrePage gère le mode non initialisé et l’alerte risques critiques', async () => {
    const acces = makeMockAcces();
    acces.cockpit.mockResolvedValueOnce({
      ...COCKPIT_MOCK,
      initialise: false,
      statsExploitation: { ...COCKPIT_MOCK.statsExploitation, ticketsP1Ouverts: 0 },
    });
    TestBed.configureTestingModule({
      imports: [ProgrammeCadrePage],
      providers: [provideRouter([]), { provide: ProgrammeAcces, useValue: acces }],
    });
    const fixture = TestBed.createComponent(ProgrammeCadrePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.prg-alert-info')).not.toBeNull();

    // Bascule avec P1 = 0 mais critiques > 0 → affiche bannière risque
    acces.cockpit.mockResolvedValueOnce({
      ...COCKPIT_MOCK,
      statsExploitation: { ...COCKPIT_MOCK.statsExploitation, ticketsP1Ouverts: 0 },
    });
    (fixture.nativeElement.querySelector('.prg-alert-info .prg-btn-primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(acces.initialiser).toHaveBeenCalled();
  });

  it('2.0 Cockpit navigue au clic sur une carte KPI et affiche le chemin critique', async () => {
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
    expect(f.nativeElement.textContent).toContain('PRG-00');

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

  it('Portefeuille Projets V2 couvre Liste, Kanban 4 colonnes, Frise Vagues et création Projet', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeProjetsPage],
      providers: [provideRouter([]), ProgrammeStore, { provide: ProgrammeAcces, useValue: acces }],
    });
    const store = TestBed.inject(ProgrammeStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ProgrammeProjetsPage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;
    expect(root.textContent).toContain('PRG-00');

    const tabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(4);
    tabs[1].click(); // Kanban
    f.detectChanges();
    expect(root.querySelectorAll('.prg-kanban-col').length).toBe(4);
    // Changer le statut d'un projet directement depuis la carte Kanban
    const kanbanBtn = root.querySelector('.prg-kanban-col .prg-btn-ok') as HTMLButtonElement;
    kanbanBtn.click();
    await f.whenStable();
    expect(acces.modifierProjet).toHaveBeenCalled();

    tabs[2].click(); // Frise Vagues
    f.detectChanges();
    expect(root.querySelectorAll('.prg-gantt-row').length).toBeGreaterThanOrEqual(2);

    // Filtrer par vague et statut
    const selects = root.querySelectorAll<HTMLSelectElement>('rjs-suite-toolbar select');
    selects[0].value = 'str_0'; selects[0].dispatchEvent(new Event('change'));
    selects[1].value = 'en_cours'; selects[1].dispatchEvent(new Event('change'));
    f.detectChanges();
    expect(root.querySelectorAll('.prg-gantt-row').length).toBe(1);

    // Créer une vague puis un projet
    const headBtns = root.querySelectorAll<HTMLButtonElement>('.prg-panel-head .prg-actions button');
    headBtns[0].click(); // vague
    f.detectChanges();
    const wTitle = root.querySelector('#w-title') as HTMLInputElement;
    wTitle.value = 'Vague V7'; wTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerChantier).toHaveBeenCalled();

    headBtns[1].click(); // projet
    f.detectChanges();
    const pTitle = root.querySelector('#p-title') as HTMLInputElement;
    pTitle.value = 'Nouveau projet V5';
    pTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerProjet).toHaveBeenCalled();
  });

  it('Fiche Projet dédiée (/programme/projets/:id) gère jauge pondérée, tâches/jalons et risques', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ProgrammeProjetDetailPage],
      providers: [
        provideRouter([]),
        ProgrammeStore,
        { provide: ProgrammeAcces, useValue: acces },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'pjt_1' }) }, paramMap: of(convertToParamMap({ id: 'pjt_1' })) } },
      ],
    });
    const f = TestBed.createComponent(ProgrammeProjetDetailPage);
    f.detectChanges();
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    expect(acces.detailProjet).toHaveBeenCalledWith('pjt_1');
    expect(root.textContent).toContain('PTK-001');
    // Démarrer + bloquer + annuler tâche PTK-001 + créer une tâche/jalon depuis le tiroir
    const rowBtns = root.querySelectorAll<HTMLButtonElement>('tbody tr:first-child .prg-actions button');
    rowBtns[0].click(); // démarrer
    rowBtns[2].click(); // bloquer
    rowBtns[3].click(); // annuler
    await f.whenStable();
    expect(acces.transitionnerTacheProjet).toHaveBeenCalledWith('ptk_1', 1, 'en_cours', undefined);
    expect(acces.supprimerTacheProjet).toHaveBeenCalledWith('ptk_1', 1);

    // Terminer le projet + ouvrir tiroir tâche et enregistrer
    const headBtns = root.querySelectorAll<HTMLButtonElement>(':scope > .prg-panel-head .prg-actions button');
    headBtns[0].click(); // terminer projet
    headBtns[1].click(); // créer tâche
    f.detectChanges();
    const pdTitle = root.querySelector('#pd-title') as HTMLInputElement;
    pdTitle.value = 'Nouveau jalon'; pdTitle.dispatchEvent(new Event('input'));
    const pdMile = root.querySelector('#pd-mile') as HTMLInputElement;
    pdMile.click();
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.modifierProjet).toHaveBeenCalled();
    expect(acces.creerTacheProjet).toHaveBeenCalled();

    // Parcourir les 4 onglets (livrables, risques + création + clôture, décisions)
    const tabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs[1].click(); // livrables
    f.detectChanges();
    expect(root.textContent).toContain('RJSF-ME-01');
    tabs[3].click(); // décisions
    f.detectChanges();
    expect(root.textContent).toContain('Cible hébergement');
    tabs[2].click(); // risques
    f.detectChanges();
    expect(root.textContent).toContain('RSK-001');
    (root.querySelector('.prg-check-row .prg-btn-ok') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.cloreRisque).toHaveBeenCalledWith('rsk_1', 1, undefined);

    // Créer un risque depuis la fiche projet
    (root.querySelector('section.prg-panel .prg-panel-head .prg-btn-primary') as HTMLButtonElement).click();
    f.detectChanges();
    const rTitle = root.querySelector('#pd-title') as HTMLInputElement;
    rTitle.value = 'Risque fiche'; rTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerRisque).toHaveBeenCalled();
  });

  it('2.1 Gouvernance couvre les 6 onglets dont Matrice Risques 5×5, livrable/porte 8/8/preuve et création', async () => {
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

    // Ouvrir détail livrable + sections + porte 8/8 + preuve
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
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();

    // Basculer entre les 6 onglets (livrables, projets, arbitrages, lacunes, auto-évolution, risques 5×5)
    const tabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(6);
    tabs[1].click(); // projets
    f.detectChanges();
    expect(root.textContent).toContain('PRG-00');
    tabs[2].click(); // arbitrages
    f.detectChanges();
    expect(root.textContent).toContain('Cible hébergement');
    tabs[4].click(); // auto-évolution P0
    f.detectChanges();
    expect(root.textContent).toContain('Auto-évolution');
    tabs[5].click(); // Risques 5×5
    f.detectChanges();
    expect(root.querySelectorAll('.prg-risk-cell').length).toBe(25);
    expect(root.textContent).toContain('RSK-001');
    // Atténuer + escalader + clore + créer un risque depuis Gouvernance
    const riskBtns = root.querySelectorAll<HTMLButtonElement>('.prg-check-row .prg-actions button');
    riskBtns[0].click(); // atténuer
    riskBtns[1].click(); // escalader en ticket
    riskBtns[2].click(); // clore
    await f.whenStable();
    expect(acces.modifierRisque).toHaveBeenCalled();
    expect(acces.escaladerRisque).toHaveBeenCalled();
    expect(acces.cloreRisque).toHaveBeenCalled();
    (root.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement).click();
    f.detectChanges();
    const rskInput = root.querySelector('#rsk-title') as HTMLInputElement;
    rskInput.value = 'Risque gouvernance'; rskInput.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerRisque).toHaveBeenCalled();

    // Créer un arbitrage + valider/ajourner + créer une vague + un livrable depuis Gouvernance
    tabs[2].click(); // arbitrages
    f.detectChanges();
    (root.querySelector('.prg-card .prg-btn-ok') as HTMLButtonElement).click();
    (root.querySelector('.prg-card .prg-btn-warn') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.arbitrerDecision).toHaveBeenCalled();
    (root.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement).click();
    f.detectChanges();
    const decTitle = root.querySelector('#dec-title') as HTMLInputElement;
    decTitle.value = 'Arbitrage test'; decTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerDecision).toHaveBeenCalled();

    tabs[0].click(); // livrables + création livrable
    f.detectChanges();
    (root.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement).click();
    f.detectChanges();
    const dlvTitle = root.querySelector('#dlv-title') as HTMLInputElement;
    dlvTitle.value = 'Livrable test'; dlvTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    // Le projet du livrable est choisi, jamais supposé.
    expect((root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).disabled).toBe(true);
    const dlvProjet = root.querySelector('#dlv-project') as HTMLSelectElement;
    const projetChoisi = dlvProjet.options[1].value;
    dlvProjet.value = projetChoisi; dlvProjet.dispatchEvent(new Event('change'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerLivrable).toHaveBeenCalledWith(expect.objectContaining({ projectId: projetChoisi }));

    tabs[1].click(); // projets + création vague
    f.detectChanges();
    const prjBtns = root.querySelectorAll<HTMLButtonElement>('.suite-toolbar-actions button');
    prjBtns[0].click(); // créer vague
    f.detectChanges();
    const strTitle = root.querySelector('#str-title') as HTMLInputElement;
    strTitle.value = 'Vague test'; strTitle.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerChantier).toHaveBeenCalled();

    tabs[3].click(); // lacunes
    f.detectChanges();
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

  it('2.2 Tickets & 2.3 KB : workflow complet, édition inline Markdown KB et export JSON', async () => {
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
    (rootT.querySelector('aside .prg-btn-ok') as HTMLButtonElement).click();
    await fTck.whenStable();
    expect(acces.capitaliserTicketEnKb).toHaveBeenCalledWith('tck_1');
    const cInput = rootT.querySelector('#tck-comment') as HTMLInputElement;
    cInput.value = 'Diagnostic confirmé';
    cInput.dispatchEvent(new Event('input'));
    fTck.detectChanges();
    [...rootT.querySelectorAll<HTMLButtonElement>('aside button.prg-btn')].at(-1)?.click();
    await fTck.whenStable();
    expect(acces.commenterTicket).toHaveBeenCalled();
    (rootT.querySelector('.suite-toolbar-actions .prg-btn-primary') as HTMLButtonElement).click();
    fTck.detectChanges();
    const tInput = rootT.querySelector('#new-tck-title') as HTMLInputElement;
    tInput.value = 'Incident disque';
    tInput.dispatchEvent(new Event('input'));
    fTck.detectChanges();
    [...rootT.querySelectorAll<HTMLButtonElement>('aside .prg-btn-primary')].at(-1)?.click();
    await fTck.whenStable();
    expect(acces.creerTicket).toHaveBeenCalled();

    // 2.3 KB : rendu rjs-suite-markdown-view, édition inline, archivage et export JSON
    const fKb = TestBed.createComponent(ProgrammeKbPage);
    fKb.detectChanges();
    const rootK = fKb.nativeElement as HTMLElement;
    (rootK.querySelector('.prg-card-clickable') as HTMLElement).click();
    await fKb.whenStable();
    fKb.detectChanges();
    expect(rootK.querySelector('rjs-suite-markdown-view')).not.toBeNull();
    // Édition inline
    (rootK.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    fKb.detectChanges();
    const editTitle = rootK.querySelector('#kb-edit-title') as HTMLInputElement;
    editTitle.value = 'Runbook intégrité v2';
    editTitle.dispatchEvent(new Event('input'));
    fKb.detectChanges();
    (rootK.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await fKb.whenStable();
    expect(acces.modifierKb).toHaveBeenCalled();

    // Créer un article KB (index 0 = Rechercher SQL, index 1 = Exporter JSON, index 2 = Nouvel article KB)
    (rootK.querySelectorAll<HTMLButtonElement>('.suite-toolbar-actions button')[2]).click();
    fKb.detectChanges();
    const kTitle = rootK.querySelector('#kb-title') as HTMLInputElement;
    const kSum = rootK.querySelector('#kb-sum') as HTMLInputElement;
    const kBody = rootK.querySelector('#kb-body') as HTMLTextAreaElement;
    kTitle.value = 'Nouvelle procédure'; kTitle.dispatchEvent(new Event('input'));
    kSum.value = 'Synthèse'; kSum.dispatchEvent(new Event('input'));
    kBody.value = '## Étapes\n- Test'; kBody.dispatchEvent(new Event('input'));
    fKb.detectChanges();
    [...rootK.querySelectorAll<HTMLButtonElement>('aside .prg-btn-primary')].at(-1)?.click();
    await fKb.whenStable();
    expect(acces.creerKb).toHaveBeenCalled();

    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:kb');
    URL.revokeObjectURL = vi.fn();
    try {
      const tbBtns = rootK.querySelectorAll<HTMLButtonElement>('.suite-toolbar-actions button');
      const champ = rootK.querySelector<HTMLInputElement>('rjs-suite-toolbar input')!;
      champ.value = 'sauvegardes'; champ.dispatchEvent(new Event('input'));
      fKb.detectChanges();
      tbBtns[0].click(); // recherche SQL
      tbBtns[1].click(); // export JSON
      await fKb.whenStable();
      expect(acces.rechercherKbSql).toHaveBeenCalled();
      expect(acces.exporterKb).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('2.4 Exploitation MCO (Calendrier + Pause) & 2.5 Portail 3 Familles (Spec + Synchro Manifeste)', async () => {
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
    // Les actions précédentes finies, le bouton est de nouveau actif.
    await fExp.whenStable();
    fExp.detectChanges();
    btnReel.click();
    fExp.detectChanges();
    // Une vraie commande se confirme : le premier clic ne lance rien et la nomme.
    expect(acces.executerTacheMcoReelle).not.toHaveBeenCalled();
    expect(btnReel.textContent).toContain('npm run');
    btnReel.click();
    // Pause tâche MCO (dernier bouton de la cellule actions)
    const rowBtns = [...rootE.querySelectorAll<HTMLButtonElement>('tbody tr:first-child .prg-actions button')];
    rowBtns.at(-1)?.click();
    await fExp.whenStable();
    expect(acces.executerTacheMco).toHaveBeenCalledWith('mco_1', { triggerMode: 'manuel', outcome: 'ok' });
    expect(acces.executerTacheMco).toHaveBeenCalledWith('mco_1', { triggerMode: 'manuel', outcome: 'fail' });
    expect(acces.executerTacheMcoReelle).toHaveBeenCalledWith('mco_1', {});
    expect(acces.modifierTacheMco).toHaveBeenCalledWith('mco_1', 1, { status: 'pause' });

    // Basculer en vue Calendrier MCO
    const expTabs = rootE.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expTabs[1].click();
    fExp.detectChanges();
    expect(rootE.textContent).toContain('quotidien');

    // Créer tâche MCO
    const topBtns = rootE.querySelectorAll<HTMLButtonElement>(':scope > .prg-actions > button');
    topBtns[0].click(); // capture sonde
    topBtns[1].click(); // ouvrir tiroir tâche MCO
    fExp.detectChanges();
    const mCode = rootE.querySelector('#mco-code') as HTMLInputElement;
    const mTitle = rootE.querySelector('#mco-title') as HTMLInputElement;
    mCode.value = 'MCO-99'; mCode.dispatchEvent(new Event('input'));
    mTitle.value = 'Audit PG'; mTitle.dispatchEvent(new Event('input'));
    fExp.detectChanges();
    (rootE.querySelector('aside .prg-btn-primary') as HTMLButtonElement).click();
    await fExp.whenStable();
    expect(acces.supervisionCapturer).toHaveBeenCalled();
    expect(acces.creerTacheMco).toHaveBeenCalled();

    // 2.5 Portail Outils 3 Familles
    const fPort = TestBed.createComponent(ProgrammePortailPage);
    fPort.detectChanges();
    const rootP = fPort.nativeElement as HTMLElement;
    expect(rootP.textContent).toContain('OUT-MNT-01');
    expect(rootP.textContent).toContain('1_Maintenance');
    // Filtrer par famille et recherche
    const selFam = rootP.querySelector('rjs-suite-toolbar select') as HTMLSelectElement;
    selFam.value = 'maintenance'; selFam.dispatchEvent(new Event('change'));
    fPort.detectChanges();
    expect(rootP.querySelectorAll('.prg-card-famille').length).toBe(1);
    selFam.value = ''; selFam.dispatchEvent(new Event('change'));
    fPort.detectChanges();
    // Synchro manifeste + ouverture tiroir Fiche Spec + enregistrement outil
    const tbBtnsP = rootP.querySelectorAll<HTMLButtonElement>('.suite-toolbar-actions button');
    tbBtnsP[0].click();
    await fPort.whenStable();
    expect(acces.synchroniserManifesteOutils).toHaveBeenCalled();

    const specBtn = rootP.querySelector('.prg-card-famille button.prg-btn') as HTMLButtonElement;
    specBtn.click();
    fPort.detectChanges();
    expect(rootP.textContent).toContain('docs/a.pdf');
    (rootP.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    fPort.detectChanges();

    tbBtnsP[1].click();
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
