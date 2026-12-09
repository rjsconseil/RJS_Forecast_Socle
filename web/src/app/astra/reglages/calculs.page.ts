import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, OnInit, signal, TemplateRef, untracked, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { FigureValuePipe, PercentPipe } from '../../core/format';
import { CalculDeBase, CalculsDeBase, ControleEcrans, Period } from '../../core/models';
import { CalculDeBaseCard, familles, FILTRES_CALCULS, type FiltreCalculs } from '../reglage-du-site/calculs-de-base';
import { ReglagesControleEcrans } from './controle-ecrans';
import { confierRail } from './reglages-rail';
import { cleDeLAdresse } from './ciblage';
import { FigureLabelPipe } from '../../core/figure-labels';
import { TextePipe } from '../../core/textes';

/** Chiffres de la bande d'en-tête des calculs de base. */
export function chiffresDesCalculs(d: CalculsDeBase | null) {
  const list = d?.calculs ?? [];
  return {
    total: list.length,
    familles: new Set(list.map((c) => c.group ?? 'Autres calculs')).size,
    repris: list.filter((c) => c.repris).length,
    donnees: list.filter((c) => c.source === 'donnees').length,
    chiffres: list.filter((c) => c.source === 'chiffres').length,
    formules: list.filter((c) => c.parameter?.origin === 'administration').length,
    serveur: list.filter((c) => !!c.sorte).length,
    noms: list.filter((c) => c.label !== c.defaultLabel).length,
    inconnus: list.filter((c) => c.sorte !== 'agregat' && c.evaluation?.value === null).length,
    occurrences: list.reduce((n, c) => n + c.occurrences, 0),
  };
}

/**
 * Réglages › Calculs de base : la page maîtresse de la section. Tous les calculs du site, rangés par famille, avec
 * la bande de chiffres en tête ; période, filtre et recherche dans la colonne d'outils (« Affiner »).
 */
@Component({
  selector: 'astra-reglages-calculs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, FigureValuePipe, CalculDeBaseCard, ReglagesControleEcrans, PercentPipe],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.calculs.chiffres-des-calculs-de-base' | texte" [attr.aria-busy]="!data()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.calculs.calculs-du-site' | texte }}</span><strong>{{ data() ? k.total : '—' }}</strong><small>{{ 'libelle.commun.en' | texte }} {{ k.familles }} {{ 'libelle.astra.calculs.familles-dont' | texte }} {{ k.serveur }} {{ 'libelle.astra.calculs.calcules-par-le-serveur' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs.repris-au-moins-deux-fois' | texte }}</span><strong>{{ data() ? k.repris : '—' }}</strong><small>{{ k.occurrences }} {{ 'libelle.astra.calculs.occurrences-en-tout' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs.sur-les-donnees-saisies' | texte }}</span><strong>{{ data() ? k.donnees : '—' }}</strong><small>{{ 'libelle.astra.calculs.la-formule-lit-les-donnees' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs.a-partir-dautres-calculs' | texte }}</span><strong>{{ data() ? k.chiffres : '—' }}</strong><small>{{ 'libelle.astra.calculs.la-formule-reprend-des-calculs' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.formules + k.noms ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ data() ? k.formules + k.noms : '—' }}</strong><small>{{ 'libelle.astra.calculs.formule-s' | texte: { nombre: k.formules } }} {{ 'libelle.astra.calculs.nom-s' | texte: { nombre: k.noms } }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.inconnus ? 'warning' : null"><span>{{ 'libelle.astra.calculs.inconnus-sur-la-periode' | texte }}</span><strong>{{ data() ? k.inconnus : '—' }}</strong><small>{{ data()?.period?.label ?? 'Période en cours' }}</small></div>
        </div>
        @if (controle(); as c) {
          <div class="astra-kpi-group">
            <div class="astra-kpi" [attr.data-state]="c.totaux.calculs ? 'warning' : null"><span>{{ 'libelle.astra.calculs.conformite-des-ecrans' | texte }}</span><strong>{{ c.totaux.conformite | pct }}</strong><small>{{ 'libelle.astra.calculs.chiffre-s-calcule-s-a-lecran' | texte: { nombre: c.totaux.calculs } }}</small></div>
            <div class="astra-kpi" [attr.data-state]="c.totaux.champsSansNom || c.totaux.champsSansSource ? 'warning' : null"><span>{{ 'champ.couverture' | chiffre }}</span><strong>{{ c.totaux.couverture | pct }}</strong><small>{{ c.totaux.nommes }} {{ 'libelle.astra.calculs.chiffres-sur' | texte }} {{ c.totaux.affichages }}, {{ c.totaux.champs }} {{ 'libelle.astra.calculs.champs-au-dictionnaire' | texte }}</small></div>
          </div>
        }
      </section>

      @if (error()) {
        <p class="astra-calcul-error" role="alert">{{ error() }}</p>
      } @else if (!data()) {
        <p class="muted" role="status">{{ 'libelle.astra.calculs.chargement-des-calculs' | texte }}</p>
      } @else if (!groupes().length) {
        <p class="muted">{{ 'libelle.astra.calculs.aucun-calcul-ne-correspond-a-ta-recherch' | texte }}</p>
      } @else {
        <div class="astra-calculs-content" #liste>
          <nav class="astra-calculs-index" [attr.aria-label]="'libelle.astra.calculs.familles-de-calculs' | texte">
            @for (g of groupes(); track g.famille) { <a [href]="'#famille-' + $index" (click)="goTo($event, 'famille-' + $index)">{{ g.famille }} ({{ g.calculs.length }})</a> }
            @if (controle()) {
              <a href="#dictionnaire-des-champs" (click)="goTo($event, 'dictionnaire-des-champs')">{{ 'libelle.astra.calculs.dictionnaire-des-champs' | texte }}</a>
              <a href="#controle-ecrans" (click)="goTo($event, 'controle-ecrans')">{{ 'libelle.astra.calculs.controle-des-ecrans' | texte }}</a>
            }
          </nav>
          @for (g of groupes(); track g.famille) {
            <h3 class="astra-param-famille" [id]="'famille-' + $index">{{ g.famille }}</h3>
            <table class="astra-table astra-calculs-table" [attr.aria-labelledby]="'famille-' + $index">
              <thead><tr>
                <th scope="col">{{ 'libelle.astra.calculs.colonne-calcul' | texte }}</th>
                <th scope="col" class="num">{{ 'libelle.astra.calculs.colonne-valeur' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.calculs.colonne-source' | texte }}</th>
                <th scope="col" class="num">{{ 'libelle.astra.calculs.colonne-pages' | texte }}</th>
                <th scope="col" class="num">{{ 'libelle.astra.calculs.colonne-repris' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.calculs.colonne-etat' | texte }}</th>
              </tr></thead>
              <tbody>
                @for (c of g.calculs; track c.key) {
                  <tr [attr.data-reglage]="c.key" [class.is-open]="ouvert() === c.key">
                    <th scope="row">
                      <button type="button" class="astra-ensemble-toggle" [attr.aria-expanded]="ouvert() === c.key" (click)="basculer(c.key)">{{ c.label }}</button>
                      <small><code>{{ c.key }}</code></small>
                    </th>
                    <td class="num" [class.is-unknown]="c.evaluation.value === null">{{ c.evaluation.value | figureValue: c.unit : c.decimals }}</td>
                    <td>@if (c.source === 'donnees') { {{ 'libelle.astra.calculs.source-donnees' | texte }} } @else { {{ 'libelle.astra.calculs.source-calculs' | texte }} }</td>
                    <td class="num">{{ c.usages.length || '—' }}</td>
                    <td class="num">{{ c.reusedBy.length || '—' }}</td>
                    <td>
                      @if (c.sorte !== 'agregat' && c.evaluation.value === null) { <span class="astra-reglage-soon" data-state="warning">{{ 'libelle.astra.calculs.etat-inconnu' | texte }}</span> }
                      @if (regle(c)) { <span class="astra-reglage-soon">{{ 'libelle.astra.calculs.etat-regle' | texte }}</span> }
                    </td>
                  </tr>
                  @if (ouvert() === c.key) {
                    <tr class="astra-calculs-fiche"><td colspan="6">
                      <astra-calcul-de-base [calcul]="c" [periodKey]="periodKey()" [changed]="reload" />
                    </td></tr>
                  }
                }
              </tbody>
            </table>
          }
        </div>
      }
      @if (controle(); as c) {
        <div class="astra-controle">
          <astra-controle-ecrans [controle]="c" [recherche]="recherche()" />
        </div>
      } @else if (controleErreur()) {
        <p class="muted" role="status">{{ controleErreur() }}</p>
      }
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.inconnus || k.formules || k.noms ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.inconnus) {
          <p><b>{{ 'libelle.astra.calculs.calcul-s-inconnu-s-sur' | texte: { nombre: k.inconnus } }} {{ data()?.period?.label ?? 'la période' }}.</b> {{ 'libelle.astra.calculs.une-donnee-source-manque-ouvre-formule-e' | texte }}</p>
        } @else if (k.formules || k.noms) {
          <p><b>{{ 'libelle.astra.calculs.reglage-s-faits-ici' | texte: { nombre: k.formules + k.noms } }}</b> {{ 'libelle.astra.calculs.chaque-carte-reglee-propose-de-reprendre' | texte }}</p>
        } @else {
          <p>{{ 'libelle.astra.calculs.tous-les-calculs-sont-connus-sur-la-peri' | texte }}</p>
        }
        @if (controle()?.totaux?.calculs) {
          <p><b>{{ 'libelle.astra.calculs.chiffre-s-calcule-s-a-lecran' | texte: { nombre: controle()!.totaux.calculs } }}</b>{{ 'libelle.astra.calculs.hors-registre-ils-sont-listes-dans-contr' | texte }}</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <button type="button" class="btn btn-secondary" (click)="toutesOccurrences(true)">{{ 'libelle.astra.calculs.deplier-toutes-les-occurrences' | texte }}</button>
        <button type="button" class="btn btn-secondary" (click)="toutesOccurrences(false)">{{ 'libelle.astra.calculs.replier-les-occurrences' | texte }}</button>
      </section>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="calculs-periode">{{ 'libelle.commun.periode' | texte }}</label>
        <select id="calculs-periode" (change)="choosePeriod($any($event.target).value)">
          @if (!periods().length) { <option value="">{{ data()?.period?.label ?? 'Période en cours' }}</option> }
          @for (p of periods(); track p.key) { <option [value]="p.key" [selected]="p.key === periodKey()">{{ p.label }}</option> }
        </select>
        <label for="calculs-filtre">{{ 'libelle.commun.afficher' | texte }}</label>
        <select id="calculs-filtre" (change)="filtre.set($any($event.target).value)">
          @for (f of filtres; track f.value) { <option [value]="f.value" [selected]="f.value === filtre()">{{ f.label }}</option> }
        </select>
        <label for="calculs-recherche">{{ 'libelle.commun.chercher' | texte }}</label>
        <input id="calculs-recherche" type="search" [placeholder]="'libelle.astra.calculs.nom-famille-champ-ou-ecran' | texte" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
        @if (data(); as d) { <p role="status">{{ compte() }} {{ 'libelle.commun.sur' | texte }} {{ d.calculs.length }} {{ 'libelle.astra.calculs.calculs-affiches' | texte }}</p> }
      </section>
    </ng-template>
  `,
})
export class ReglagesCalculsPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly filtres = FILTRES_CALCULS;
  protected readonly data = signal<CalculsDeBase | null>(null);
  protected readonly controle = signal<ControleEcrans | null>(null);
  protected readonly controleErreur = signal<string | null>(null);
  protected readonly periods = signal<Period[]>([]);
  protected readonly periodKey = signal<string | undefined>(undefined);
  protected readonly error = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly filtre = signal<FiltreCalculs>('tous');
  protected readonly groupes = computed(() => familles(this.data()?.calculs ?? [], this.recherche(), this.filtre()));
  protected readonly compte = computed(() => this.groupes().reduce((n, g) => n + g.calculs.length, 0));
  protected readonly chiffres = computed(() => chiffresDesCalculs(this.data()));
  private readonly liste = viewChild<ElementRef<HTMLElement>>('liste');

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');
  /** Le calcul dont la fiche est ouverte sous sa ligne (un seul à la fois). */
  protected readonly ouvert = signal<string | null>(null);
  /** Un calcul visé par l'adresse (`?cle=`) ouvre sa fiche. */
  private readonly cible = cleDeLAdresse();

  constructor() {
    confierRail(this.railTpl);
    effect(() => {
      const cle = this.cible();
      if (cle && this.data()?.calculs.some((c) => c.key === cle)) untracked(() => this.ouvert.set(cle));
    });
  }

  protected basculer(cle: string) {
    this.ouvert.set(this.ouvert() === cle ? null : cle);
  }

  /** Réglé dans Réglages : formule ou nom changés. */
  protected regle(c: CalculDeBase): boolean {
    return c.parameter?.origin === 'administration' || c.label !== c.defaultLabel;
  }

  protected readonly reload = async () => {
    try {
      const d = await this.api.calculsDeBase(this.periodKey());
      this.data.set(d);
      if (!this.periodKey() && d.period) this.periodKey.set(d.period.key);
      this.error.set(null);
    } catch (e) {
      this.error.set('Les calculs n’ont pas pu être lus : ' + toApiError(e).message);
    }
  };

  async ngOnInit() {
    void this.api.controleEcrans().then(
      (c) => this.controle.set(c),
      (e) => this.controleErreur.set('Le contrôle des écrans n’a pas pu être lu : ' + toApiError(e).message),
    );
    await this.reload();
    try {
      this.periods.set((await this.api.metricPeriods()).periods);
    } catch {
      // Sans liste des périodes, les calculs restent montrés sur la période en cours.
    }
  }

  protected choosePeriod(key: string) {
    this.periodKey.set(key || undefined);
    void this.reload();
  }

  protected toutesOccurrences(open: boolean) {
    this.liste()?.nativeElement.querySelectorAll<HTMLDetailsElement>('details.astra-calcul-where').forEach((d) => (d.open = open));
  }

  protected goTo(event: Event, id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    event.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
