import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api } from '../../core/api.service';
import { CostCenter, EffectiveParameter } from '../../core/models';
import { INDISPENSABLES_PARAMETER, ListesStandardSettings, POSTES_PARAMETER, PosteStandard } from '../reglage-du-site/listes-standard';
import { confierRail } from './reglages-rail';

export interface EtatDesListes {
  postes: EffectiveParameter | null;
  indispensables: EffectiveParameter | null;
  personnels: CostCenter[];
}

/** Chiffres de la bande d'en-tête des listes du site. */
export function chiffresDesListes(e: EtatDesListes | null) {
  const postes = (e?.postes?.value as PosteStandard[] | undefined) ?? [];
  const indispensables = (e?.indispensables?.value as string[] | undefined) ?? [];
  return {
    standard: postes.length,
    entrees: postes.filter((p) => p.direction === 'income').length,
    depenses: postes.filter((p) => p.direction !== 'income').length,
    personnels: e?.personnels.length ?? 0,
    indispensables: indispensables.length,
    regles: [e?.postes, e?.indispensables].filter((p) => p?.origin === 'administration').length,
  };
}

/**
 * Réglages › Listes du site : les listes proposées partout. La liste standard (commune, tenue ici) et les postes
 * ajoutés par chaque profil (personnalisés), avec ceux dont les dépenses sont indispensables.
 */
@Component({
  selector: 'astra-reglages-listes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListesStandardSettings],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" aria-label="Chiffres des listes du site" [attr.aria-busy]="!etat()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>Postes standard</span><strong>{{ etat() ? k.standard : '—' }}</strong><small>{{ k.entrees }} d’entrée, {{ k.depenses }} de dépense</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>Postes personnalisés</span><strong>{{ etat() ? k.personnels : '—' }}</strong><small>Ajoutés par le profil</small></div>
          <div class="astra-kpi"><span>Indispensables</span><strong>{{ etat() ? k.indispensables : '—' }}</strong><small>Se loger, se nourrir, se soigner…</small></div>
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>Listes réglées ici</span><strong>{{ etat() ? k.regles : '—' }}</strong><small>sur 2 listes communes</small></div>
        </div>
      </section>
      <astra-listes-standard [intro]="false" (saved)="lire()" />
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles ? null : ''">
        <h2 class="astra-rail-title">Priorité</h2>
        @if (k.regles) {
          <p><b>Listes réglées ici.</b> « Reprendre les listes d’origine », sous les listes, remet la liste standard et les indispensables d’origine.</p>
        } @else {
          <p>Les listes communes sont celles d’origine.</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">Autres actions</h2>
        <p>Un poste standard se renomme, s’ajoute ou se retire pour tous les profils. Un poste personnalisé appartient à son profil : il se règle ici seulement comme indispensable ou non.</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesListesPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly etat = signal<EtatDesListes | null>(null);
  protected readonly chiffres = computed(() => chiffresDesListes(this.etat()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  ngOnInit() {
    void this.lire();
  }

  protected async lire() {
    const [postes, indispensables, centres] = await Promise.all([
      this.api.adminParameter(POSTES_PARAMETER).catch(() => null),
      this.api.adminParameter(INDISPENSABLES_PARAMETER).catch(() => null),
      this.api.budgetCostCenters().catch(() => [] as CostCenter[]),
    ]);
    this.etat.set({ postes, indispensables, personnels: centres.filter((c) => !c.standard) });
  }
}
