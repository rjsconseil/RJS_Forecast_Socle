import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteKpiStripComponent,
  SuiteToolbarComponent,
  type SuiteKpi,
  type SuiteTone,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { ToolEntryRow, ToolFamilyCode } from '../tampon/programme.types';

/**
 * Vue 2.5 (V2) : Portail des Outils classé en 3 Familles officielles (`1_Maintenance`, `2_MCO`, `3_Supervision`)
 * + Applications Métier Forecast, connecté en direct à `docs/Documentation_Officielle/99_Sources/manifeste-outils.json`
 * avec contrôle SHA-256 PDF ↔ source/*.md, tiroir Fiche Spécification et lancement direct de chaque outil.
 */
@Component({
  selector: 'programme-portail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, SuiteKpiStripComponent, SuiteToolbarComponent, SuiteBadgeComponent, SuiteDrawerComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <section class="prg-phase" data-cockpit-phase="state">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.etat' | texte }}</p>
      <rjs-suite-kpi-strip [items]="kpis()" />
    </section>

    <section class="prg-phase" data-cockpit-phase="act">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.agir' | texte }}</p>

      <rjs-suite-toolbar
        [search]="recherche()"
        [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte"
        (searchChange)="recherche.set($event)"
      >
        <select toolbarFilters class="prg-select" [value]="filtreFamille()" (change)="filtreFamille.set(inputValue($event))">
          <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
          @for (opt of famillesFiltres; track opt) {
            <option [value]="opt" [selected]="opt === filtreFamille()">{{ opt }}</option>
          }
        </select>
        <button toolbarActions type="button" class="prg-btn" [disabled]="store.actionEnCours()" (click)="store.synchroniserManifesteOutils()">
          {{ 'libelle.programme.portail.synchroniser' | texte }}
        </button>
        <button toolbarActions type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreation()">
          {{ 'libelle.programme.portail.enregistrer' | texte }}
        </button>
      </rjs-suite-toolbar>

      @for (fam of famillesFiltrees(); track fam.id) {
        <section class="prg-panel prg-panel-accent">
          <header class="prg-panel-head">
            <div>
              <span class="prg-code">{{ fam.dossier }}</span>
              <h2 class="prg-panel-title">{{ fam.libelle }}</h2>
              <p class="prg-muted">{{ fam.description }}</p>
            </div>
            <rjs-suite-badge [label]="String(fam.outils.length)" [tone]="toneFamille(fam.id)" />
          </header>

          <div class="prg-grid-cards">
            @for (tool of fam.outils; track tool.id) {
              <article class="prg-card prg-card-famille" [attr.data-famille]="tool.familyCode ?? fam.id">
                <div class="prg-panel-head">
                  <span class="prg-code">{{ tool.code }}</span>
                  <div class="prg-actions">
                    <rjs-suite-badge [label]="tool.status" [tone]="toneStatut(tool.status)" />
                    @if (tool.specShaStatus && tool.specShaStatus !== 'inconnu') {
                      <rjs-suite-badge
                        [label]="(tool.specShaStatus === 'synchronise' ? 'libelle.programme.portail.sha-sync' : 'libelle.programme.portail.sha-derive') | texte"
                        [tone]="tool.specShaStatus === 'synchronise' ? 'ok' : 'warn'"
                      />
                    }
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
                    <dd>
                      {{ tool.protocolVersion }} ·
                      @if (tool.specPages) {
                        {{ 'libelle.programme.portail.pages-info' | texte: { ver: tool.specVersion ?? tool.version, pages: tool.specPages } }}
                      } @else {
                        {{ tool.version }}
                      }
                    </dd>
                  </div>
                </dl>
                <div class="prg-actions">
                  @if (tool.status === 'operationnel' && tool.routePath) {
                    <a class="prg-btn prg-btn-primary" [routerLink]="tool.routePath">
                      {{ 'libelle.programme.portail.ouvrir' | texte }}
                    </a>
                  }
                  <button type="button" class="prg-btn" (click)="specSelectionnee.set(tool)">
                    {{ 'libelle.programme.portail.spec-bouton' | texte }}
                  </button>
                </div>
              </article>
            }
          </div>
        </section>
      } @empty {
        <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
      }
    </section>

    <!-- Tiroir Fiche Spécification technique de l'outil (PDF + source/*.md + CHUB) -->
    <rjs-suite-drawer
      [open]="specSelectionnee() !== null"
      [title]="specSelectionnee()?.title ?? ''"
      [subtitle]="specSelectionnee()?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="specSelectionnee.set(null)"
    >
      @if (specSelectionnee(); as sp) {
        <div class="prg-form">
          <div class="prg-actions">
            <rjs-suite-badge [label]="sp.familyCode ?? sp.categorie" [tone]="toneFamille(sp.familyCode ?? sp.categorie)" />
            <rjs-suite-badge [label]="sp.status" [tone]="toneStatut(sp.status)" />
            @if (sp.specShaStatus) {
              <rjs-suite-badge [label]="sp.specShaStatus" [tone]="sp.specShaStatus === 'synchronise' ? 'ok' : 'warn'" />
            }
          </div>
          <p class="prg-muted">{{ sp.description }}</p>
          <dl class="prg-dl">
            <div>
              <dt>{{ 'libelle.programme.portail.moteur' | texte }}</dt>
              <dd>{{ sp.moteur }} · {{ sp.schemaName }}</dd>
            </div>
            <div>
              <dt>{{ 'libelle.programme.portail.chub' | texte }}</dt>
              <dd>{{ sp.chubPrefix || sp.capabilities.join(', ') }}</dd>
            </div>
            @if (sp.specFolder) {
              <div>
                <dt>{{ 'libelle.programme.portail.spec-dossier' | texte }}</dt>
                <dd><span class="prg-code">{{ sp.specFolder }}</span></dd>
              </div>
            }
            @if (sp.specPdfPath) {
              <div>
                <dt>{{ 'libelle.programme.portail.spec-pdf' | texte }}</dt>
                <dd><span class="prg-code">{{ sp.specPdfPath }}</span></dd>
              </div>
            }
            @if (sp.specSourcePath) {
              <div>
                <dt>{{ 'libelle.programme.portail.spec-source' | texte }}</dt>
                <dd><span class="prg-code">{{ sp.specSourcePath }}</span></dd>
              </div>
            }
          </dl>
          @if (sp.status === 'operationnel' && sp.routePath) {
            <a class="prg-btn prg-btn-primary" [routerLink]="sp.routePath" (click)="specSelectionnee.set(null)">
              {{ 'libelle.programme.portail.ouvrir' | texte }}
            </a>
          }
        </div>
      }
    </rjs-suite-drawer>

    <!-- Tiroir 2.5.1 : Référencer un nouvel outil autonome dans le registre Operations.EP_OUT_tools -->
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
          <label class="prg-field-label" for="tol-fam">{{ 'libelle.programme.col.categorie' | texte }}</label>
          <select id="tol-fam" class="prg-select" [value]="newFamily()" (change)="newFamily.set(inputValue($event))">
            @for (opt of famillesFiltres; track opt) {
              <option [value]="opt" [selected]="opt === newFamily()">{{ opt }}</option>
            }
          </select>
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
  protected readonly String = String;
  protected readonly famillesFiltres = ['maintenance', 'mco', 'supervision', 'metier'] as const;

  protected readonly recherche = signal('');
  protected readonly filtreFamille = signal('');
  protected readonly specSelectionnee = signal<ToolEntryRow | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly newCode = signal('');
  protected readonly newTitre = signal('');
  protected readonly newFamily = signal('maintenance');
  protected readonly newRoute = signal('');
  protected readonly newDesc = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const cat = this.store.catalogueFamilles();
    const fams = cat?.familles ?? [];
    const countOf = (id: string) => fams.find((f) => f.id === id)?.outils.length ?? 0;
    return [
      { id: 'f-mnt', label: texteDuSite('libelle.programme.portail.famille-maintenance'), value: countOf('maintenance'), tone: 'ok' },
      { id: 'f-mco', label: texteDuSite('libelle.programme.portail.famille-mco'), value: countOf('mco'), tone: 'warn' },
      { id: 'f-sup', label: texteDuSite('libelle.programme.portail.famille-supervision'), value: countOf('supervision'), tone: 'info' },
      {
        id: 'f-sync',
        label: texteDuSite('libelle.programme.portail.famille-sync'),
        value: cat?.manifesteDisponible ? `${cat.synchronises}/${cat.totalManifeste}` : '—',
        tone: (cat?.derives ?? 0) > 0 ? 'warn' : 'ok',
      },
    ];
  });

  protected readonly famillesFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const famFilter = this.filtreFamille();
    const cat = this.store.catalogueFamilles();
    const groupes = cat?.familles?.length
      ? cat.familles
      : [{ id: 'tous', ordre: 1, dossier: 'Outils', libelle: texteDuSite('libelle.programme.nav.portail'), description: '', outils: this.store.outils() }];

    return groupes
      .filter((g) => !famFilter || g.id === famFilter)
      .map((g) => ({
        ...g,
        outils: g.outils.filter(
          (t) => !q || `${t.code} ${t.title} ${t.description} ${t.schemaName} ${t.chubPrefix ?? ''}`.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.outils.length > 0);
  });

  ngOnInit(): void {
    void this.store.chargerOutils();
  }

  protected toneFamille(id: string): SuiteTone {
    if (id === 'maintenance') return 'ok';
    if (id === 'mco') return 'warn';
    if (id === 'supervision') return 'info';
    return 'accent';
  }

  protected toneStatut(st: ToolEntryRow['status']): SuiteTone {
    if (st === 'operationnel') return 'ok';
    if (st === 'en_cours') return 'info';
    return 'neutral';
  }

  protected ouvrirCreation(): void {
    this.newCode.set('');
    this.newTitre.set('');
    this.newFamily.set('maintenance');
    this.newRoute.set('');
    this.newDesc.set('');
    this.creationOuverte.set(true);
  }

  protected async creerOutil(): Promise<void> {
    const ok = await this.store.enregistrerOutil({
      code: this.newCode().trim(),
      title: this.newTitre().trim(),
      categorie: this.newFamily() === 'metier' ? 'metier' : 'exploitation',
      familyCode: this.newFamily() as ToolFamilyCode,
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
