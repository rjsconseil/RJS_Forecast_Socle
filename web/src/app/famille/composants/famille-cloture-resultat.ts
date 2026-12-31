import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { moisSeul, type LectureCloture } from '../tampon';
import { FamilleEgalite } from './famille-egalite';

/** Dernière étape : ce que le cycle a gagné et dépensé, ce qu'il en reste, et ce qu'il laisse au suivant. Le bouton est posé dedans. */
@Component({
  selector: 'famille-cloture-resultat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, TextePipe, FamilleEgalite],
  template: `
    @let d = lecture();
    @let c = d.cycle;
    <famille-egalite [recuCents]="c.revenusRecusCents ?? 0" [depenseCents]="c.depensesRegleesCents ?? 0" [resteCents]="d.resultatCents" [projetsCents]="c.projetsReglesCents ?? 0" [maisonCents]="d.horsProjets.depensesRegleesCents ?? null" />
    @if ((d.suivi.partConservee ?? 0) > 0) { <p class="fam-note">{{ garde() }}</p> }
    @if (d.suivi.apresClotureCents !== null || d.suivant) {
      <h3>{{ laisse() }}</h3>
      <dl class="fam-laisse">
        @if (d.suivi.apresClotureCents !== null) {
          <div><dt>{{ 'libelle.famille.patrimoine.stock' | texte }}</dt><dd>{{ d.suivi.apresClotureCents | cents: 'carte' }}</dd><small>{{ (d.resultatCents < 0 ? 'libelle.famille.cloture.laisse.en-moins' : 'libelle.famille.cloture.laisse.en-plus') | texte: { montant: resultat() } }}</small></div>
        }
        @if (d.suivant; as s) {
          <div><dt>{{ 'libelle.famille.cloture.laisse.solde' | texte: { mois: mois(s.cle) } }}</dt><dd [attr.data-ton]="s.soldeProjeteCents < 0 ? 'danger' : null">{{ s.soldeProjeteCents | cents: 'carte' }}</dd><small>{{ (s.retards ? 'libelle.famille.cloture.laisse.retards' : 'libelle.famille.cloture.laisse.sans-retard') | texte: { nombre: s.retards ?? 0 } }}</small></div>
        }
        @if (d.visee?.manqueCents) {
          <div><dt>{{ 'libelle.famille.cloture.laisse.objectifs' | texte }}</dt><dd>{{ d.visee.manqueCents | cents: 'carte' }}</dd><small>{{ 'libelle.famille.cloture.laisse.objectifs.aide' | texte }}</small></div>
        }
      </dl>
    }
    <ng-content />
  `,
})
export class FamilleClotureResultat {
  readonly lecture = input.required<LectureCloture>();
  protected readonly mois = moisSeul;
  /** « en plus » ou « en moins » dit déjà le sens. */
  protected readonly resultat = computed(() => Math.abs(this.lecture().resultatCents));
  protected readonly garde = computed(() => texteDuSite('libelle.famille.cloture.part-gardee', { part: this.lecture().suivi.partConservee }));
  protected readonly laisse = computed(() => {
    const { suivant } = this.lecture();
    return suivant ? texteDuSite('libelle.famille.cloture.laisse.titre', { suivant: moisSeul(suivant.cle) }) : texteDuSite('libelle.famille.cloture.laisse.fin');
  });
}
