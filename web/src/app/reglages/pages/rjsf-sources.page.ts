import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { SourceDuContenu, SourcesDuContenu } from '../../core/models';
import { TEXTES_DE_TOUT_LE_SITE, TextePipe } from '../../core/rjsf-texte';
import { PageReglagesSlug, REGLAGES_PAGES, reglagesUrl } from '../../platform/reglage-du-site';
import { confierRail } from './reglages-rail';
import { cleDeLAdresse } from './ciblage';
import { UtiliseSur } from './utilise-sur';
import { inputValue } from '../../shared/dom-events';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type TexteSource = SourcesDuContenu['textes'][number];

/** Textes qui répondent à la recherche (clé, texte, expression) et, s'il est choisi, au filtre de source. */
export function textesFiltres(textes: readonly TexteSource[], recherche: string, source: SourceDuContenu | '') {
  const q = plie(recherche.trim());
  return textes.filter((t) => (!source || t.sources.includes(source))
    && (!q || plie(`${t.cle} ${TEXTES_DE_TOUT_LE_SITE[t.cle] ?? ''} ${t.valeurs.flatMap((v) => v.appels.map((a) => a.expression)).join(' ')}`).includes(q)));
}

/** Chiffres de la bande d'en-tête. */
export function chiffresDesSources(s: SourcesDuContenu | null) {
  const n = (cle: SourceDuContenu) => s?.sources.find((x) => x.cle === cle)?.textes ?? 0;
  return {
    textes: s?.totaux.textes ?? 0,
    statiques: s?.totaux.statiques ?? 0,
    avecValeurs: s?.totaux.avecValeurs ?? 0,
    termes: n('terme'),
    ecran: n('ecran'),
  };
}

/** Nom de la page de Réglages qui pilote une source. */
const nomDeLaPage = (slug: string) => REGLAGES_PAGES.find((p) => p.slug === slug)?.label ?? slug;

/**
 * Réglages › RJSF TM › Sources du contenu : d'où vient chaque morceau d'un texte du site (statique, terme standard,
 * valeur saisie, lue en base, calculée, comptée par l'écran, format, accord) et la page de Réglages qui le pilote.
 * RJSF TM s'appuie sur la classification du contenu faite par Réglages : Calculs (formules, champs calculés et saisis,
 * contrôle des écrans), Écriture (formats, listes, vocabulaire, textes).
 */
@Component({
  selector: 'astra-reglages-rjsf-sources',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, UtiliseSur],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-sources.chiffres' | texte" [attr.aria-busy]="!sources()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.rjsf-sources.textes' | texte }}</span><strong>{{ sources() ? k.textes : '—' }}</strong><small>{{ 'libelle.astra.rjsf-sources.au-catalogue' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-sources.statiques' | texte }}</span><strong>{{ sources() ? k.statiques : '—' }}</strong><small>{{ 'libelle.astra.rjsf-sources.sans-trou' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-sources.avec-valeurs' | texte }}</span><strong>{{ sources() ? k.avecValeurs : '—' }}</strong><small>{{ 'libelle.astra.rjsf-sources.donnees-du-moment' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.ecran ? 'warning' : null"><span>{{ 'libelle.astra.rjsf-sources.comptes-par-l-ecran' | texte }}</span><strong>{{ sources() ? k.ecran : '—' }}</strong><small>{{ 'libelle.astra.rjsf-sources.a-faire-passer-par-le-registre' | texte }}</small></div>
        </div>
      </section>

      @if (erreur(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (sources(); as s) {
        <section class="astra-rjsf-sources-chaine" [attr.aria-label]="'libelle.astra.rjsf-sources.la-chaine' | texte">
          <h3 class="astra-param-famille">{{ 'libelle.astra.rjsf-sources.la-chaine' | texte }}</h3>
          <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-sources.introduction' | texte }}</p>
          <ol class="astra-rjsf-sources-liste">
            @for (x of s.sources; track x.cle) {
              <li [attr.data-source]="x.cle" [class.is-active]="filtre() === x.cle">
                <button type="button" class="astra-rjsf-source-pastille" [attr.data-source]="x.cle" [attr.aria-pressed]="filtre() === x.cle" (click)="choisir(x.cle)">{{ x.label }}</button>
                <strong>{{ 'libelle.astra.rjsf-sources.n-textes' | texte: { nombre: x.textes } }}</strong>
                <small>{{ x.lead }}</small>
                <a [routerLink]="url(x.reglage)">{{ 'libelle.astra.rjsf-sources.regler-dans' | texte: { page: nomDeLaPage(x.reglage) } }}</a>
              </li>
            }
          </ol>
        </section>

        @let liste = filtres();
        <h3 class="astra-param-famille" id="textes-a-trous">{{ 'libelle.astra.rjsf-sources.textes-a-trous' | texte: { nombre: liste.length } }}</h3>
        @if (liste.length) {
          <div class="astra-historique-scroll">
            <table class="astra-historique-table astra-controle-table astra-rjsf-sources-table" [attr.aria-label]="'libelle.astra.rjsf-sources.tableau' | texte">
              <thead><tr>
                <th scope="col">{{ 'libelle.astra.rjsf-sources.texte' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.rjsf-sources.sources' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.rjsf-sources.valeurs' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.rjsf-sources.pages' | texte }}</th>
              </tr></thead>
              <tbody>
                @for (t of liste.slice(0, limite()); track t.cle) {
                  <tr [attr.data-texte]="t.cle" [attr.data-reglage]="t.cle">
                    <td><code>{{ t.cle }}</code><small>{{ brut(t.cle) }}</small></td>
                    <td>
                      @for (c of t.sources; track c) { <span class="astra-rjsf-source-pastille" [attr.data-source]="c">{{ label(c) }}</span> }
                      @if (t.termes.length) { <small>{{ t.termes.join(', ') }}</small> }
                    </td>
                    <td>
                      @if (!t.valeurs.length && !t.noms?.length) { <span class="muted">—</span> }
                      <ul class="astra-rjsf-sources-valeurs">
                        @for (v of t.valeurs; track v.nom) {
                          <li>
                            <code>{{ '{' + v.nom + '}' }}</code>
                            @for (c of v.sources; track c) { <span class="astra-rjsf-source-pastille" [attr.data-source]="c">{{ label(c) }}</span> }
                            @if (v.formats.length) { <small>{{ 'libelle.astra.rjsf-sources.format' | texte: { formats: v.formats.join(', ') } }}</small> }
                            @if (v.liste) { <small>{{ 'libelle.astra.rjsf-sources.liste' | texte: { liste: v.liste } }}</small> }
                            <details class="astra-controle-details"><summary>{{ 'libelle.astra.rjsf-sources.appels' | texte: { nombre: v.appels.length } }}</summary>
                              <ul>@for (a of v.appels; track $index) { <li><code>{{ a.expression }}</code><small>{{ a.detail }} · {{ a.fichier }}:{{ a.ligne }}</small></li> }</ul>
                            </details>
                          </li>
                        }
                        @for (n of t.noms ?? []; track n.cle) {
                          <li data-nom><code>{{ '{nom:' + n.cle + '}' }}</code>
                            <span class="astra-rjsf-source-pastille" [attr.data-source]="n.source">{{ label(n.source) }}</span>
                            <small>{{ 'libelle.astra.rjsf-sources.nom-regle' | texte }}</small>
                          </li>
                        }
                      </ul>
                    </td>
                    <td><astra-utilise-sur [cle]="t.cle" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (liste.length > limite()) {
            <button type="button" class="btn btn-secondary" (click)="limite.set(liste.length)">{{ 'libelle.astra.rjsf-sources.tout-afficher' | texte: { nombre: liste.length } }}</button>
          }
        } @else { <p class="muted">{{ 'libelle.astra.rjsf-sources.aucun-texte' | texte }}</p> }
      } @else if (!erreur()) {
        <p class="muted" role="status">{{ 'libelle.astra.rjsf-sources.chargement' | texte }}</p>
      }
    </div>
    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="sources-recherche">{{ 'libelle.commun.chercher' | texte }}</label>
        <input id="sources-recherche" type="search" [placeholder]="'libelle.astra.rjsf-sources.cle-texte-ou-expression' | texte" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
        <label for="sources-filtre">{{ 'libelle.astra.rjsf-sources.source' | texte }}</label>
        <select id="sources-filtre" (change)="filtre.set(inputValue($event))">
          <option value="" [selected]="!filtre()">{{ 'libelle.astra.rjsf-sources.toutes' | texte }}</option>
          @for (x of sources()?.sources ?? []; track x.cle) { <option [value]="x.cle" [selected]="filtre() === x.cle">{{ x.label }}</option> }
        </select>
      </section>
    </ng-template>
  `,
})
export class ReglagesRjsfSourcesPage implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly api = inject(Api);
  protected readonly sources = signal<SourcesDuContenu | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly filtre = signal<SourceDuContenu | ''>('');
  protected readonly limite = signal(60);
  protected readonly chiffres = computed(() => chiffresDesSources(this.sources()));
  protected readonly filtres = computed(() => textesFiltres(this.sources()?.textes ?? [], this.recherche(), this.filtre()));
  private readonly labels = computed(() => new Map((this.sources()?.sources ?? []).map((s) => [s.cle, s.label])));
  protected readonly nomDeLaPage = nomDeLaPage;
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');
  /** Un texte visé par l'adresse (`?cle=`, depuis Textes des pages) : la recherche le montre seul. */
  private readonly cible = cleDeLAdresse();

  constructor() {
    confierRail(this.rail);
  }

  async ngOnInit() {
    const cle = this.cible();
    if (cle) this.recherche.set(cle);
    try {
      this.sources.set(await this.api.sourcesDuContenu());
    } catch (e) {
      this.erreur.set('Les sources du contenu n’ont pas pu être lues : ' + toApiError(e).message);
    }
  }

  protected label(c: SourceDuContenu) {
    return this.labels().get(c) ?? c;
  }
  protected brut(cle: string) {
    return TEXTES_DE_TOUT_LE_SITE[cle] ?? '';
  }
  protected url(slug: string) {
    return reglagesUrl(slug as PageReglagesSlug);
  }
  protected choisir(c: SourceDuContenu) {
    this.filtre.update((f) => (f === c ? '' : c));
  }
}
