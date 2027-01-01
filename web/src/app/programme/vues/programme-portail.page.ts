import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SUITE_GENEALOGIE,
  SUITE_LIGNEES,
  SUITE_LIVRAISON_GENEALOGIE,
  SUITE_TABLES_PAR_PERSONNE,
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteToolbarComponent,
  suiteLignee,
  suiteMembre,
  suiteParente,
  suiteRelationsDe,
  suiteStateOptions,
  suiteTablePersonne,
  type SuiteAirDeFamille,
  type SuiteFact,
  type SuiteKpi,
  type SuiteLigneeId,
  type SuiteMembre,
  type SuitePartTone,
  type SuiteRelationCompilee,
  type SuiteTablePersonne,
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

const LIGNEE_PAR_FAMILLE: Readonly<Partial<Record<string, SuiteLigneeId>>> = {
  maintenance: 'maintenance',
  mco: 'mco',
  supervision: 'supervision',
};

interface MembreFratrieVue {
  readonly membre: SuiteMembre;
  readonly table: SuiteTablePersonne;
  readonly ligneeNom: string;
  readonly airLabel: string;
  readonly parenteLabel: string;
}

/** Outil « Portail des Outils » : la fratrie Forecast et les trois unions d'exploitation, lus dans la généalogie compilée. */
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
    SuiteLinkPipe,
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

        @if (!filtreFamille() && fratrieFiltree().length > 0) {
          <rjs-suite-panel [title]="'libelle.programme.portail.fratrie-titre' | texte" [attr.data-air-famille]="'cadre'" accent>
            <div panelActions class="suite-actions">
              <rjs-suite-badge [label]="ligneeFratrie.nomFamille" tone="accent" />
              <rjs-suite-badge [label]="'' + fratrieFiltree().length" />
            </div>
            <p class="suite-muted">
              {{ 'libelle.programme.portail.fratrie-desc' | texte: { mere: mere.prenom, tableMere: mere.nomTable } }}
            </p>
            <div class="suite-grid-cards">
              @for (item of fratrieFiltree(); track item.membre.id) {
                <article class="suite-card" data-hue="projets" data-air-famille="cadre">
                  <div class="suite-panel-head">
                    <span class="suite-code">{{ item.table.nomTable }}</span>
                    <div class="suite-actions">
                      <rjs-suite-badge [label]="item.ligneeNom" tone="accent" />
                      @if (item.membre.applicationAutonomeActive) {
                        <rjs-suite-badge [label]="'libelle.programme.portail.autonome' | texte" tone="ok" />
                      }
                    </div>
                  </div>
                  <strong>{{ item.membre.prenom | texte }}</strong>
                  <p class="suite-muted">{{ item.parenteLabel }} · {{ item.airLabel }}</p>
                  <div class="suite-actions">
                    @if (item.membre.outilId) {
                      <a class="suite-btn suite-btn-primary" [routerLink]="item.membre.outilId | suiteLink">
                        {{ 'libelle.programme.portail.ouvrir' | texte }}
                      </a>
                    }
                    <button type="button" class="suite-btn" (click)="personneInspectee.set(item.table)">
                      {{ 'libelle.programme.portail.liens-bouton' | texte }}
                    </button>
                  </div>
                </article>
              }
            </div>
          </rjs-suite-panel>
        }

        @for (famille of famillesFiltrees(); track famille.id) {
          <rjs-suite-panel [title]="famille.libelle" [attr.data-air-famille]="famille.air" accent>
            <div panelActions class="suite-actions">
              @if (famille.nomFamille) {
                <rjs-suite-badge [label]="famille.nomFamille" tone="accent" />
              }
              <rjs-suite-badge [label]="'' + famille.outils.length" />
            </div>
            <p class="suite-muted">
              {{ famille.description }}
              @if (famille.airLabel) {
                · {{ famille.airLabel }}
              }
            </p>
            <div class="suite-grid-cards">
              @for (outil of famille.outils; track outil.id) {
                <article class="suite-card" [attr.data-hue]="teintes[outil.familyCode ?? 'metier']" [attr.data-air-famille]="famille.air">
                  <div class="suite-panel-head">
                    <span class="suite-code">{{ outil.code }}</span>
                    <div class="suite-actions">
                      @if (outil.nomTable) {
                        <rjs-suite-badge [label]="outil.nomTable" tone="info" />
                      }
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
          @if (genealogieFiche(); as gen) {
            <rjs-suite-panel [title]="'libelle.programme.portail.genealogie-titre' | texte">
              <rjs-suite-badge panelActions [label]="gen.table.nomTable" tone="accent" />
              <rjs-suite-facts [items]="gen.reperes" />
              <div class="suite-list">
                @for (rel of gen.relations; track rel.relationId) {
                  <div class="suite-row">
                    <div class="suite-row-main">
                      <span class="suite-code">{{ rel.autreTable }}</span>
                      <strong>{{ rel.autrePrenom }}</strong>
                      <span class="suite-muted">{{ rel.autreNomFamille }}</span>
                    </div>
                    <div class="suite-row-meta">
                      <rjs-suite-state [of]="etats.relationParente" [value]="rel.lienParente" />
                    </div>
                  </div>
                }
              </div>
            </rjs-suite-panel>
          }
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
        [open]="personneInspectee() !== null"
        [title]="personneInspectee()?.prenom ?? ''"
        [subtitle]="personneInspectee()?.nomTable ?? ''"
        (closed)="personneInspectee.set(null)"
      >
        @if (personneInspectee(); as pers) {
          <rjs-suite-facts [items]="reperesPersonne(pers)" />
          <rjs-suite-panel [title]="'libelle.programme.portail.genealogie-titre' | texte">
            <rjs-suite-badge panelActions [label]="'' + relationsPersonne().length" />
            <div class="suite-list">
              @for (rel of relationsPersonne(); track rel.relationId) {
                <div class="suite-row">
                  <div class="suite-row-main">
                    <span class="suite-code">{{ rel.autreTable }}</span>
                    <strong>{{ rel.autrePrenom }}</strong>
                    <span class="suite-muted">{{ rel.autreNomFamille }}</span>
                  </div>
                  <div class="suite-row-meta">
                    <rjs-suite-state [of]="etats.relationParente" [value]="rel.lienParente" />
                  </div>
                </div>
              }
            </div>
          </rjs-suite-panel>
        }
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
  protected readonly ligneeFratrie = SUITE_LIGNEES.fratrie;
  protected readonly mere = SUITE_TABLES_PAR_PERSONNE['N0_InterfaceProgramme'];
  /** Le portail range ses propres outils avec les applications métier : « programme » n'y est pas un rayon. */
  protected readonly familles = suiteStateOptions(PROGRAMME_ETATS.familleOutil).filter(({ value }) => value !== 'programme');

  protected readonly recherche = signal('');
  protected readonly filtreFamille = signal<ToolFamilyCode | ''>('');
  protected readonly fiche = signal<ToolEntryRow | null>(null);
  protected readonly personneInspectee = signal<SuiteTablePersonne | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly newCode = signal('');
  protected readonly newTitre = signal('');
  protected readonly newFamily = signal<ToolFamilyCode>('maintenance');
  protected readonly newRoute = signal('');
  protected readonly newDesc = signal('');

  private readonly fratrieComplete: readonly MembreFratrieVue[] = SUITE_GENEALOGIE
    .filter((m) => m.lignee === 'fratrie')
    .map((membre) => {
      const table = suiteTablePersonne(membre.id)!;
      const lignee = suiteLignee(membre.lignee);
      return {
        membre,
        table,
        ligneeNom: lignee.nomFamille,
        airLabel: texteDuSite(lignee.airLabel),
        parenteLabel: texteDuSite(suiteParente(membre).lienLabel),
      };
    });

  protected readonly fratrieFiltree = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    if (!q) return this.fratrieComplete;
    return this.fratrieComplete.filter((item) =>
      `${item.table.nomTable} ${item.table.prenom} ${item.ligneeNom} ${item.parenteLabel}`.toLowerCase().includes(q),
    );
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const cat = this.store.catalogueFamilles();
    const fams = cat?.familles ?? [];
    const countOf = (id: string) => fams.find((f) => f.id === id)?.outils.length ?? 0;
    return [
      {
        id: 'f-fratrie',
        label: texteDuSite('libelle.programme.portail.famille-fratrie'),
        value: this.fratrieComplete.length,
        hint: texteDuSite('libelle.programme.portail.fratrie-hint', {
          tables: SUITE_LIVRAISON_GENEALOGIE.totalPersonnes,
          relations: SUITE_LIVRAISON_GENEALOGIE.totalRelations,
        }),
        tone: 'accent',
        tool: 'forge-catalogue',
      },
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
      .map((g) => {
        const ligneeId = LIGNEE_PAR_FAMILLE[g.id];
        const lignee = ligneeId ? suiteLignee(ligneeId) : null;
        const air: SuiteAirDeFamille = lignee?.air ?? 'cadre';
        return {
          ...g,
          air,
          nomFamille: lignee?.nomFamille ?? '',
          airLabel: lignee ? texteDuSite(lignee.airLabel) : '',
          outils: g.outils
            .filter((t) => !q || `${t.code} ${t.title} ${t.description} ${t.schemaName} ${t.chubPrefix ?? ''}`.toLowerCase().includes(q))
            .map((t) => {
              const membre = SUITE_GENEALOGIE.find((m) => m.code === t.code);
              return { ...t, nomTable: membre?.nomTable ?? '', reperes: reperesDe(t, membre) };
            }),
        };
      })
      .filter((g) => g.outils.length > 0);
  });

  /** Où trouver la fiche officielle de l'outil, et par quelles demandes on lui parle. */
  protected readonly specification = computed<SuiteFact[]>(() => {
    const outil = this.fiche();
    if (!outil) return [];
    const membre = SUITE_GENEALOGIE.find((m) => m.code === outil.code);
    return [
      ...reperesDe(outil, membre),
      { label: texteDuSite('libelle.programme.portail.chub'), value: outil.chubPrefix || outil.capabilities.join(', ') },
      { label: texteDuSite('libelle.programme.portail.spec-dossier'), value: outil.specFolder },
      { label: texteDuSite('libelle.programme.portail.spec-pdf'), value: outil.specPdfPath },
      { label: texteDuSite('libelle.programme.portail.spec-source'), value: outil.specSourcePath },
    ];
  });

  protected readonly genealogieFiche = computed<{
    table: SuiteTablePersonne;
    reperes: SuiteFact[];
    relations: readonly SuiteRelationCompilee[];
  } | null>(() => {
    const outil = this.fiche();
    if (!outil) return null;
    const membre = SUITE_GENEALOGIE.find((m) => m.code === outil.code);
    const table = membre ? suiteTablePersonne(membre.id) : null;
    if (!table) return null;
    const relations = suiteRelationsDe(table.membreId).filter(
      (r) => r.lienParente === 'pere' || r.lienParente === 'grand_mere' || r.lienParente === 'frere_soeur_union' || r.lienParente === 'tante',
    );
    return { table, reperes: this.reperesPersonne(table), relations };
  });

  protected readonly relationsPersonne = computed<readonly SuiteRelationCompilee[]>(() => {
    const pers = this.personneInspectee();
    return pers ? suiteRelationsDe(pers.membreId) : [];
  });

  protected reperesPersonne(table: SuiteTablePersonne): SuiteFact[] {
    const lignee = suiteLignee(table.lignee);
    const membre = suiteMembre(table.membreId);
    return [
      { label: texteDuSite('libelle.programme.portail.table-personne'), value: `${table.nomTable} (${table.personneId})` },
      { label: texteDuSite('libelle.programme.portail.nom-famille'), value: table.nomFamille },
      { label: texteDuSite('libelle.programme.portail.air-famille'), value: texteDuSite(lignee.airLabel) },
      ...(membre ? [{ label: texteDuSite('libelle.programme.portail.parente'), value: texteDuSite(suiteParente(membre).lienLabel) }] : []),
      { label: texteDuSite('libelle.programme.portail.berceau-pret'), value: table.niveauCode },
    ];
  }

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
function reperesDe(outil: ToolEntryRow, membre?: SuiteMembre): SuiteFact[] {
  const version = outil.specPages
    ? texteDuSite('libelle.programme.portail.pages-info', { ver: outil.specVersion ?? outil.version, pages: outil.specPages })
    : outil.version;
  return [
    { label: texteDuSite('libelle.programme.portail.moteur'), value: `${outil.moteur} · ${outil.schemaName}` },
    { label: texteDuSite('libelle.programme.portail.protocole'), value: `${outil.protocolVersion} · ${version}` },
    ...(membre ? [{ label: texteDuSite('libelle.programme.portail.parente'), value: texteDuSite(suiteParente(membre).lienLabel) }] : []),
  ];
}
