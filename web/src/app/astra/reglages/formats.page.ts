import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { FormatsResponse, NumberFormatsService } from '../../core/number-formats';
import { exemples, FormatsSettings } from '../reglage-du-site/formats';
import { confierRail } from './reglages-rail';

/** Chiffres de la bande d'en-tête des formats : combien sont réglés ici, et un exemple par style. */
export function chiffresDesFormats(r: FormatsResponse | null) {
  const regles = r?.parameters.filter((p) => p.origin === 'administration') ?? [];
  const ex = r ? exemples(r.formats) : [];
  const texte = (bloc: string) => ex.find((e) => e.bloc === bloc)?.texte ?? '—';
  return {
    total: r?.parameters.length ?? 0,
    regles: regles.length,
    reglesLabels: regles.map((p) => p.label),
    tableau: texte('Tableau ou saisie'),
    carte: texte('Grande carte ou projection'),
    pourcentage: texte('Pourcentage'),
  };
}

/** Réglages › Formats : la bande montre les formats en place sur un exemple de chaque style ; le formulaire les règle. */
@Component({
  selector: 'astra-reglages-formats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormatsSettings],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" aria-label="Formats en place" [attr.aria-busy]="!formats()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main" [attr.data-state]="k.regles ? 'set' : null"><span>Formats réglés ici</span><strong>{{ formats() ? k.regles : '—' }}</strong><small>sur {{ k.total }} formats</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>Tableaux et saisies</span><strong>{{ k.tableau }}</strong><small>Montant de 10 266,12 €</small></div>
          <div class="astra-kpi"><span>Grandes cartes et projections</span><strong>{{ k.carte }}</strong><small>Le même montant</small></div>
          <div class="astra-kpi"><span>Pourcentages</span><strong>{{ k.pourcentage }}</strong><small>Un taux de 20,53 %</small></div>
        </div>
      </section>
      <astra-formats [intro]="false" />
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles ? null : ''">
        <h2 class="astra-rail-title">Priorité</h2>
        @if (k.regles) {
          <p><b>{{ k.regles }} format(s) réglé(s) ici :</b> {{ k.reglesLabels.join(', ') }}. Le bouton « Reprendre les formats d’origine » les remet tous.</p>
        } @else {
          <p>Le site écrit ses chiffres avec les formats d’origine.</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">Autres actions</h2>
        <p>Chaque choix se voit aussitôt dans l’aperçu, sous les formats ; l’enregistrement recharge la page pour que tout le site les prenne.</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesFormatsPage implements OnInit {
  private readonly service = inject(NumberFormatsService);
  protected readonly formats = signal<FormatsResponse | null>(null);
  protected readonly chiffres = computed(() => chiffresDesFormats(this.formats()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  async ngOnInit() {
    this.formats.set(await this.service.load());
  }
}
