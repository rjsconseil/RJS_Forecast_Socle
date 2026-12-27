import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import { SuiteBadgeComponent, SuiteDrawerComponent, SuiteToolbarComponent, type SuiteTone } from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { ToolEntryRow } from '../tampon/programme.types';

/** Vue 2.5 : Portail des Outils Autonomes (applications métier + outils P0–P3), liens directs et protocoles communs CHUB. */
@Component({
  selector: 'programme-portail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, SuiteToolbarComponent, SuiteBadgeComponent, SuiteDrawerComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <rjs-suite-toolbar
      [search]="recherche()"
      [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte"
      (searchChange)="recherche.set($event)"
    >
      <select toolbarFilters class="prg-select" [value]="filtreCat()" (change)="filtreCat.set(inputValue($event))">
        <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
        @for (opt of categoriesOutil; track opt) {
          <option [value]="opt">{{ opt }}</option>
        }
      </select>
      <button toolbarActions type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreation()">
        {{ 'libelle.programme.portail.enregistrer' | texte }}
      </button>
    </rjs-suite-toolbar>

    <section class="prg-grid-cards">
      @for (tool of outilsFiltres(); track tool.id) {
        <article class="prg-card">
          <div class="prg-panel-head">
            <span class="prg-code">{{ tool.code }}</span>
            <div class="prg-actions">
              <rjs-suite-badge [label]="tool.categorie" [tone]="tool.categorie === 'metier' ? 'info' : 'accent'" />
              <rjs-suite-badge [label]="tool.status" [tone]="toneStatut(tool.status)" />
            </div>
          </div>
          <strong>{{ tool.title }}</strong>
          <p class="prg-muted">{{ tool.description }}</p>
          <dl class="prg-dl">
            <div>
              <dt>{{ 'libelle.programme.portail.moteur' | texte }}</dt>
              <dd>{{ tool.moteur }} · {{ tool.schemaName }}</dd>
            </div>
            <div>
              <dt>{{ 'libelle.programme.portail.protocole' | texte }}</dt>
              <dd>{{ tool.protocolVersion }} · {{ tool.version }}</dd>
            </div>
          </dl>
          @if (tool.capabilities.length) {
            <div class="prg-actions">
              @for (cap of tool.capabilities; track cap) {
                <span class="prg-code">{{ cap }}</span>
              }
            </div>
          }
          <div class="prg-actions">
            @if (tool.status === 'operationnel' && tool.routePath) {
              <a class="prg-btn prg-btn-primary" [routerLink]="tool.routePath">
                {{ 'libelle.programme.portail.ouvrir' | texte }}
              </a>
            }
          </div>
        </article>
      } @empty {
        <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
      }
    </section>

    <!-- Tiroir 2.5.1 : Référencer un nouvel outil autonome dans le registre Operations.EXP_tools -->
    <rjs-suite-drawer
      [open]="creationOuverte()"
      [title]="'libelle.programme.portail.enregistrer' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="creationOuverte.set(false)"
    >
      <div class="prg-form">
        <div class="prg-field">
          <label class="prg-field-label" for="tol-code">{{ 'libelle.programme.champ.code' | texte }}</label>
          <input id="tol-code" class="prg-input" [value]="newCode()" (input)="newCode.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="tol-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
          <input id="tol-title" class="prg-input" [value]="newTitre()" (input)="newTitre.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="tol-route">{{ 'libelle.programme.champ.route' | texte }}</label>
          <input id="tol-route" class="prg-input" [value]="newRoute()" (input)="newRoute.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="tol-desc">{{ 'libelle.programme.champ.description' | texte }}</label>
          <textarea id="tol-desc" class="prg-textarea" [value]="newDesc()" (input)="newDesc.set(inputValue($event))"></textarea>
        </div>
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!newCode().trim() || !newTitre().trim() || !newRoute().trim()" (click)="creerOutil()">
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="creationOuverte.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammePortailPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly categoriesOutil = ['programme', 'exploitation', 'metier'] as const;

  protected readonly recherche = signal('');
  protected readonly filtreCat = signal('');
  protected readonly creationOuverte = signal(false);

  protected readonly newCode = signal('');
  protected readonly newTitre = signal('');
  protected readonly newRoute = signal('');
  protected readonly newDesc = signal('');

  protected readonly outilsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const cat = this.filtreCat();
    return this.store.outils().filter(
      (t) => (!cat || t.categorie === cat)
        && (!q || `${t.code} ${t.title} ${t.description} ${t.schemaName}`.toLowerCase().includes(q)),
    );
  });

  ngOnInit(): void {
    void this.store.chargerOutils();
  }

  protected toneStatut(st: ToolEntryRow['status']): SuiteTone {
    if (st === 'operationnel') return 'ok';
    if (st === 'en_cours') return 'info';
    return 'neutral';
  }

  protected ouvrirCreation(): void {
    this.newCode.set('');
    this.newTitre.set('');
    this.newRoute.set('');
    this.newDesc.set('');
    this.creationOuverte.set(true);
  }

  protected async creerOutil(): Promise<void> {
    const ok = await this.store.enregistrerOutil({
      code: this.newCode().trim(),
      title: this.newTitre().trim(),
      categorie: 'exploitation',
      moteur: 'exploitation',
      schemaName: 'Operations',
      routePath: this.newRoute().trim(),
      version: '1.0.0',
      protocolVersion: 'CHUB-1.0',
      status: 'planifie',
      description: this.newDesc().trim(),
      capabilities: ['CHUB.PRG.*'],
    });
    if (ok) this.creationOuverte.set(false);
  }
}
