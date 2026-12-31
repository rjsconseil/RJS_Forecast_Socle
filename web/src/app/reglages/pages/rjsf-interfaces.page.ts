import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { ContenuDUneInterface, TermeEnVigueur, TexteDeLInterface } from '../../core/models';
import { MotDuFork, TextePipe, TextesDuSiteService } from '../../core/rjsf-texte';
import { confierRail, ReglagesCadre } from './reglages-rail';
import { RjsfTexteDonnees } from './rjsf-donnees';
import { inputValue, inputChecked } from '../../shared/dom-events';

/** Où en est un contenu dans le fork : il suit le standard, il le réécrit, ou il est propre à l'interface. */
export type EtatDansLeFork = 'herite' | 'reecrit' | 'propre';
export interface TexteDuFork { cle: string; famille: string; standard: string | null; texte: string; etat: EtatDansLeFork }
export interface MotDansLeFork { cle: string; standard: TermeEnVigueur; mot: MotDuFork; etat: EtatDansLeFork }
export type VueDuFork = 'textes' | 'mots';

/** Le libellé de chaque état d'un contenu dans le fork (clés du catalogue). */
const ETATS: Record<EtatDansLeFork, string> = {
  herite: 'libelle.astra.rjsf-interfaces.etat-herite',
  reecrit: 'libelle.astra.rjsf-interfaces.etat-reecrit',
  propre: 'libelle.astra.rjsf-interfaces.etat-propre',
};

/** Nombre de lignes montrées avant « Voir plus » (le standard compte plusieurs milliers de textes). */
export const LIGNES_MONTREES = 30;

/**
 * Les textes d'une interface : tout le contenu standard (hérité, ou réécrit par le fork), puis ses textes propres.
 * `fork` : les différences du fork (clé → texte).
 */
export function textesDuFork(standard: readonly TexteDeLInterface[], propres: ContenuDUneInterface['propres'], fork: Readonly<Record<string, string>>): TexteDuFork[] {
  return [
    ...propres.map((p) => ({ cle: p.cle, famille: p.famille, standard: null, texte: fork[p.cle] ?? p.texte, etat: 'propre' as const })),
    ...standard.map((t) => (Object.hasOwn(fork, t.cle)
      ? { cle: t.cle, famille: t.famille, standard: t.texte, texte: fork[t.cle], etat: 'reecrit' as const }
      : { cle: t.cle, famille: t.famille, standard: t.texte, texte: t.texte, etat: 'herite' as const })),
  ];
}

/** Les mots du dictionnaire d'une interface : chaque terme standard, hérité ou réécrit par le fork. */
export function motsDuFork(standard: readonly TermeEnVigueur[], fork: Readonly<Record<string, MotDuFork>>): MotDansLeFork[] {
  return standard.map((t) => (Object.hasOwn(fork, t.cle)
    ? { cle: t.cle, standard: t, mot: fork[t.cle], etat: 'reecrit' as const }
    : { cle: t.cle, standard: t, mot: { mot: t.mot, genre: t.genre, ...(t.pluriel ? { pluriel: t.pluriel } : {}) }, etat: 'herite' as const }));
}

/**
 * Un texte saisi dans le fork : identique au standard, il n'est pas gardé (le fork ne recopie jamais le standard) ;
 * sinon il devient une différence. Un texte propre à l'interface est toujours gardé.
 */
export function avecTexte(fork: Readonly<Record<string, string>>, cle: string, texte: string, standard: string | null): Record<string, string> {
  const suite = { ...fork };
  if (standard !== null && texte === standard) delete suite[cle];
  else suite[cle] = texte;
  return suite;
}

/** Un mot saisi dans le fork : identique au terme standard, il n'est pas gardé ; sinon il devient une différence. */
export function avecMot(fork: Readonly<Record<string, MotDuFork>>, standard: TermeEnVigueur, mot: MotDuFork): Record<string, MotDuFork> {
  const suite = { ...fork };
  const pareil = mot.mot === standard.mot && (mot.genre ?? standard.genre) === standard.genre && (mot.pluriel || undefined) === (standard.pluriel || undefined);
  if (pareil) delete suite[standard.cle];
  else suite[standard.cle] = { mot: mot.mot, ...(mot.genre ? { genre: mot.genre } : {}), ...(mot.pluriel ? { pluriel: mot.pluriel } : {}) };
  return suite;
}

/** Garde les lignes qui répondent à la recherche (clé, texte, texte standard) et, au besoin, celles qui diffèrent. */
export function filtrer<T extends { cle: string; etat: EtatDansLeFork }>(lignes: readonly T[], texte: (l: T) => string, recherche: string, differences: boolean): T[] {
  const q = recherche.trim().toLowerCase();
  return lignes.filter((l) => (!differences || l.etat !== 'herite') && (!q || `${l.cle} ${texte(l)}`.toLowerCase().includes(q)));
}

/**
 * Réglages › RJSF TM › Contenus des interfaces : le contenu standard (BPM-Astra) et le fork de chaque interface
 * spécifique (api/src/produit/textes/contenus/<interface>/). Un fork part de tout le contenu standard et ne garde
 * que ses différences : ses textes propres, les textes et les mots du dictionnaire qu'il réécrit. Tout le reste suit
 * le standard en vigueur.
 */
@Component({
  selector: 'astra-reglages-rjsf-interfaces',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <div class="astra-page astra-reglages-page">
      @let i = interface();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-interfaces.chiffres' | texte" [attr.aria-busy]="!donnees.donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.rjsf-interfaces.interfaces-specifiques' | texte }}</span><strong>{{ donnees.donnees() ? interfaces().length : '—' }}</strong><small>{{ 'libelle.astra.rjsf-interfaces.plus-le-standard' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-interfaces.textes-propres' | texte }}</span><strong>{{ i ? i.propres.length : '—' }}</strong><small>{{ 'libelle.astra.rjsf-interfaces.absents-du-standard' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-interfaces.textes-reecrits' | texte }}</span><strong>{{ i ? textesReecrits() : '—' }}</strong><small>{{ 'libelle.astra.rjsf-interfaces.le-reste-suit-le-standard' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-interfaces.mots-reecrits' | texte }}</span><strong>{{ i ? motsReecrits() : '—' }}</strong><small>{{ 'libelle.astra.rjsf-interfaces.termes-du-dictionnaire' | texte }}</small></div>
        </div>
      </section>

      @if (donnees.erreur(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (error(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (info(); as m) { <p class="muted" role="status">{{ m }}</p> }
      @if (!donnees.donnees() && !donnees.erreur()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      <section class="astra-rjsf-explication" aria-labelledby="interfaces-quoi">
        <h2 id="interfaces-quoi" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-interfaces.titre' | texte }}</h2>
        <p>{{ 'libelle.astra.rjsf-interfaces.explication' | texte }}</p>
        <p class="muted"><code>api/src/produit/textes/contenus/standard/</code> · <code>api/src/produit/textes/contenus/&lt;interface&gt;/</code></p>
      </section>

      @if (donnees.donnees() && !interfaces().length) { <p class="muted">{{ 'libelle.astra.rjsf-interfaces.aucune-interface' | texte }}</p> }

      @if (i) {
        <div class="astra-reglages-bascule" role="group" [attr.aria-label]="'libelle.astra.rjsf-interfaces.contenu-montre' | texte">
          <button type="button" class="btn" [class.btn-primary]="vue() === 'textes'" [attr.aria-pressed]="vue() === 'textes'" (click)="montrer('textes')">{{ 'libelle.astra.rjsf-interfaces.vue-textes' | texte }}</button>
          <button type="button" class="btn" [class.btn-primary]="vue() === 'mots'" [attr.aria-pressed]="vue() === 'mots'" (click)="montrer('mots')">{{ 'libelle.astra.rjsf-interfaces.vue-mots' | texte }}</button>
        </div>

        @if (vue() === 'textes') {
          @let lignes = textesFiltres();
          <table class="astra-table astra-calculs-table astra-rjsf-interfaces" [attr.aria-label]="'libelle.astra.rjsf-interfaces.vue-textes' | texte">
            <thead><tr>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.cle' | texte }}</th>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.texte-dans' | texte: { interface: i.label } }}</th>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.etat' | texte }}</th>
            </tr></thead>
            <tbody>
              @for (l of lignes.slice(0, limite()); track l.cle) {
                <tr [attr.data-reglage]="l.cle" [attr.data-etat]="l.etat">
                  <th scope="row"><code>{{ l.cle }}</code><br /><small class="muted">{{ l.famille }}</small></th>
                  <td>
                    <textarea rows="2" [attr.aria-label]="l.cle" [value]="l.texte" [disabled]="busy()" (change)="setTexte(l, inputValue($event))"></textarea>
                    @if (l.etat === 'reecrit') { <small class="muted">{{ 'libelle.astra.rjsf-interfaces.standard' | texte: { texte: l.standard ?? '' } }}</small> }
                  </td>
                  <td>
                    {{ etatLibelle(l.etat) | texte }}
                    @if (l.etat === 'reecrit') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="revenirTexte(l.cle)">{{ 'libelle.astra.rjsf-interfaces.revenir-au-standard' | texte }}</button> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
          @if (lignes.length > limite()) {
            <button type="button" class="btn btn-secondary" (click)="limite.set(limite() + pas)">{{ 'libelle.astra.rjsf-interfaces.voir-plus' | texte: { nombre: lignes.length - limite() } }}</button>
          }
        } @else {
          <table class="astra-table astra-calculs-table astra-rjsf-interfaces" [attr.aria-label]="'libelle.astra.rjsf-interfaces.vue-mots' | texte">
            <thead><tr>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.cle' | texte }}</th>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.mot-dans' | texte: { interface: i.label } }}</th>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.pluriel' | texte }}</th>
              <th scope="col">{{ 'libelle.astra.rjsf-interfaces.etat' | texte }}</th>
            </tr></thead>
            <tbody>
              @for (m of motsFiltres(); track m.cle) {
                <tr [attr.data-reglage]="m.cle" [attr.data-etat]="m.etat">
                  <th scope="row"><code>{{ m.cle }}</code></th>
                  <td>
                    <input type="text" [attr.aria-label]="m.cle" [value]="m.mot.mot" [disabled]="busy()" (change)="setMot(m, { mot: inputValue($event), genre: m.mot.genre, pluriel: m.mot.pluriel })" />
                    @if (m.etat === 'reecrit') { <small class="muted">{{ 'libelle.astra.rjsf-interfaces.standard' | texte: { texte: m.standard.mot } }}</small> }
                  </td>
                  <td><input type="text" [attr.aria-label]="m.cle + ' pluriel'" [value]="m.mot.pluriel ?? ''" [disabled]="busy()" (change)="setMot(m, { mot: m.mot.mot, genre: m.mot.genre, pluriel: inputValue($event) || undefined })" /></td>
                  <td>
                    {{ etatLibelle(m.etat) | texte }}
                    @if (m.etat === 'reecrit') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="revenirMot(m.cle)">{{ 'libelle.astra.rjsf-interfaces.revenir-au-standard' | texte }}</button> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      }
    </div>

    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        @if (interfaces().length > 1) {
          <label for="interfaces-choix">{{ 'libelle.astra.rjsf-interfaces.interface' | texte }}</label>
          <select id="interfaces-choix" (change)="choisir(inputValue($event))">
            @for (x of interfaces(); track x.id) { <option [value]="x.id" [selected]="x.id === interfaceId()">{{ x.label }}</option> }
          </select>
        } @else if (interface(); as x) {
          <p><b>{{ 'libelle.astra.rjsf-interfaces.interface' | texte }}</b> {{ x.label }}</p>
        }
        <label for="interfaces-recherche">{{ 'libelle.astra.rjsf-interfaces.chercher' | texte }}</label>
        <input id="interfaces-recherche" type="search" [value]="recherche()" (input)="chercher(inputValue($event))" />
        <label><input type="checkbox" [checked]="differences()" (change)="seulementLesDifferences(inputChecked($event))" /> {{ 'libelle.astra.rjsf-interfaces.seulement-les-differences' | texte }}</label>
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <button type="button" class="btn btn-primary" [disabled]="busy() || lectureSeule() || !changements()" (click)="enregistrer()">{{ 'libelle.astra.rjsf-interfaces.enregistrer' | texte }}</button>
        <button type="button" class="btn btn-secondary" [disabled]="busy() || !changements()" (click)="annuler()">{{ 'libelle.astra.rjsf-interfaces.annuler' | texte }}</button>
      </section>
    </ng-template>
  `,
})
export class ReglagesRjsfInterfacesPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  protected readonly donnees = inject(RjsfTexteDonnees);
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  protected readonly pas = LIGNES_MONTREES;
  protected readonly limite = signal(LIGNES_MONTREES);
  protected readonly vue = signal<VueDuFork>('textes');
  protected readonly recherche = signal('');
  protected readonly differences = signal(false);
  protected readonly choisie = signal<string | null>(null);
  protected readonly busy = signal(false);
  /** Lecture seule : chercher et exporter restent possibles, pas écrire. */
  protected readonly lectureSeule = inject(ReglagesCadre, { optional: true })?.lectureSeule ?? signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  /** Les différences en cours de saisie (null : celles enregistrées). */
  protected readonly brouillonTextes = signal<Record<string, string> | null>(null);
  protected readonly brouillonMots = signal<Record<string, MotDuFork> | null>(null);

  protected readonly interfaces = computed(() => this.donnees.donnees()?.contenusDesInterfaces?.interfaces ?? []);
  protected readonly interface = computed(() => this.interfaces().find((x) => x.id === this.choisie()) ?? this.interfaces()[0] ?? null);
  protected readonly interfaceId = computed(() => this.interface()?.id ?? null);
  private readonly textesEnregistres = computed(() => Object.fromEntries((this.interface()?.textes.value ?? []).map((x) => [x.cle, x.texte])));
  private readonly motsEnregistres = computed(() => Object.fromEntries((this.interface()?.mots.value ?? []).map(({ cle, ...m }) => [cle, m as MotDuFork])));
  protected readonly forkTextes = computed(() => this.brouillonTextes() ?? this.textesEnregistres());
  protected readonly forkMots = computed(() => this.brouillonMots() ?? this.motsEnregistres());
  protected readonly textes = computed(() => {
    const i = this.interface();
    return i ? textesDuFork(this.donnees.donnees()?.textesDeLInterface.textes ?? [], i.propres, this.forkTextes()) : [];
  });
  protected readonly mots = computed(() => motsDuFork(this.donnees.donnees()?.termes ?? [], this.forkMots()));
  protected readonly textesFiltres = computed(() => filtrer(this.textes(), (l) => `${l.texte} ${l.standard ?? ''}`, this.recherche(), this.differences()));
  protected readonly motsFiltres = computed(() => filtrer(this.mots(), (m) => `${m.mot.mot} ${m.standard.mot}`, this.recherche(), this.differences()));
  protected readonly textesReecrits = computed(() => this.textes().filter((l) => l.etat === 'reecrit').length);
  protected readonly motsReecrits = computed(() => this.mots().filter((m) => m.etat === 'reecrit').length);
  protected readonly changements = computed(() => this.brouillonTextes() !== null || this.brouillonMots() !== null);
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  ngOnInit(): void {
    void this.donnees.charger();
  }

  protected etatLibelle(etat: EtatDansLeFork): string {
    return ETATS[etat];
  }

  protected choisir(id: string) {
    this.choisie.set(id);
    this.annuler();
  }
  protected montrer(vue: VueDuFork) {
    this.vue.set(vue);
    this.limite.set(LIGNES_MONTREES);
  }
  protected chercher(q: string) {
    this.recherche.set(q);
    this.limite.set(LIGNES_MONTREES);
  }
  protected seulementLesDifferences(oui: boolean) {
    this.differences.set(oui);
    this.limite.set(LIGNES_MONTREES);
  }

  protected setTexte(l: TexteDuFork, texte: string) {
    this.brouillonTextes.set(avecTexte(this.forkTextes(), l.cle, texte, l.standard));
  }
  protected revenirTexte(cle: string) {
    const suite = { ...this.forkTextes() };
    delete suite[cle];
    this.brouillonTextes.set(suite);
  }
  protected setMot(m: MotDansLeFork, mot: MotDuFork) {
    if (!mot.mot.trim()) return;
    this.brouillonMots.set(avecMot(this.forkMots(), m.standard, mot));
  }
  protected revenirMot(cle: string) {
    const suite = { ...this.forkMots() };
    delete suite[cle];
    this.brouillonMots.set(suite);
  }

  protected annuler() {
    this.brouillonTextes.set(null);
    this.brouillonMots.set(null);
  }

  protected async enregistrer() {
    const i = this.interface();
    if (!i || !this.changements()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const textes = this.brouillonTextes();
      const mots = this.brouillonMots();
      if (textes) await this.api.setParameter(i.textes.key, { value: Object.entries(textes).map(([cle, texte]) => ({ cle, texte })), expectedRevision: i.textes.revision });
      // Déjà enregistrés : si les mots sont refusés ensuite, ils ne repartent pas avec une version dépassée.
      this.brouillonTextes.set(null);
      if (mots) await this.api.setParameter(i.mots.key, { value: Object.entries(mots).map(([cle, m]) => ({ cle, ...m })), expectedRevision: i.mots.revision });
      this.annuler();
      await this.textesDuSite.load();
      await this.donnees.relire();
      this.info.set('Enregistré.');
    } catch (e) {
      this.info.set(null);
      await this.donnees.relire().catch(() => undefined);
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }
}
