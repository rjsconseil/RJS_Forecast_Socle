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
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.formats.formats-et-listes-en-place' | texte" [attr.aria-busy]="!formats() || !etat()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main" [attr.data-state]="k.regles + l.regles + s.regles ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ formats() && etat() ? k.regles + l.regles + s.regles : '—' }}</strong><small>{{ 'libelle.astra.formats.format-s' | texte: { nombre: k.regles } }} {{ 'libelle.astra.formats.liste-s' | texte: { nombre: l.regles + s.regles } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.tableaux-et-saisies' | texte }}</span><strong>{{ k.tableau }}</strong><small>{{ 'libelle.astra.formats.montant-de-10-266-12' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.grandes-cartes' | texte }}</span><strong>{{ k.carte }}</strong><small>{{ 'libelle.astra.formats.le-meme-montant' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.pourcentages' | texte }}</span><strong>{{ k.pourcentage }}</strong><small>{{ 'libelle.astra.formats.un-taux-de-20-53' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.postes-standard' | texte }}</span><strong>{{ etat() ? l.standard : '—' }}</strong><small>{{ l.entrees }} {{ 'libelle.astra.formats.dentree' | texte }} {{ l.depenses }} {{ 'libelle.astra.formats.de-depense' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.postes-personnalises' | texte }}</span><strong>{{ etat() ? l.personnels : '—' }}</strong><small>{{ 'libelle.astra.formats.ajoutes-par-le-profil' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.indispensables' | texte }}</span><strong>{{ etat() ? l.indispensables : '—' }}</strong><small>{{ 'libelle.astra.formats.se-loger-se-nourrir' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.formats.listes-systeme' | texte }}</span><strong>{{ systeme() ? s.total : '—' }}</strong><small>{{ s.valeurs }} {{ 'libelle.astra.formats.valeurs' | texte }} {{ 'libelle.astra.formats.reglee-s' | texte: { nombre: s.regles } }}</small></div>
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
          <p><b>{{ 'libelle.astra.formats.format-s-regle-s-ici' | texte: { nombre: k.regles } }}</b> {{ k.reglesLabels.join(', ') }}{{ 'libelle.astra.formats.reprendre-les-formats-dorigine-les-remet' | texte }}</p>
        }
        @if (l.regles) {
          <p><b>{{ 'libelle.astra.formats.listes-reglees-ici' | texte }}</b> {{ 'libelle.astra.formats.reprendre-les-listes-dorigine-sous-les-l' | texte }}</p>
        }
        @if (s.regles) {
          <p><b>{{ 'libelle.astra.formats.liste-s-systeme-reglee-s' | texte: { nombre: s.regles } }}</b> {{ s.reglesLabels.join(', ') }}{{ 'libelle.astra.formats.reprendre-lorigine-dans-chaque-liste-ouv' | texte }}</p>
        }
        @if (!k.regles && !l.regles && !s.regles) {
          <p>{{ 'libelle.astra.formats.le-site-ecrit-ses-chiffres-avec-les-form' | texte }}</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>{{ 'libelle.astra.formats.chaque-format-se-voit-aussitot-dans-lape' | texte }}</p>
        <p>{{ 'libelle.astra.formats.une-liste-systeme-garde-ses-valeurs-le-c' | texte }}</p>
        <p>{{ 'libelle.astra.formats.un-poste-standard-se-renomme-sajoute-ou' | texte }}</p>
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
