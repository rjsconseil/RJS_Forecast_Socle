import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { BpmContextInfo } from '../../../platform/connexion';
import { HeroTone } from '../../../shared/app-hero.component';
import { BpmBackTarget } from './heading';
import { BpmPageBanner } from './page-banner';
import { BpmPageFocus, BpmPageResult } from './page-focus';
import { BpmFragmentNavigation } from './fragment-navigation';
import { BpmCompass } from './compass';

/** Cadre de page : le bandeau commun porte les commandes, le corps reste propre au parcours. */
@Component({
  selector: 'bpm-page',
  imports: [BpmPageBanner, BpmFragmentNavigation, BpmCompass],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="page bpm-reading bpm-app"
      [class]="pageClass()"
      data-tone="budget"
      bpmFragmentNavigation
    >
      <rjs-page-banner
        [title]="title()"
        [lead]="lead()"
        [kicker]="kicker()"
        [back]="back()"
        [context]="context()"
        [periodKey]="periodKey()"
        [periodNav]="periodNav()"
        [focus]="focus()"
        [toolsLabel]="toolsLabel()"
        [scope]="scope()"
        [result]="result()"
      >
        <ng-content select="[primary]" ngProjectAs="[primary]" />
        <ng-content select="[actions]" ngProjectAs="[actions]" />
        <ng-content select="[tools]" ngProjectAs="[tools]" />
      </rjs-page-banner>
      <bpm-compass />
      <ng-content select="[extra]" />
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
  `,
})
export class BpmPageFrame {
  readonly title = input.required<string>();
  readonly lead = input.required<string>();
  readonly kicker = input('');
  readonly tone = input<HeroTone>('lagoon');
  readonly pageClass = input('');
  readonly context = input<BpmContextInfo | null | undefined>(null);
  readonly periodKey = input<string | undefined>(undefined);
  readonly periodNav = input(false);
  readonly back = input<BpmBackTarget | null>(null);
  readonly focus = input<BpmPageFocus | null>(null);
  readonly scope = input('');
  readonly result = input<BpmPageResult | null>(null);
  readonly toolsLabel = input(texteDuSite('libelle.astra.reglages-cadre.outils-de-la-page'));
  readonly periodChange = output<string | null>();
}
