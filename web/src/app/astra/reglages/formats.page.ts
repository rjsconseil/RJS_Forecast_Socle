import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api } from '../../core/api.service';
import { FormatsResponse, NumberFormatsService } from '../../core/number-formats';
import { exemples, FormatsSettings } from '../reglage-du-site/formats';
import { ListesStandardSettings } from '../reglage-du-site/listes-standard';
import { estReglee, ListesSystemeSettings } from '../reglage-du-site/listes-systeme';
import { ListesSystemeResponse, ListesSystemeService } from '../../core/listes';
import { chiffresDesListes, EtatDesListes, lireListes } from './listes';
import { confierRail } from './reglages-rail';
import { TextePipe } from '../../core/textes';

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

/** Chiffres des listes système : combien de listes, de valeurs, et lesquelles sont réglées. */
export function chiffresDesListesSysteme(r: ListesSystemeResponse | null) {
  const listes = r?.listes ?? [];
  const reglees = listes.filter(estReglee);
  return { total: listes.length, valeurs: listes.reduce((n, l) => n + l.valeurs.length, 0), regles: reglees.length, reglesLabels: reglees.map((l) => l.label) };
}

/**
 * Réglages › Formats et listes : deux colonnes. À gauche, comment tout le site écrit ses chiffres (formats), puis les
 * listes système (valeurs fixes dont le code dépend, libellés et ordre réglables) ; à droite,
 * les listes qu'il propose partout (postes standard, postes personnalisés du profil, postes indispensables). La bande
 * de chiffres réunit les deux.
 */
@Component({
  selector: 'astra-reglages-formats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FormatsSettings, ListesStandardSettings, ListesSystemeSettings],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      @let l = listes();
      @let s = chiffresSysteme();
      <section class="astra-kpis" aria-label="Formats et listes en place" [attr.aria-busy]="!formats() || !etat()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main" [attr.data-state]="k.regles + l.regles + s.regles ? 'set' : null"><span>Réglés ici</span><strong>{{ formats() && etat() ? k.regles + l.regles + s.regles : '—' }}</strong><small>{{ k.regles }} format(s), {{ l.regles + s.regles }} liste(s)</small></div>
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
          <div class="astra-kpi"><span>Listes système</span><strong>{{ systeme() ? s.total : '—' }}</strong><small>{{ s.valeurs }} valeurs, {{ s.regles }} réglée(s)</small></div>
        </div>
      </section>
      <div class="astra-reglages-colonnes">
        <section class="astra-reglages-colonne" aria-labelledby="colonne-formats">
          <h2 class="astra-reglages-colonne-titre" id="colonne-formats">{{ 'libelle.astra.formats.formats-des-chiffres' | texte }}</h2>
          <astra-formats [intro]="false" />
          <astra-listes-systeme (saved)="lireSysteme()" />
        </section>
        <section class="astra-reglages-colonne" aria-labelledby="colonne-listes">
          <h2 class="astra-reglages-colonne-titre" id="colonne-listes">{{ 'libelle.astra.formats.listes-du-site' | texte }}</h2>
          <astra-listes-standard [intro]="false" (saved)="lire()" />
        </section>
      </div>
    </div>

    <ng-template #rail>
      @let k = chiffres();
      @let l = listes();
      @let s = chiffresSysteme();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles || l.regles || s.regles ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.regles) {
          <p><b>{{ k.regles }} format(s) réglé(s) ici :</b> {{ k.reglesLabels.join(', ') }}. « Reprendre les formats d’origine » les remet tous.</p>
        }
        @if (l.regles) {
          <p><b>Listes réglées ici.</b> « Reprendre les listes d’origine », sous les listes, remet la liste standard et les indispensables d’origine.</p>
        }
        @if (s.regles) {
          <p><b>{{ s.regles }} liste(s) système réglée(s) :</b> {{ s.reglesLabels.join(', ') }}. « Reprendre l’origine », dans chaque liste ouverte, la remet.</p>
        }
        @if (!k.regles && !l.regles && !s.regles) {
          <p>Le site écrit ses chiffres avec les formats d’origine et propose les listes d’origine.</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>Chaque format se voit aussitôt dans l’aperçu ; l’enregistrement recharge la page pour que tout le site le prenne.</p>
        <p>Une liste système garde ses valeurs (le code en dépend) : seuls leur libellé et leur ordre se règlent, pour tout le site.</p>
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
  private readonly systemeService = inject(ListesSystemeService);
  protected readonly systeme = signal<ListesSystemeResponse | null>(null);
  protected readonly chiffresSysteme = computed(() => chiffresDesListesSysteme(this.systeme()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  async ngOnInit() {
    void this.lire();
    void this.lireSysteme();
    this.formats.set(await this.service.load());
  }

  protected async lireSysteme() {
    this.systeme.set(await this.systemeService.load());
  }

  protected async lire() {
    this.etat.set(await lireListes(this.api));
  }
}
