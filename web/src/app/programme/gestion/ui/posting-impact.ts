import { BpmAmount } from './amount';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cents, CentsPipe, moisAnnee, ShortDatePipe } from '../../../core/format';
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
      <ol><li><small>{{ 'libelle.bpm.posting-impact.annonce' | texte }}</small><strong>{{ announced() | shortDate }}</strong><span>{{ announcedCycle() ? 'Cycle ' + announcedCycle() : 'Date prévue' }}</span></li><li><small>{{ direction() === 'charge' ? 'Paiement' : 'Encaissement' }}</small><strong>{{ paid() | shortDate }}</strong><span>{{ paidCycle() ? 'Cycle ' + paidCycle() + ' · trace' : 'Date réelle à confirmer' }}</span></li><li class="posting-destination"><small>{{ 'libelle.bpm.posting-impact.imputation-etat' | texte: { etat: validated() ? 'à confirmer' : 'proposée' } }}</small><strong>{{ effectiveDate() | shortDate }}</strong><span>{{ source() === 'patrimoine' ? 'Stock de patrimoine' : chargedCycle() ? 'Cycle ' + chargedCycle() : 'Cycle de cette date' }}</span></li></ol>
      <dl class="posting-axes" [attr.aria-label]="'libelle.bpm.posting-impact.resume-trois-axes' | texte">
        <div>
          <dt>{{ 'libelle.bpm.posting-impact.axe-cycle' | texte }}</dt>
          <dd>
            @if (source() === 'patrimoine') {
              {{ 'libelle.bpm.posting-impact.axe-cycle-hors' | texte }}
            } @else if (hasShiftedTrace()) {
              {{ 'libelle.bpm.posting-impact.axe-cycle-trace' | texte: { trace: paidCycle()!, cycle: chargedCycle()! } }}
            } @else if (chargedCycle()) {
              {{ 'libelle.bpm.posting-impact.axe-cycle-impute' | texte: { cycle: chargedCycle()!, effet: direction() === 'charge' ? 'charge à la validation' : 'entrée à la validation' } }}
            } @else {
              {{ 'libelle.bpm.posting-impact.axe-cycle-date' | texte }}
            }
          </dd>
        </div>
        @if (hasProjectBalances()) {
          <div>
            <dt>{{ 'libelle.bpm.posting-impact.axe-tache' | texte }}</dt>
            <dd>
              @if (taskShareCents() !== null) {
                <span>{{ 'libelle.bpm.posting-impact.axe-tache-detail' | texte: { part: fmt(taskShareCents()!), disponible: taskRemainingCents() !== null ? fmt(taskRemainingCents()!) : '—' } }}</span>
              }
              @if (envelopeRemainingCents() !== null) {
                <span>{{ 'libelle.bpm.posting-impact.axe-enveloppe-reste' | texte: { reste: fmt(envelopeRemainingCents()!) } }}</span>
              }
            </dd>
          </div>
        }
        <div>
          <dt>{{ 'libelle.bpm.posting-impact.axe-patrimoine' | texte }}</dt>
          <dd>{{ (source() === 'patrimoine' ? 'libelle.bpm.posting-impact.axe-patrimoine-direct' : 'libelle.bpm.posting-impact.axe-patrimoine-cloture') | texte }}</dd>
        </div>
      </dl>
      @if (shiftedAnchor()) {
        <p class="posting-anchor">{{ 'libelle.bpm.posting-impact.cycle-decale' | texte: { jour: anchorDay()! } }}</p>
      }
      <p>@if (!validated()) { {{ 'libelle.bpm.posting-impact.cette-operation-reste-annoncee-elle-naff' | texte }} }
        @if (source() === 'patrimoine') { {{ 'libelle.bpm.posting-impact.patrimoine-effet' | texte: { effet: direction() === 'charge' ? 'La validation réduira le patrimoine' : 'La validation augmentera le patrimoine' } }} }
        @else { {{ 'libelle.bpm.posting-impact.cycle-effet' | texte: { effet: direction() === 'charge' ? 'portera la charge' : 'recevra le gain' } }} }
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
  /** Chiffres serveur facultatifs (part de tâche et enveloppe) — aucun calcul client. */
  readonly taskShareCents = input<number | null>(null);
  readonly taskRemainingCents = input<number | null>(null);
  readonly envelopeRemainingCents = input<number | null>(null);
  readonly envelopeAvailableCents = input<number | null>(null);

  protected readonly fmt = cents;
  protected readonly effectiveDate = computed(() => this.accounting() || this.paid() || this.announced());
  protected readonly announcedCycle = computed(() => postingCycle(this.announced(), this.anchorDay()));
  protected readonly paidCycle = computed(() => postingCycle(this.paid(), this.anchorDay()));
  protected readonly chargedCycle = computed(() => postingCycle(this.effectiveDate(), this.anchorDay()));
  protected readonly hasShiftedTrace = computed(() => Boolean(this.paidCycle() && this.chargedCycle() && this.paidCycle() !== this.chargedCycle()));
  protected readonly hasProjectBalances = computed(() => this.taskShareCents() !== null || this.envelopeRemainingCents() !== null);
  protected readonly shiftedAnchor = computed(() => {
    const day = this.anchorDay();
    return typeof day === 'number' && day > 1 && day <= 31;
  });
}
