import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { texteDuSite } from '../../core/textes';

/** Les deux temps que tous les outils partagent : d'abord l'état des lieux, puis les gestes. */
export type SuiteStep = 'etat' | 'agir';

let rang = 0;

/**
 * Poupée 6 · la phase : un temps de l'écran. Tout outil se lit dans le même ordre, avec les mêmes mots : « 01 · État des
 * lieux », puis « 02 · Agir ». Une saisie en plusieurs étapes nomme les siennes avec `label`. Les gestes qui valent pour toute
 * la phase se posent dans `phaseActions`.
 *
 *     <rjs-suite-phase step="etat"> …les chiffres… </rjs-suite-phase>
 *     <rjs-suite-phase step="agir"> <button phaseActions class="suite-btn suite-btn-primary">…</button> … </rjs-suite-phase>
 */
@Component({
  selector: 'rjs-suite-phase',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'suite-phase', role: 'group', '[attr.aria-labelledby]': 'headingId' },
  template: `
    <header class="suite-phase-head">
      <p class="suite-phase-tag" [id]="headingId">{{ name() }}</p>
      <div class="suite-actions suite-phase-actions"><ng-content select="[phaseActions]" /></div>
    </header>
    <ng-content />
  `,
})
export class SuitePhaseComponent {
  protected readonly headingId = `suite-phase-${++rang}`;
  readonly step = input<SuiteStep>('etat');
  readonly label = input('');
  protected readonly name = computed(() => this.label() || texteDuSite(this.step() === 'agir' ? 'libelle.suite.phase.agir' : 'libelle.suite.phase.etat'));
}
