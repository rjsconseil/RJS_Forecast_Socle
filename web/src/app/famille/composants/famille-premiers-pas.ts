import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { GestesDepart, GestesFoyer, GestesProjets, type PremierPas } from '../tampon';
import { FamilleSection } from './famille-section';

const PAS: Record<string, { icone: string; titre: string; aide: string; geste: string }> = {
  famille: { icone: 'membres', titre: 'libelle.famille.depart.famille', aide: 'libelle.famille.depart.famille-aide', geste: 'libelle.famille.geste.inviter-un-membre' },
  revenus: { icone: 'entree', titre: 'libelle.famille.depart.revenus', aide: 'libelle.famille.depart.revenus-aide', geste: 'libelle.famille.depart.ajouter-un-revenu' },
  charges: { icone: 'depense', titre: 'libelle.famille.depart.charges', aide: 'libelle.famille.depart.charges-aide', geste: 'libelle.famille.geste.ajouter-une-depense' },
  plafonds: { icone: 'plafonds', titre: 'libelle.famille.depart.plafonds', aide: 'libelle.famille.depart.plafonds-aide', geste: 'libelle.famille.depart.choisir-les-limites' },
  epargne: { icone: 'patrimoine', titre: 'libelle.famille.depart.epargne', aide: 'libelle.famille.depart.epargne-aide', geste: 'libelle.famille.depart.noter-l-epargne' },
  projet: { icone: 'projets', titre: 'libelle.famille.depart.projet', aide: 'libelle.famille.depart.projet-aide', geste: 'libelle.famille.geste.creer-un-projet' },
};

/** Bien démarrer : ce qu'un foyer pose une fois, dans l'ordre, avec le geste à côté. Ce qui est fait se coche tout seul. */
@Component({
  selector: 'famille-premiers-pas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleSection],
  template: `
    <famille-section [titre]="'libelle.famille.depart.titre'" icone="famille" [note]="'libelle.famille.depart.texte' | texte">
      <span actions class="fam-depart-avancee"><progress class="fam-jauge" [value]="faits().length" [max]="pas().length" aria-hidden="true"></progress>{{ 'libelle.famille.depart.avancee' | texte: { faits: faits().length, total: pas().length } }}</span>
      <ol class="fam-depart">
        @for (p of pas(); track p.id; let rang = $index) {
          @let mots = textes[p.id];
          <li [class.is-fait]="p.fait">
            <span class="fam-depart-signe" [attr.data-astra-icon]="p.fait ? 'cloture' : mots.icone" aria-hidden="true"></span>
            <div><b>{{ mots.titre | texte }}</b>
              @if (p.fait) { <small>{{ 'libelle.famille.depart.fait' | texte }}</small> } @else { <small>{{ mots.aide | texte }}</small> }</div>
            @if (!p.fait) { <button type="button" class="btn fam-petit" [class.btn-primary]="p.id === suivant()" [class.btn-secondary]="p.id !== suivant()" (click)="faire(p.id)">{{ mots.geste | texte }}</button> }
          </li>
        }
      </ol>
    </famille-section>
  `,
})
export class FamillePremiersPas {
  private readonly routeur = inject(Router);
  private readonly depart = inject(GestesDepart);
  private readonly foyer = inject(GestesFoyer);
  private readonly projets = inject(GestesProjets);
  readonly pas = input.required<readonly PremierPas[]>();
  protected readonly textes = PAS;
  protected readonly faits = computed(() => this.pas().filter((p) => p.fait));
  protected readonly suivant = computed(() => this.pas().find((p) => !p.fait)?.id);

  protected faire(pas: string): void {
    switch (pas) {
      case 'famille': this.foyer.inviter(); break;
      case 'revenus': void this.depart.prevoir('recette'); break;
      case 'charges': void this.depart.prevoir('depense'); break;
      case 'projet': this.projets.creer((id) => this.aller(familleProjetUrl(id))); break;
      default: this.aller(familleUrl(pas === 'epargne' ? 'patrimoine' : 'plafonds'));
    }
  }
  private aller(adresse: string): void { void this.routeur.navigateByUrl(adresse); }
}
