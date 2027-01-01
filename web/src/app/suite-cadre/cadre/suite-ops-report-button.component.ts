import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { SuiteDrawerComponent } from '../blocs/suite-drawer.component';
import { SuiteFieldComponent } from '../blocs/suite-field.component';
import type { SuiteOpsEventDraft, SuiteText } from '../contrat/suite-display';

type Category = SuiteOpsEventDraft['categorie'];
type Severity = SuiteOpsEventDraft['severite'];

/** Ce que l'on peut signaler, en clair. Les codes sont ceux du protocole `RJSF-OPS-EVENT` (`protocole-ops-event.mjs`). */
const CATEGORIES: readonly { readonly value: Category; readonly key: SuiteText }[] = [
  { value: 'bug', key: 'libelle.suite.signaler.cat-bug' },
  { value: 'incident', key: 'libelle.suite.signaler.cat-incident' },
  { value: 'alerte_mco', key: 'libelle.suite.signaler.cat-alerte' },
  { value: 'evolution', key: 'libelle.suite.signaler.cat-evolution' },
  { value: 'demande', key: 'libelle.suite.signaler.cat-demande' },
  { value: 'preuve_terrain', key: 'libelle.suite.signaler.cat-preuve' },
];
const SEVERITIES: readonly { readonly value: Severity; readonly key: SuiteText }[] = [
  { value: 'P1', key: 'libelle.suite.signaler.sev-p1' },
  { value: 'P2', key: 'libelle.suite.signaler.sev-p2' },
  { value: 'P3', key: 'libelle.suite.signaler.sev-p3' },
  { value: 'P4', key: 'libelle.suite.signaler.sev-p4' },
];

/**
 * Poupée 2 · « Signaler » : le même bouton dans tous les outils. La personne dit ce qu'elle a vu ; l'outil, sa famille et
 * l'adresse partent avec son message (`rjs-suite-application`), et un ticket s'ouvre dans Programme.
 */
@Component({
  selector: 'rjs-suite-ops-report-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteDrawerComponent, SuiteFieldComponent],
  template: `
    <button type="button" class="suite-btn suite-btn-warn suite-ops-trigger" (click)="ouvrir()">
      <span data-astra-icon="meteo" aria-hidden="true"></span>{{ 'libelle.suite.signaler.bouton' | texte }}
    </button>

    <rjs-suite-drawer [open]="drawerOpen()" [title]="'libelle.suite.signaler.titre' | texte" [subtitle]="origin()" [error]="error()" (closed)="fermer()">
      <div class="suite-form">
        <p class="suite-muted">{{ 'libelle.suite.signaler.aide' | texte }}</p>

        <div class="suite-grid-2">
          <rjs-suite-field name="ops-ev-cat" [label]="'libelle.site.project-detail.nature' | texte" [options]="categories" [(value)]="categorie" />
          <rjs-suite-field name="ops-ev-sev" [label]="'libelle.suite.signaler.gravite' | texte" [options]="severites" [(value)]="severite" />
        </div>
        <rjs-suite-field name="ops-ev-title" maxlength="200" [label]="'libelle.suite.signaler.resume' | texte" [(value)]="titre" />
        <rjs-suite-field name="ops-ev-desc" kind="longtext" [label]="'libelle.suite.signaler.description' | texte" [(value)]="description" />
        <rjs-suite-field name="ops-ev-comp" [label]="'libelle.suite.signaler.composant' | texte" [(value)]="composant" />
        <rjs-suite-field
          name="ops-ev-dedup"
          [label]="'libelle.suite.signaler.dedup' | texte"
          [help]="'libelle.suite.signaler.dedup-aide' | texte"
          [(value)]="cleDeduplication"
        />
      </div>

      <button drawerActions type="button" class="suite-btn suite-btn-primary suite-ops-submit" [disabled]="!titre().trim() || busy()" (click)="soumettre()">
        {{ 'libelle.suite.signaler.envoyer' | texte }}
      </button>
      <button drawerActions type="button" class="suite-btn" (click)="fermer()">{{ 'libelle.commun.annuler' | texte }}</button>
    </rjs-suite-drawer>
  `,
})
export class SuiteOpsReportButtonComponent {
  /** L'outil d'où l'on signale, tel que la personne le connaît. */
  readonly origin = input('');
  /** Le composant proposé : le nom de l'outil ouvert. */
  readonly component = input('');
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly opened = output<void>();
  readonly submitted = output<SuiteOpsEventDraft>();

  protected readonly categories = CATEGORIES;
  protected readonly severites = SEVERITIES;

  protected readonly drawerOpen = signal(false);
  protected readonly categorie = signal<Category>('bug');
  protected readonly severite = signal<Severity>('P2');
  protected readonly titre = signal('');
  protected readonly composant = signal('');
  protected readonly description = signal('');
  protected readonly cleDeduplication = signal('');

  protected ouvrir(): void {
    this.categorie.set('bug');
    this.severite.set('P2');
    this.titre.set('');
    this.composant.set(this.component());
    this.description.set('');
    this.cleDeduplication.set('');
    this.opened.emit();
    this.drawerOpen.set(true);
  }

  protected soumettre(): void {
    const titre = this.titre().trim();
    if (!titre) return;
    this.submitted.emit({
      categorie: this.categorie(),
      severite: this.severite(),
      titre,
      composant: this.composant().trim() || this.component(),
      description: this.description().trim(),
      cleDeduplication: this.cleDeduplication().trim(),
    });
  }

  /** Le cadre le ferme quand l'envoi a réussi : un refus garde la saisie. */
  fermer(): void {
    this.drawerOpen.set(false);
  }
}
