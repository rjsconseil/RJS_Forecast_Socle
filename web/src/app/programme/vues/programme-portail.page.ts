import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  type SuiteFact,
  type SuiteKpi,
  type SuitePartTone,
} from '../../suite-cadre';
import { PROGRAMME_ETATS } from '../programme.etats';
import { ProgrammeStore } from '../tampon/programme.store';
import type { ToolEntryRow, ToolFamilyCode } from '../tampon/programme.types';

/** La teinte de chaque famille d'outils, la même que dans la Suite Exploitation. */
const TEINTES: Readonly<Record<ToolFamilyCode, SuitePartTone>> = {
  maintenance: 'quotidien',
  mco: 'cycles',
  supervision: 'patrimoine',
  metier: 'projets',
  programme: 'projets',
};

/** Outil « Portail des Outils » : tous les outils par famille, avec leur fiche officielle et le lien pour les ouvrir. */
@Component({
  selector: 'programme-portail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirCreation()">
            {{ 'libelle.programme.portail.enregistrer' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="store.synchroniserManifesteOutils()">
            {{ 'libelle.programme.portail.synchroniser' | texte }}
          </button>
        </ng-container>

        <rjs-suite-toolbar [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte" [(search)]="recherche">
          <rjs-suite-filter toolbarFilters [label]="'libelle.programme.col.categorie' | texte" [options]="familles" [(value)]="filtreFamille" />
        </rjs-suite-toolbar>

        @for (famille of famillesFiltrees(); track famille.id) {
          <rjs-suite-panel [title]="famille.libelle" accent>
            <rjs-suite-badge panelActions [label]="'' + famille.outils.length" />
            <p class="suite-muted">{{ famille.description }}</p>
            <div class="suite-grid-cards">
              @for (outil of famille.outils; track outil.id) {
                <article class="suite-card" [attr.data-hue]="teintes[outil.familyCode ?? 'metier']">
                  <div class="suite-panel-head">
                    <span class="suite-code">{{ outil.code }}</span>
                    <div class="suite-actions">
                      <rjs-suite-state [of]="etats.outil" [value]="outil.status" />
                      @if (outil.specShaStatus && outil.specShaStatus !== 'inconnu') {
                        <rjs-suite-state [of]="etats.ficheOutil" [value]="outil.specShaStatus" />
                      }
                    </div>
                  </div>
                  <strong>{{ outil.title }}</strong>
                  <p class="suite-muted">{{ outil.description }}</p>
                  <rjs-suite-facts [items]="outil.reperes" />
                  <div class="suite-actions">
                    @if (outil.status === 'operationnel' && outil.routePath) {
                      <a class="suite-btn suite-btn-primary" [routerLink]="outil.routePath">
                        {{ 'libelle.programme.portail.ouvrir' | texte }}
                      </a>
                    }
                    <button type="button" class="suite-btn" (click)="fiche.set(outil)">
                      {{ 'libelle.programme.portail.spec-bouton' | texte }}
                    </button>
                  </div>
                </article>
              }
            </div>
          </rjs-suite-panel>
        } @empty {
          <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
        }
      </rjs-suite-phase>

      <rjs-suite-drawer [open]="fiche() !== null" [title]="fiche()?.title ?? ''" [subtitle]="fiche()?.code ?? ''" (closed)="fiche.set(null)">
        @if (fiche(); as outil) {
          <div class="suite-actions">
            <rjs-suite-state [of]="etats.familleOutil" [value]="outil.familyCode" />
            <rjs-suite-state [of]="etats.outil" [value]="outil.status" />
            @if (outil.specShaStatus) {
              <rjs-suite-state [of]="etats.ficheOutil" [value]="outil.specShaStatus" />
            }
          </div>
          <p class="suite-muted">{{ outil.description }}</p>
          <rjs-suite-facts [items]="specification()" />
        }
        <ng-container drawerActions>
          @if (fiche(); as outil) {
            @if (outil.status === 'operationnel' && outil.routePath) {
              <a class="suite-btn suite-btn-primary" [routerLink]="outil.routePath">{{ 'libelle.programme.portail.ouvrir' | texte }}</a>
            }
          }
        </ng-container>
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="creationOuverte()"
        [title]="'libelle.programme.portail.enregistrer' | texte"
        [error]="store.erreur()"
        (closed)="creationOuverte.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="tol-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="newCode" />
          <rjs-suite-field name="tol-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="newTitre" />
          <rjs-suite-field name="tol-fam" [label]="'libelle.programme.col.categorie' | texte" [options]="familles" [(value)]="newFamily" />
          <rjs-suite-field name="tol-route" [label]="'libelle.programme.champ.route' | texte" [(value)]="newRoute" />
          <rjs-suite-field name="tol-desc" kind="longtext" [label]="'libelle.programme.champ.description' | texte" [(value)]="newDesc" />
        </div>
        <rjs-suite-submit drawerActions [disabled]="!newCode().trim() || !newTitre().trim() || !newRoute().trim()" (save)="creerOutil()" (cancelled)="creationOuverte.set(false)" />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ProgrammePortailPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly etats = PROGRAMME_ETATS;
  protected readonly teintes = TEINTES;
  /** Le portail range ses propres outils avec les applications métier : « programme » n'y est pas un rayon. */
  protected readonly familles = suiteStateOptions(PROGRAMME_ETATS.familleOutil).filter(({ value }) => value !== 'programme');

  protected readonly recherche = signal('');
  protected readonly filtreFamille = signal<ToolFamilyCode | ''>('');
  protected readonly fiche = signal<ToolEntryRow | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly newCode = signal('');
  protected readonly newTitre = signal('');
  protected readonly newFamily = signal<ToolFamilyCode>('maintenance');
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
        outils: g.outils
          .filter((t) => !q || `${t.code} ${t.title} ${t.description} ${t.schemaName} ${t.chubPrefix ?? ''}`.toLowerCase().includes(q))
          .map((t) => ({ ...t, reperes: reperesDe(t) })),
      }))
      .filter((g) => g.outils.length > 0);
  });

  /** Où trouver la fiche officielle de l'outil, et par quelles demandes on lui parle. */
  protected readonly specification = computed<SuiteFact[]>(() => {
    const outil = this.fiche();
    if (!outil) return [];
    return [
      ...reperesDe(outil),
      { label: texteDuSite('libelle.programme.portail.chub'), value: outil.chubPrefix || outil.capabilities.join(', ') },
      { label: texteDuSite('libelle.programme.portail.spec-dossier'), value: outil.specFolder },
      { label: texteDuSite('libelle.programme.portail.spec-pdf'), value: outil.specPdfPath },
      { label: texteDuSite('libelle.programme.portail.spec-source'), value: outil.specSourcePath },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerOutils();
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
      familyCode: this.newFamily(),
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

/** Ce qui situe un outil : le moteur qui le porte, la version de son protocole et celle de sa fiche. */
function reperesDe(outil: ToolEntryRow): SuiteFact[] {
  const version = outil.specPages
    ? texteDuSite('libelle.programme.portail.pages-info', { ver: outil.specVersion ?? outil.version, pages: outil.specPages })
    : outil.version;
  return [
    { label: texteDuSite('libelle.programme.portail.moteur'), value: `${outil.moteur} · ${outil.schemaName}` },
    { label: texteDuSite('libelle.programme.portail.protocole'), value: `${outil.protocolVersion} · ${version}` },
  ];
}
