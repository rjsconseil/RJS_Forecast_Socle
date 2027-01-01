import { ChangeDetectionStrategy, Component, Pipe, computed, input, type PipeTransform } from '@angular/core';
import { suiteState, type SuiteStates } from '../contrat/suite-states';
import { SuiteBadgeComponent } from './suite-badge.component';

/**
 * Poupée 6 · l'état d'un objet, en pastille : son nom et sa teinte viennent de la liste des états de l'application.
 *
 *     <rjs-suite-state [of]="etats.ticket" [value]="ticket.status" />
 *     <rjs-suite-state [of]="etats.sante" [value]="s.niveau" [label]="s.score + '/100'" />     un chiffre, sur la teinte de l'état
 */
@Component({
  selector: 'rjs-suite-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SuiteBadgeComponent],
  template: `<rjs-suite-badge [label]="label() || state().label" [tone]="state().tone" [hint]="label() && state().label" />`,
})
export class SuiteStateComponent<V extends string = string> {
  readonly of = input.required<SuiteStates<V>>();
  readonly value = input.required<V | null | undefined>();
  /** Ce que la pastille montre à la place du nom de l'état, qui reste lisible au survol. */
  readonly label = input('');
  protected readonly state = computed(() => suiteState(this.of(), this.value()));
}

/** Le même état, en toutes lettres dans une phrase : `{{ ticket.ticketType | suiteState: etats.natureTicket }}`. */
@Pipe({ name: 'suiteState' })
export class SuiteStatePipe implements PipeTransform {
  transform<V extends string>(value: V | null | undefined, states: SuiteStates<V>): string {
    return suiteState(states, value).label;
  }
}
