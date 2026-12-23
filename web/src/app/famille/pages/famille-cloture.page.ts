import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleComptes, FamilleEquilibre } from '../composants/famille-listes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { FamilleFoyer, FamilleTextePipe, GestesEpargne, nomDuCycle, relaisCloture } from '../tampon';

/** Fermer un cycle, pas à pas : les points ouverts, les postes, l'équilibre, puis le résultat versé au patrimoine. */
@Component({
  selector: 'famille-cloture-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleTextePipe, FamilleComptes, FamilleEquilibre, FamilleLecture, FamilleMouvements],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        <section class="astra-card" aria-labelledby="fam-cloture-titre">
          <h2 id="fam-cloture-titre">{{ nom(d.cycle) }} <span class="fam-etat" [attr.data-ton]="d.cycle.clos || d.pret ? 'succes' : 'attente'">{{ (d.cycle.clos ? 'clos' : d.cycle.phase) | familleTexte: 'phase' }}</span></h2>
          @if (d.aFermer.length > 1) { <div class="fam-barre">@for (c of d.aFermer; track c.cle) { <button type="button" class="btn btn-secondary fam-petit" [attr.aria-pressed]="c.cle === d.cycle.cle" (click)="choisir(c.cle)">{{ nom(c) }}</button> }</div> }
          <p>{{ (d.cycle.clos ? 'libelle.famille.cloture.deja-clos' : d.aFermer.length ? 'libelle.famille.cloture.a-faire' : 'libelle.famille.cloture.pas-encore') | texte }}</p>
        </section>
        <ol class="fam-etapes">
          <li class="astra-card" [attr.data-ton]="d.points.length ? 'attente' : 'succes'"><h3>{{ 'libelle.famille.cloture.points' | texte }}</h3><p class="fam-note">{{ 'libelle.famille.cloture.points-aide' | texte }}</p><famille-mouvements [mouvements]="d.points" [gestes]="!d.cycle.clos" [vide]="'libelle.famille.cloture.points-aucun'" /></li>
          <li class="astra-card" [attr.data-ton]="d.postes.length ? 'attente' : 'succes'"><h3>{{ 'libelle.famille.cloture.postes' | texte }}</h3>
            <ul class="fam-series">@for (p of d.postes; track p.id) { <li><div><b>{{ p.nom }}</b><small>{{ 'libelle.famille.budget.sur-plafond' | texte: { montant: p.plafondCents ?? 0 } }}</small></div><strong data-ton="danger">{{ p.totalCents | cents }}</strong></li> } @empty { <li class="fam-vide">{{ 'libelle.famille.cloture.postes-tenus' | texte }}</li> }</ul></li>
          <li class="astra-card"><h3>{{ 'libelle.famille.cloture.equilibre' | texte }}</h3><famille-comptes [comptes]="d.membres" /><famille-equilibre [equilibre]="d.equilibre" /></li>
          <li class="astra-card"><h3>{{ 'libelle.famille.cloture.resultat' | texte }}</h3>
            <dl class="fam-chiffres"><div class="fam-chiffre-fort"><dt>{{ 'libelle.bpm.bpm-screens.resultat-du-cycle' | texte }}</dt><dd [attr.data-ton]="d.resultatCents < 0 ? 'danger' : 'succes'">{{ d.resultatCents | cents }}</dd></div>
              @if (d.patrimoine; as p) { <div><dt>{{ 'libelle.famille.patrimoine.stock' | texte }}</dt><dd>{{ p.stockCents | cents }}</dd></div> }</dl>
            <p class="fam-note">{{ 'libelle.famille.cloture.resultat-aide' | texte }}</p>
            @if (d.pret && droits().gerer) { <button type="button" class="btn btn-primary" (click)="gestes.cloturer(d, nom(d.cycle))">{{ 'libelle.cycles.cloture.v2.cloturer-le-cycle' | texte }}</button> }
            @else if (!d.cycle.clos && d.points.length) { <p class="fam-message" data-ton="info">{{ 'libelle.famille.cloture.bloquee' | texte: { nombre: d.points.length } }}</p> }</li>
        </ol>
      }
    </div>
  `,
})
export class FamilleCloturePage {
  protected readonly relais = relaisCloture();
  protected readonly gestes = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly nom = nomDuCycle;
  private readonly ctx = inject(BpmPageContext);
  protected choisir(cycle: string): void { void this.ctx.setQuery({ cycle }); }
}
