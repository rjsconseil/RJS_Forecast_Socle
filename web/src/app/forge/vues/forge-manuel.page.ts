import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { Rjs2iamDirective, SuiteBadgeComponent } from '../../suite-cadre';
import { ForgeStore } from '../tampon/forge.store';

@Component({
  selector: 'forge-manuel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, Rjs2iamDirective],
  styleUrls: ['../forge-ui.scss'],
  template: `
    @if (store.manuel(); as doc) {
      <section class="forge-card">
        <div class="forge-head-row">
          <div>
            <h3>{{ 'libelle.forge.2iam.parcours' | texte }}</h3>
            <code class="forge-mono">{{ doc.cheminRelatif }} ({{ doc.source }})</code>
          </div>
          <div class="forge-actions">
            <button
              type="button"
              class="forge-btn forge-btn--primary"
              attribut="ACT_SYNCHRO_IDS_JSON"
              rjs2iam="20"
              rjs2iamKind="back_action"
              rjs2iamTarget="3"
              rjs2iamBackend="63"
              [rjs2iamResult]="store.statutDe('20')"
              (click)="store.synchroniserIdsJson()"
            >
              {{ 'libelle.forge.btn.synchro-ids' | texte }}
            </button>
            <button
              type="button"
              class="forge-btn"
              attribut="ACT_MAJ_CODE_IDS"
              rjs2iam="24"
              rjs2iamKind="back_action"
              rjs2iamTarget="3"
              rjs2iamBackend="74"
              [rjs2iamResult]="store.statutDe('24')"
              (click)="majCodeIds()"
            >
              {{ (aConfirmer() ? 'libelle.forge.btn.maj-code-ids-confirmer' : 'libelle.forge.btn.maj-code-ids') | texte }}
            </button>
            <button
              type="button"
              class="forge-btn"
              attribut="ACT_VERIFIER_COHERENCE_IDS"
              rjs2iam="25"
              rjs2iamKind="back_action"
              rjs2iamTarget="3"
              rjs2iamBackend="75"
              [rjs2iamResult]="store.statutDe('25')"
              (click)="store.verifierCoherenceIds()"
            >
              {{ 'libelle.forge.btn.verifier-coherence-ids' | texte }}
            </button>
            <rjs-suite-badge [tone]="doc.validation.ok ? 'ok' : 'danger'" [label]="doc.manuel.version" />
          </div>
        </div>

        @for (p of doc.manuel.parcours; track p.id) {
          <div class="forge-ligne-box">
            <strong>{{ p.titre }}</strong>
            <p class="forge-muted">{{ p.objectif }}</p>
            <ol>
              @for (etape of p.etapes; track etape.ordre) {
                <li>
                  <code class="forge-mono">{{ etape.uiId }}</code> — {{ etape.explication }}
                </li>
              }
            </ol>
          </div>
        }
      </section>

      <section class="forge-card">
        <h3>{{ 'libelle.forge.2iam.elements' | texte }}</h3>
        <table class="forge-table">
          <thead>
            <tr>
              <th>{{ 'libelle.forge.2iam.col.uiid' | texte }}</th>
              <th>{{ 'libelle.forge.2iam.col.classe' | texte }}</th>
              <th>{{ 'libelle.forge.2iam.col.cible' | texte }}</th>
              <th>{{ 'libelle.forge.2iam.col.back' | texte }}</th>
              <th>{{ 'libelle.forge.2iam.col.desc' | texte }}</th>
            </tr>
          </thead>
          <tbody>
            @for (el of doc.manuel.elements; track el.uiId) {
              <tr>
                <td><code class="forge-mono">{{ el.uiId }}</code></td>
                <td>
                  <rjs-suite-badge
                    [tone]="el.kind === 'back_action' ? 'warn' : el.kind === 'ui_navigation' ? 'info' : 'neutral'"
                    [label]="el.kind"
                  />
                </td>
                <td><code class="forge-mono">{{ el.targetUiId }}</code></td>
                <td>
                  @if (el.backendActionId) {
                    <code class="forge-mono">{{ el.backendActionId }}</code>
                  } @else {
                    <span class="forge-muted">—</span>
                  }
                </td>
                <td class="forge-muted">{{ el.description }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    }
  `,
})
export class ForgeManuelPage {
  protected readonly store = inject(ForgeStore);
  /** La mise à jour réécrit des fichiers du code : le premier clic demande confirmation. */
  protected readonly aConfirmer = signal(false);

  protected majCodeIds(): void {
    if (!this.aConfirmer()) {
      this.aConfirmer.set(true);
      return;
    }
    this.aConfirmer.set(false);
    void this.store.appliquerMajCodeIds();
  }
}
