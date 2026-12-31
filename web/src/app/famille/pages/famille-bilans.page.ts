import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleBilanAnnee } from '../composants/famille-bilan-annee';
import { FamilleBilanCycle } from '../composants/famille-bilan-cycle';
import { FamilleBilanListe } from '../composants/famille-bilan-liste';
import { FamilleComparaison } from '../composants/famille-comparaison';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleReserve } from '../composants/famille-reserve';
import { FamilleVide } from '../composants/famille-vide';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesEpargne, jourLocal, prioriteDesBilans, relaisBilans } from '../tampon';

/** Les bilans : l'année en chiffres, ses cycles à gauche, le cycle choisi à droite, puis l'album de photos. Au téléphone, la liste puis le détail. */
@Component({
  selector: 'famille-bilans-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleColonneBloc, FamilleBilanAnnee, FamilleBilanCycle, FamilleBilanListe, FamilleComparaison, FamillePriorite, FamilleReserve, FamilleVide],
  template: `
    <div class="astra-page fam-page">
      <famille-reserve [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        <ng-template familleColonne="priorite">@let p = priorite(d);<famille-priorite [ton]="p.ton" [titre]="p.titre" [detail]="p.detail" [lien]="p.lien" [requete]="p.requete" /></ng-template>
        <ng-template familleColonne="principale">
          @if (droits().gerer) { <button type="button" class="btn btn-primary" (click)="gestes.prendrePhoto(jour)">{{ 'libelle.famille.geste.prendre-une-photo' | texte }}</button> }
        </ng-template>
        <ng-template familleColonne="actions">
          <button type="button" class="btn btn-secondary" (click)="album()">{{ 'libelle.famille.bilan.comparer' | texte }}</button>
          <a class="btn btn-secondary" [routerLink]="cloture">{{ 'libelle.famille.bilan.aller-a-la-cloture' | texte }}</a>
        </ng-template>
        @if (cycle(); as c) {
          @if (annee(); as a) {
            <ng-template familleColonne="etat"><span><b>{{ a.cyclesClos }}</b> {{ 'libelle.famille.bilan.etat' | texte: { nombre: a.cyclesClos, annee: a.id } }}</span></ng-template>
            <famille-bilan-annee [annee]="a" />
          }
          <div class="fam-bilans" [class.is-detail]="choisi()">
            <famille-bilan-liste [lecture]="d" [choisi]="c.cle" (choisir)="choisir($event)" />
            <div class="fam-bilans-detail">
              <button type="button" class="fam-lien fam-retour" (click)="choisir(null)"><span data-astra-icon="precedent" aria-hidden="true"></span>{{ 'libelle.bpm.bpm-screens.tous-les-cycles' | texte }}</button>
              <famille-bilan-cycle [cycle]="c" [detail]="d.detail" />
            </div>
          </div>
        } @else {
          <section class="astra-card"><famille-vide icone="bilans" [titre]="'libelle.famille.vide.aucun-bilan'" [texte]="'libelle.famille.bilan.vide'" /></section>
        }
        <famille-comparaison id="fam-album" />
      }
    </div>
  `,
})
export class FamilleBilansPage {
  protected readonly relais = relaisBilans();
  protected readonly gestes = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(TamponContextePage);
  protected get jour(): string { return jourLocal(); }
  protected readonly cloture = familleUrl('cloture');
  protected readonly priorite = prioriteDesBilans;
  /** Vrai quand la personne a choisi un cycle : au téléphone, le détail prend alors la place de la liste. */
  protected readonly choisi = computed(() => !!this.ctx.query().get('cycle'));
  protected readonly cycle = computed(() => { const d = this.relais.vue().donnees; return d?.cycles.find((c) => c.cle === d.detail.cle) ?? null; });
  protected readonly annee = computed(() => this.relais.vue().donnees?.annees.find((a) => a.id === this.cycle()?.annee) ?? null);
  protected choisir(cycle: string | null): void { void this.ctx.setQuery({ cycle }); }
  protected album(): void { document.getElementById('fam-album')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); }
}
