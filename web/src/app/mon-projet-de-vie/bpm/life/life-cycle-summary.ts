import { BpmAmount } from '../ui/amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe, percentText, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import type { BpmLifeManagement, LifeCycle } from '../../../platform/connexion';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';

export function cycleReadingText(reading: LifeCycle['reading']) {
  switch (reading) {
    case 'closed':
      return { status: texteDuSite('libelle.bpm.life-cycle-summary.periode-cloturee-consultation'), compact: 'Clôturée', net: texteDuSite('libelle.bpm.life-cycle-summary.solde-realise'), expected: texteDuSite('libelle.bpm.life-cycle-summary.resultat-cloture'), expectedNote: texteDuSite('libelle.bpm.life-cycle-summary.capitalise-dans-le-patrimoine') };
    case 'ended':
      return { status: texteDuSite('libelle.bpm.life-cycle-summary.periode-terminee-a-cloturer'), compact: 'À clôturer', net: texteDuSite('libelle.bpm.life-cycle-summary.solde-realise'), expected: texteDuSite('libelle.bpm.life-cycle-summary.solde-prevu-a-la-cloture'), expectedNote: 'Résultat à capitaliser' };
    default:
      return { status: texteDuSite('libelle.bpm.life-cycle-summary.periode-actuelle'), compact: 'Actuelle', net: 'Solde à ce jour', expected: texteDuSite('libelle.bpm.life-cycle-summary.solde-prevu-a-la-cloture'), expectedNote: texteDuSite('libelle.bpm.life-cycle-summary.si-tout-le-prevu-se-realise') };
  }
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-life-cycle-summary',
  imports: [TextePipe, FigureLabelPipe, BpmAmount, CentsPipe, SignedCentsPipe, ShortDatePipe],
  templateUrl: './life-cycle-summary.html',
  styleUrl: './life-cycle-summary.scss',
})
export class BpmLifeCycleSummary {
  readonly data = input<BpmLifeManagement | null>(null);
  protected readonly reading = computed(() => this.data()?.cycle.reading ?? null);
  protected readonly readingText = computed(() => cycleReadingText(this.reading()));
  protected readonly pct = (value: number | null) => percentText(value, 0);
}
