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
import { TICKETING_ETATS } from '../ticketing.etats';
import { TicketingStore } from '../tampon/ticketing.store';
import type { TicketingDetailData, TicketingEventRow, TicketingRow, TicketingStatus, TicketingType } from '../tampon/ticketing.types';

/** Passages d'état autorisés par la base (`M_transitions`). */
const PASSAGES: Readonly<Record<TicketingStatus, readonly TicketingStatus[]>> = {
  nouveau: ['qualifie', 'en_cours'],
  qualifie: ['en_cours'],
  en_cours: ['resolu'],
  resolu: ['clos', 'en_cours'],
  clos: [],
};

const decouperListe = (valeur: string): string[] =>
  valeur.split(',').map((item) => item.trim()).filter(Boolean);

/**
 * Outil « File des tickets » de Ticketing Forecast :
 * tout ticket s'ouvre comme une tâche commune (`MP_tasks`), se qualifie, s'assigne, se relie à un incident MCO
 * et se capitalise dans la Base de Connaissance.
 */
@Component({
  selector: 'ticketing-file-page',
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
          {{ 'libelle.ticketing.file.creer' | texte }}
        </button>

        <rjs-suite-toolbar [searchPlaceholder]="'libelle.ticketing.file.filtrer' | texte" [(search)]="recherche">
          <rjs-suite-filter toolbarFilters [label]="'libelle.site.calc-trace.statut' | texte" [options]="statutsTicket" [(value)]="filtreStatut" />
          <rjs-suite-filter toolbarFilters [label]="'libelle.ticketing.col.severite' | texte" [options]="severitesTicket" [(value)]="filtreSeverite" />
          <rjs-suite-filter toolbarFilters [label]="'libelle.patrimoine.objectifs.type' | texte" [options]="typesTicket" [(value)]="filtreType" />
        </rjs-suite-toolbar>

        <rjs-suite-panel accent>
          <div class="suite-table-wrap">
            <table class="suite-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.admin.admin.code' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.titre' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.composant' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.assigne' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.severite' | texte }}</th>
                  <th>{{ 'libelle.site.calc-trace.statut' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.tache' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.connaissance' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (t of ticketsFiltres(); track t.id) {
                  <tr (suiteOpen)="ouvrirDetail(t.id)">
                    <td><span class="suite-code">{{ t.code }}</span></td>
                    <td>
                      <strong>{{ t.title }}</strong>
                      @if (t.tags.length) {
                        <div class="suite-chips">
                          @for (tag of t.tags; track tag) {
                            <rjs-suite-badge [label]="tag" />
                          }
                        </div>
                      }
                    </td>
                    <td>{{ t.component }}</td>
                    <td>{{ t.assignee || '—' }}</td>
                    <td><rjs-suite-state [of]="etats.gravite" [value]="t.severity" /></td>
                    <td><rjs-suite-state [of]="etats.ticket" [value]="t.status" /></td>
                    <td>
                      @if (t.taskId) {
                        <rjs-suite-badge [label]="'libelle.ticketing.badge-tache' | texte" tone="info" />
                      } @else {
                        <span class="suite-muted">—</span>
                      }
                    </td>
                    <td>
                      @if (t.kbArticleId) {
                        <rjs-suite-badge [label]="'libelle.ticketing.badge-kb' | texte" tone="ok" />
                      } @else {
                        <span class="suite-muted">—</span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" class="suite-muted">{{ 'libelle.ticketing.file.vide' | texte }}</td></tr>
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
            <rjs-suite-state [of]="etats.typeTicket" [value]="det.ticket.ticketType" />
          </div>
          <rjs-suite-facts [items]="reperes()" />
          @if (det.ticket.description) {
            <p class="suite-pre">{{ det.ticket.description }}</p>
          }

          @if (det.kbArticle; as article) {
            <div class="suite-row">
              <div>
                <strong>{{ 'libelle.ticketing.detail.deja-capitalise' | texte }}</strong>
                <div class="suite-muted">{{ article.code }} · {{ article.title }}</div>
              </div>
              <a class="suite-btn" [routerLink]="'connaissance-articles' | suiteLink" [queryParams]="{ article: article.id }">
                {{ 'libelle.ticketing.detail.ouvrir-article' | texte }}
              </a>
            </div>
          }

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.ticketing.detail.section-tache' | texte }}</h3>
            @if (det.task; as tache) {
              <div class="suite-row">
                <div>
                  <span class="suite-code">{{ tache.id }}</span>
                  <strong>{{ tache.title }}</strong>
                  @if (tache.dueDate) {
                    <div class="suite-muted">{{ tache.dueDate }}</div>
                  }
                </div>
                <a class="suite-btn" [routerLink]="'gestion-taches' | suiteLink">
                  {{ 'libelle.ticketing.detail.ouvrir-taches' | texte }}
                </a>
              </div>
            }
            <div class="suite-grid-2">
              <rjs-suite-field name="tck-task-start" kind="date" [label]="'libelle.site.projects-board.debut-prevu' | texte" [(value)]="draftTaskStart" />
              <rjs-suite-field name="tck-task-due" kind="date" [label]="'libelle.ticketing.detail.tache-echeance' | texte" [(value)]="draftTaskDue" />
            </div>
            <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="planifierTache(det.ticket)">
              {{ (det.task ? 'libelle.ticketing.detail.maj-tache' : 'libelle.ticketing.detail.creer-tache') | texte }}
            </button>
          </section>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.ticketing.detail.section-suivi' | texte }}</h3>
            <div class="suite-grid-2">
              <rjs-suite-field name="tck-assignee" [label]="'libelle.ticketing.detail.assigne' | texte" [(value)]="draftAssignee" />
              <rjs-suite-field name="tck-sev" [label]="'libelle.ticketing.col.severite' | texte" [options]="severitesTicket" [(value)]="draftSeverity" />
            </div>
            <div class="suite-grid-2">
              <rjs-suite-field name="tck-watchers" [label]="'libelle.ticketing.detail.observateurs' | texte" [(value)]="draftWatchers" />
              <rjs-suite-field name="tck-tags" [label]="'libelle.ticketing.detail.etiquettes' | texte" [(value)]="draftTags" />
            </div>
            <rjs-suite-field name="tck-runbook" [label]="'libelle.ticketing.detail.runbook' | texte" [(value)]="draftRunbook" />
            <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="enregistrerQualification(det.ticket)">
              {{ 'libelle.ticketing.detail.enregistrer-suivi' | texte }}
            </button>
          </section>

          <div class="suite-form">
            <rjs-suite-field name="tck-root" kind="longtext" [label]="'libelle.ticketing.detail.cause-racine' | texte" [(value)]="draftRootCause" />
            <rjs-suite-field name="tck-res" kind="longtext" [label]="'libelle.ticketing.detail.resolution' | texte" [(value)]="draftResolution" />
          </div>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.ticketing.detail.lier-incident-titre' | texte }}</h3>
            <div class="suite-grid-2">
              <rjs-suite-field name="tck-inc-id" [label]="'libelle.ticketing.detail.incident-id' | texte" [(value)]="draftIncidentId" />
              <rjs-suite-field name="tck-inc-code" [label]="'libelle.ticketing.detail.incident-code' | texte" [(value)]="draftIncidentCode" />
            </div>
            <button type="button" class="suite-btn" [disabled]="!draftIncidentId().trim() || store.actionEnCours()" (click)="lierIncident(det.ticket)">
              {{ 'libelle.ticketing.detail.lier-incident-btn' | texte }}
            </button>
          </section>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.ticketing.detail.chronologie' | texte }}</h3>
            <rjs-suite-timeline [items]="timeline()" [emptyText]="'libelle.ticketing.detail.chronologie-vide' | texte" />
            <rjs-suite-field name="tck-comment" [label]="'libelle.ticketing.detail.commentaire' | texte" [(value)]="commentaire" />
            <button type="button" class="suite-btn" [disabled]="!commentaire().trim()" (click)="ajouterCommentaire(det.ticket.id)">
              {{ 'libelle.ticketing.detail.commenter' | texte }}
            </button>
          </section>
        }
        <ng-container drawerActions>
          @if (detail(); as det) {
            @for (etat of passages[det.ticket.status]; track etat; let premier = $first) {
              <button type="button" class="suite-btn" [class.suite-btn-primary]="premier" (click)="transitionner(det.ticket, etat)">
                {{ 'libelle.ticketing.detail.passer-a' | texte: { etat: (etat | suiteState: etats.ticket) } }}
              </button>
            }
            @if (!det.kbArticle && (det.ticket.status === 'resolu' || det.ticket.status === 'clos')) {
              <button type="button" class="suite-btn suite-btn-ok" [disabled]="store.actionEnCours()" (click)="capitaliser(det.ticket.id)">
                {{ 'libelle.ticketing.detail.capitaliser' | texte }}
              </button>
            }
          }
        </ng-container>
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="creationOuverte()"
        [title]="'libelle.ticketing.file.creer' | texte"
        [error]="store.erreur()"
        (closed)="creationOuverte.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="new-tck-title" [label]="'libelle.ticketing.champ.titre' | texte" [value]="newTitre()" (valueChange)="onNouveauTitre($event)" />
          @if (store.kbSuggestions().length) {
            <section class="suite-card">
              <span class="suite-field-label">{{ 'libelle.ticketing.champ.suggestions-kb' | texte }}</span>
              @for (sug of store.kbSuggestions(); track sug.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ sug.code }}</span>
                    <strong>{{ sug.title }}</strong>
                    <div class="suite-muted">{{ sug.summary }}</div>
                  </div>
                  <a class="suite-btn" [routerLink]="'connaissance-articles' | suiteLink" [queryParams]="{ article: sug.id }">
                    {{ 'libelle.ticketing.detail.ouvrir-article' | texte }}
                  </a>
                </div>
              }
            </section>
          }
          <div class="suite-grid-2">
            <rjs-suite-field name="new-tck-type" [label]="'libelle.patrimoine.objectifs.type' | texte" [options]="typesTicket" [(value)]="newType" />
            <rjs-suite-field name="new-tck-sev" [label]="'libelle.ticketing.col.severite' | texte" [options]="severitesTicket" [(value)]="newSev" />
          </div>
          <div class="suite-grid-2">
            <rjs-suite-field name="new-tck-comp" [label]="'libelle.ticketing.col.composant' | texte" [(value)]="newComp" />
            <rjs-suite-field name="new-tck-assignee" [label]="'libelle.ticketing.detail.assigne' | texte" [(value)]="newAssignee" />
          </div>
          <div class="suite-grid-2">
            <rjs-suite-field name="new-tck-due" kind="date" [label]="'libelle.ticketing.detail.tache-echeance' | texte" [(value)]="newDueDate" />
            <rjs-suite-field name="new-tck-tags" [label]="'libelle.ticketing.detail.etiquettes' | texte" [(value)]="newTags" />
          </div>
          <rjs-suite-field name="new-tck-desc" kind="longtext" [label]="'libelle.astra.calculs-saisis.description' | texte" [(value)]="newDesc" />
        </div>
        <rjs-suite-submit drawerActions [disabled]="!newTitre().trim()" (save)="creerTicket()" (cancelled)="creationOuverte.set(false)" />
      </rjs-suite-drawer>
    </div>
  `,
})
export class TicketingFilePage implements OnInit {
  protected readonly store = inject(TicketingStore);
  protected readonly etats = TICKETING_ETATS;
  protected readonly passages = PASSAGES;
  protected readonly statutsTicket = suiteStateOptions(TICKETING_ETATS.ticket);
  protected readonly severitesTicket = suiteStateOptions(TICKETING_ETATS.gravite);
  protected readonly typesTicket = suiteStateOptions(TICKETING_ETATS.typeTicket);

  protected readonly recherche = signal('');
  protected readonly filtreStatut = signal<TicketingStatus | ''>('');
  protected readonly filtreSeverite = signal<TicketingRow['severity'] | ''>('');
  protected readonly filtreType = signal<TicketingType | ''>('');
  protected readonly detail = signal<TicketingDetailData | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly draftRootCause = signal('');
  protected readonly draftResolution = signal('');
  protected readonly draftAssignee = signal('');
  protected readonly draftSeverity = signal<TicketingRow['severity']>('P2');
  protected readonly draftWatchers = signal('');
  protected readonly draftTags = signal('');
  protected readonly draftRunbook = signal('');
  protected readonly draftIncidentId = signal('');
  protected readonly draftIncidentCode = signal('');
  protected readonly draftTaskStart = signal('');
  protected readonly draftTaskDue = signal('');
  protected readonly commentaire = signal('');

  protected readonly newTitre = signal('');
  protected readonly newType = signal<TicketingType>('incident');
  protected readonly newComp = signal('plateforme');
  protected readonly newSev = signal<TicketingRow['severity']>('P2');
  protected readonly newAssignee = signal('');
  protected readonly newDueDate = signal('');
  protected readonly newTags = signal('');
  protected readonly newDesc = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const sla = this.store.sla()?.global;
    const ouverts = this.store.ouverts().length;
    const p1 = this.store.p1Ouverts().length;
    const total = this.store.tickets().length;
    const items: SuiteKpi[] = [
      {
        id: 'ouv',
        label: texteDuSite('libelle.ticketing.kpi.ouverts'),
        value: ouverts,
        hint: texteDuSite('libelle.ticketing.kpi.ouverts-hint', { critiques: p1, total }),
        tone: p1 > 0 ? 'danger' : 'warn',
      },
    ];
    if (sla) {
      items.push(
        {
          id: 'sla',
          label: texteDuSite('libelle.ticketing.kpi.sla'),
          value: sla.total > 0 ? percentText(sla.conformiteSlaPct) : '—',
          hint: texteDuSite('libelle.ticketing.kpi.sla-hors', { n: sla.horsSlaOuverts }),
          tone: sla.horsSlaOuverts > 0 ? 'danger' : 'ok',
          tool: 'ticketing-sla',
        },
        {
          id: 'mtta',
          label: texteDuSite('libelle.ticketing.kpi.mtta'),
          value: sla.total > 0 ? texteDuSite('libelle.ticketing.unite.minutes', { valeur: sla.mttaMinutes }) : '—',
          tone: 'info',
        },
        {
          id: 'mttr',
          label: texteDuSite('libelle.ticketing.kpi.mttr'),
          value: sla.resolus > 0 ? texteDuSite('libelle.ticketing.unite.minutes', { valeur: sla.mttrMinutes }) : '—',
          tone: 'neutral',
        },
        {
          id: 'ops',
          label: texteDuSite('libelle.ticketing.kpi.ops'),
          value: sla.evenementsOpsTotal,
          hint: texteDuSite('libelle.ticketing.kpi.ops-hint', {
            ia: sla.evenementsIa,
            outil: sla.evenementsOutil,
            humain: sla.evenementsHumain,
          }),
          tone: 'accent',
          tool: 'ticketing-ecoute',
        },
      );
    }
    return items;
  });

  protected readonly ticketsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const st = this.filtreStatut();
    const sev = this.filtreSeverite();
    const tp = this.filtreType();
    return this.store.tickets().filter(
      (t) => (!st || t.status === st)
        && (!sev || t.severity === sev)
        && (!tp || t.ticketType === tp)
        && (!q || `${t.code} ${t.title} ${t.component} ${t.assignee ?? ''} ${t.tags.join(' ')}`.toLowerCase().includes(q)),
    );
  });

  protected readonly reperes = computed<SuiteFact[]>(() => {
    const det = this.detail();
    const ticket = det?.ticket;
    if (!ticket) return [];
    return [
      { label: texteDuSite('libelle.ticketing.col.composant'), value: ticket.component },
      { label: texteDuSite('libelle.ticketing.detail.ouvert-le'), value: suiteMoment(ticket.openedAt) },
      { label: texteDuSite('libelle.ticketing.detail.premiere-reponse'), value: suiteMoment(ticket.firstResponseAt) },
      { label: texteDuSite('libelle.ticketing.detail.resolu-le'), value: suiteMoment(ticket.resolvedAt) },
      { label: texteDuSite('libelle.ticketing.detail.runbook'), value: ticket.runbookCode || null },
      { label: texteDuSite('libelle.ticketing.detail.incident-lie'), value: ticket.externalIncidentCode || ticket.externalIncidentId || null },
    ];
  });

  protected readonly timeline = computed<SuiteTimelineItem[]>(() =>
    (this.detail()?.events ?? []).map((e) => ({
      id: e.id,
      at: e.at,
      title: this.motDeLEvenement(e),
      author: e.author || undefined,
      badge: suiteState(TICKETING_ETATS.evenement, e.eventType).label,
      tone: suiteState(TICKETING_ETATS.evenement, e.eventType).tone,
    })),
  );

  private motDeLEvenement({ message, fromStatus, toStatus }: TicketingEventRow): string {
    if (!fromStatus || !toStatus || !message.includes(`${fromStatus} → ${toStatus}`)) return message;
    return texteDuSite('libelle.ticketing.detail.passage', {
      de: suiteState(TICKETING_ETATS.ticket, fromStatus).label,
      vers: suiteState(TICKETING_ETATS.ticket, toStatus).label,
    });
  }

  ngOnInit(): void {
    void this.store.chargerTickets();
    void this.store.chargerSlaEtUnifies();
  }

  protected onNouveauTitre(valeur: string): void {
    this.newTitre.set(valeur);
    void this.store.suggererKb(valeur);
  }

  protected async ouvrirDetail(id: string, garderSaisie = false): Promise<void> {
    const det = await this.store.lireDetailTicket(id);
    if (!det) return;
    const meme = this.detail()?.ticket.id === det.ticket.id;
    this.detail.set(det);
    if (garderSaisie && meme) return;
    this.draftRootCause.set(det.ticket.rootCause ?? '');
    this.draftResolution.set(det.ticket.resolution ?? '');
    this.draftAssignee.set(det.ticket.assignee ?? '');
    this.draftSeverity.set(det.ticket.severity);
    this.draftWatchers.set((det.ticket.watchers ?? []).join(', '));
    this.draftTags.set((det.ticket.tags ?? []).join(', '));
    this.draftRunbook.set(det.ticket.runbookCode ?? '');
    this.draftIncidentId.set(det.ticket.externalIncidentId ?? '');
    this.draftIncidentCode.set(det.ticket.externalIncidentCode ?? '');
    this.draftTaskStart.set(det.task?.startDate ?? '');
    this.draftTaskDue.set(det.task?.dueDate ?? '');
  }

  protected async enregistrerQualification(ticket: TicketingRow): Promise<void> {
    const ok = await this.store.modifierTicket(ticket.id, ticket.revision, {
      assignee: this.draftAssignee().trim() || null,
      severity: this.draftSeverity(),
      watchers: decouperListe(this.draftWatchers()),
      tags: decouperListe(this.draftTags()),
      runbookCode: this.draftRunbook().trim(),
    });
    if (ok) await this.ouvrirDetail(ticket.id);
  }

  protected async planifierTache(ticket: TicketingRow): Promise<void> {
    const ok = await this.store.planifierTache(ticket.id, ticket.revision, {
      startDate: this.draftTaskStart().trim() || null,
      dueDate: this.draftTaskDue().trim() || null,
    });
    if (ok) await this.ouvrirDetail(ticket.id);
  }

  protected async lierIncident(ticket: TicketingRow): Promise<void> {
    const ok = await this.store.lierIncident(ticket.id, ticket.revision, {
      incidentId: this.draftIncidentId().trim(),
      incidentCode: this.draftIncidentCode().trim() || undefined,
      runbookCode: this.draftRunbook().trim() || undefined,
    });
    if (ok) await this.ouvrirDetail(ticket.id);
  }

  protected async transitionner(ticket: TicketingRow, next: TicketingStatus): Promise<void> {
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
    this.newType.set('incident');
    this.newComp.set('plateforme');
    this.newSev.set('P2');
    this.newAssignee.set('');
    this.newDueDate.set('');
    this.newTags.set('');
    this.newDesc.set('');
    this.creationOuverte.set(true);
  }

  protected async creerTicket(): Promise<void> {
    const created = await this.store.creerTicket({
      ticketType: this.newType(),
      severity: this.newSev(),
      component: this.newComp().trim() || 'plateforme',
      title: this.newTitre().trim(),
      description: this.newDesc().trim(),
      assignee: this.newAssignee().trim() || null,
      tags: decouperListe(this.newTags()),
      dueDate: this.newDueDate().trim() || null,
    });
    if (created) {
      this.creationOuverte.set(false);
      await this.ouvrirDetail(created.id);
    }
  }
}
