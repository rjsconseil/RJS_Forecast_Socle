import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { etapeQuiPresse, type EtapeVue } from '../tampon';

const ETATS = {
  a_jour: { ton: 'succes', texte: 'libelle.famille.mois.a-jour' },
  a_surveiller: { ton: 'info', texte: 'libelle.famille.mois.a-surveiller' },
  a_faire: { ton: 'attente', texte: 'libelle.famille.cockpit.tache' },
} as const;

/** Le mois pas à pas : chaque étape dit où elle en est et mène à la page qui la règle ; la prochaine à faire se voit d'abord. */
@Component({
  selector: 'famille-etapes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe],
  template: `
    <ol class="fam-etapes">
      @for (e of etapes(); track e.id; let rang = $index) {
        <li>
          <a [routerLink]="e.lien" [queryParams]="e.requete" [class.is-prochaine]="e.id === presse()" [attr.aria-current]="e.id === presse() ? 'step' : null">
            <span class="fam-etapes-signe" [attr.data-astra-icon]="e.icone" aria-hidden="true"></span>
            <span><b>{{ rang + 1 }}. {{ e.titre }}</b><small>{{ e.phrase }}</small></span>
            <span class="fam-etat" [attr.data-ton]="etats[e.etat].ton">{{ etats[e.etat].texte | texte }}</span>
          </a>
        </li>
      }
    </ol>
  `,
})
export class FamilleEtapes {
  readonly etapes = input.required<readonly EtapeVue[]>();
  protected readonly etats = ETATS;
  protected readonly presse = computed(() => etapeQuiPresse(this.etapes())?.id ?? null);
}
