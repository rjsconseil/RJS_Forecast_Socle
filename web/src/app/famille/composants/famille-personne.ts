import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, FamilleGestes, GestesFoyer, voitToutLeBudget, type Charge, type Equilibre, type MembreVue } from '../tampon';
import { FamilleVisage } from './famille-visage';

/** Une personne du foyer : son rôle, sa part du mois, ce qu'elle doit ou ce qu'on lui doit, et ce qu'elle porte. Invitée, elle montre son code. */
@Component({
  selector: 'famille-personne',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, TextePipe, FamilleCodePipe, FamilleVisage],
  host: { class: 'fam-personne', '[attr.data-couleur]': 'personne().membre.couleur' },
  template: `
    @let m = personne().membre;
    @let c = personne().compte;
    <header>
      <famille-visage [membre]="m.id" [sinon]="m.nom" taille="grand" />
      <div><h3>{{ m.nom }}@if (m.moi) { <span class="fam-etat" data-ton="info">{{ 'libelle.famille.personne.toi' | texte }}</span> }</h3>
        <small>{{ m.role | familleCode: 'familleRole' }} · {{ (voitTout() ? 'libelle.famille.personne.voit-tout' : 'libelle.famille.personne.voit-l-essentiel') | texte }}</small></div>
      @if (droits().configurer || m.moi) { <button type="button" class="btn btn-secondary fam-petit" (click)="gestes.modifierMembre(m)" [attr.aria-label]="'libelle.famille.personne.modifier' | texte: { nom: m.nom }">{{ 'libelle.commun.modifier' | texte }}</button> }
    </header>
    @if (m.codeInvitation; as code) {
      <div class="fam-invitation">
        <p>{{ 'libelle.famille.personne.invitation' | texte: { nom: m.nom } }}</p>
        <p class="fam-code"><code>{{ code }}</code><button type="button" class="btn btn-secondary fam-petit" (click)="copier(code)">{{ 'libelle.famille.personne.copier' | texte }}</button></p>
      </div>
    } @else {
      @if (c && m.contribue) {
        <div class="fam-personne-part">
          <span>{{ 'libelle.famille.personne.sa-part' | texte }}</span><span><b>{{ c.apporteCents | cents }}</b> {{ 'libelle.famille.budget.sur-plafond' | texte: { montant: c.attenduCents } }}</span>
          <progress class="fam-jauge" [value]="c.apporteCents" [max]="c.attenduCents || 1" aria-hidden="true"></progress>
        </div>
      }
      <ul class="fam-personne-faits">
        @for (e of personne().doit; track e.id) { <li data-ton="attente"><span data-astra-icon="depense" aria-hidden="true"></span>{{ doit(e) }}</li> }
        @for (e of personne().attend; track e.id) { <li data-ton="succes"><span data-astra-icon="entree" aria-hidden="true"></span>{{ attend(e) }}</li> }
        @if (c && m.contribue && !personne().doit.length && !personne().attend.length) { <li data-ton="succes"><span data-astra-icon="cloture" aria-hidden="true"></span>{{ 'libelle.famille.personne.a-l-equilibre' | texte }}</li> }
        @if (m.argentDePocheCents) { <li><span data-astra-icon="patrimoine" aria-hidden="true"></span>{{ 'libelle.famille.personne.argent-de-poche' | texte: { montant: m.argentDePocheCents } }}</li> }
        @if (charge(); as p) {
          <li><span data-astra-icon="taches" aria-hidden="true"></span><a [routerLink]="taches" [queryParams]="{ membre: m.id }">{{ (p.taches ? 'libelle.commun.tache-s' : 'libelle.famille.equipe.aucune-tache') | texte: { nombre: p.taches } }}</a>
            @if (p.tachesEnRetard) { <span class="fam-etat" data-ton="danger">{{ 'libelle.quotidien.gestion.en-retard-2' | texte: { nombre: p.tachesEnRetard } }}</span> }</li>
          @if (p.questions) { <li><span data-astra-icon="votes" aria-hidden="true"></span><a [routerLink]="votes">{{ 'libelle.famille.equipe.reponses' | texte: { nombre: p.questions } }}</a></li> }
        }
      </ul>
    }
    @if (droits().configurer && !m.moi) { <button type="button" class="fam-lien fam-retirer" (click)="gestes.retirerMembre(m)" [attr.aria-label]="'libelle.famille.personne.retirer' | texte: { nom: m.nom }">{{ 'libelle.commun.retirer' | texte }}</button> }
  `,
})
export class FamillePersonne {
  readonly personne = input.required<MembreVue>();
  /** Ce que la personne porte en ce moment, quand l'accueil l'a déjà lu. */
  readonly charge = input<Charge | null | undefined>(null);
  protected readonly gestes = inject(GestesFoyer);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly annonces = inject(FamilleGestes);
  protected readonly taches = familleUrl('taches');
  protected readonly votes = familleUrl('votes');
  protected readonly voitTout = computed(() => voitToutLeBudget(this.personne().membre));

  protected doit(e: Equilibre): string {
    return e.vers ? texteDuSite('libelle.famille.personne.doit', { montant: e.montantCents, nom: e.vers }) : texteDuSite('libelle.famille.personne.doit-au-pot', { montant: e.montantCents });
  }
  protected attend(e: Equilibre): string {
    return e.de ? texteDuSite('libelle.famille.personne.on-lui-doit', { montant: e.montantCents, nom: e.de }) : texteDuSite('libelle.famille.personne.le-pot-lui-doit', { montant: e.montantCents });
  }
  /** Le code se colle ensuite dans un message ; sans presse-papiers, il reste lisible et sélectionnable. */
  protected async copier(code: string): Promise<void> {
    try { await navigator.clipboard.writeText(code); this.annonces.annoncer(texteDuSite('libelle.famille.personne.code-copie')); }
    catch { this.annonces.annoncer(texteDuSite('libelle.famille.personne.code-a-la-main'), true); }
  }
}
