import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import type { SuiteSearchResult } from '../../suite-cadre';
import type {
  AutoEvolutionData,
  CriticalPathRow,
  DecisionMarkdownExport,
  DecisionRow,
  DeliverableDetailData,
  DeliverableRow,
  DeliverableSectionRow,
  GanttData,
  GapRow,
  KbArticleRow,
  KbDetailData,
  KbExportBundle,
  KbSuggestionItem,
  McoRunRow,
  McoTaskRow,
  OpsEventEmissionResult,
  ProgramCockpitData,
  ProgramItem,
  ProjectBudgetData,
  ProjectDetailData,
  ProjectRow,
  ProjectTaskRow,
  RealMcoExecution,
  RiskMatrixData,
  RiskRow,
  SupervisionData,
  TicketDetailData,
  TicketRow,
  TicketSlaData,
  ToolCatalogueFamillesData,
  ToolEntryRow,
  WaveRow,
} from './programme.types';

/**
 * Passerelle CHUB unique de « Pilotage Programme V2 & Exploitation » (Frontière #1).
 * 100 % des appels transitent par `ChubClient` sous des intentions `CHUB.PRG.*`.
 */
@Injectable({ providedIn: 'root' })
export class ProgrammeAcces {
  private readonly chub = inject(ChubClient);

  cockpit(programId?: string | null): Promise<ProgramCockpitData> {
    return this.chub.lireDonnees<ProgramCockpitData>('CHUB.PRG.COCKPIT.LIRE', programId ? { programId } : {});
  }

  initialiser(): Promise<{ programId: string; dejaInitialise: boolean }> {
    return this.chub.executerDonnees('CHUB.PRG.EXPLOITATION.INITIALISER', {});
  }

  synchroniserCorpus(programId?: string | null): Promise<{ verifies: number }> {
    return this.chub.executerDonnees('CHUB.PRG.CORPUS.SYNCHRONISER', programId ? { programId } : {});
  }

  creerProgramme(input: { code: string; title: string; vision?: string }): Promise<{ programId: string; program: ProgramItem }> {
    return this.chub.executerDonnees('CHUB.PRG.PROGRAMMES.CREER', { ...input });
  }

  creerChantier(input: {
    programId: string;
    code: string;
    title: string;
    nature: 'gouvernance' | 'app_n3' | 'infra' | 'documentation';
    waveOrder?: number;
  }): Promise<{ streamId: string; stream: WaveRow }> {
    return this.chub.executerDonnees('CHUB.PRG.CHANTIERS.CREER', { ...input });
  }

  listerProjets(programId?: string | null): Promise<{ items: ProjectRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.PROJETS.LISTER', programId ? { programId } : {});
  }

  cheminCritique(programId?: string | null): Promise<{ items: CriticalPathRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.PROJETS.CHEMIN_CRITIQUE', programId ? { programId } : {});
  }

  detailProjet(id: string): Promise<ProjectDetailData> {
    return this.chub.lireDonnees('CHUB.PRG.PROJETS.DETAIL.LIRE', { id });
  }

  creerProjet(input: {
    programId: string;
    streamId: string;
    code: string;
    title: string;
    priority: ProjectRow['priority'];
    level?: string;
    ownerRole?: string;
    promptRef?: string;
    dependsOn?: string[];
  }): Promise<{ projectId: string; project: ProjectRow }> {
    return this.chub.executerDonnees('CHUB.PRG.PROJETS.CREER', { ...input });
  }

  modifierProjet(id: string, expectedRevision: number, patch: Partial<ProjectRow>): Promise<{ project: ProjectRow }> {
    return this.chub.executerDonnees('CHUB.PRG.PROJETS.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  // ---------- Tâches & Jalons Projet ----------
  listerTachesProjet(query: { programId?: string | null; projectId?: string | null } = {}): Promise<{ items: ProjectTaskRow[] }> {
    const params: Record<string, string> = {};
    if (query.programId) params['programId'] = query.programId;
    if (query.projectId) params['projectId'] = query.projectId;
    return this.chub.lireDonnees('CHUB.PRG.TACHES.LISTER', params);
  }

  creerTacheProjet(input: {
    projectId: string;
    code?: string;
    title: string;
    owner?: string;
    priority?: ProjectTaskRow['priority'];
    dueDate?: string | null;
    weight?: number;
    isMilestone?: boolean;
    dependsOnTaskId?: string | null;
    notes?: string;
  }): Promise<{ taskId: string; task: ProjectTaskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.TACHES.CREER', { ...input });
  }

  modifierTacheProjet(
    id: string,
    expectedRevision: number,
    patch: Partial<Pick<ProjectTaskRow, 'title' | 'owner' | 'priority' | 'dueDate' | 'weight' | 'isMilestone' | 'notes' | 'status'>>,
  ): Promise<{ task: ProjectTaskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.TACHES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  transitionnerTacheProjet(
    id: string,
    expectedRevision: number,
    status: ProjectTaskRow['status'],
    notes?: string,
  ): Promise<{ task: ProjectTaskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.TACHES.TRANSITIONNER', { id, status, ...(notes !== undefined ? { notes } : {}) }, { expectedRevision });
  }

  supprimerTacheProjet(id: string, expectedRevision: number): Promise<{ task: ProjectTaskRow; deleted: boolean }> {
    return this.chub.executerDonnees('CHUB.PRG.TACHES.SUPPRIMER', { id }, { expectedRevision });
  }

  // ---------- Risques & Matrice 5x5 ----------
  listerRisques(query: { programId?: string | null; projectId?: string | null } = {}): Promise<{ items: RiskRow[] }> {
    const params: Record<string, string> = {};
    if (query.programId) params['programId'] = query.programId;
    if (query.projectId) params['projectId'] = query.projectId;
    return this.chub.lireDonnees('CHUB.PRG.RISQUES.LISTER', params);
  }

  matriceRisques(programId?: string | null): Promise<RiskMatrixData> {
    return this.chub.lireDonnees('CHUB.PRG.RISQUES.MATRICE.LIRE', programId ? { programId } : {});
  }

  creerRisque(input: {
    programId: string;
    projectId?: string | null;
    code?: string;
    title: string;
    category: RiskRow['category'];
    probability: number;
    impact: number;
    mitigationPlan?: string;
    owner?: string;
  }): Promise<{ riskId: string; risk: RiskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.RISQUES.CREER', { ...input });
  }

  modifierRisque(
    id: string,
    expectedRevision: number,
    patch: Partial<Pick<RiskRow, 'title' | 'category' | 'probability' | 'impact' | 'mitigationPlan' | 'owner' | 'status'>>,
  ): Promise<{ risk: RiskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.RISQUES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  cloreRisque(id: string, expectedRevision: number, mitigationPlan?: string): Promise<{ risk: RiskRow }> {
    return this.chub.executerDonnees(
      'CHUB.PRG.RISQUES.CLORE',
      { id, ...(mitigationPlan !== undefined ? { mitigationPlan } : {}) },
      { expectedRevision },
    );
  }

  // ---------- Livrables, Sections, Preuves, Porte 8/8, Lacunes & Décisions ----------
  listerLivrables(programId?: string | null): Promise<{ items: DeliverableRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.LIVRABLES.LISTER', programId ? { programId } : {});
  }

  detailLivrable(id: string): Promise<DeliverableDetailData> {
    return this.chub.lireDonnees('CHUB.PRG.LIVRABLES.DETAIL.LIRE', { id });
  }

  creerLivrable(input: {
    projectId: string;
    code: string;
    title: string;
    deliverableType: DeliverableRow['deliverableType'];
    sourcePath?: string;
    pdfPath?: string;
  }): Promise<{ deliverableId: string; deliverable: DeliverableRow }> {
    return this.chub.executerDonnees('CHUB.PRG.LIVRABLES.CREER', { ...input });
  }

  modifierLivrable(
    id: string,
    expectedRevision: number,
    patch: Partial<Pick<DeliverableRow, 'title' | 'maturityStage' | 'validationStatus' | 'sourcePath' | 'pdfPath'>>,
  ): Promise<{ deliverable: DeliverableRow }> {
    return this.chub.executerDonnees('CHUB.PRG.LIVRABLES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  ajouterPreuve(
    id: string,
    input: { evidenceType: string; summary: string; commandOrRef?: string; result: 'pass' | 'partial' | 'fail' },
  ): Promise<{ evidenceId: string }> {
    return this.chub.executerDonnees('CHUB.PRG.PREUVES.AJOUTER', { id, ...input });
  }

  creerSection(
    deliverableId: string,
    input: {
      sectionCode: string;
      title: string;
      depthLevel?: DeliverableSectionRow['depthLevel'];
      isExtension?: boolean;
      notes?: string;
    },
  ): Promise<{ sectionId: string; section: DeliverableSectionRow }> {
    return this.chub.executerDonnees('CHUB.PRG.SECTIONS.CREER', { id: deliverableId, ...input });
  }

  modifierSection(
    id: string,
    expectedRevision: number,
    patch: Partial<Pick<DeliverableSectionRow, 'title' | 'depthLevel' | 'isExtension' | 'notes'>>,
  ): Promise<{ section: DeliverableSectionRow }> {
    return this.chub.executerDonnees('CHUB.PRG.SECTIONS.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  autoEvolutionLire(programId?: string | null): Promise<AutoEvolutionData> {
    return this.chub.lireDonnees('CHUB.PRG.AUTO_EVOLUTION.LIRE', programId ? { programId } : {});
  }

  evaluerPromotion(
    id: string,
    criterionCode: string,
    expectedRevision: number,
    passed: boolean,
    comment?: string,
  ): Promise<unknown> {
    return this.chub.executerDonnees('CHUB.PRG.PROMOTION.EVALUER', { id, criterionCode, passed, comment }, { expectedRevision });
  }

  listerLacunes(programId?: string | null): Promise<{ items: GapRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.LACUNES.LISTER', programId ? { programId } : {});
  }

  creerLacune(input: {
    programId: string;
    deliverableId?: string | null;
    category: GapRow['category'];
    severity: GapRow['severity'];
    title: string;
    description?: string;
  }): Promise<{ gapId: string; gap: GapRow }> {
    return this.chub.executerDonnees('CHUB.PRG.LACUNES.CREER', { ...input });
  }

  resoudreLacune(id: string, expectedRevision: number): Promise<{ gap: GapRow }> {
    return this.chub.executerDonnees('CHUB.PRG.LACUNES.RESOUDRE', { id }, { expectedRevision });
  }

  listerDecisions(programId?: string | null): Promise<{ items: DecisionRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.DECISIONS.LISTER', programId ? { programId } : {});
  }

  creerDecision(input: { programId: string; code: string; title: string; proposal: string; rationale?: string }): Promise<{ decisionId: string }> {
    return this.chub.executerDonnees('CHUB.PRG.DECISIONS.CREER', { ...input });
  }

  arbitrerDecision(
    id: string,
    expectedRevision: number,
    decisionStatus: DecisionRow['decisionStatus'],
    rationale: string,
  ): Promise<{ decision: DecisionRow }> {
    return this.chub.executerDonnees('CHUB.PRG.DECISIONS.ARBITRER', { id, decisionStatus, rationale }, { expectedRevision });
  }

  // ---------- Tickets, KB, MCO & Supervision ----------
  listerTickets(): Promise<{ items: TicketRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.TICKETS.LISTER');
  }

  detailTicket(id: string): Promise<TicketDetailData> {
    return this.chub.lireDonnees('CHUB.PRG.TICKETS.DETAIL.LIRE', { id });
  }

  creerTicket(input: {
    programId?: string | null;
    deliverableId?: string | null;
    ticketType: TicketRow['ticketType'];
    severity: TicketRow['severity'];
    component: string;
    title: string;
    description?: string;
    runbookCode?: string;
  }): Promise<{ ticketId: string; ticket: TicketRow }> {
    return this.chub.executerDonnees('CHUB.PRG.TICKETS.CREER', { ...input });
  }

  transitionnerTicket(
    id: string,
    expectedRevision: number,
    status: TicketRow['status'],
    details?: { rootCause?: string; resolution?: string; comment?: string },
  ): Promise<{ ticket: TicketRow }> {
    return this.chub.executerDonnees('CHUB.PRG.TICKETS.TRANSITIONNER', { id, status, ...details }, { expectedRevision });
  }

  commenterTicket(id: string, message: string): Promise<{ eventId: string }> {
    return this.chub.executerDonnees('CHUB.PRG.TICKETS.COMMENTER', { id, message });
  }

  capitaliserTicketEnKb(id: string): Promise<{ kbArticleId: string; article: KbArticleRow; ticket: TicketRow }> {
    return this.chub.executerDonnees('CHUB.PRG.TICKETS.CAPITALISER_KB', { id });
  }

  listerKb(q?: string): Promise<{ items: KbArticleRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.KB.LISTER', q ? { q } : {});
  }

  detailKb(id: string): Promise<KbDetailData> {
    return this.chub.lireDonnees('CHUB.PRG.KB.DETAIL.LIRE', { id });
  }

  creerKb(input: {
    programId?: string | null;
    title: string;
    category: KbArticleRow['category'];
    summary: string;
    content: string;
    tags?: string[];
  }): Promise<{ kbArticleId: string; article: KbArticleRow }> {
    return this.chub.executerDonnees('CHUB.PRG.KB.CREER', { ...input });
  }

  modifierKb(
    id: string,
    expectedRevision: number,
    patch: Partial<Pick<KbArticleRow, 'title' | 'summary' | 'content' | 'category' | 'status' | 'tags'>>,
  ): Promise<{ article: KbArticleRow }> {
    return this.chub.executerDonnees('CHUB.PRG.KB.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  exporterKb(): Promise<KbExportBundle> {
    return this.chub.lireDonnees('CHUB.PRG.KB.EXPORTER');
  }

  listerTachesMco(): Promise<{ items: McoTaskRow[]; recentRuns: McoRunRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.MCO.TACHES.LISTER');
  }

  creerTacheMco(input: {
    programId?: string | null;
    code: string;
    title: string;
    category: McoTaskRow['category'];
    cadence: McoTaskRow['cadence'];
    commandHint?: string;
    runbookCode?: string;
    autoOpenTicketOnFail?: boolean;
  }): Promise<{ taskId: string; task: McoTaskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.MCO.TACHES.CREER', { ...input });
  }

  modifierTacheMco(
    id: string,
    expectedRevision: number,
    patch: Partial<Pick<McoTaskRow, 'title' | 'category' | 'cadence' | 'commandHint' | 'runbookCode' | 'status' | 'autoOpenTicketOnFail' | 'nextDueAt'>>,
  ): Promise<{ task: McoTaskRow }> {
    return this.chub.executerDonnees('CHUB.PRG.MCO.TACHES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  executerTacheMco(
    id: string,
    input: { triggerMode?: 'manuel' | 'planifie' | 'nuit'; outcome?: 'ok' | 'warning' | 'fail'; summary?: string },
  ): Promise<{ runId: string; run: McoRunRow; linkedTicket: TicketRow | null }> {
    return this.chub.executerDonnees('CHUB.PRG.MCO.EXECUTER', { id, ...input });
  }

  executerTacheMcoReelle(
    id: string,
    input: { commandKey?: string; dryRun?: boolean } = {},
  ): Promise<{ runId: string; run: McoRunRow; linkedTicket: TicketRow | null; execution: RealMcoExecution }> {
    return this.chub.executerDonnees('CHUB.PRG.MCO.EXECUTER_REEL', { id, ...input });
  }

  supervisionLire(): Promise<SupervisionData> {
    return this.chub.lireDonnees('CHUB.PRG.SUPERVISION.LIRE');
  }

  supervisionCapturer(summary?: string): Promise<{ checkId: string }> {
    return this.chub.executerDonnees('CHUB.PRG.SUPERVISION.CAPTURER', {
      source: 'manuel',
      ...(summary ? { summary } : {}),
    });
  }

  // ---------- Portail des Outils & Manifeste 3 Familles ----------
  listerOutils(): Promise<{ items: ToolEntryRow[] }> {
    return this.chub.lireDonnees('CHUB.PRG.OUTILS.LISTER');
  }

  catalogueFamilles(): Promise<ToolCatalogueFamillesData> {
    return this.chub.lireDonnees('CHUB.PRG.OUTILS.CATALOGUE_FAMILLES');
  }

  synchroniserManifesteOutils(): Promise<{ manifesteDisponible: boolean; synchronises: number; derives: number; misAJour: string[]; crees: string[] }> {
    return this.chub.executerDonnees('CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE', {});
  }

  enregistrerOutil(input: {
    code: string;
    title: string;
    categorie: ToolEntryRow['categorie'];
    familyCode?: ToolEntryRow['familyCode'];
    moteur: string;
    schemaName: string;
    routePath: string;
    version: string;
    protocolVersion: string;
    status: ToolEntryRow['status'];
    description?: string;
    capabilities?: string[];
  }): Promise<{ toolId: string; tool: ToolEntryRow }> {
    return this.chub.executerDonnees('CHUB.PRG.OUTILS.ENREGISTRER', { ...input });
  }

  // ---------- Middlewares N2 transverses (`CHUB.OPS.*`) & orchestrations N3 ----------
  rechercherGlobal(q: string, limite = 20): Promise<{ query: string; total: number; items: SuiteSearchResult[] }> {
    return this.chub.lireDonnees('CHUB.OPS.RECHERCHE.LIRE', { q, limite: String(limite) });
  }

  suggererKb(q: string, limite = 4): Promise<{ query: string; items: KbSuggestionItem[] }> {
    return this.chub.lireDonnees('CHUB.OPS.KB.SUGGERER', { q, limite: String(limite) });
  }

  rechercherKbSql(query: { q?: string; category?: string; status?: string }): Promise<{ query: string; mode: string; items: KbArticleRow[] }> {
    const params: Record<string, string> = {};
    if (query.q) params['q'] = query.q;
    if (query.category) params['category'] = query.category;
    if (query.status) params['status'] = query.status;
    return this.chub.lireDonnees('CHUB.OPS.KB.RECHERCHER', params);
  }

  ganttProjets(query: { programId?: string | null; projectId?: string | null } = {}): Promise<GanttData> {
    const params: Record<string, string> = {};
    if (query.programId) params['programId'] = query.programId;
    if (query.projectId) params['projectId'] = query.projectId;
    return this.chub.lireDonnees('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', params);
  }

  statistiquesSlaTickets(): Promise<TicketSlaData> {
    return this.chub.lireDonnees('CHUB.OPS.TICKETS.SLA.LIRE');
  }

  emettreEvenementOps(input: {
    sourceOutil: string;
    famille: 'pilotage' | 'maintenance' | 'mco' | 'supervision' | 'plateforme';
    categorie: 'bug' | 'incident' | 'evolution' | 'preuve_terrain' | 'alerte_mco' | 'demande';
    severite: 'P1' | 'P2' | 'P3' | 'P4';
    titre: string;
    description?: string;
    composant?: string;
    cleDeduplication?: string;
    programId?: string | null;
    acteur?: { type: 'humain' | 'outil' | 'agent_ia'; nom?: string };
    contexte?: Record<string, unknown>;
  }): Promise<OpsEventEmissionResult> {
    return this.chub.executerDonnees('CHUB.OPS.EMETTRE', { schema: 'rjsf-ops-event/v1', ...input });
  }

  budgetProjet(id: string): Promise<ProjectBudgetData> {
    return this.chub.lireDonnees('CHUB.PRG.PROJETS.BUDGET.LIRE', { id });
  }

  creerEnveloppeProjet(
    id: string,
    input: { amount: number; fundingSource: 'cycle' | 'patrimoine' },
  ): Promise<{ projectId: string; envelopeId: string; envelope: ProjectBudgetData['envelope']; figures: ProjectBudgetData['figures'] }> {
    return this.chub.executerDonnees('CHUB.PRG.PROJETS.ENVELOPPE.CREER', { id, ...input });
  }

  escaladerRisque(
    id: string,
    input: { severity?: 'P1' | 'P2' | 'P3' | 'P4'; note?: string } = {},
  ): Promise<{ risk: RiskRow; ticketId: string; ticket: TicketRow; deduplique: boolean }> {
    return this.chub.executerDonnees('CHUB.PRG.RISQUES.ESCALADER', { id, ...input });
  }

  exporterDecisionMarkdown(id: string): Promise<DecisionMarkdownExport> {
    return this.chub.lireDonnees('CHUB.PRG.DECISIONS.MARKDOWN', { id });
  }
}
