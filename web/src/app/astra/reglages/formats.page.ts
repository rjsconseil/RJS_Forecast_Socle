import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api } from '../../core/api.service';
import { FormatsResponse, NumberFormatsService } from '../../core/number-formats';
import { exemples, FormatsSettings } from '../reglage-du-site/formats';
import { ListesStandardSettings } from '../reglage-du-site/listes-standard';
import { chiffresDesListes, EtatDesListes, lireListes } from './listes';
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

/**
 * Réglages › Formats et listes : deux colonnes. À gauche, comment tout le site écrit ses chiffres (formats) ; à droite,
 * les listes qu'il propose partout (postes standard, postes personnalisés du profil, postes indispensables). La bande
 * de chiffres réunit les deux.
 */
@Component({
  selector: 'astra-reglages-formats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormatsSettings, ListesStandardSettings],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      @let l = listes();
      <section class="astra-kpis" aria-label="Formats et listes en place" [attr.aria-busy]="!formats() || !etat()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main" [attr.data-state]="k.regles + l.regles ? 'set' : null"><span>Réglés ici</span><strong>{{ formats() && etat() ? k.regles + l.regles : '—' }}</strong><small>{{ k.regles }} format(s), {{ l.regles }} liste(s)</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>Tableaux et saisies</span><strong>{{ k.tableau }}</strong><small>Montant de 10 266,12 €</small></div>
          <div class="astra-kpi"><span>Grandes cartes</span><strong>{{ k.carte }}</strong><small>Le même montant</small></div>
          <div class="astra-kpi"><span>Pourcentages</span><strong>{{ k.pourcentage }}</strong><small>Un taux de 20,53 %</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>Postes standard</span><strong>{{ etat() ? l.standard : '—' }}</strong><small>{{ l.entrees }} d’entrée, {{ l.depenses }} de dépense</small></div>
          <div class="astra-kpi"><span>Postes personnalisés</span><strong>{{ etat() ? l.personnels : '—' }}</strong><small>Ajoutés par le profil</small></div>
          <div class="astra-kpi"><span>Indispensables</span><strong>{{ etat() ? l.indispensables : '—' }}</strong><small>Se loger, se nourrir…</small></div>
        </div>
      </section>
      <div class="astra-reglages-colonnes">
        <section class="astra-reglages-colonne" aria-labelledby="colonne-formats">
          <h2 class="astra-reglages-colonne-titre" id="colonne-formats">Formats des chiffres</h2>
          <astra-formats [intro]="false" />
        </section>
        <section class="astra-reglages-colonne" aria-labelledby="colonne-listes">
          <h2 class="astra-reglages-colonne-titre" id="colonne-listes">Listes du site</h2>
          <astra-listes-standard [intro]="false" (saved)="lire()" />
        </section>
      </div>
    </div>

    <ng-template #rail>
      @let k = chiffres();
      @let l = listes();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles || l.regles ? null : ''">
        <h2 class="astra-rail-title">Priorité</h2>
        @if (k.regles) {
          <p><b>{{ k.regles }} format(s) réglé(s) ici :</b> {{ k.reglesLabels.join(', ') }}. « Reprendre les formats d’origine » les remet tous.</p>
        }
        @if (l.regles) {
          <p><b>Listes réglées ici.</b> « Reprendre les listes d’origine », sous les listes, remet la liste standard et les indispensables d’origine.</p>
        }
        @if (!k.regles && !l.regles) {
          <p>Le site écrit ses chiffres avec les formats d’origine et propose les listes d’origine.</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">Autres actions</h2>
        <p>Chaque format se voit aussitôt dans l’aperçu ; l’enregistrement recharge la page pour que tout le site le prenne.</p>
        <p>Un poste standard se renomme, s’ajoute ou se retire pour tous les profils. Un poste personnalisé appartient à son profil : il se règle ici seulement comme indispensable ou non.</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesFormatsPage implements OnInit {
  private readonly service = inject(NumberFormatsService);
  private readonly api = inject(Api);
  protected readonly formats = signal<FormatsResponse | null>(null);
  protected readonly etat = signal<EtatDesListes | null>(null);
  protected readonly chiffres = computed(() => chiffresDesFormats(this.formats()));
  protected readonly listes = computed(() => chiffresDesListes(this.etat()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  async ngOnInit() {
    void this.lire();
    this.formats.set(await this.service.load());
  }

  protected async lire() {
    this.etat.set(await lireListes(this.api));
  }
}
