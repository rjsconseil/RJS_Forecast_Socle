import { Injectable, computed, inject, signal } from '@angular/core';
import { traduireErreurTampon } from '../../platform/tampon';
import { ProgrammeAcces } from './programme.acces';
import type {
  AutoEvolutionData,
  DecisionRow,
  DeliverableDetailData,
  DeliverableRow,
  GapRow,
  KbArticleRow,
  KbDetailData,
  KbExportBundle,
  McoRunRow,
  McoTaskRow,
  ProgramCockpitData,
  ProjectRow,
  RealMcoExecution,
  SupervisionData,
  TicketDetailData,
  TicketRow,
  ToolEntryRow,
} from './programme.types';

/**
 * Zone Tampon réactive (Signals) partagée par le Cadre 2 (`ProgrammeCadrePage`) et ses 6 vues (2.0–2.5).
 * Zéro calcul métier sur les données : consomme exclusivement les agrégats PostgreSQL (`PROC_PRG_*`).
 */
@Injectable()
export class ProgrammeStore {
  private readonly acces = inject(ProgrammeAcces);

  readonly cockpit = signal<ProgramCockpitData | null>(null);
  readonly selectedProgramId = signal<string | null>(null);
  readonly projets = signal<ProjectRow[]>([]);
  readonly livrables = signal<DeliverableRow[]>([]);
  readonly lacunes = signal<GapRow[]>([]);
  readonly autoEvolution = signal<AutoEvolutionData | null>(null);
  readonly decisions = signal<DecisionRow[]>([]);
  readonly tickets = signal<TicketRow[]>([]);
  readonly kbArticles = signal<KbArticleRow[]>([]);
  readonly mcoTasks = signal<McoTaskRow[]>([]);
  readonly mcoRuns = signal<McoRunRow[]>([]);
  readonly derniereExecutionMco = signal<RealMcoExecution | null>(null);
  readonly supervision = signal<SupervisionData | null>(null);
  readonly outils = signal<ToolEntryRow[]>([]);

  readonly chargement = signal(false);
  readonly actionEnCours = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  readonly programId = computed(() => this.selectedProgramId() ?? this.cockpit()?.programId ?? null);
  readonly initialise = computed(() => Boolean(this.cockpit()?.initialise));

  private async executer<T>(fn: () => Promise<T>, messageSucces?: string): Promise<T | null> {
    this.erreur.set(null);
    this.notice.set(null);
    this.actionEnCours.set(true);
    try {
      const res = await fn();
      if (messageSucces) this.notice.set(messageSucces);
      return res;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async chargerCockpit(programId?: string | null): Promise<void> {
    this.erreur.set(null);
    this.chargement.set(true);
    try {
      const target = programId !== undefined ? programId : this.selectedProgramId();
      const data = await this.acces.cockpit(target);
      this.cockpit.set(data);
      if (data.programId) this.selectedProgramId.set(data.programId);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    } finally {
      this.chargement.set(false);
    }
  }

  async selectionnerProgramme(programId: string): Promise<void> {
    this.selectedProgramId.set(programId);
    await this.chargerCockpit(programId);
    await this.chargerGouvernance();
  }

  async creerProgramme(input: Parameters<ProgrammeAcces['creerProgramme']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerProgramme(input));
    if (!res) return false;
    await this.selectionnerProgramme(res.programId);
    return true;
  }

  async creerChantier(input: Parameters<ProgrammeAcces['creerChantier']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerChantier(input));
    if (res) await Promise.all([this.chargerCockpit(), this.chargerGouvernance()]);
    return Boolean(res);
  }

  async creerProjet(input: Parameters<ProgrammeAcces['creerProjet']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerProjet(input));
    if (res) await Promise.all([this.chargerCockpit(), this.chargerGouvernance()]);
    return Boolean(res);
  }

  async initialiserProgramme(): Promise<boolean> {
    const res = await this.executer(() => this.acces.initialiser());
    if (!res) return false;
    await this.chargerTout();
    return true;
  }

  async synchroniserCorpus(): Promise<{ verifies: number } | null> {
    const res = await this.executer(() => this.acces.synchroniserCorpus(this.programId()));
    if (res) {
      await Promise.all([this.chargerCockpit(), this.chargerGouvernance()]);
    }
    return res;
  }

  async chargerTout(): Promise<void> {
    await this.chargerCockpit();
    await Promise.all([
      this.chargerGouvernance(),
      this.chargerTickets(),
      this.chargerKb(),
      this.chargerExploitation(),
      this.chargerOutils(),
    ]);
  }

  async chargerGouvernance(): Promise<void> {
    const pid = this.programId();
    try {
      const [p, l, g, d, ae] = await Promise.all([
        this.acces.listerProjets(pid),
        this.acces.listerLivrables(pid),
        this.acces.listerLacunes(pid),
        this.acces.listerDecisions(pid),
        this.acces.autoEvolutionLire(pid),
      ]);
      this.projets.set(p.items);
      this.livrables.set(l.items);
      this.lacunes.set(g.items);
      this.decisions.set(d.items);
      this.autoEvolution.set(ae);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async creerSection(deliverableId: string, input: Parameters<ProgrammeAcces['creerSection']>[1]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerSection(deliverableId, input));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async modifierSection(id: string, rev: number, patch: Parameters<ProgrammeAcces['modifierSection']>[2]): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierSection(id, rev, patch));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async lireDetailLivrable(id: string): Promise<DeliverableDetailData | null> {
    return this.executer(() => this.acces.detailLivrable(id));
  }

  async creerLivrable(input: Parameters<ProgrammeAcces['creerLivrable']>[0]): Promise<DeliverableRow | null> {
    const res = await this.executer(() => this.acces.creerLivrable(input));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return res?.deliverable ?? null;
  }

  async modifierLivrable(
    id: string,
    rev: number,
    patch: Parameters<ProgrammeAcces['modifierLivrable']>[2],
  ): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierLivrable(id, rev, patch));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async ajouterPreuve(id: string, input: Parameters<ProgrammeAcces['ajouterPreuve']>[1]): Promise<boolean> {
    const res = await this.executer(() => this.acces.ajouterPreuve(id, input));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async evaluerPromotion(id: string, code: string, rev: number, passed: boolean, comment?: string): Promise<boolean> {
    const res = await this.executer(() => this.acces.evaluerPromotion(id, code, rev, passed, comment));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async creerLacune(input: Parameters<ProgrammeAcces['creerLacune']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerLacune(input));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async resoudreLacune(id: string, rev: number): Promise<boolean> {
    const res = await this.executer(() => this.acces.resoudreLacune(id, rev));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async creerDecision(input: Parameters<ProgrammeAcces['creerDecision']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerDecision(input));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async arbitrerDecision(id: string, rev: number, status: DecisionRow['decisionStatus'], rationale: string): Promise<boolean> {
    const res = await this.executer(() => this.acces.arbitrerDecision(id, rev, status, rationale));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async modifierProjet(id: string, rev: number, patch: Partial<ProjectRow>): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierProjet(id, rev, patch));
    if (res) await Promise.all([this.chargerGouvernance(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async chargerTickets(): Promise<void> {
    try {
      const res = await this.acces.listerTickets();
      this.tickets.set(res.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async lireDetailTicket(id: string): Promise<TicketDetailData | null> {
    return this.executer(() => this.acces.detailTicket(id));
  }

  async creerTicket(input: Parameters<ProgrammeAcces['creerTicket']>[0]): Promise<TicketRow | null> {
    const res = await this.executer(() => this.acces.creerTicket(input));
    if (res) await Promise.all([this.chargerTickets(), this.chargerCockpit()]);
    return res?.ticket ?? null;
  }

  async transitionnerTicket(
    id: string,
    rev: number,
    status: TicketRow['status'],
    details?: { rootCause?: string; resolution?: string; comment?: string },
  ): Promise<boolean> {
    const res = await this.executer(() => this.acces.transitionnerTicket(id, rev, status, details));
    if (res) await Promise.all([this.chargerTickets(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async commenterTicket(id: string, message: string): Promise<boolean> {
    const res = await this.executer(() => this.acces.commenterTicket(id, message));
    return Boolean(res);
  }

  async capitaliserTicketEnKb(id: string): Promise<KbArticleRow | null> {
    const res = await this.executer(() => this.acces.capitaliserTicketEnKb(id));
    if (res) await Promise.all([this.chargerTickets(), this.chargerKb(), this.chargerCockpit()]);
    return res?.article ?? null;
  }

  async chargerKb(q?: string): Promise<void> {
    try {
      const res = await this.acces.listerKb(q);
      this.kbArticles.set(res.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async lireDetailKb(id: string): Promise<KbDetailData | null> {
    return this.executer(() => this.acces.detailKb(id));
  }

  async creerKb(input: Parameters<ProgrammeAcces['creerKb']>[0]): Promise<KbArticleRow | null> {
    const res = await this.executer(() => this.acces.creerKb(input));
    if (res) await Promise.all([this.chargerKb(), this.chargerCockpit()]);
    return res?.article ?? null;
  }

  async modifierKb(id: string, rev: number, patch: Parameters<ProgrammeAcces['modifierKb']>[2]): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierKb(id, rev, patch));
    if (res) await Promise.all([this.chargerKb(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async exporterKb(): Promise<KbExportBundle | null> {
    return this.executer(() => this.acces.exporterKb());
  }

  async chargerExploitation(): Promise<void> {
    try {
      const [mco, sup] = await Promise.all([
        this.acces.listerTachesMco(),
        this.acces.supervisionLire(),
      ]);
      this.mcoTasks.set(mco.items);
      this.mcoRuns.set(mco.recentRuns);
      this.supervision.set(sup);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async creerTacheMco(input: Parameters<ProgrammeAcces['creerTacheMco']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.creerTacheMco(input));
    if (res) await Promise.all([this.chargerExploitation(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async executerTacheMco(
    id: string,
    input: Parameters<ProgrammeAcces['executerTacheMco']>[1],
  ): Promise<{ linkedTicket: TicketRow | null } | null> {
    const res = await this.executer(() => this.acces.executerTacheMco(id, input));
    if (res) await Promise.all([this.chargerExploitation(), this.chargerTickets(), this.chargerCockpit()]);
    return res ? { linkedTicket: res.linkedTicket } : null;
  }

  async executerTacheMcoReelle(
    id: string,
    input: Parameters<ProgrammeAcces['executerTacheMcoReelle']>[1] = {},
  ): Promise<RealMcoExecution | null> {
    const res = await this.executer(() => this.acces.executerTacheMcoReelle(id, input));
    if (res) {
      this.derniereExecutionMco.set(res.execution);
      await Promise.all([this.chargerExploitation(), this.chargerTickets(), this.chargerCockpit()]);
    }
    return res?.execution ?? null;
  }

  async capturerSupervision(summary?: string): Promise<boolean> {
    const res = await this.executer(() => this.acces.supervisionCapturer(summary));
    if (res) await Promise.all([this.chargerExploitation(), this.chargerCockpit()]);
    return Boolean(res);
  }

  async chargerOutils(): Promise<void> {
    try {
      const res = await this.acces.listerOutils();
      this.outils.set(res.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async enregistrerOutil(input: Parameters<ProgrammeAcces['enregistrerOutil']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.enregistrerOutil(input));
    if (res) await Promise.all([this.chargerOutils(), this.chargerCockpit()]);
    return Boolean(res);
  }
}
