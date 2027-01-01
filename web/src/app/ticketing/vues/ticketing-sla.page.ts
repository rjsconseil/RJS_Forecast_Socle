import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  type SuiteKpi,
} from '../../suite-cadre';
import { TICKETING_ETATS } from '../ticketing.etats';
import { TicketingStore } from '../tampon/ticketing.store';
import type { TicketingUnifiedRow } from '../tampon/ticketing.types';

/**
 * Outil « SLA & Incidents unifiés » de Ticketing Forecast :
 * expose les agrégats PostgreSQL (`FUNC_EP_TCK_sla` et `FUNC_EP_TCK_incidents_unifies`) et la synchronisation 1-clic.
 */
@Component({
  selector: 'ticketing-sla-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteBadgeComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button phaseActions type="button" class="suite-btn suite-btn-primary" [disabled]="store.actionEnCours()" (click)="synchroniser()">
          {{ 'libelle.ticketing.btn.synchroniser' | texte }}
        </button>

        <rjs-suite-panel [title]="'libelle.ticketing.sla.titre-ventilation' | texte" accent>
          <div class="suite-table-wrap">
            <table class="suite-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.ticketing.col.severite' | texte }}</th>
                  <th>{{ 'libelle.object-management.object-management.cible' | texte }}</th>
                  <th>{{ 'libelle.projets.reglements.total' | texte }}</th>
                  <th>{{ 'libelle.ticketing.sla.col.ouverts' | texte }}</th>
                  <th>{{ 'libelle.ticketing.sla.col.resolus' | texte }}</th>
                  <th>{{ 'libelle.ticketing.sla.col.hors-sla' | texte }}</th>
                  <th>{{ 'libelle.astra.controle-ecrans.conformite' | texte }}</th>
                  <th>{{ 'libelle.ticketing.kpi.mtta' | texte }}</th>
                  <th>{{ 'libelle.ticketing.kpi.mttr' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of severites(); track row.id) {
                  <tr>
                    <td><rjs-suite-state [of]="etats.gravite" [value]="row.severity" /></td>
                    <td>{{ 'libelle.ticketing.unite.heures' | texte: { valeur: row.slaCibleHeures } }}</td>
                    <td>{{ row.total }}</td>
                    <td>{{ row.ouverts }}</td>
                    <td>{{ row.resolus }}</td>
                    <td>
                      @if (row.horsSlaOuverts > 0) {
                        <rjs-suite-badge [label]="'' + row.horsSlaOuverts" tone="danger" />
                      } @else {
                        <span>0</span>
                      }
                    </td>
                    <td>{{ row.total > 0 ? percent(row.conformiteSlaPct) : '—' }}</td>
                    <td>{{ row.total > 0 ? ('libelle.ticketing.unite.minutes' | texte: { valeur: row.mttaMinutes }) : '—' }}</td>
                    <td>{{ row.resolus > 0 ? ('libelle.ticketing.unite.minutes' | texte: { valeur: row.mttrMinutes }) : '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </rjs-suite-panel>

        <rjs-suite-toolbar [searchPlaceholder]="'libelle.ticketing.file.filtrer' | texte" [(search)]="recherche">
          <rjs-suite-filter toolbarFilters [label]="'libelle.astra.controle-ecrans.source' | texte" [options]="sources" [(value)]="filtreSource" />
        </rjs-suite-toolbar>

        <rjs-suite-panel [title]="'libelle.ticketing.sla.titre-unifies' | texte">
          <div class="suite-table-wrap">
            <table class="suite-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.astra.controle-ecrans.source' | texte }}</th>
                  <th>{{ 'libelle.admin.admin.code' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.titre' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.composant' | texte }}</th>
                  <th>{{ 'libelle.ticketing.col.severite' | texte }}</th>
                  <th>{{ 'libelle.ticketing.sla.col.synchro' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (item of unifiesFiltres(); track item.sourceTable + ':' + item.id) {
                  <tr>
                    <td><rjs-suite-state [of]="etats.sourceUnifiee" [value]="item.sourceTable" /></td>
                    <td><span class="suite-code">{{ item.code }}</span></td>
                    <td><strong>{{ item.title }}</strong></td>
                    <td>{{ item.component }}</td>
                    <td><rjs-suite-state [of]="etats.gravite" [value]="item.severity" /></td>
                    <td>
                      @if (item.isSynced) {
                        <rjs-suite-badge [label]="'libelle.ticketing.sla.badge-synchro' | texte" tone="ok" />
                      } @else {
                        <rjs-suite-badge [label]="'libelle.ticketing.sla.badge-non-synchro' | texte" tone="warn" />
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="suite-muted">{{ 'libelle.ticketing.sla.unifies-vide' | texte }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </rjs-suite-panel>
      </rjs-suite-phase>
    </div>
  `,
})
export class TicketingSlaPage implements OnInit {
  protected readonly store = inject(TicketingStore);
  protected readonly etats = TICKETING_ETATS;
  protected readonly sources = suiteStateOptions(TICKETING_ETATS.sourceUnifiee);
  protected readonly percent = percentText;

  protected readonly recherche = signal('');
  protected readonly filtreSource = signal<TicketingUnifiedRow['sourceTable'] | ''>('');

  protected readonly severites = computed(() => this.store.sla()?.severites ?? []);

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const sla = this.store.sla()?.global;
    const unifies = this.store.unifies();
    const items: SuiteKpi[] = [];
    if (sla) {
      items.push(
        {
          id: 'conformite',
          label: texteDuSite('libelle.ticketing.kpi.sla'),
          value: sla.total > 0 ? percentText(sla.conformiteSlaPct) : '—',
          hint: texteDuSite('libelle.ticketing.kpi.sla-hors', { n: sla.horsSlaOuverts }),
          tone: sla.horsSlaOuverts > 0 ? 'danger' : 'ok',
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
      );
    }
    if (unifies) {
      items.push({
        id: 'unifies',
        label: texteDuSite('libelle.ticketing.sla.kpi.unifies'),
        value: unifies.total,
        hint: texteDuSite('libelle.ticketing.sla.kpi.unifies-hint', {
          tickets: unifies.ticketsCount,
          incidents: unifies.incidentsCount,
        }),
        tone: unifies.unsyncedIncidentsCount > 0 ? 'warn' : 'ok',
      });
    }
    return items;
  });

  protected readonly unifiesFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const src = this.filtreSource();
    return (this.store.unifies()?.items ?? []).filter(
      (item) => (!src || item.sourceTable === src)
        && (!q || `${item.code} ${item.title} ${item.component} ${item.runbookCode}`.toLowerCase().includes(q)),
    );
  });

  ngOnInit(): void {
    void this.store.chargerSlaEtUnifies();
  }

  protected async synchroniser(): Promise<void> {
    await this.store.synchroniserIncidents();
  }
}
