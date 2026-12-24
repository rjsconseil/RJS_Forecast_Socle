import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import type { BilanAnnee } from '../tampon';

/** L'année en quatre chiffres : ce qui est entré, ce qui est sorti, ce qui a été mis de côté, et l'épargne à l'arrivée. */
@Component({
  selector: 'famille-bilan-annee',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, TextePipe],
  template: `
    @let a = annee();
    <section class="astra-cap fam-coffre" [attr.aria-label]="'libelle.famille.bilan.annee' | texte: { annee: a.id }">
      <div><span class="astra-cap-kicker">{{ 'libelle.famille.bilan.recu-en' | texte: { annee: a.id } }}</span><strong class="astra-cap-figure">{{ a.revenusCents | cents: 'carte' }}</strong><p>{{ 'libelle.famille.bilan.cycles' | texte: { clos: a.cyclesClos, total: a.cycles } }}</p></div>
      <div><span class="astra-cap-kicker">{{ 'libelle.quotidien.indicateurs.depense' | texte }}</span><strong class="astra-cap-figure">{{ a.depensesCents | cents: 'carte' }}</strong><p>{{ (a.projetsCents ? 'libelle.famille.bilan.dont-projets' : 'libelle.famille.bilan.sans-projets') | texte: { montant: a.projetsCents } }}</p></div>
      <div><span class="astra-cap-kicker">{{ 'libelle.projets.suivi.il-reste' | texte }}</span><strong class="astra-cap-figure" [attr.data-ton]="a.soldeCents < 0 ? 'danger' : null">{{ a.soldeCents | cents: 'carte' }}</strong><p>{{ 'libelle.famille.bilan.reste.aide' | texte }}</p></div>
      <div><span class="astra-cap-kicker">{{ 'libelle.famille.patrimoine.stock' | texte }}</span><strong class="astra-cap-figure">{{ a.stockCents | cents: 'carte' }}</strong><p>{{ 'libelle.famille.bilan.epargne-de-l-annee' | texte: { montant: a.epargneCents } }}</p></div>
    </section>
  `,
})
export class FamilleBilanAnnee { readonly annee = input.required<BilanAnnee>(); }
