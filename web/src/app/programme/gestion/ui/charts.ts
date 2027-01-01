import { BpmAmount } from './amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { cents } from '../../../core/format';
import { TextePipe } from '../../../core/textes';

export interface CapRow {
  key: string;
  label: string;
  paidCents: number;
  remainingCents: number;
  capCents: number | null;
}

/** Plafonds et marges : payé, restant prévu, plafond facultatif et dépassement par centre. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-cap-chart',
  imports: [TextePipe, BpmAmount],
  template: `
    <div class="caps" role="list" [attr.aria-label]="title()">
      @for (r of rows(); track r.key) {
        <button type="button" class="row" role="listitem" (click)="pick.emit(r.key)" [attr.aria-label]="describe(r)">
          <span class="lbl">{{ r.label }}</span>
          <span class="track">
            <span class="paid" [style.width.%]="pct(r.paidCents)"></span>
            <span class="rem" [style.width.%]="pct(r.remainingCents)"></span>
            @if (r.capCents !== null) {
              <span class="cap" [style.left.%]="pct(r.capCents)" aria-hidden="true"></span>
            }
          </span>
          <span class="num val"><span [bpmAmount]="r.paidCents" bpmFlow="charge">{{ cents(r.paidCents) }}</span>@if (r.remainingCents) { <span class="muted"> + <span [bpmAmount]="r.remainingCents" bpmFlow="charge">{{ cents(r.remainingCents) }}</span></span> }</span>
          <span class="num margin" [bpmAmount]="margin(r)">
            {{ margin(r) === null ? 'Sans plafond' : margin(r)! < 0 ? 'Dépassement ' + cents(-margin(r)!) : 'Marge ' + cents(margin(r)!) }}
          </span>
        </button>
      }
    </div>
    <div class="legend">
      <span><i class="paid"></i>{{ paidLabel() }}</span><span><i class="rem"></i>{{ 'libelle.bpm.charts.restant-prevu' | texte }}</span><span><i class="capk"></i>{{ 'libelle.bpm.charts.plafond' | texte }}</span>
    </div>
  `,
  styles: `
    :host { display: block; }
    .caps { display: grid; gap: 6px; }
    .row { display: grid; grid-template-columns: minmax(90px, 1.1fr) 2fr auto auto; gap: 10px; align-items: center; border: 0; background: none; padding: 6px 4px; border-radius: var(--r-sm); font: inherit; color: inherit; text-align: left; cursor: pointer; }
    .row:hover { background: var(--c-surface-2); }
    .lbl { font-size: 0.86rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .track { position: relative; display: flex; height: 12px; background: var(--c-surface-3); border-radius: 6px; overflow: visible; }
    .paid { background: var(--s-charge); border-radius: 6px 0 0 6px; }
    .rem { background: var(--s-remaining); opacity: 0.55; background-image: repeating-linear-gradient(45deg, transparent 0 3px, var(--palette-blanc-a50) 3px 6px); }
    .cap { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--s-cap); }
    .val { font-size: 0.82rem; white-space: nowrap; }
    .margin { font-size: 0.78rem; white-space: nowrap; min-width: 120px; text-align: right; }
    .legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 0.78rem; color: var(--c-text-2); margin-top: 6px; }
    .legend i { display: inline-block; width: 12px; height: 8px; margin-right: 4px; border-radius: 2px; }
    .legend i.paid { background: var(--s-charge); }
    .legend i.rem { background: var(--s-remaining); opacity: .6; }
    .legend i.capk { width: 2px; height: 12px; background: var(--s-cap); }
    @media (max-width: 600px) { .row { grid-template-columns: 1fr auto; } .track { grid-column: 1 / -1; order: 3; } .margin { min-width: 0; } }
  `,
})
export class BpmCapChart {
  readonly title = input(texteDuSite('libelle.bpm.charts.plafonds-et-marges'));
  readonly rows = input.required<CapRow[]>();
  readonly paidLabel = input('Payé');
  readonly pick = output<string>();
  protected cents = cents;
  private max = computed(() => Math.max(1, ...this.rows().map((r) => Math.max(r.paidCents + r.remainingCents, r.capCents ?? 0))));
  protected pct = (v: number) => Math.max(0, (v / this.max()) * 100);
  protected margin = (r: CapRow) => (r.capCents === null ? null : r.capCents - r.paidCents - r.remainingCents);
  protected describe(r: CapRow) {
    const m = this.margin(r);
    return texteDuSite('libelle.bpm.charts.libelle-paye-montant-restant-prevu-montant2', { libelle: r.label, montant: cents(r.paidCents), montantB: cents(r.remainingCents) }) + (m === null ? texteDuSite('libelle.bpm.charts.sans-plafond') : m < 0 ? `dépassement ${cents(-m)}` : `marge ${cents(m)}`);
  }
}
