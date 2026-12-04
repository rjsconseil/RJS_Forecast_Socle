import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api } from '../../core/api.service';
import { EffectiveParameter } from '../../core/models';
import { PARAMETRES_DU_SITE, ParametresDuSiteSettings } from '../reglage-du-site/parametres-du-site';
import { confierRail } from './reglages-rail';
import { TextePipe } from '../../core/textes';

/** Chiffres de la bande d'en-tête des paramètres du site. */
export function chiffresDesParametres(params: EffectiveParameter[] | null) {
  const keys = new Set(PARAMETRES_DU_SITE.flatMap((f) => f.keys));
  const list = (params ?? []).filter((p) => keys.has(p.key));
  const regles = list.filter((p) => p.origin === 'administration');
  return {
    total: list.length,
    familles: PARAMETRES_DU_SITE.length,
    regles: regles.length,
    reglesLabels: regles.map((p) => p.label),
    origine: list.length - regles.length,
    calendriers: list.filter((p) => p.key.startsWith('calendrier.')).length,
  };
}

/** Réglages › Paramètres du site : les autres réglages communs, chacun avec son origine et son propre enregistrement. */
@Component({
  selector: 'astra-reglages-parametres',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, ParametresDuSiteSettings],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" aria-label="Chiffres des paramètres du site" [attr.aria-busy]="!params()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>Paramètres</span><strong>{{ params() ? k.total : '—' }}</strong><small>en {{ k.familles }} familles</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>Réglés ici</span><strong>{{ params() ? k.regles : '—' }}</strong><small>Valeur choisie pour le site</small></div>
          <div class="astra-kpi"><span>Valeur d’origine</span><strong>{{ params() ? k.origine : '—' }}</strong><small>Jamais modifiés</small></div>
          <div class="astra-kpi"><span>Calendriers</span><strong>{{ params() ? k.calendriers : '—' }}</strong><small>Vue d’ouverture et éléments</small></div>
        </div>
      </section>
      <astra-parametres-du-site [intro]="false" (saved)="lire()" />
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.regles) {
          <p><b>{{ k.regles }} paramètre(s) réglé(s) ici :</b> {{ k.reglesLabels.join(', ') }}.</p>
        } @else {
          <p>Tous les paramètres ont leur valeur d’origine.</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>Chaque paramètre s’enregistre seul et peut reprendre sa valeur d’origine.</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesParametresPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly params = signal<EffectiveParameter[] | null>(null);
  protected readonly chiffres = computed(() => chiffresDesParametres(this.params()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  ngOnInit() {
    void this.lire();
  }

  protected async lire() {
    this.params.set(await this.api.adminParameters().catch(() => []));
  }
}
