import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { publishObjectLabel } from '../../plan/plan-context';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleProjetFinances } from '../composants/famille-projet-finances';
import { FamilleProjetProgramme } from '../composants/famille-projet-programme';
import { FamilleSujet } from '../composants/famille-sujet';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, GestesDecisions, relaisProjet } from '../tampon';

const ONGLETS = [
  { cle: 'finances', label: 'libelle.famille.projet.onglet-finances' },
  { cle: 'votes', label: 'libelle.famille.projet.onglet-votes' },
  { cle: 'programme', label: 'libelle.famille.projet.onglet-programme' },
] as const;

/** Un projet, en trois onglets : son argent, ses décisions, son programme. L'onglet vit dans l'adresse. */
@Component({
  selector: 'famille-projet-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleLecture, FamilleProjetFinances, FamilleProjetProgramme, FamilleSujet],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        <div class="fam-onglets" role="tablist" [attr.aria-label]="'libelle.famille.projet.onglets' | texte">
          @for (o of onglets; track o.cle) { <button type="button" role="tab" [id]="'fam-onglet-' + o.cle" [attr.aria-selected]="onglet() === o.cle" aria-controls="fam-panneau" (click)="ouvrir(o.cle)">{{ o.label | texte }}@if (o.cle === 'votes' && d.votes.ouverts.length) { <span class="fam-compte">{{ d.votes.ouverts.length }}</span> }</button> }
        </div>
        <div id="fam-panneau" class="fam-page" role="tabpanel" [attr.aria-labelledby]="'fam-onglet-' + onglet()">
          @switch (onglet()) {
            @case ('votes') {
              <div class="astra-card-head fam-barre">
                <p class="fam-note">{{ 'libelle.famille.vote.aide' | texte }}</p>
                @if (d.actif && peutOuvrir(d.participe)) { <button type="button" class="btn btn-primary" (click)="decisions.ouvrirSujet(d.projet.id, d.lots)">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button> }
              </div>
              @for (s of d.votes.ouverts; track s.id) { <famille-sujet [sujet]="s" [lots]="d.lots" [participe]="d.participe" [vise]="vise() === s.id" /> }
              @empty { <p class="fam-vide astra-card">{{ 'libelle.famille.vide.aucun-vote-ouvert' | texte }}</p> }
              @if (d.votes.clos.length) { <h2>{{ 'libelle.famille.vote.decisions-prises' | texte }}</h2> @for (s of d.votes.clos; track s.id) { <famille-sujet [sujet]="s" [lots]="d.lots" [participe]="d.participe" [vise]="vise() === s.id" /> } }
            }
            @case ('programme') { <famille-projet-programme [vue]="d" /> }
            @default { <famille-projet-finances [vue]="d" /> }
          }
        </div>
      }
    </div>
  `,
})
export class FamilleProjetPage {
  protected readonly relais = relaisProjet();
  protected readonly decisions = inject(GestesDecisions);
  private readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(BpmPageContext);
  protected readonly onglets = ONGLETS;
  protected readonly onglet = computed(() => ONGLETS.find((o) => o.cle === this.ctx.query().get('onglet'))?.cle ?? 'finances');
  protected readonly vise = this.ctx.q('sujet');
  constructor() {
    publishObjectLabel(() => { const id = this.ctx.params().get('id'); return id ? familleProjetUrl(id) : null; }, () => this.relais.vue().donnees?.projet.titre);
  }
  protected ouvrir(onglet: string): void { void this.ctx.setQuery({ onglet: onglet === 'finances' ? null : onglet, sujet: null }); }
  protected peutOuvrir(participe: boolean): boolean { return this.foyer.droits().gerer || (participe && this.foyer.droits().contribuer); }
}
