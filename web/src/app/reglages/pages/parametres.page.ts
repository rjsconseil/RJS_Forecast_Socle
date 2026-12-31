import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api } from '../../core/api.service';
import { EffectiveParameter } from '../../core/models';
import { PARAMETRES_DU_SITE, ParametresDuSiteSettings } from '../editeurs/parametres-du-site';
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
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.parametres.chiffres-des-parametres-du-site' | texte" [attr.aria-busy]="!params()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.parametres.parametres' | texte }}</span><strong>{{ params() ? k.total : '—' }}</strong><small>{{ 'libelle.astra.parametres.familles' | texte: { nombre: k.familles } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ params() ? k.regles : '—' }}</strong><small>{{ 'libelle.astra.parametres.valeur-choisie-pour-le-site' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.parametres.valeur-dorigine' | texte }}</span><strong>{{ params() ? k.origine : '—' }}</strong><small>{{ 'libelle.astra.parametres.jamais-modifies' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.parametres.calendriers' | texte }}</span><strong>{{ params() ? k.calendriers : '—' }}</strong><small>{{ 'libelle.astra.parametres.vue-douverture-et-elements' | texte }}</small></div>
        </div>
      </section>
      <astra-parametres-du-site [intro]="false" (saved)="lire()" />
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.regles) {
          <p><b>{{ 'libelle.astra.parametres.parametre-s-regle-s-ici' | texte: { nombre: k.regles } }}</b> {{ k.reglesLabels.join(', ') }}.</p>
        } @else if (params()) {
          <p>{{ 'libelle.astra.parametres.tous-les-parametres-ont-leur-valeur-dori' | texte }}</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>{{ 'libelle.astra.parametres.chaque-parametre-senregistre-seul-et-peu' | texte }}</p>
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
    // Lecture en échec : les chiffres restent ceux d'avant (« — » au départ), jamais un faux zéro.
    const lus = await this.api.adminParameters().catch(() => null);
    if (lus) this.params.set(lus);
  }
}
