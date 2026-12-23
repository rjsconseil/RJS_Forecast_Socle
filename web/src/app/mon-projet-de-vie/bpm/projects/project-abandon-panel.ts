import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { BpmProjectDetail } from '../../../platform/connexion';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { MentionPipe } from '../../../core/champs-obligatoires';
import { inputValue } from '../../../shared/dom-events';
import { BpmAmount } from '../ui/amount';

/** Panneau de confirmation d'abandon d'un projet : Présentation pure. */
@Component({
  selector: 'bpm-project-abandon-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, MentionPipe, BpmAmount, CentsPipe],
  host: { style: 'display: contents' },
  styleUrl: './project-abandon.scss',
  template: `
    @let a = abandon();
    <section id="project-abandon" class="project-abandon" aria-labelledby="project-abandon-title">
      <h2 id="project-abandon-title">{{ 'libelle.projets.fiche.abandonner' | texte: { titre: projectTitle() } }}</h2>
      <ul>
        @if (a.allocationBeforeCents !== null) {
          <li><strong [bpmAmount]="a.releasedCents">{{ a.releasedCents | cents }}</strong> {{ 'libelle.projets.fiche.reviennent-au-budget-de-vie-lenveloppe-p' | texte }} {{ a.allocationBeforeCents | cents }} {{ 'libelle.commun.a' | texte }} {{ a.allocationAfterCents | cents }}{{ 'libelle.projets.fiche.ce-qui-a-ete-regle' | texte }}</li>
        } @else {
          <li>{{ 'libelle.projets.fiche.le-projet-na-pas-denveloppe-rien-a-rendr' | texte }}</li>
        }
        <li>{{ 'libelle.projets.fiche.depense-s-ou-entree-s-prevue-s-annulee-s' | texte: { nombre: a.cancelledEntries } }} {{ 'libelle.projets.fiche.recurrence-s-arretee-s' | texte: { nombre: a.stoppedRecurrences } }}@if (a.toPayCents) { — {{ a.toPayCents | cents }} {{ 'libelle.projets.fiche.ne-resteront-plus-a-payer' | texte }}}.</li>
        @if (a.cancelledRequests || a.cancelledOverruns) {
          <li>{{ 'libelle.projets.fiche.demande-s-de-part-et' | texte: { nombre: a.cancelledRequests } }} {{ 'libelle.projets.fiche.autorisation-s-de-depassement-annulee-s' | texte: { nombre: a.cancelledOverruns } }}</li>
        }
        <li>{{ 'libelle.projets.fiche.les' | texte }} {{ a.paidCents | cents }} {{ 'libelle.projets.fiche.deja-regles-restent-dans-lhistorique-du' | texte }}</li>
      </ul>
      <label>{{ 'libelle.projets.fiche.raison-facultatif' | texte | mention: 'abandon' : 'reason' }}<input type="text" maxlength="200" [placeholder]="'libelle.projets.fiche.ex-demenagement-projet-reporte' | texte" [value]="reason()" (input)="reasonChange.emit(inputValue($event))" /></label>
      <p class="bpm-help">{{ 'aide.projet.pause' | texte }}</p>
      <div class="bpm-actions">
        <button type="button" class="btn btn-danger" [disabled]="busy()" (click)="confirm.emit()">{{ 'libelle.projets.fiche.confirmer-labandon' | texte }}</button>
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="cancelled.emit()">{{ 'libelle.projets.fiche.garder-le-projet' | texte }}</button>
      </div>
    </section>
  `,
})
export class BpmProjectAbandonPanel {
  protected readonly inputValue = inputValue;
  readonly projectTitle = input.required<string>();
  readonly abandon = input.required<NonNullable<BpmProjectDetail['abandon']>>();
  readonly reason = input('');
  readonly busy = input(false);
  readonly reasonChange = output<string>();
  readonly confirm = output<void>();
  readonly cancelled = output<void>();
}
