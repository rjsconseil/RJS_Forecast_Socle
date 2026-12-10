import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { FigureLabels } from '../../core/figure-labels';
import { ChampSaisi, ChampsSaisis } from '../../core/models';
import { TextePipe } from '../../core/textes';
import { reglagesUrl } from '../../platform/reglage-du-site';
import { CalculsDecoupage } from './calculs-decoupage';
import { confierRail } from './reglages-rail';
import { adresseOuvrable } from './utilise-sur';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Les pages du site où l'on saisit une entrée, sans doublon (une page peut porter plusieurs blocs qui la demandent). */
export function pagesDeLaSaisie(c: Pick<ChampSaisi, 'ecrans'>) {
  const pages = new Map<string, { url: string; label: string; blocs: { composant: string; titreCle: string | null }[] }>();
  for (const e of c.ecrans) {
    for (const p of e.pages) {
      const page = pages.get(p.url) ?? { url: p.url, label: p.label, blocs: [] };
      const composant = e.composant ?? e.fichier;
      if (!page.blocs.some((b) => b.composant === composant)) page.blocs.push({ composant, titreCle: e.titreCle });
      pages.set(p.url, page);
    }
  }
  return [...pages.values()];
}

/** Entrées qui répondent à la recherche (nom, champ, description, valeurs, pages). */
export function saisiesFiltrees(champs: ChampSaisi[], recherche: string) {
  const q = plie(recherche.trim());
  if (!q) return champs;
  return champs.filter((c) =>
    plie(`${c.nom ?? ''} ${c.champ} ${c.description ?? ''} ${c.typeLabel} ${c.valeursPossibles} ${pagesDeLaSaisie(c).map((p) => p.label).join(' ')}`).includes(q));
}

/** Chiffres de la bande d'en-tête des champs saisis. */
export function chiffresDesSaisies(s: ChampsSaisis | null, regles: number) {
  return {
    champs: s?.totaux.champs ?? 0,
    relies: s?.totaux.reliesAuxCalculs ?? 0,
    pages: s?.totaux.pages ?? 0,
    sansEcran: s?.totaux.sansEcran ?? 0,
    regles,
  };
}

/**
 * Réglages › Calculs › Champs saisis : l'équivalent du dictionnaire des champs pour ce que le site demande à
 * l'utilisateur au lieu de le calculer. Nom et description réglables ; un nombre saisi qui sert de source à un calcul
 * garde un seul nom, celui du champ calculé, si bien que le renommer ici le renomme aussi dans les calculs.
 */
@Component({
  selector: 'astra-reglages-calculs-saisis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, CalculsDecoupage],
  template: `
    <div class="astra-page astra-reglages-page">
      <astra-calculs-decoupage courante="calculs-saisis" />
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.calculs-saisis.chiffres' | texte" [attr.aria-busy]="!saisies()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.calculs-saisis.entrees' | texte }}</span><strong>{{ saisies() ? k.champs : '—' }}</strong><small>{{ 'libelle.astra.calculs-saisis.demandees-a-l-utilisateur' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs-saisis.sources-de-calcul' | texte }}</span><strong>{{ saisies() ? k.relies : '—' }}</strong><small>{{ 'libelle.astra.calculs-saisis.meme-nom-que-le-champ-calcule' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs-saisis.pages' | texte }}</span><strong>{{ saisies() ? k.pages : '—' }}</strong><small>{{ 'libelle.astra.calculs-saisis.ou-l-on-saisit' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ saisies() ? k.regles : '—' }}</strong><small>{{ 'libelle.astra.calculs-saisis.noms-ou-descriptions-changes' | texte }}</small></div>
        </div>
      </section>
      @if (saisies()) {
        @let liste = filtrees();
        <p class="astra-controle-lead">{{ 'libelle.astra.calculs-saisis.introduction' | texte }}</p>
        @if (liste.length) {
          <div class="astra-historique-scroll">
            <table class="astra-historique-table astra-controle-table astra-saisies-table" [attr.aria-label]="'libelle.astra.calculs-saisis.tableau' | texte">
              <thead><tr>
                <th scope="col">{{ 'libelle.astra.calculs-saisis.nom' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.calculs-saisis.description' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.calculs-saisis.valeurs-possibles' | texte }}</th>
                <th scope="col">{{ 'libelle.astra.calculs-saisis.pages-et-blocs' | texte }}</th>
              </tr></thead>
              <tbody>
                @for (c of liste; track c.champ) {
                  <tr [attr.data-champ]="c.champ" [attr.data-reglage]="c.champ" [attr.data-state]="!c.ecrans.length ? 'warning' : null">
                    <td>
                      @if (c.labelParameter) {
                        <form class="astra-champ-nom" (submit)="enregistrer($event, c, 'nom')">
                          <input type="text" maxlength="80" [value]="nomDe(c)" [attr.aria-label]="'Nom de l’entrée ' + c.champ" />
                          <button type="submit" class="btn btn-secondary" [disabled]="occupe()">{{ 'libelle.astra.calculs-saisis.renommer' | texte }}</button>
                        </form>
                      } @else { <strong>{{ c.nom ?? c.champ }}</strong> }
                      <small><code>{{ c.champ }}</code>@if (c.nomDOrigine && nomDe(c) !== c.nomDOrigine) { · {{ 'libelle.astra.calculs-saisis.nom-d-origine' | texte: { nom: c.nomDOrigine } }} }</small>
                      @if (c.champDuDictionnaire) {
                        <small class="astra-saisie-lien">{{ 'libelle.astra.calculs-saisis.source-du-calcul' | texte }}
                          <a [routerLink]="champsCalculesUrl" [queryParams]="{ cle: c.champDuDictionnaire }">{{ c.champDuDictionnaire }}</a></small>
                      }
                      @if (erreur()?.champ === c.champ) { <small class="astra-calcul-error" role="alert">{{ erreur()?.texte }}</small> }
                    </td>
                    <td>
                      @if (c.descriptionParameter) {
                        <form class="astra-saisie-description" (submit)="enregistrer($event, c, 'description')">
                          <textarea rows="2" maxlength="300" [value]="descriptionDe(c)" [attr.aria-label]="'Description de l’entrée ' + c.champ"></textarea>
                          <button type="submit" class="btn btn-secondary" [disabled]="occupe()">{{ 'libelle.astra.calculs-saisis.enregistrer' | texte }}</button>
                        </form>
                      } @else { <span class="muted">{{ c.description ?? '—' }}</span> }
                    </td>
                    <td>
                      <span class="astra-champ-nature">{{ c.typeLabel }}</span>
                      <small>{{ c.valeursPossibles }}</small>
                      <details class="astra-controle-details"><summary>{{ 'libelle.astra.calculs-saisis.controles-du-serveur' | texte: { nombre: c.controles.length } }}</summary>
                        <ul>@for (x of c.controles; track $index) { <li><code>{{ x.type }}</code><small>{{ x.fichier }}:{{ x.ligne }}</small></li> }</ul>
                      </details>
                    </td>
                    <td>
                      @let pages = pagesDe(c);
                      @if (!pages.length) { <span class="muted">{{ 'libelle.astra.calculs-saisis.aucune-page-detectee' | texte }}</span> }
                      @else {
                        <ul class="astra-saisie-pages">
                          @for (p of pages; track p.url) {
                            <li>
                              @if (ouvrable(p.url); as url) { <a [href]="url">{{ p.label }}</a> } @else { {{ p.label }} <code>{{ p.url }}</code> }
                              @for (b of p.blocs; track b.composant) {
                                <small [title]="b.composant">{{ 'libelle.astra.calculs-saisis.bloc' | texte: { bloc: b.titreCle ? (b.titreCle | texte) : b.composant } }}</small>
                              }
                            </li>
                          }
                        </ul>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <p class="muted">{{ 'libelle.astra.calculs-saisis.aucune-entree-ne-correspond' | texte }}</p> }
      } @else if (chargement()) {
        <p class="astra-calcul-error" role="alert">{{ chargement() }}</p>
      } @else {
        <p class="muted" role="status">{{ 'libelle.astra.calculs-saisis.chargement' | texte }}</p>
      }
    </div>
    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="saisies-recherche">{{ 'libelle.commun.chercher' | texte }}</label>
        <input id="saisies-recherche" type="search" [placeholder]="'libelle.astra.calculs-saisis.nom-champ-ou-page' | texte" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
      </section>
    </ng-template>
  `,
})
export class ReglagesCalculsSaisisPage implements OnInit {
  private readonly api = inject(Api);
  private readonly figureLabels = inject(FigureLabels);
  protected readonly saisies = signal<ChampsSaisis | null>(null);
  protected readonly chargement = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly occupe = signal(false);
  protected readonly erreur = signal<{ champ: string; texte: string } | null>(null);
  /** Valeurs réglées ici depuis la lecture (clé du paramètre → valeur et révision). */
  private readonly regles = signal<Record<string, { value: string; revision: number }>>({});
  protected readonly filtrees = computed(() => saisiesFiltrees(this.saisies()?.champs ?? [], this.recherche()));
  protected readonly chiffres = computed(() => {
    const champs = this.saisies()?.champs ?? [];
    const changes = champs.filter((c) => (c.nomDOrigine && this.nomDe(c) !== c.nomDOrigine) || (c.descriptionDOrigine && this.descriptionDe(c) !== c.descriptionDOrigine)).length;
    return chiffresDesSaisies(this.saisies(), changes);
  });
  protected readonly champsCalculesUrl = reglagesUrl('calculs-champs');
  protected readonly pagesDe = pagesDeLaSaisie;
  protected readonly ouvrable = adresseOuvrable;
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  async ngOnInit() {
    try {
      this.saisies.set(await this.api.champsSaisis());
    } catch (e) {
      this.chargement.set('Les champs saisis n’ont pas pu être lus : ' + toApiError(e).message);
    }
  }

  protected nomDe(c: ChampSaisi): string {
    const p = c.labelParameter;
    return (p && this.regles()[p.key]?.value) ?? c.nom ?? '';
  }
  protected descriptionDe(c: ChampSaisi): string {
    const p = c.descriptionParameter;
    return (p && this.regles()[p.key]?.value) ?? c.description ?? '';
  }

  /** Enregistre le nom (partagé avec le champ calculé quand l'entrée en est la source) ou la description d'une entrée. */
  protected async enregistrer(event: Event, c: ChampSaisi, quoi: 'nom' | 'description') {
    event.preventDefault();
    const p = quoi === 'nom' ? c.labelParameter : c.descriptionParameter;
    const champ = (event.target as HTMLFormElement).querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    const value = (champ?.value ?? '').trim();
    const actuelle = quoi === 'nom' ? this.nomDe(c) : this.descriptionDe(c);
    if (!p || !value || value === actuelle) return;
    this.occupe.set(true);
    this.erreur.set(null);
    try {
      const expectedRevision = this.regles()[p.key]?.revision ?? p.revision;
      const r = await this.api.setParameter(p.key, { value, expectedRevision });
      this.regles.update((m) => ({ ...m, [p.key]: { value, revision: r.parameter?.revision ?? expectedRevision + 1 } }));
      if (quoi === 'nom' && c.champDuDictionnaire) await this.figureLabels.refresh();
    } catch (e) {
      this.erreur.set({ champ: c.champ, texte: toApiError(e).message });
    } finally {
      this.occupe.set(false);
    }
  }
}
