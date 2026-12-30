import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TamponContextePage } from '../../contrats/connexion';
import { BpmRouterLink } from '../../contrats/vivre';
import { TextePipe } from '../../../core/textes';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { MpvPlafondsPage } from './mpv-plafonds.page';
import { MpvPostePage } from './mpv-poste.page';
import { MpvPostesPage } from './mpv-postes.page';
import { MpvRegistre } from './mpv-registre';
import { VOLETS, vueMouvements } from './mpv-volets';

/** Une seule route. Seul le volet affiché demande ses données et porte ses commandes. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-mouvements',
  providers: [TamponContextePage],
  imports: [TextePipe, BpmRouterLink, Rjs2iamDirective, MpvRegistre, MpvPlafondsPage, MpvPostesPage, MpvPostePage],
  template: `
    <div rjs2iam="52">
    <nav class="mpv-volets" rjs2iam="61" attribut="NAV_MPV_VOLET_MOUVEMENTS" [attr.aria-label]="'libelle.mpv.vivre.mouvements.volets' | texte">
      @for (item of volets; track item.id) {
        <a [routerLink]="[]" [queryParams]="item.query" queryParamsHandling="merge"
           [attr.data-volet]="item.id" [attr.aria-current]="actif() === item.id ? 'page' : null">
          {{ item.label | texte }}
        </a>
      }
    </nav>
    @switch (vue()) {
      @case ('plafonds') { <mpv-plafonds /> }
      @case ('postes') { <mpv-postes /> }
      @case ('poste') { <mpv-poste /> }
      @default { <mpv-registre /> }
    }
    </div>
  `,
  styles: `
    :host { display: grid; min-width: 0; gap: var(--ecart-12); grid-template-columns: minmax(0, 1fr); }
    .mpv-volets {
      display: flex; align-items: stretch; width: fit-content; max-width: 100%;
      padding: var(--ecart-4); border: 1px solid var(--line); border-radius: var(--radius-sm);
      background: var(--soft); gap: var(--ecart-4);
    }
    .mpv-volets a {
      display: flex; justify-content: center; align-items: center; min-width: 0;
      padding: var(--ecart-8) var(--ecart-16); border-radius: var(--radius-sm);
      color: var(--muted); font-weight: 600; text-align: center; text-decoration: none;
    }
    .mpv-volets a:hover { color: var(--ink); background: var(--raised-surface); }
    .mpv-volets a[aria-current] { color: var(--astra-iris, var(--app-accent)); background: var(--raised-surface); box-shadow: 0 0 0 1px var(--line); }
    @media (max-width: 640px) {
      .mpv-volets { width: 100%; }
      .mpv-volets a { flex: 1 1 auto; padding-inline: var(--ecart-6); }
    }
  `,
})
export class MpvMouvementsPage {
  private readonly ctx = inject(TamponContextePage);
  protected readonly volets = VOLETS.map(item => ({ ...item, query: vueMouvements(item.id) }));
  protected readonly vue = computed(() => {
    const id = this.ctx.query().get('volet');
    if (id === 'poste' && this.ctx.query().get('poste')) return 'poste';
    return VOLETS.find(v => v.id === id)?.id ?? 'registre';
  });
  protected readonly actif = computed(() => this.vue() === 'poste'
    ? VOLETS.find(v => v.id === this.ctx.query().get('origine'))?.id ?? 'plafonds'
    : this.vue());
}
