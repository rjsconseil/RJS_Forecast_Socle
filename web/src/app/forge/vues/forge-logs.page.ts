import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  suiteMoment,
  type SuiteKpi,
} from '../../suite-cadre';
import { FORGE_ETATS } from '../forge.etats';
import { ForgeStore } from '../tampon/forge.store';

/**
 * Outil « Journal Back-Office 2IAM » : ce que le serveur a fait à la suite de chaque geste, à quel moment et en combien de
 * temps. Un lien peut arriver avec son filtre dans l'adresse (`?runId=…`, `?backendActionId=…`, `?triggerUiId=…`).
 */
@Component({
  selector: 'forge-logs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, Rjs2iamDirective, SuiteFieldComponent, SuiteKpiStripComponent, SuiteMomentPipe, SuitePanelComponent, SuitePhaseComponent, SuiteStateComponent],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <rjs-suite-panel [title]="'libelle.forge.2iam.journal' | texte" accent>
          <div class="suite-inline-form">
            <rjs-suite-field name="f-back" kind="search" [label]="'libelle.forge.2iam.filtre-back' | texte" [(value)]="backendActionId" />
            <rjs-suite-field name="f-ui" kind="search" [label]="'libelle.forge.2iam.filtre-ui' | texte" [(value)]="triggerUiId" />
            <rjs-suite-field name="f-run" kind="search" [label]="'libelle.forge.2iam.filtre-run' | texte" [(value)]="runId" />
            <button
              type="button"
              class="suite-btn suite-btn-primary"
              attribut="ACT_RECHERCHER_LOGS"
              rjs2iam="19"
              rjs2iamKind="back_action"
              rjs2iamTarget="4"
              rjs2iamBackend="60"
              (click)="rechercher()"
            >
              {{ 'libelle.forge.btn.rechercher-logs' | texte }}
            </button>
          </div>

          @if (store.logs().length === 0) {
            <p class="suite-muted">{{ 'libelle.forge.2iam.logs.vide' | texte }}</p>
          } @else {
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.forge.2iam.col.horodatage' | texte }}</th>
                    <th>{{ 'libelle.astra.etat-du-site.duree' | texte }}</th>
                    <th>{{ 'libelle.forge.2iam.col.uiid' | texte }}</th>
                    <th>{{ 'libelle.forge.2iam.col.back' | texte }}</th>
                    <th>{{ 'libelle.forge.2iam.col.statut' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (trace of store.logs(); track trace.id) {
                    <tr>
                      <td>
                        <div>{{ trace.startedAt | suiteMoment }}</div>
                        <div class="suite-muted">→ {{ trace.finishedAt | suiteMoment }}</div>
                      </td>
                      <td>{{ 'libelle.forge.2iam.duree' | texte: { ms: trace.durationMs } }}</td>
                      <td>
                        <code class="suite-code">{{ trace.triggerUiId ?? '—' }}</code>
                        <div class="suite-muted">{{ trace.runId }}</div>
                      </td>
                      <td><code class="suite-code">{{ trace.backendActionId }}</code></td>
                      <td>
                        <rjs-suite-state [of]="etats.resultat" [value]="trace.status" />
                        <div class="suite-muted">{{ trace.summary }}</div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>
    </div>
  `,
})
export class ForgeLogsPage implements OnInit {
  protected readonly store = inject(ForgeStore);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly etats = FORGE_ETATS;

  protected readonly backendActionId = signal('');
  protected readonly triggerUiId = signal('');
  protected readonly runId = signal('');

  protected readonly kpis = computed<readonly SuiteKpi[]>(() => {
    const traces = this.store.logs();
    const reussies = traces.filter((trace) => trace.status === 'ok');
    const aVerifier = traces.filter((trace) => trace.status === 'warning' || trace.status === 'refused' || trace.status === 'error');
    return [
      { id: 'traces', label: texteDuSite('libelle.forge.2iam.kpi.traces'), value: traces.length, tone: 'info' },
      { id: 'reussies', label: texteDuSite('libelle.forge.2iam.kpi.reussies'), value: reussies.length, tone: 'ok' },
      { id: 'a-verifier', label: texteDuSite('libelle.forge.2iam.kpi.a-verifier'), value: aVerifier.length, tone: aVerifier.length > 0 ? 'warn' : 'neutral' },
      { id: 'derniere', label: texteDuSite('libelle.forge.2iam.kpi.derniere'), value: suiteMoment(traces[0]?.startedAt), tone: 'neutral' },
    ];
  });

  ngOnInit(): void {
    // La page reste ouverte quand un autre lien change le filtre dans l'adresse.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((adresse) => {
      this.backendActionId.set(adresse.get('backendActionId') ?? '');
      this.triggerUiId.set(adresse.get('triggerUiId') ?? '');
      this.runId.set(adresse.get('runId') ?? '');
      void this.rechercher();
    });
  }

  protected async rechercher(): Promise<void> {
    await this.store.chargerLogs({
      backendActionId: this.backendActionId().trim() || undefined,
      triggerUiId: this.triggerUiId().trim() || undefined,
      runId: this.runId().trim() || undefined,
    });
  }
}
