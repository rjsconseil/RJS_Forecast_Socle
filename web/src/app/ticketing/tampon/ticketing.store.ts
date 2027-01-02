import { Injectable, computed, inject, signal } from '@angular/core';
import { traduireErreurTampon } from '../../platform/tampon';
import type { SuiteToastNotice } from '../../suite-cadre';
import { TicketingAcces } from './ticketing.acces';
import type {
  TicketingDetailData,
  TicketingKbSummary,
  TicketingOpsEventInput,
  TicketingOpsReceipt,
  TicketingRow,
  TicketingSlaData,
  TicketingStatus,
  TicketingSyncResult,
  TicketingUnifiedData,
} from './ticketing.types';

/**
 * Zone Tampon réactive autonome de Ticketing Forecast.
 * Ne dépend ni de ProgrammeStore ni d'aucune autre application N3.
 */
@Injectable()
export class TicketingStore {
  private readonly acces = inject(TicketingAcces);

  readonly tickets = signal<TicketingRow[]>([]);
  readonly sla = signal<TicketingSlaData | null>(null);
  readonly unifies = signal<TicketingUnifiedData | null>(null);
  readonly kbSuggestions = signal<TicketingKbSummary[]>([]);
  readonly dernierRecuOps = signal<TicketingOpsReceipt | null>(null);
  readonly derniereSynchro = signal<TicketingSyncResult | null>(null);

  readonly chargement = signal(false);
  readonly actionEnCours = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly toast = signal<SuiteToastNotice | null>(null);

  readonly ouverts = computed(() => this.tickets().filter((t) => t.status === 'nouveau' || t.status === 'qualifie' || t.status === 'en_cours'));
  readonly p1Ouverts = computed(() => this.ouverts().filter((t) => t.severity === 'P1'));
  readonly horsSlaOuverts = computed(() => this.sla()?.global.horsSlaOuverts ?? 0);

  notifier(toast: SuiteToastNotice): void {
    this.toast.set(toast);
  }

  effacerToast(): void {
    this.toast.set(null);
  }

  private async executer<T>(fn: () => Promise<T>): Promise<T | null> {
    this.erreur.set(null);
    this.actionEnCours.set(true);
    try {
      return await fn();
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async chargerTout(): Promise<void> {
    this.erreur.set(null);
    this.chargement.set(true);
    try {
      const [liste, sla, unifies] = await Promise.all([
        this.acces.listerTickets(),
        this.acces.statistiquesSla(),
        this.acces.listerUnifies(),
      ]);
      this.tickets.set(liste.items);
      this.sla.set(sla);
      this.unifies.set(unifies);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    } finally {
      this.chargement.set(false);
    }
  }

  async chargerTickets(): Promise<void> {
    try {
      const res = await this.acces.listerTickets();
      this.tickets.set(res.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerSlaEtUnifies(): Promise<void> {
    try {
      const [sla, unifies] = await Promise.all([
        this.acces.statistiquesSla(),
        this.acces.listerUnifies(),
      ]);
      this.sla.set(sla);
      this.unifies.set(unifies);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async lireDetailTicket(id: string): Promise<TicketingDetailData | null> {
    return this.executer(() => this.acces.detailTicket(id));
  }

  async creerTicket(input: Parameters<TicketingAcces['creerTicket']>[0]): Promise<TicketingRow | null> {
    const res = await this.executer(() => this.acces.creerTicket(input));
    if (res) {
      this.kbSuggestions.set([]);
      await this.chargerTout();
    }
    return res?.ticket ?? null;
  }

  async modifierTicket(
    id: string,
    rev: number,
    patch: Parameters<TicketingAcces['modifierTicket']>[2],
  ): Promise<TicketingRow | null> {
    const res = await this.executer(() => this.acces.modifierTicket(id, rev, patch));
    if (res) await this.chargerTout();
    return res?.ticket ?? null;
  }

  async transitionnerTicket(
    id: string,
    rev: number,
    status: TicketingStatus,
    details: { rootCause?: string; resolution?: string; comment?: string } = {},
  ): Promise<TicketingRow | null> {
    const res = await this.executer(() => this.acces.transitionnerTicket(id, rev, status, details));
    if (res) await this.chargerTout();
    return res?.ticket ?? null;
  }

  async commenterTicket(id: string, message: string, eventType: 'commentaire' | 'diagnostic' = 'commentaire'): Promise<boolean> {
    const res = await this.executer(() => this.acces.commenterTicket(id, message, eventType));
    if (res) await this.chargerSlaEtUnifies();
    return Boolean(res);
  }

  async capitaliserTicketEnKb(id: string): Promise<TicketingKbSummary | null> {
    const res = await this.executer(() => this.acces.capitaliserTicketEnKb(id));
    if (res) await this.chargerTout();
    return res?.article ?? null;
  }

  async lierIncident(
    id: string,
    rev: number,
    input: { incidentId: string; incidentCode?: string; runbookCode?: string },
  ): Promise<TicketingRow | null> {
    const res = await this.executer(() => this.acces.lierIncident(id, rev, input));
    if (res) await this.chargerTout();
    return res?.ticket ?? null;
  }

  async planifierTache(
    id: string,
    rev: number,
    input: { startDate?: string | null; dueDate?: string | null; plannedHours?: number | null; projectId?: string | null },
  ): Promise<TicketingRow | null> {
    const res = await this.executer(() => this.acces.planifierTache(id, rev, input));
    if (res) await this.chargerTout();
    return res?.ticket ?? null;
  }

  async synchroniserIncidents(): Promise<TicketingSyncResult | null> {
    const res = await this.executer(() => this.acces.synchroniserIncidents());
    if (res) {
      this.derniereSynchro.set(res);
      await this.chargerTout();
    }
    return res;
  }

  async suggererKb(q: string): Promise<void> {
    if (q.trim().length < 3) {
      this.kbSuggestions.set([]);
      return;
    }
    try {
      const res = await this.acces.suggererKb(q.trim(), 4);
      this.kbSuggestions.set(res.items);
    } catch {
      this.kbSuggestions.set([]);
    }
  }

  async emettreEvenementOps(input: TicketingOpsEventInput): Promise<TicketingOpsReceipt | null> {
    const res = await this.executer(() => this.acces.emettreEvenementOps(input));
    if (res) {
      this.dernierRecuOps.set(res);
      await this.chargerTout();
    }
    return res;
  }
}
