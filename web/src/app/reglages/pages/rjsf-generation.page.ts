import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RjsfTexte, SituationDeclaree } from '../../core/models';
import { TextePipe } from '../../core/rjsf-texte';
import { reglagesUrl } from '../../platform/reglage-du-site';
import { confierRail } from './reglages-rail';
import { RjsfTexteDonnees } from './rjsf-donnees';
import { inputValue, inputChecked } from '../../shared/dom-events';

/** Chiffres de la bande d'en-tête de la génération de texte. */
export function chiffresDeLaGeneration(d: RjsfTexte | null) {
  const situations = d?.situations ?? [];
  return {
    situations: situations.length,
    familles: new Set(situations.map((s) => s.famille)).size,
    cas: situations.reduce((n, s) => n + s.cas.length, 0),
    reglables: situations.reduce((n, s) => n + s.reglables, 0),
    enDur: situations.reduce((n, s) => n + s.enDur, 0),
    seuils: situations.reduce((n, s) => n + s.cas.filter(dependDUnSeuil).length, 0),
  };
}

/** Un cas dépend d'un seuil réglable quand sa condition le dit (« seuil réglé », « seuil »). */
export const dependDUnSeuil = (c: { quand: string }) => /\bseuil/i.test(c.quand);

/** Les situations rangées par famille, filtrées (famille, phrases encore écrites dans le code). */
export function situationsParFamille(situations: readonly SituationDeclaree[], famille: string, enDurSeulement: boolean) {
  const garde = (s: SituationDeclaree) => (!famille || s.famille === famille) && (!enDurSeulement || s.enDur > 0);
  const familles = [...new Set(situations.map((s) => s.famille))];
  return familles.map((f) => ({ famille: f, situations: situations.filter((s) => s.famille === f && garde(s)) })).filter((g) => g.situations.length);
}

/**
 * Réglages › RJSF TM › Génération de texte : comment le site choisit une phrase selon la situation. Une situation lit
 * ses cas dans l'ordre ; le premier qui s'applique donne le ton et la phrase du catalogue, que le moteur complète avec
 * ses valeurs et les termes du dictionnaire avant de l'afficher.
 */
@Component({
  selector: 'astra-reglages-rjsf-generation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-tm.chiffres-de-la-generation' | texte" [attr.aria-busy]="!donnees.donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.rjsf-texte.situations' | texte }}</span><strong>{{ donnees.donnees() ? k.situations : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-cas' | texte: { nombre: k.cas } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-tm.phrases-reglables' | texte }}</span><strong>{{ donnees.donnees() ? k.reglables : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.au-catalogue' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.enDur ? 'set' : null"><span>{{ 'libelle.astra.rjsf-texte.phrases-ecrites-dans-le-code' | texte }}</span><strong>{{ donnees.donnees() ? k.enDur : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.a-sortir-du-code' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-tm.cas-a-seuil' | texte }}</span><strong>{{ donnees.donnees() ? k.seuils : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.seuils-regles-ailleurs' | texte }}</small></div>
        </div>
      </section>

      @if (donnees.erreur(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (!donnees.donnees() && !donnees.erreur()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      @if (donnees.donnees()) {
        <section class="astra-rjsf-explication" aria-labelledby="generation-processus">
          <h2 id="generation-processus" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-tm.le-processus-de-generation' | texte }}</h2>
          <ol class="astra-rjsf-etapes">
            <li><b>{{ 'libelle.astra.rjsf-tm.gen-etape-1-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.gen-etape-1' | texte }}</li>
            <li><b>{{ 'libelle.astra.rjsf-tm.gen-etape-2-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.gen-etape-2' | texte }} <a [routerLink]="parametresUrl">{{ 'libelle.astra.rjsf-tm.voir-les-seuils' | texte }}</a></li>
            <li><b>{{ 'libelle.astra.rjsf-tm.gen-etape-3-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.gen-etape-3' | texte }}</li>
            <li><b>{{ 'libelle.astra.rjsf-tm.gen-etape-4-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.gen-etape-4' | texte }} <a [routerLink]="presentationUrl">{{ 'libelle.astra.rjsf-tm.voir-le-moteur' | texte }}</a></li>
            <li><b>{{ 'libelle.astra.rjsf-tm.gen-etape-5-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.gen-etape-5' | texte }}</li>
          </ol>
          <p class="muted">{{ 'libelle.astra.rjsf-tm.gen-en-dur' | texte }}</p>
        </section>

        <h2 class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-texte.les-situations' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-situations' | texte }}</p>
        @for (g of groupes(); track g.famille) {
          <h3 class="astra-param-famille">{{ g.famille }}</h3>
          @for (s of g.situations; track s.cle) {
            <details class="astra-textes-famille astra-rjsf-situation" [attr.data-situation]="s.cle">
              <summary><h4 class="astra-param-famille">{{ s.titre }} <small class="muted">{{ 'libelle.astra.rjsf-texte.resume-situation' | texte: { nombre: s.cas.length, enDur: s.enDur } }}</small></h4></summary>
              <p class="muted astra-rjsf-ou">{{ 'libelle.astra.rjsf-tm.affichee-dans' | texte: { ou: s.ou } }} · <code>{{ s.source }}</code></p>
              <ol class="astra-rjsf-cas">
                @for (c of s.cas; track $index) {
                  <li [attr.data-ton]="c.ton">
                    <span class="astra-rjsf-ton">{{ c.tonLibelle }}</span>
                    <span class="astra-rjsf-quand">{{ c.quand }}@if (seuil(c)) { <a class="astra-rjsf-seuil" [routerLink]="parametresUrl">{{ 'libelle.astra.rjsf-tm.seuil-reglable' | texte }}</a> }</span>
                    @if (c.texte) { <q>{{ c.texte }}</q> }
                    @if (c.texte && !c.reglable) { <small class="astra-rjsf-en-dur">{{ 'libelle.astra.rjsf-texte.ecrite-dans-le-code' | texte }}</small> }
                    @if (c.cle) { <small class="muted"><a [routerLink]="contenusUrl" [queryParams]="{ cle: c.cle }"><code>{{ c.cle }}</code></a></small> }
                  </li>
                }
              </ol>
            </details>
          }
        } @empty {
          <p class="muted">{{ 'libelle.astra.rjsf-tm.aucune-situation' | texte }}</p>
        }
      }
    </div>

    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="generation-famille">{{ 'libelle.astra.rjsf-tm.famille-de-situations' | texte }}</label>
        <select id="generation-famille" (change)="famille.set(inputValue($event))">
          <option value="" [selected]="!famille()">{{ 'libelle.astra.rjsf-tm.toutes-les-familles' | texte }}</option>
          @for (f of familles(); track f) { <option [value]="f" [selected]="famille() === f">{{ f }}</option> }
        </select>
        <label class="astra-poste-check"><input id="generation-en-dur" type="checkbox" [checked]="enDur()" (change)="enDur.set(inputChecked($event))" /> {{ 'libelle.astra.rjsf-tm.seulement-en-dur' | texte }}</label>
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p><a [routerLink]="contenusUrl">{{ 'libelle.astra.rjsf-tm.modifier-dans-textes-des-pages' | texte }}</a></p>
      </section>
    </ng-template>
  `,
})
export class ReglagesRjsfGenerationPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  protected readonly donnees = inject(RjsfTexteDonnees);
  protected readonly contenusUrl = reglagesUrl('contenus');
  protected readonly parametresUrl = reglagesUrl('parametres');
  protected readonly presentationUrl = reglagesUrl('textes');
  protected readonly seuil = dependDUnSeuil;
  protected readonly famille = signal('');
  protected readonly enDur = signal(false);
  protected readonly chiffres = computed(() => chiffresDeLaGeneration(this.donnees.donnees()));
  protected readonly familles = computed(() => [...new Set((this.donnees.donnees()?.situations ?? []).map((s) => s.famille))]);
  protected readonly groupes = computed(() => situationsParFamille(this.donnees.donnees()?.situations ?? [], this.famille(), this.enDur()));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  ngOnInit(): void {
    void this.donnees.charger();
  }
}
