import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { GestesMouvements, enSaisie, jourDansLeCycle, phraseDuVirement, type Cycle, type CompteMembre, type Equilibre } from '../tampon';
import { FamilleApports } from './famille-apports';
import { FamilleComptes } from './famille-listes';
import { FamilleVisage } from './famille-visage';

/**
 * Troisième étape : qui doit combien à qui, une phrase par virement avec les visages. « C'est fait » ouvre la saisie déjà
 * remplie, au dernier jour du cycle. Dessous, ce que chacun a apporté, et le détail des comptes pour qui veut tout voir.
 */
@Component({
  selector: 'famille-cloture-partage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleApports, FamilleComptes, FamilleVisage],
  template: `
    @if (equilibre().length) {
      <ul class="fam-virements">
        @for (e of equilibre(); track e.id) {
          <li><span class="fam-virement-visages" aria-hidden="true"><famille-visage [membre]="e.deId" [sinon]="e.de" taille="moyen" /><i data-astra-icon="continuer"></i><famille-visage [membre]="e.versId" [sinon]="e.vers" taille="moyen" /></span>
            <p><b>{{ e.de ?? ('libelle.famille.vide.pot-commun' | texte) }}</b>&ngsp;{{ rend(e) }}</p>
            @if (gestes() && e.deId) { <button type="button" class="btn btn-secondary fam-petit" (click)="noter(e)" [attr.aria-label]="'libelle.famille.equilibre.noter' | texte: { nom: e.de ?? '' }">{{ 'libelle.famille.action.fait' | texte }}</button> }
          </li>
        }
      </ul>
    }
    @if (apportent().length > 1) {
      <famille-apports [comptes]="membres()" />
      <details class="fam-repli"><summary>{{ 'libelle.famille.cloture.partager.detail' | texte }}</summary><famille-comptes [comptes]="membres()" /></details>
    }
  `,
})
export class FamilleCloturePartage {
  readonly cycle = input.required<Cycle>();
  readonly equilibre = input.required<readonly Equilibre[]>();
  readonly membres = input.required<readonly CompteMembre[]>();
  readonly gestes = input(false);
  private readonly mouvements = inject(GestesMouvements);
  protected readonly rend = phraseDuVirement;
  protected readonly apportent = computed(() => this.membres().filter((c) => c.attenduCents || c.apporteCents));

  protected noter(e: Equilibre): void {
    const jour = jourDansLeCycle(this.cycle()), entre = e.versId !== null, noms = { de: e.de ?? '', vers: e.vers ?? '' };
    void this.mouvements.saisir({
      nature: entre ? 'remboursement' : 'versement', payeurId: e.deId ?? '', beneficiaireId: e.versId ?? '', montant: enSaisie(e.montantCents), dejaRegle: true, datePrevue: jour, datePaiement: jour,
      libelle: texteDuSite(entre ? 'libelle.famille.equilibre.remboursement' : 'libelle.famille.equilibre.versement', noms),
    });
  }
}
