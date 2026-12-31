import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { inputValue } from '../shared/dom-events';
import { SuiteDrawerComponent } from './suite-drawer.component';
import type { SuiteOpsEventDraft } from './suite-cadre.types';

/**
 * Bouton universel + tiroir Cadre 1 d'émission `RJSF-OPS-EVENT v1.0` — Présentation pure.
 * Partageable par toutes les applications N3 de la Jambe 2 (Familles 0 à 3) sans couplage CHUB direct.
 */
@Component({
  selector: 'rjs-suite-ops-report-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SuiteDrawerComponent],
  styles: [`
    .suite-ops-trigger {
      display: inline-flex;
      align-items: center;
      gap: var(--ecart-6);
      height: var(--control-compact-height);
      padding: 0 var(--ecart-12);
      border-radius: 8px;
      border: var(--trait-1) solid color-mix(in srgb, var(--status-warning) 40%, transparent);
      background: var(--status-warning-surface);
      color: var(--status-warning);
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      cursor: pointer;
    }
    .suite-ops-form {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-12);
    }
    .suite-ops-field {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-4);
    }
    .suite-ops-label {
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      color: var(--bpm-muted, var(--board-card-muted));
    }
    .suite-ops-input,
    .suite-ops-select,
    .suite-ops-textarea {
      width: 100%;
      border-radius: 8px;
      border: var(--trait-1) solid var(--control-line);
      background: var(--field-surface, var(--bpm-surface));
      color: var(--bpm-text, var(--ink));
      font-size: var(--fs-sm);
      font-family: var(--font-sans);
      padding: var(--ecart-8) var(--ecart-10);
    }
    .suite-ops-textarea {
      min-height: 92px;
      resize: vertical;
    }
    .suite-ops-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ecart-10);
    }
    .suite-ops-actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ecart-8);
    }
    .suite-ops-btn {
      height: var(--control-compact-height);
      padding: 0 var(--ecart-14);
      border-radius: 8px;
      border: var(--trait-1) solid var(--control-line);
      background: var(--bpm-surface, var(--raised-surface));
      color: var(--bpm-text, var(--ink));
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      cursor: pointer;
    }
    .suite-ops-btn-primary {
      background: var(--astra-iris, var(--identity-formation-site));
      color: var(--white);
      border-color: var(--astra-iris, var(--identity-formation-site));
    }
    .suite-ops-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `],
  template: `
    <button type="button" class="suite-ops-trigger" (click)="ouvrir()">
      {{ buttonLabel() }}
    </button>

    <rjs-suite-drawer
      [open]="drawerOpen()"
      [title]="drawerTitle()"
      [subtitle]="defaultComponent()"
      [closeLabel]="closeLabel()"
      (closed)="drawerOpen.set(false)"
    >
      <div class="suite-ops-form">
        <div class="suite-ops-grid">
          <div class="suite-ops-field">
            <label class="suite-ops-label" for="ops-ev-cat">{{ categoryLabel() }}</label>
            <select id="ops-ev-cat" class="suite-ops-select" [value]="categorie()" (change)="categorie.set(asCategorie(inputValue($event)))">
              @for (c of categories; track c) {
                <option [value]="c" [selected]="c === categorie()">{{ c }}</option>
              }
            </select>
          </div>
          <div class="suite-ops-field">
            <label class="suite-ops-label" for="ops-ev-sev">{{ severityLabel() }}</label>
            <select id="ops-ev-sev" class="suite-ops-select" [value]="severite()" (change)="severite.set(asSeverite(inputValue($event)))">
              @for (s of severites; track s) {
                <option [value]="s" [selected]="s === severite()">{{ s }}</option>
              }
            </select>
          </div>
        </div>

        <div class="suite-ops-field">
          <label class="suite-ops-label" for="ops-ev-title">{{ titleLabel() }}</label>
          <input id="ops-ev-title" class="suite-ops-input" [value]="titre()" (input)="titre.set(inputValue($event))" />
        </div>

        <div class="suite-ops-field">
          <label class="suite-ops-label" for="ops-ev-comp">{{ componentLabel() }}</label>
          <input id="ops-ev-comp" class="suite-ops-input" [value]="composant()" (input)="composant.set(inputValue($event))" />
        </div>

        <div class="suite-ops-field">
          <label class="suite-ops-label" for="ops-ev-desc">{{ descriptionLabel() }}</label>
          <textarea id="ops-ev-desc" class="suite-ops-textarea" [value]="description()" (input)="description.set(inputValue($event))"></textarea>
        </div>

        <div class="suite-ops-field">
          <label class="suite-ops-label" for="ops-ev-dedup">{{ dedupLabel() }}</label>
          <input id="ops-ev-dedup" class="suite-ops-input" [value]="cleDeduplication()" (input)="cleDeduplication.set(inputValue($event))" />
        </div>

        <div class="suite-ops-actions">
          <button
            type="button"
            class="suite-ops-btn suite-ops-btn-primary"
            [disabled]="!titre().trim() || busy()"
            (click)="soumettre()"
          >
            {{ submitLabel() }}
          </button>
          <button type="button" class="suite-ops-btn" (click)="drawerOpen.set(false)">
            {{ cancelLabel() }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class SuiteOpsReportButtonComponent {
  readonly buttonLabel = input('');
  readonly drawerTitle = input('');
  readonly categoryLabel = input('');
  readonly severityLabel = input('');
  readonly titleLabel = input('');
  readonly componentLabel = input('');
  readonly descriptionLabel = input('');
  readonly dedupLabel = input('');
  readonly submitLabel = input('');
  readonly cancelLabel = input('');
  readonly closeLabel = input('');
  readonly defaultComponent = input('pilotage-programme');
  readonly busy = input(false);

  readonly submitted = output<SuiteOpsEventDraft>();

  protected readonly inputValue = inputValue;
  protected readonly categories: readonly SuiteOpsEventDraft['categorie'][] = ['bug', 'incident', 'evolution', 'preuve_terrain', 'alerte_mco', 'demande'];
  protected readonly severites: readonly SuiteOpsEventDraft['severite'][] = ['P1', 'P2', 'P3', 'P4'];

  protected readonly drawerOpen = signal(false);
  protected readonly categorie = signal<SuiteOpsEventDraft['categorie']>('bug');
  protected readonly severite = signal<SuiteOpsEventDraft['severite']>('P2');
  protected readonly titre = signal('');
  protected readonly composant = signal('pilotage-programme');
  protected readonly description = signal('');
  protected readonly cleDeduplication = signal('');

  protected asCategorie(v: string): SuiteOpsEventDraft['categorie'] {
    return (this.categories.includes(v as SuiteOpsEventDraft['categorie']) ? v : 'bug') as SuiteOpsEventDraft['categorie'];
  }

  protected asSeverite(v: string): SuiteOpsEventDraft['severite'] {
    return (this.severites.includes(v as SuiteOpsEventDraft['severite']) ? v : 'P2') as SuiteOpsEventDraft['severite'];
  }

  protected ouvrir(): void {
    this.categorie.set('bug');
    this.severite.set('P2');
    this.titre.set('');
    this.composant.set(this.defaultComponent() || 'pilotage-programme');
    this.description.set('');
    this.cleDeduplication.set('');
    this.drawerOpen.set(true);
  }

  protected soumettre(): void {
    const t = this.titre().trim();
    if (!t) return;
    this.submitted.emit({
      categorie: this.categorie(),
      severite: this.severite(),
      titre: t,
      composant: this.composant().trim() || this.defaultComponent(),
      description: this.description().trim(),
      cleDeduplication: this.cleDeduplication().trim(),
    });
  }

  /** L'application le ferme quand l'envoi a réussi : un refus garde la saisie. */
  fermer(): void {
    this.drawerOpen.set(false);
  }
}
