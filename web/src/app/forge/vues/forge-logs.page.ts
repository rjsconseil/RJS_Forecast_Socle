import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import { Rjs2iamDirective, SuiteBadgeComponent } from '../../suite-cadre';
import { ForgeStore } from '../tampon/forge.store';

@Component({
  selector: 'forge-logs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, Rjs2iamDirective],
  styleUrls: ['../forge-ui.scss'],
  template: `
    <section class="forge-card">
      <div class="forge-grid">
        <div class="forge-field">
          <label for="f-back">{{ 'libelle.forge.2iam.filtre-back' | texte }}</label>
          <input id="f-back" type="text" [value]="backendActionId()" (input)="backendActionId.set(val($event))" />
        </div>
        <div class="forge-field">
          <label for="f-ui">{{ 'libelle.forge.2iam.filtre-ui' | texte }}</label>
          <input id="f-ui" type="text" [value]="triggerUiId()" (input)="triggerUiId.set(val($event))" />
        </div>
        <div class="forge-field">
          <label for="f-run">{{ 'libelle.forge.2iam.filtre-run' | texte }}</label>
          <input id="f-run" type="text" [value]="runId()" (input)="runId.set(val($event))" />
        </div>
      </div>

      <div class="forge-actions" style="margin-top: 0.75rem;">
        <button
          type="button"
          class="forge-btn forge-btn--primary"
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
    </section>

    <section class="forge-card">
      @if (store.logs().length === 0) {
        <p class="forge-muted">{{ 'libelle.forge.2iam.logs.vide' | texte }}</p>
      } @else {
        <table class="forge-table">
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
            @for (item of store.logs(); track item.id) {
              <tr>
                <td class="forge-mono">
                  <div>{{ item.startedAt }}</div>
                  <div class="forge-muted">→ {{ item.finishedAt }}</div>
                </td>
                <td class="forge-mono"><code>{{ item.durationMs }} ms</code></td>
                <td>
                  <code class="forge-mono">{{ item.triggerUiId ?? '—' }}</code>
                  <div class="forge-muted">{{ item.runId }}</div>
                </td>
                <td><code class="forge-mono">{{ item.backendActionId }}</code></td>
                <td>
                  <rjs-suite-badge
                    [tone]="item.status === 'ok' ? 'ok' : item.status === 'warning' ? 'warn' : 'danger'"
                    [label]="item.status"
                  />
                  <div class="forge-muted">{{ item.summary }}</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
})
export class ForgeLogsPage implements OnInit {
  protected readonly store = inject(ForgeStore);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly backendActionId = signal('');
  protected readonly triggerUiId = signal('');
  protected readonly runId = signal('');
  protected readonly val = inputValue;

  ngOnInit(): void {
    // La page reste ouverte quand un autre lien change le filtre dans l'adresse.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((qp) => {
      this.backendActionId.set(qp.get('backendActionId') ?? '');
      this.triggerUiId.set(qp.get('triggerUiId') ?? '');
      this.runId.set(qp.get('runId') ?? '');
      void this.rechercher();
    });
  }

  async rechercher(): Promise<void> {
    await this.store.chargerLogs({
      backendActionId: this.backendActionId().trim() || undefined,
      triggerUiId: this.triggerUiId().trim() || undefined,
      runId: this.runId().trim() || undefined,
    });
  }
}
