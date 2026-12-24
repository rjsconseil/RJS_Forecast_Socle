import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { AxeDeTaches, GroupeDeTaches, ProjetDeLaTache, TacheVue } from '../tampon';
import { FamilleTacheLigne } from './famille-tache-ligne';
import { FamilleVise } from './famille-vise';

/** Des tâches réunies : le nom du groupe, combien il en reste, ses sous-totaux, puis une ligne par tâche. Les terminées restent repliées. */
@Component({
  selector: 'famille-taches-groupe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleTacheLigne, FamilleVise],
  host: { class: 'fam-groupe-taches', role: 'group', '[attr.aria-label]': 'nom()', '[attr.data-ton]': 'ton()' },
  template: `
    @let g = groupe();
    <header>
      <h3><button type="button" class="fam-section-bascule" [attr.aria-expanded]="ouvert()" (click)="basculer.emit()"><ng-content select="[signe]" />{{ nom() }}<span data-astra-icon="suivant" aria-hidden="true"></span></button></h3>
      <span class="fam-compteur">{{ g.ouvertes.length || g.faites.length }}</span>
      @if (g.total; as s) {
        <ul class="fam-reperes-courts">
          @if (axe() !== 'echeance') { <li>{{ 'libelle.famille.projet.etapes-courtes' | texte: { faites: s.faites, total: s.nombre } }}</li> }
          @if (s.enRetard && axe() !== 'echeance') { <li data-ton="danger">{{ 'libelle.quotidien.gestion.en-retard-2' | texte: { nombre: s.enRetard } }}</li> }
          @if (s.aReserver) { <li data-ton="attente">{{ 'libelle.famille.taches.a-reserver' | texte: { nombre: s.aReserver } }}</li> }
          @if (s.coutCents) { <li>{{ 'libelle.famille.tache.cout-prevu' | texte: { montant: s.coutCents } }}</li> }
        </ul>
      }
      <ng-content select="[mention]" />
    </header>
    @if (ouvert()) {
      @for (t of montrees(); track t.id) { <famille-tache-ligne [familleVise]="vise() === t.id" [tache]="t" [axe]="axe()" [projet]="projetDe()(t)" [actif]="actif()" /> }
      @empty { @if (!g.faites.length) { <p class="fam-note">{{ 'libelle.famille.taches.groupe-vide' | texte }}</p> } }
      @if (g.ouvertes.length && g.faites.length) { <button type="button" class="fam-lien" [attr.aria-expanded]="faites()" (click)="faites.set(!faites())">{{ (faites() ? 'libelle.famille.taches.cacher-faites' : 'libelle.famille.taches.montrer-faites') | texte: { nombre: g.faites.length } }}</button> }
      <ng-content />
    }
  `,
})
export class FamilleTachesGroupe {
  readonly groupe = input.required<GroupeDeTaches>();
  readonly nom = input.required<string>();
  readonly axe = input.required<AxeDeTaches>();
  readonly ton = input<'danger' | 'attente' | null>(null);
  readonly ouvert = input(true);
  readonly actif = input(true);
  /** La tâche à montrer du doigt : celle d'où l'on vient. */
  readonly vise = input('');
  readonly projetDe = input.required<(t: TacheVue) => ProjetDeLaTache>();
  readonly basculer = output<void>();
  protected readonly faites = signal(false);
  /** Un groupe entièrement terminé montre ses tâches dès qu'on l'ouvre. */
  protected readonly montrees = computed(() => { const g = this.groupe(); return !g.ouvertes.length ? g.faites : this.faites() ? [...g.ouvertes, ...g.faites] : g.ouvertes; });
}
