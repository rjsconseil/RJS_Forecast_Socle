import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';
import { BpmPageBanner } from '../ui/page-banner';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { PROJECT_PAGE } from './project-page-host';

/** Bandeau de la fiche projet : prochaine action, commandes, recherche et outils. L'état et les écritures restent à la page. */
@Component({
  selector: 'bpm-project-banner',
  imports: [TextePipe, CentsPipe, BpmPageBanner, BpmRouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-banner.html',
  host: { style: 'display: contents' },
  styleUrl: './projects.page.scss',
})
export class BpmProjectBanner {
  protected readonly page = inject(PROJECT_PAGE);
  protected readonly inputValue = inputValue;
}
