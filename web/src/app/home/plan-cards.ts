import { NavigationLabel, NavigationSurfaceDirective } from '../navigation/navigation-ui';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlanCard, PlanZone, menuPages, sectionEntry, zoneSections } from '../plan/site-plan';
import { TextePipe } from '../core/textes';

/** Une carte par grande section d'une zone, hors de sa vue d'ensemble : la même sur tous les accueils de zone. */
export function zoneSectionCards(zone: PlanZone, connected: boolean): PlanCard[] {
  return zoneSections(zone, connected)
    .filter((section) => !section.pages.some((p) => p.zoneOverview) && menuPages(section).length)
    .map((section) => ({
      id: section.id,
      label: section.label,
      description: section.description,
      result: menuPages(section).map((page) => page.label).join(' · '),
      ...sectionEntry(zone, section),
      tone: section.tone ?? zone.tone,
      step: section.intention,
      action: 'Entrer dans ' + section.label,
    }));
}

let planCardsId = 0;

/**
 * Les cartes de destination des accueils de zone et de section (gabarit `shared/plan-cards.component`
 * de la référence) : une destination, une ancre native ; toute la carte se parcourt au doigt comme au clavier.
 */
@Component({
  selector: 'rjs-plan-cards',
  imports: [TextePipe, NavigationLabel, NavigationSurfaceDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (commonResult(); as result) {
      <p class="plan-shared-result" [id]="resultId" data-ui-pattern="section-heading">
        <strong>{{ 'libelle.site.plan-cards.vous-obtenez' | texte }}</strong>
        <span>{{ result }}</span>
      </p>
    }
    <div navigationSurface="portal" class="plan-page-grid" data-ui-pattern="journey">
      @for (card of cards(); track card.id; let index = $index) {
        <a
          data-navigation-level="page" class="plan-page-card plan-destination"
          data-ui-pattern="panel"
          [attr.data-tone]="card.tone"
          [attr.data-page-tone]="card.pageTone"
          [attr.aria-labelledby]="'journey-' + card.id"
          [attr.aria-describedby]="'journey-description-' + card.id + ' ' + (commonResult() ? resultId : 'journey-result-' + card.id)"
          [routerLink]="card.link"
          [queryParams]="card.query ?? null"
          [fragment]="card.fragment"
        >
          <header class="plan-page-head">
            <span class="plan-step" aria-hidden="true">{{ number(index) }}</span>
            @if (card.step) {
              <span class="plan-step-label">{{ card.step }}</span>
            }
            @if (card.metric !== null && card.metric !== undefined) {
              <span class="plan-metric">{{ card.metric }} <small>{{ 'libelle.site.plan-cards.elements' | texte }}</small></span>
            }
          </header>
          <h2 [id]="'journey-' + card.id">{{ card.label | navigationLabel:card.link }}</h2>
          <p [id]="'journey-description-' + card.id">{{ card.description }}</p>
          @if (!commonResult()) {
            <div class="plan-result" [id]="'journey-result-' + card.id">
              <strong>{{ 'libelle.site.plan-cards.vous-obtenez' | texte }}</strong><span>{{ card.result }}</span>
            </div>
          }
          <span class="plan-action" data-ui-pattern="action" aria-hidden="true">
            {{ card.action ?? 'Ouvrir ' + card.label }} <span aria-hidden="true">→</span>
          </span>
        </a>
      }
    </div>
  `,
})
export class PlanCardsComponent {
  readonly cards = input.required<readonly PlanCard[]>();
  protected readonly resultId = `plan-shared-result-${++planCardsId}`;
  /** Un résultat commun à toutes les cartes est dit une seule fois, au-dessus de la grille. */
  protected readonly commonResult = computed(() => {
    const cards = this.cards();
    const result = cards[0]?.result;
    return cards.length > 1 && result && cards.every((card) => card.result === result) ? result : null;
  });
  protected number(index: number): string {
    return String(index + 1).padStart(2, '0');
  }
}
