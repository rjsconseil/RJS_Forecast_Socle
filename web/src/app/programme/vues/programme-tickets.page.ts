import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteKpiStripComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  type SuiteKpi,
  type SuiteTimelineItem,
  type SuiteTone,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { TicketDetailData, TicketRow } from '../tampon/programme.types';

/** Vue 2.2 : Gestion complète des Tickets & Incidents (workflow SQL M_transitions + Capitalisation bidirectionnelle KB). */
@Component({
  selector: 'programme-tickets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteKpiStripComponent, SuiteToolbarComponent, SuiteBadgeComponent, SuiteDrawerComponent, SuiteTimelineComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <section class="prg-phase" data-cockpit-phase="state">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.etat' | texte }}</p>
      <rjs-suite-kpi-strip [items]="kpis()" />
    </section>

    <section class="prg-phase" data-cockpit-phase="act">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.agir' | texte }}</p>

      <rjs-suite-toolbar
        [search]="recherche()"
        [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte"
        (searchChange)="recherche.set($event)"
      >
        <select toolbarFilters class="prg-select" [value]="filtreStatut()" (change)="filtreStatut.set(inputValue($event))">
          <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
          @for (opt of statutsTicket; track opt) {
            <option [value]="opt" [selected]="opt === filtreStatut()">{{ opt }}</option>
          }
        </select>
        <select toolbarFilters class="prg-select" [value]="filtreSeverite()" (change)="filtreSeverite.set(inputValue($event))">
          <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
          @for (opt of severitesTicket; track opt) {
            <option [value]="opt" [selected]="opt === filtreSeverite()">{{ opt }}</option>
          }
        </select>
        <button toolbarActions type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreation()">
          {{ 'libelle.programme.tickets.creer' | texte }}
        </button>
      </rjs-suite-toolbar>

      <section class="prg-panel prg-panel-accent">
        <div class="prg-table-wrap">
          <table class="prg-table">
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
                <tr class="prg-row-click" (click)="ouvrirDetail(t.id)">
                  <td><span class="prg-code">{{ t.code }}</span></td>
                  <td><strong>{{ t.title }}</strong></td>
                  <td>{{ t.component }}</td>
                  <td><rjs-suite-badge [label]="t.severity" [tone]="toneSeverite(t.severity)" /></td>
                  <td><rjs-suite-badge [label]="t.status" [tone]="toneStatut(t.status)" /></td>
                  <td>
                    @if (t.kbArticleId) {
                      <rjs-suite-badge [label]="'libelle.programme.tickets.badge-kb' | texte" tone="ok" />
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="prg-muted">{{ 'libelle.programme.cockpit.aucun-ticket' | texte }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </section>

    <!-- Tiroir 2.2.1 : Détail ticket, workflow transitions SQL, fil chronologique et capitalisation KB -->
    <rjs-suite-drawer
      [open]="detail() !== null"
      [title]="detail()?.ticket?.title ?? ''"
      [subtitle]="detail()?.ticket?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="detail.set(null)"
    >
      @if (detail(); as det) {
        <div class="prg-actions">
          <rjs-suite-badge [label]="det.ticket.severity" [tone]="toneSeverite(det.ticket.severity)" />
          <rjs-suite-badge [label]="det.ticket.status" [tone]="toneStatut(det.ticket.status)" />
          <rjs-suite-badge [label]="det.ticket.component" tone="neutral" />
        </div>

        @if (det.ticket.description) {
          <p class="prg-pre">{{ det.ticket.description }}</p>
        }

        <div class="prg-form">
          <div class="prg-field">
            <label class="prg-field-label" for="tck-root">{{ 'libelle.programme.tickets.cause-racine' | texte }}</label>
            <textarea id="tck-root" class="prg-textarea" [value]="draftRootCause()" (input)="draftRootCause.set(inputValue($event))"></textarea>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="tck-res">{{ 'libelle.programme.tickets.resolution' | texte }}</label>
            <textarea id="tck-res" class="prg-textarea" [value]="draftResolution()" (input)="draftResolution.set(inputValue($event))"></textarea>
          </div>
          <div class="prg-actions">
            @for (next of transitionsPossibles(det.ticket.status); track next) {
              <button type="button" class="prg-btn prg-btn-primary" (click)="transitionner(det.ticket, next)">
                {{ 'libelle.programme.tickets.passer-a' | texte: { etat: next } }}
              </button>
            }
          </div>
        </div>

        <section class="prg-check-row">
          @if (det.kbArticle; as kb) {
            <div>
              <strong>{{ 'libelle.programme.tickets.deja-capitalise' | texte }}</strong>
              <div class="prg-muted">{{ kb.code }} · {{ kb.title }}</div>
            </div>
            <button type="button" class="prg-btn prg-btn-ok" (click)="ouvrirKb()">
              {{ 'libelle.programme.nav.kb' | texte }}
            </button>
          } @else if (det.ticket.status === 'resolu' || det.ticket.status === 'clos') {
            <button type="button" class="prg-btn prg-btn-ok" [disabled]="store.actionEnCours()" (click)="capitaliser(det.ticket.id)">
              {{ 'libelle.programme.tickets.capitaliser' | texte }}
            </button>
          }
        </section>

        <section class="prg-form">
          <h3 class="prg-panel-title">{{ 'libelle.programme.tickets.chronologie' | texte }}</h3>
          <rjs-suite-timeline [items]="timeline()" [emptyText]="'libelle.programme.cadre.aucune-donnee' | texte" />
          <div class="prg-field">
            <label class="prg-field-label" for="tck-comment">{{ 'libelle.programme.champ.commentaire' | texte }}</label>
            <input id="tck-comment" class="prg-input" [value]="commentaire()" (input)="commentaire.set(inputValue($event))" />
          </div>
          <button type="button" class="prg-btn" [disabled]="!commentaire().trim()" (click)="ajouterCommentaire(det.ticket.id)">
            {{ 'libelle.programme.tickets.commenter' | texte }}
          </button>
        </section>
      }
    </rjs-suite-drawer>

    <!-- Tiroir création ticket -->
    <rjs-suite-drawer
      [open]="creationOuverte()"
      [title]="'libelle.programme.tickets.creer' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="creationOuverte.set(false)"
    >
      <div class="prg-form">
        <div class="prg-field">
          <label class="prg-field-label" for="new-tck-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
          <input id="new-tck-title" class="prg-input" [value]="newTitre()" (input)="onNouveauTitre(inputValue($event))" />
        </div>
        @if (store.kbSuggestions().length) {
          <section class="prg-card">
            <span class="prg-field-label">{{ 'libelle.programme.ops.suggestions-kb' | texte }}</span>
            @for (sug of store.kbSuggestions(); track sug.id) {
              <div class="prg-check-row">
                <div>
                  <span class="prg-code">{{ sug.code }}</span>
                  <strong>{{ sug.title }}</strong>
                  <div class="prg-muted">{{ sug.summary }}</div>
                </div>
                <button type="button" class="prg-btn" (click)="ouvrirKb()">
                  {{ 'libelle.programme.nav.kb' | texte }}
                </button>
              </div>
            }
          </section>
        }
        <div class="prg-field">
          <label class="prg-field-label" for="new-tck-comp">{{ 'libelle.programme.champ.composant' | texte }}</label>
          <input id="new-tck-comp" class="prg-input" [value]="newComp()" (input)="newComp.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="new-tck-sev">{{ 'libelle.programme.col.severite' | texte }}</label>
          <select id="new-tck-sev" class="prg-select" [value]="newSev()" (change)="newSev.set(inputValue($event))">
            @for (opt of severitesTicket; track opt) {
              <option [value]="opt" [selected]="opt === newSev()">{{ opt }}</option>
            }
          </select>
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="new-tck-desc">{{ 'libelle.programme.champ.description' | texte }}</label>
          <textarea id="new-tck-desc" class="prg-textarea" [value]="newDesc()" (input)="newDesc.set(inputValue($event))"></textarea>
        </div>
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!newTitre().trim()" (click)="creerTicket()">
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="creationOuverte.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammeTicketsPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  private readonly router = inject(Router);
  protected readonly inputValue = inputValue;
  protected readonly statutsTicket = ['nouveau', 'qualifie', 'en_cours', 'resolu', 'clos'] as const;
  protected readonly severitesTicket = ['P1', 'P2', 'P3', 'P4'] as const;

  protected readonly recherche = signal('');
  protected readonly filtreStatut = signal('');
  protected readonly filtreSeverite = signal('');
  protected readonly detail = signal<TicketDetailData | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly draftRootCause = signal('');
  protected readonly draftResolution = signal('');
  protected readonly commentaire = signal('');

  protected readonly newTitre = signal('');
  protected readonly newComp = signal('plateforme');
  protected readonly newSev = signal('P2');
  protected readonly newDesc = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const exp = this.store.cockpit()?.statsExploitation;
    const sla = this.store.ticketsSla()?.global;
    if (!exp && !sla) return [];
    const items: SuiteKpi[] = [];
    if (exp) {
      items.push(
        { id: 'ouv', label: texteDuSite('libelle.programme.kpi.tickets-ouverts'), value: exp.ticketsOuverts, tone: exp.ticketsP1Ouverts > 0 ? 'danger' : 'warn' },
        { id: 'cap', label: texteDuSite('libelle.programme.kpi.capitalisation'), value: `${exp.tauxCapitalisationKbPct} %`, tone: 'info' },
        { id: 'mttr', label: texteDuSite('libelle.programme.tickets.mttr'), value: texteDuSite('libelle.programme.unite.minutes', { valeur: exp.mttrMinutes }), tone: 'neutral' },
      );
    }
    if (sla) {
      items.push(
        {
          id: 'sla',
          label: texteDuSite('libelle.programme.tickets.sla-conformite'),
          value: `${sla.conformiteSlaPct} %`,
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

  protected readonly timeline = computed<SuiteTimelineItem[]>(() =>
    (this.detail()?.events ?? []).map((e) => ({
      id: e.id,
      at: e.at,
      title: e.message,
      author: e.author || undefined,
      badge: e.eventType,
      tone: e.eventType === 'capitalisation_kb' ? 'ok' : e.eventType === 'statut' ? 'info' : 'neutral',
    })),
  );

  ngOnInit(): void {
    void this.store.chargerTickets();
    void this.store.chargerTicketsSla();
  }

  protected onNouveauTitre(valeur: string): void {
    this.newTitre.set(valeur);
    void this.store.suggererKb(valeur);
  }

  protected toneSeverite(sev: string): SuiteTone {
    if (sev === 'P1') return 'danger';
    if (sev === 'P2') return 'warn';
    return 'info';
  }

  protected toneStatut(st: string): SuiteTone {
    if (st === 'resolu' || st === 'clos') return 'ok';
    if (st === 'en_cours') return 'info';
    return 'warn';
  }

  protected transitionsPossibles(status: TicketRow['status']): TicketRow['status'][] {
    const map: Record<TicketRow['status'], TicketRow['status'][]> = {
      nouveau: ['qualifie', 'en_cours'],
      qualifie: ['en_cours'],
      en_cours: ['resolu'],
      resolu: ['clos', 'en_cours'],
      clos: [],
    };
    return map[status] ?? [];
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

  protected ouvrirKb(): void {
    this.detail.set(null);
    void this.router.navigateByUrl('/programme/connaissance');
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
      severity: this.newSev() as TicketRow['severity'],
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
