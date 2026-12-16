import { BpmAmount } from './amount';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe, moisAnnee, ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';

/** Cycle d'une date, y compris les ancrages en fin de mois. Ne calcule aucun montant. */
export function postingCycle(date: string, anchor: number | null | undefined): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !anchor || anchor < 1 || anchor > 31) return null;
  const day = new Date(date + 'T12:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;
  let y = day.getUTCFullYear(), m = day.getUTCMonth();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  if (day.getUTCDate() < Math.min(anchor, last)) { m--; if (m < 0) { m = 11; y--; } }
  return moisAnnee(`${y}-${String(m + 1).padStart(2, '0')}-01`);
}

@Component({
  selector: 'bpm-posting-impact',
  imports: [TextePipe, BpmAmount, CentsPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './posting-impact.scss',
  template: `
    <section class="posting-impact" [attr.data-source]="source()" [attr.aria-label]="'libelle.bpm.posting-impact.destination-et-effet-de-cette-operation' | texte" aria-live="polite">
      <div class="posting-title"><span>{{ validated() ? 'À la validation' : 'Prévision, sans débit validé' }}</span><strong>{{ source() === 'patrimoine' ? 'Patrimoine · hors cycle' : 'Cycle budgétaire' }} @if (amountCents() !== null) { · <span [bpmAmount]="amountCents()" [bpmFlow]="direction()">{{ amountCents() | cents }}</span> }</strong></div>
      @if (project() || task()) { <p class="posting-origin">{{ project() }}@if (task()) { → {{ task() }} }</p> }
      <ol><li><small>{{ 'libelle.bpm.posting-impact.annonce' | texte }}</small><strong>{{ announced() | shortDate }}</strong><span>{{ announcedCycle() ? 'Cycle ' + announcedCycle() : 'Date prévue' }}</span></li><li><small>{{ direction() === 'charge' ? 'Paiement' : 'Encaissement' }}</small><strong>{{ paid() | shortDate }}</strong><span>{{ paidCycle() ? 'Cycle ' + paidCycle() + ' · trace' : 'Date réelle à confirmer' }}</span></li><li class="posting-destination"><small>{{ 'libelle.bpm.posting-impact.imputation' | texte }} {{ validated() ? 'à confirmer' : 'proposée' }}</small><strong>{{ effectiveDate() | shortDate }}</strong><span>{{ source() === 'patrimoine' ? 'Stock de patrimoine' : chargedCycle() ? 'Cycle ' + chargedCycle() : 'Cycle de cette date' }}</span></li></ol>
      <p>@if (!validated()) { {{ 'libelle.bpm.posting-impact.cette-operation-reste-annoncee-elle-naff' | texte }} }
        @if (source() === 'patrimoine') { {{ direction() === 'charge' ? 'La validation réduira le patrimoine' : 'La validation augmentera le patrimoine' }}{{ 'libelle.bpm.posting-impact.aucun-cycle-ne-porte-ce-montant-dans-ses' | texte }} }
        @else { {{ 'libelle.bpm.posting-impact.seul-le-cycle-dimputation' | texte }} {{ direction() === 'charge' ? 'portera la charge' : 'recevra le gain' }}{{ 'libelle.bpm.posting-impact.les-autres-cycles-gardent-une-trace-sans' | texte }} }
      </p>
    </section>
  `,
})
export class BpmPostingImpact {
  readonly source = input<'cycle' | 'patrimoine'>('cycle');
  readonly direction = input<'income' | 'charge'>('charge');
  readonly amountCents = input<number | null>(null);
  readonly announced = input('');
  readonly paid = input('');
  readonly accounting = input('');
  readonly anchorDay = input<number | null | undefined>(null);
  readonly validated = input(false);
  readonly project = input('');
  readonly task = input('');
  protected readonly effectiveDate = computed(() => this.accounting() || this.paid() || this.announced());
  protected readonly announcedCycle = computed(() => postingCycle(this.announced(), this.anchorDay()));
  protected readonly paidCycle = computed(() => postingCycle(this.paid(), this.anchorDay()));
  protected readonly chargedCycle = computed(() => postingCycle(this.effectiveDate(), this.anchorDay()));
}
