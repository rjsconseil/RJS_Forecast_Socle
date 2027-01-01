import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  suiteMoment,
  suiteState,
  suiteStateOptions,
  type SuiteFact,
  type SuiteKpi,
  type SuiteTimelineItem,
} from '../../suite-cadre';
import { PROGRAMME_ETATS } from '../programme.etats';
import { ProgrammeStore } from '../tampon/programme.store';
import type { TicketDetailData, TicketEventRow, TicketRow } from '../tampon/programme.types';

/** Où un ticket peut aller depuis son état ; le serveur refuse tout autre passage. */
const PASSAGES: Readonly<Record<TicketRow['status'], readonly TicketRow['status'][]>> = {
  nouveau: ['qualifie', 'en_cours'],
  qualifie: ['en_cours'],
  en_cours: ['resolu'],
  resolu: ['clos', 'en_cours'],
  clos: [],
};

/** Outil « Tickets & Incidents » : suivre un ticket jusqu'à sa résolution, puis garder ce qu'il a appris dans la connaissance. */
@Component({
  selector: 'programme-tickets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteTimelineComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button phaseActions type="button" class="suite-btn suite-btn-primary" (click)="ouvrirCreation()">
          {{ 'libelle.programme.tickets.creer' | texte }}
        </button>

        <rjs-suite-toolbar [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte" [(search)]="recherche">
          <rjs-suite-filter toolbarFilters [label]="'libelle.programme.col.statut' | texte" [options]="statutsTicket" [(value)]="filtreStatut" />
          <rjs-suite-filter toolbarFilters [label]="'libelle.programme.col.severite' | texte" [options]="severitesTicket" [(value)]="filtreSeverite" />
        </rjs-suite-toolbar>

        <rjs-suite-panel accent>
          <div class="suite-table-wrap">
            <table class="suite-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.programme.col.code' | texte }}</th>
                  <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                  <th>{{ 'libelle.programme.col.composant' | texte }}</th>
                  <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                  <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                  <th>{{ 'libelle.programme.nav.kb' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (t of ticketsFiltres(); track t.id) {
                  <tr (suiteOpen)="ouvrirDetail(t.id)">
                    <td><span class="suite-code">{{ t.code }}</span></td>
                    <td><strong>{{ t.title }}</strong></td>
                    <td>{{ t.component }}</td>
                    <td><rjs-suite-state [of]="etats.gravite" [value]="t.severity" /></td>
                    <td><rjs-suite-state [of]="etats.ticket" [value]="t.status" /></td>
                    <td>
                      @if (t.kbArticleId) {
                        <rjs-suite-badge [label]="'libelle.programme.tickets.badge-kb' | texte" tone="ok" />
                      } @else {
                        <span class="suite-muted">—</span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="suite-muted">{{ 'libelle.programme.cockpit.aucun-ticket' | texte }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="detail() !== null"
        [title]="detail()?.ticket?.title ?? ''"
        [subtitle]="detail()?.ticket?.code ?? ''"
        [error]="store.erreur()"
        (closed)="detail.set(null)"
      >
        @if (detail(); as det) {
          <div class="suite-actions">
            <rjs-suite-state [of]="etats.gravite" [value]="det.ticket.severity" />
            <rjs-suite-state [of]="etats.ticket" [value]="det.ticket.status" />
          </div>
          <rjs-suite-facts [items]="reperes()" />
          @if (det.ticket.description) {
            <p class="suite-pre">{{ det.ticket.description }}</p>
          }
          @if (det.kbArticle; as article) {
            <div class="suite-row">
              <div>
                <strong>{{ 'libelle.programme.tickets.deja-capitalise' | texte }}</strong>
                <div class="suite-muted">{{ article.code }} · {{ article.title }}</div>
              </div>
              <a class="suite-btn" [routerLink]="'programme-kb' | suiteLink" [queryParams]="{ article: article.id }">
                {{ 'libelle.programme.nav.kb' | texte }}
              </a>
            </div>
          }

          <div class="suite-form">
            <rjs-suite-field name="tck-root" kind="longtext" [label]="'libelle.programme.tickets.cause-racine' | texte" [(value)]="draftRootCause" />
            <rjs-suite-field name="tck-res" kind="longtext" [label]="'libelle.programme.tickets.resolution' | texte" [(value)]="draftResolution" />
          </div>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.programme.tickets.chronologie' | texte }}</h3>
            <rjs-suite-timeline [items]="timeline()" [emptyText]="'libelle.programme.cadre.aucune-donnee' | texte" />
            <rjs-suite-field name="tck-comment" [label]="'libelle.programme.champ.commentaire' | texte" [(value)]="commentaire" />
            <button type="button" class="suite-btn" [disabled]="!commentaire().trim()" (click)="ajouterCommentaire(det.ticket.id)">
              {{ 'libelle.programme.tickets.commenter' | texte }}
            </button>
          </section>
        }
        <ng-container drawerActions>
          @if (detail(); as det) {
            @for (etat of passages[det.ticket.status]; track etat; let premier = $first) {
              <button type="button" class="suite-btn" [class.suite-btn-primary]="premier" (click)="transitionner(det.ticket, etat)">
                {{ 'libelle.programme.tickets.passer-a' | texte: { etat: (etat | suiteState: etats.ticket) } }}
              </button>
            }
            @if (!det.kbArticle && (det.ticket.status === 'resolu' || det.ticket.status === 'clos')) {
              <button type="button" class="suite-btn suite-btn-ok" [disabled]="store.actionEnCours()" (click)="capitaliser(det.ticket.id)">
                {{ 'libelle.programme.tickets.capitaliser' | texte }}
              </button>
            }
          }
        </ng-container>
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="creationOuverte()"
        [title]="'libelle.programme.tickets.creer' | texte"
        [error]="store.erreur()"
        (closed)="creationOuverte.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="new-tck-title" [label]="'libelle.programme.champ.titre' | texte" [value]="newTitre()" (valueChange)="onNouveauTitre($event)" />
          @if (store.kbSuggestions().length) {
            <section class="suite-card">
              <span class="suite-field-label">{{ 'libelle.programme.ops.suggestions-kb' | texte }}</span>
              @for (sug of store.kbSuggestions(); track sug.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ sug.code }}</span>
                    <strong>{{ sug.title }}</strong>
                    <div class="suite-muted">{{ sug.summary }}</div>
                  </div>
                  <a class="suite-btn" [routerLink]="'programme-kb' | suiteLink" [queryParams]="{ article: sug.id }">
                    {{ 'libelle.programme.nav.kb' | texte }}
                  </a>
                </div>
              }
            </section>
          }
          <rjs-suite-field name="new-tck-comp" [label]="'libelle.programme.champ.composant' | texte" [(value)]="newComp" />
          <rjs-suite-field name="new-tck-sev" [label]="'libelle.programme.col.severite' | texte" [options]="severitesTicket" [(value)]="newSev" />
          <rjs-suite-field name="new-tck-desc" kind="longtext" [label]="'libelle.programme.champ.description' | texte" [(value)]="newDesc" />
        </div>
        <rjs-suite-submit drawerActions [disabled]="!newTitre().trim()" (save)="creerTicket()" (cancelled)="creationOuverte.set(false)" />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ProgrammeTicketsPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly etats = PROGRAMME_ETATS;
  protected readonly passages = PASSAGES;
  protected readonly statutsTicket = suiteStateOptions(PROGRAMME_ETATS.ticket);
  protected readonly severitesTicket = suiteStateOptions(PROGRAMME_ETATS.gravite);

  protected readonly recherche = signal('');
  protected readonly filtreStatut = signal<TicketRow['status'] | ''>('');
  protected readonly filtreSeverite = signal<TicketRow['severity'] | ''>('');
  protected readonly detail = signal<TicketDetailData | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly draftRootCause = signal('');
  protected readonly draftResolution = signal('');
  protected readonly commentaire = signal('');

  protected readonly newTitre = signal('');
  protected readonly newComp = signal('plateforme');
  protected readonly newSev = signal<TicketRow['severity']>('P2');
  protected readonly newDesc = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const exp = this.store.cockpit()?.statsExploitation;
    const sla = this.store.ticketsSla()?.global;
    if (!exp && !sla) return [];
    const items: SuiteKpi[] = [];
    if (exp) {
      // Ni délai de résolution ni part capitalisée tant qu'aucun ticket n'est résolu.
      const resolus = exp.ticketsResolus + exp.ticketsClos;
      items.push(
        { id: 'ouv', label: texteDuSite('libelle.programme.kpi.tickets-ouverts'), value: exp.ticketsOuverts, tone: exp.ticketsP1Ouverts > 0 ? 'danger' : 'warn' },
        { id: 'cap', label: texteDuSite('libelle.programme.kpi.capitalisation'), value: resolus ? percentText(exp.tauxCapitalisationKbPct) : '—', tone: 'info' },
        { id: 'mttr', label: texteDuSite('libelle.programme.tickets.mttr'), value: resolus ? texteDuSite('libelle.programme.unite.minutes', { valeur: exp.mttrMinutes }) : '—', tone: 'neutral' },
      );
    }
    if (sla) {
      items.push(
        {
          id: 'sla',
          label: texteDuSite('libelle.programme.tickets.sla-conformite'),
          value: sla.total > 0 ? percentText(sla.conformiteSlaPct) : '—',
          hint: texteDuSite('libelle.programme.tickets.sla-hors', { n: sla.horsSlaOuverts }),
          tone: sla.horsSlaOuverts > 0 ? 'danger' : 'ok',
        },
        {
          id: 'ops',
          label: texteDuSite('libelle.programme.tickets.ops-events'),
          value: sla.evenementsOpsTotal,
          hint: texteDuSite('libelle.programme.tickets.ops-hint', {
            ia: sla.evenementsIa,
            outil: sla.evenementsOutil,
            humain: sla.evenementsHumain,
          }),
          tone: 'accent',
        },
      );
    }
    return items;
  });

  protected readonly ticketsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const st = this.filtreStatut();
    const sev = this.filtreSeverite();
    return this.store.tickets().filter(
      (t) => (!st || t.status === st)
        && (!sev || t.severity === sev)
        && (!q || `${t.code} ${t.title} ${t.component}`.toLowerCase().includes(q)),
    );
  });

  protected readonly reperes = computed<SuiteFact[]>(() => {
    const ticket = this.detail()?.ticket;
    if (!ticket) return [];
    return [
      { label: texteDuSite('libelle.site.project-detail.nature'), value: suiteState(PROGRAMME_ETATS.typeTicket, ticket.ticketType).label },
      { label: texteDuSite('libelle.programme.col.composant'), value: ticket.component },
      { label: texteDuSite('libelle.programme.tickets.ouvert-le'), value: suiteMoment(ticket.openedAt) },
      { label: texteDuSite('libelle.programme.tickets.resolu-le'), value: suiteMoment(ticket.resolvedAt) },
      { label: texteDuSite('libelle.programme.exp.runbook'), value: ticket.runbookCode || null },
    ];
  });

  protected readonly timeline = computed<SuiteTimelineItem[]>(() =>
    (this.detail()?.events ?? []).map((e) => ({
      id: e.id,
      at: e.at,
      title: this.motDeLEvenement(e),
      author: e.author || undefined,
      badge: suiteState(PROGRAMME_ETATS.evenement, e.eventType).label,
      tone: suiteState(PROGRAMME_ETATS.evenement, e.eventType).tone,
    })),
  );

  /** Un passage d'état que personne n'a commenté est écrit par le serveur avec ses valeurs : il se dit ici avec leurs noms. */
  private motDeLEvenement({ message, fromStatus, toStatus }: TicketEventRow): string {
    if (!fromStatus || !toStatus || !message.includes(`${fromStatus} → ${toStatus}`)) return message;
    return texteDuSite('libelle.programme.tickets.passage', {
      de: suiteState(PROGRAMME_ETATS.ticket, fromStatus).label,
      vers: suiteState(PROGRAMME_ETATS.ticket, toStatus).label,
    });
  }

  ngOnInit(): void {
    void this.store.chargerTickets();
    void this.store.chargerTicketsSla();
  }

  protected onNouveauTitre(valeur: string): void {
    this.newTitre.set(valeur);
    void this.store.suggererKb(valeur);
  }

  protected async ouvrirDetail(id: string, garderSaisie = false): Promise<void> {
    const det = await this.store.lireDetailTicket(id);
    if (det) {
      const memeTicket = this.detail()?.ticket.id === det.ticket.id;
      this.detail.set(det);
      // Un commentaire relit le ticket : la cause et la résolution en cours de saisie restent.
      if (garderSaisie && memeTicket) return;
      this.draftRootCause.set(det.ticket.rootCause ?? '');
      this.draftResolution.set(det.ticket.resolution ?? '');
    }
  }

  protected async transitionner(ticket: TicketRow, next: TicketRow['status']): Promise<void> {
    const ok = await this.store.transitionnerTicket(ticket.id, ticket.revision, next, {
      rootCause: this.draftRootCause(),
      resolution: this.draftResolution(),
    });
    if (ok) await this.ouvrirDetail(ticket.id);
  }

  protected async ajouterCommentaire(id: string): Promise<void> {
    const ok = await this.store.commenterTicket(id, this.commentaire().trim());
    if (ok) {
      this.commentaire.set('');
      await this.ouvrirDetail(id, true);
    }
  }

  protected async capitaliser(id: string): Promise<void> {
    const art = await this.store.capitaliserTicketEnKb(id);
    if (art) await this.ouvrirDetail(id);
  }

  protected ouvrirCreation(): void {
    this.newTitre.set('');
    this.newComp.set('plateforme');
    this.newSev.set('P2');
    this.newDesc.set('');
    this.creationOuverte.set(true);
  }

  protected async creerTicket(): Promise<void> {
    const created = await this.store.creerTicket({
      programId: this.store.programId(),
      ticketType: 'incident',
      severity: this.newSev(),
      component: this.newComp().trim() || 'plateforme',
      title: this.newTitre().trim(),
      description: this.newDesc().trim(),
    });
    if (created) {
      this.creationOuverte.set(false);
      await this.ouvrirDetail(created.id);
    }
  }
}
