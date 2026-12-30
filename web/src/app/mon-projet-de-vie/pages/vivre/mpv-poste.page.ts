import { ChangeDetectionStrategy, Component } from '@angular/core';
import type { ParamMap } from '@angular/router';
import { texteDuSite } from '../../../core/textes';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmCenterPage, type CenterBackLink } from '../../contrats/vivre';
import { mpvPagePath, mpvUrl } from '../../mpv-parcours';
import { VOLETS, vueMouvements } from './mpv-volets';

@Component({
  selector: 'mpv-poste',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmCenterPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `
    <bpm-page-center
      rjs2iam="55"
      [refFromQuery]="true"
      [clickableCap]="true"
      [plafondsQuery]="plafonds"
      [voletOrigin]="origin"
      titleFallbackKey="libelle.mpv.preparer.detail-du-poste"
      leadFallbackKey="libelle.mpv.preparer.detail-du-poste.aide"
    />
  `,
})
export class MpvPostePage {
  protected readonly plafonds = vueMouvements('plafonds');
  protected readonly origin = (current: ParamMap): CenterBackLink => {
    const item = VOLETS.find(v => v.id === current.get('origine')) ?? VOLETS[1];
    const patch = vueMouvements(item.id);
    const query: Record<string, string> = {};
    for (const key of current.keys) {
      if (!(key in patch)) query[key] = current.get(key)!;
    }
    if (patch.volet) query['volet'] = patch.volet;
    return { label: texteDuSite(item.label), link: mpvUrl('mouvements'), query, direct: true };
  };
}
