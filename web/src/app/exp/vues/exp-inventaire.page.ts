import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe, percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFamilleComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteToolbarComponent,
  suiteState,
  suiteStateOptions,
  type SuiteEnfantEtat,
  type SuiteKpi,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';
import type {
  ExpEnvironment,
  ExpInstallMode,
  ExpInstanceRow,
  ExpInstanceStatus,
} from '../tampon/exp.types';

const OPTIONS_MODE: readonly ExpInstallMode[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];

/** Outil « Inventaire & Santé » : la santé de l'instance choisie, les schémas de la base et le parc des instances. */
@Component({
  selector: 'exp-inventaire-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PercentPipe,
    TextePipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFamilleComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        @if (store.syntheseCourante()) {
          <rjs-suite-kpi-strip [items]="kpis()" />
        }

        <rjs-suite-famille membre="maintenance" [etats]="enfants()" />

        <rjs-suite-panel [title]="'libelle.exp.v2.mnt.topo-titre' | texte" accent>
          <ng-container panelActions>
            <a class="suite-btn" [routerLink]="'admin' | suiteLink">{{ 'libelle.exp.v2.mnt.lien-admin' | texte }}</a>
            <a class="suite-btn" [routerLink]="'reglages' | suiteLink">{{ 'libelle.exp.v2.mnt.lien-reglages' | texte }}</a>
            <a class="suite-btn" [routerLink]="'programme-portail' | suiteLink">{{ 'libelle.exp.v2.mnt.lien-portail' | texte }}</a>
          </ng-container>

          @if (store.topologie(); as topo) {
            <div class="suite-actions">
              <rjs-suite-badge [label]="topo.pgVersion" tone="info" />
              <rjs-suite-badge [label]="topo.nodeVersion" tone="neutral" />
              <rjs-suite-badge
                [label]="libelleMoteur('principal', topo.moteurPrincipalOk)"
                [tone]="topo.moteurPrincipalOk ? 'ok' : 'danger'"
              />
              <rjs-suite-badge
                [label]="libelleMoteur('exploitation', topo.moteurExploitationOk)"
                [tone]="topo.moteurExploitationOk ? 'ok' : 'danger'"
              />
              <rjs-suite-badge
                [label]="topo.sbomPresent ? ('libelle.exp.v2.mnt.topo-sbom-ok' | texte) : ('libelle.exp.v2.mnt.topo-sbom-absent' | texte)"
                [tone]="topo.sbomPresent ? 'ok' : 'warn'"
              />
              <code class="suite-code">{{ topo.sbomPath }}</code>
            </div>

            <div class="suite-facts">
              @for (sc of topo.schemas; track sc.nom) {
                <div class="suite-fact">
                  <span class="suite-code">{{ sc.nom }}</span>
                  <div><rjs-suite-state [of]="etats.schema" [value]="sc.status" /></div>
                  <strong class="suite-field-label">{{ sc.moteur }}</strong>
                  <span class="suite-muted">{{ sc.role }}</span>
                  <span class="suite-muted">{{ 'libelle.exp.v2.mnt.topo-tables' | texte: { nombre: sc.tablesCount } }}</span>
                </div>
              }
            </div>
          } @else {
            <p class="suite-muted">{{ 'libelle.exp.v2.mnt.topo-chargement' | texte }}</p>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <rjs-suite-toolbar
          [searchPlaceholder]="'libelle.exp.inv.recherche' | texte"
          [(search)]="recherche"
        >
          <rjs-suite-filter toolbarFilters [label]="'libelle.exp.inv.filtre-env' | texte" [options]="optionsEnv" [(value)]="filtreEnv" />

          <button
            toolbarActions
            type="button"
            class="suite-btn"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="store.executerControleLocal()"
          >
            {{ 'libelle.exp.inst.executer-local' | texte }}
          </button>
          <button
            toolbarActions
            type="button"
            class="suite-btn"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="store.synchroniserNuits()"
          >
            {{ 'libelle.exp.mco.sync-nuits' | texte }}
          </button>
          <button
            toolbarActions
            type="button"
            class="suite-btn suite-btn-primary"
            (click)="ouvrirCreation()"
          >
            {{ 'libelle.exp.inv.creer-btn' | texte }}
          </button>
        </rjs-suite-toolbar>

        <rjs-suite-panel [title]="'libelle.exp.inv.titre' | texte">
          @if (instancesFiltrees().length === 0) {
            <p class="suite-muted">{{ 'libelle.exp.aucune-instance' | texte }}</p>
          } @else {
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.inv.col-code' | texte }}</th>
                    <th>{{ 'libelle.commun.libelle' | texte }}</th>
                    <th>{{ 'libelle.exp.inv.col-env' | texte }}</th>
                    <th>{{ 'libelle.exp.inv.col-mode' | texte }}</th>
                    <th>{{ 'libelle.exp.inv.col-versions' | texte }}</th>
                    <th>{{ 'libelle.exp.inv.col-sante' | texte }}</th>
                    <th>{{ 'libelle.exp.inv.col-actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (inst of instancesFiltrees(); track inst.id) {
                    <tr (suiteOpen)="ouvrirFicheInstance(inst)">
                      <td>
                        <span class="suite-code">{{ inst.code }}</span>
                      </td>
                      <td>
                        <strong>{{ inst.label }}</strong>
                        @if (inst.baseUrl) {
                          <div class="suite-muted">{{ inst.baseUrl }}</div>
                        }
                      </td>
                      <td><rjs-suite-state [of]="etats.environnement" [value]="inst.environment" /></td>
                      <td><rjs-suite-badge [label]="inst.installMode" tone="neutral" /></td>
                      <td><span class="suite-code">{{ 'libelle.exp.inv.versions-val' | texte: { pg: inst.pgVersion, app: inst.appVersion } }}</span></td>
                      <td>
                        @if (inst.synthese; as s) {
                          <rjs-suite-state [of]="etats.sante" [value]="s.niveauSante" [label]="s.scoreSante + '/100'" />
                        } @else {
                          <rjs-suite-state [of]="etats.instance" [value]="inst.status" />
                        }
                      </td>
                      <td>
                        <div class="suite-actions">
                          @if (inst.id === store.instanceId()) {
                            <rjs-suite-badge [label]="'libelle.exp.inv.active' | texte" tone="ok" />
                          } @else {
                            <button type="button" class="suite-btn" (click)="store.selectionnerInstance(inst.id)">
                              {{ 'libelle.exp.inv.selectionner' | texte }}
                            </button>
                          }
                          <button type="button" class="suite-btn" (click)="ouvrirEdition(inst)">
                            {{ 'libelle.commun.modifier' | texte }}
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="ficheInstance() !== null"
        [title]="'libelle.exp.v2.mnt.fiche-titre' | texte"
        [subtitle]="ficheInstance()?.code ?? ''"
        [error]="store.erreur()"
        (closed)="ficheInstanceId.set(null)"
      >
        @if (ficheInstance(); as inst) {
          <div class="suite-form">
            <div class="suite-field">
              <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-identite' | texte }}</span>
              <div class="suite-actions">
                <rjs-suite-state [of]="etats.environnement" [value]="inst.environment" />
                <rjs-suite-badge [label]="inst.installMode" tone="neutral" />
                <rjs-suite-state [of]="etats.instance" [value]="inst.status" />
                @if (inst.synthese; as s) {
                  <rjs-suite-state [of]="etats.sante" [value]="s.niveauSante" [label]="s.scoreSante + '/100'" />
                }
              </div>
              <div class="suite-muted">
                <span class="suite-code">{{ 'libelle.exp.inv.versions-val' | texte: { pg: inst.pgVersion, app: inst.appVersion } }}</span>
                · {{ 'libelle.exp.v2.mnt.fiche-node' | texte }}
                <code class="suite-code">{{ inst.nodeVersion }}</code>
              </div>
            </div>

            <div class="suite-field">
              <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-resume-ops' | texte }}</span>
              <div class="suite-facts">
                <div class="suite-fact">
                  <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-manifeste' | texte }}</span>
                  @if (dernierManifesteFiche(); as man) {
                    <span class="suite-code">{{ man.versionLabel }}</span>
                    <rjs-suite-badge
                      [label]="man.validationOk ? ('libelle.exp.inst.manifeste-valide' | texte) : ('libelle.exp.inst.manifeste-invalide' | texte)"
                      [tone]="man.validationOk ? 'ok' : 'danger'"
                    />
                  } @else {
                    <span class="suite-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                  }
                </div>

                <div class="suite-fact">
                  <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-deploiement' | texte }}</span>
                  @if (dernierDeploiementFiche(); as dep) {
                    <span class="suite-code">{{ dep.targetRef }}</span>
                    <rjs-suite-state [of]="etats.deploiement" [value]="dep.status" />
                  } @else {
                    <span class="suite-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                  }
                </div>

                <div class="suite-fact">
                  <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-nuit' | texte }}</span>
                  @if (derniereNuitFiche(); as nuit) {
                    <span class="suite-code">{{ nuit.ranAt ?? '—' }}</span>
                    <rjs-suite-state [of]="etats.nuit" [value]="nuit.nightState" />
                  } @else {
                    <span class="suite-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                  }
                </div>

                <div class="suite-fact">
                  <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-slo' | texte }}</span>
                  @if (sloFiche(); as slo) {
                    <span class="suite-fact-value">{{ slo.sondes30jTotal > 0 ? (slo.disponibilite30jPct | pct) : '—' }}</span>
                    <rjs-suite-state [of]="etats.mesure" [value]="slo.etatSlo" />
                  } @else {
                    <span class="suite-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                  }
                </div>
              </div>
            </div>

            <div class="suite-field">
              <span class="suite-field-label">{{ 'libelle.exp.v2.mnt.fiche-raccourcis' | texte }}</span>
              <div class="suite-actions">
                <a class="suite-btn" [routerLink]="'exp-installation' | suiteLink">{{ 'libelle.exp.v2.mnt.fiche-aller-install' | texte }}</a>
                <a class="suite-btn" [routerLink]="'exp-mco' | suiteLink">{{ 'libelle.exp.v2.mnt.fiche-aller-mco' | texte }}</a>
                <a class="suite-btn" [routerLink]="'exp-supervision' | suiteLink">{{ 'libelle.exp.v2.mnt.fiche-aller-sup' | texte }}</a>
              </div>
            </div>

            <h3 class="suite-subtitle">{{ 'libelle.exp.v2.mnt.fiche-edition-titre' | texte }}</h3>

            <rjs-suite-field name="exp-fiche-label" [label]="'libelle.commun.libelle' | texte" [(value)]="ficheLabel" />

            <rjs-suite-field name="exp-fiche-status" [label]="'libelle.commun.statut' | texte" [options]="optionsStatut" [(value)]="ficheStatus" />

            <rjs-suite-field name="exp-fiche-url" [label]="'libelle.exp.inv.champ-url' | texte" [(value)]="ficheUrl" />

            <rjs-suite-field name="exp-fiche-notes" kind="longtext" [label]="'libelle.exp.inv.champ-notes' | texte" [(value)]="ficheNotes" />

          </div>
        }
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !ficheLabel().trim()"
          (save)="enregistrerFicheInstance()"
          (cancelled)="ficheInstanceId.set(null)"
        />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroirOuvert()"
        [title]="editionId() ? ('libelle.exp.inv.modifier-titre' | texte) : ('libelle.exp.inv.creer-btn' | texte)"
        [subtitle]="formCode()"
        [error]="store.erreur()"
        (closed)="tiroirOuvert.set(false)"
      >
        <div class="suite-form">
          @if (!editionId()) {
            <rjs-suite-field name="exp-inst-code" [label]="'libelle.exp.inv.champ-code' | texte" [(value)]="formCode" />
          }

          <rjs-suite-field name="exp-inst-label" [label]="'libelle.commun.libelle' | texte" [(value)]="formLabel" />

          <rjs-suite-field name="exp-inst-env" [label]="'libelle.exp.inv.col-env' | texte" [options]="optionsEnv" [(value)]="formEnv" />

          <rjs-suite-field name="exp-inst-mode" [label]="'libelle.exp.inv.col-mode' | texte" [options]="optionsMode" [(value)]="formMode" />

          @if (editionId()) {
            <rjs-suite-field name="exp-inst-status" [label]="'libelle.commun.statut' | texte" [options]="optionsStatut" [(value)]="formStatus" />
          }

          <rjs-suite-field name="exp-inst-url" [label]="'libelle.exp.inv.champ-url' | texte" [(value)]="formUrl" />

          <div class="suite-grid-2">
            <rjs-suite-field name="exp-inst-pg" [label]="'libelle.exp.inv.champ-pg' | texte" [(value)]="formPg" />
            <rjs-suite-field name="exp-inst-app" [label]="'libelle.exp.inv.champ-app' | texte" [(value)]="formApp" />
          </div>

          <rjs-suite-field name="exp-inst-notes" kind="longtext" [label]="'libelle.exp.inv.champ-notes' | texte" [(value)]="formNotes" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !formLabel().trim() || (!editionId() && !formCode().trim())"
          (save)="soumettreInstance()"
          (cancelled)="tiroirOuvert.set(false)"
        />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpInventairePage implements OnInit {
  protected readonly store = inject(ExpStore);

  protected readonly etats = EXP_ETATS;

  protected readonly optionsEnv = suiteStateOptions(EXP_ETATS.environnement);
  protected readonly optionsMode = OPTIONS_MODE;
  protected readonly optionsStatut = suiteStateOptions(EXP_ETATS.instance);

  protected readonly recherche = signal('');
  protected readonly filtreEnv = signal<ExpEnvironment | ''>('');
  protected readonly tiroirOuvert = signal(false);
  protected readonly editionId = signal<string | null>(null);
  protected readonly editionRev = signal(0);

  // Tiroir Fiche Instance unifié (V2)
  protected readonly ficheInstanceId = signal<string | null>(null);
  protected readonly ficheLabel = signal('');
  protected readonly ficheStatus = signal<ExpInstanceStatus>('actif');
  protected readonly ficheUrl = signal('');
  protected readonly ficheNotes = signal('');

  protected readonly formCode = signal('');
  protected readonly formLabel = signal('');
  protected readonly formEnv = signal<ExpEnvironment>('staging');
  protected readonly formMode = signal<ExpInstallMode>('M3');
  protected readonly formStatus = signal<ExpInstanceStatus>('actif');
  protected readonly formUrl = signal('');
  protected readonly formPg = signal('17');
  protected readonly formApp = signal('1.3.0');
  protected readonly formNotes = signal('');

  protected readonly ficheInstance = computed<ExpInstanceRow | null>(() => {
    const id = this.ficheInstanceId();
    if (!id) return null;
    return this.store.instances().find((i) => i.id === id) ?? null;
  });

  protected readonly dernierManifesteFiche = computed(() => {
    const id = this.ficheInstanceId();
    if (!id) return null;
    return this.store.manifestes().find((m) => m.instanceId === id) ?? null;
  });

  protected readonly dernierDeploiementFiche = computed(() => {
    const id = this.ficheInstanceId();
    if (!id) return null;
    return this.store.deploiements().find((d) => d.instanceId === id) ?? null;
  });

  protected readonly derniereNuitFiche = computed(() => {
    const id = this.ficheInstanceId();
    if (!id) return null;
    return (this.store.etatMco()?.nuits ?? []).find((n) => n.instanceId === id) ?? null;
  });

  protected readonly sloFiche = computed(() => {
    const id = this.ficheInstanceId();
    const sloData = this.store.sloData();
    if (!id || !sloData || sloData.instanceId !== id) return null;
    return sloData.slo;
  });

  protected readonly instancesFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const env = this.filtreEnv();
    return this.store.instances().filter((i) => (!env || i.environment === env)
      && (!q || `${i.code} ${i.label} ${i.baseUrl} ${i.installMode}`.toLowerCase().includes(q)));
  });

  /** Ce que les enfants de Maintenance ont à dire ; Administration n'a rien à compter. */
  protected readonly enfants = computed((): Record<string, SuiteEnfantEtat | undefined> => {
    const aMettreAJour = this.store.applicationsAMettreAJour();
    const controle = this.store.controles()[0];
    return {
      installation: controle && { value: suiteState(EXP_ETATS.controle, controle.status).label, label: texteDuSite('libelle.exp.union.etat-installation'), tone: suiteState(EXP_ETATS.controle, controle.status).tone },
      catalogue: this.store.matriceFlotte().length > 0
        ? { value: aMettreAJour, label: texteDuSite('libelle.exp.union.etat-catalogue'), tone: aMettreAJour > 0 ? 'warn' : 'ok' }
        : undefined,
    };
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const syn = this.store.syntheseCourante();
    const inc = this.store.syntheseData()?.incStats ?? this.store.incStats();
    if (!syn) return [];
    return [
      {
        id: 'sante',
        label: texteDuSite('libelle.exp.kpi.score-sante'),
        value: `${syn.scoreSante}/100`,
        hint: texteDuSite('libelle.exp.kpi.score-hint', { code: syn.code, mode: syn.installMode }),
        tone: suiteState(EXP_ETATS.sante, syn.niveauSante).tone,
      },
      {
        id: 'nuit',
        label: texteDuSite('libelle.exp.kpi.derniere-nuit'),
        value: syn.ageDerniereNuitHeures !== null
          ? texteDuSite('libelle.exp.kpi.nuit-heures', { heures: syn.ageDerniereNuitHeures })
          : texteDuSite('libelle.exp.kpi.nuit-aucune'),
        hint: texteDuSite('libelle.exp.kpi.nuit-hint', { etat: syn.dernierEtatNuit }),
        tone: syn.dernierEtatNuit === 'ok' ? 'ok' : syn.dernierEtatNuit === 'echec' ? 'danger' : 'warn',
        tool: 'exp-mco',
      },
      {
        id: 'regle321',
        label: texteDuSite('libelle.exp.kpi.regle-321'),
        value: syn.regle321Conforme
          ? texteDuSite('libelle.exp.kpi.conforme')
          : texteDuSite('libelle.exp.kpi.incomplete'),
        hint: texteDuSite('libelle.exp.kpi.regle-321-hint', {
          locales: syn.sauvegardesLocales,
          externes: syn.sauvegardesExternesChiffrees,
        }),
        tone: syn.regle321Conforme ? 'ok' : 'warn',
        tool: 'exp-mco',
      },
      {
        id: 'rituels',
        label: texteDuSite('libelle.exp.kpi.rituels-retard'),
        value: syn.rituelsEnRetard,
        hint: texteDuSite('libelle.exp.kpi.rituels-hint', { actifs: syn.rituelsActifs }),
        tone: syn.rituelsEnRetard > 0 ? 'warn' : 'ok',
        tool: 'exp-mco',
      },
      {
        id: 'incidents',
        label: texteDuSite('libelle.exp.kpi.incidents-critiques'),
        value: syn.incidentsP1P2Ouverts,
        hint: texteDuSite('libelle.exp.kpi.incidents-hint', { ouverts: syn.incidentsOuverts }),
        tone: syn.incidentsP1P2Ouverts > 0 ? 'danger' : 'ok',
        tool: 'exp-incidents',
      },
      {
        id: 'runbooks',
        label: texteDuSite('libelle.exp.kpi.runbooks-eprouves'),
        value: `${inc?.runbooksEprouves ?? 0}/${inc?.runbooksTotal ?? 12}`,
        hint: texteDuSite('libelle.exp.kpi.runbooks-hint', { pct: percentText(inc?.couvertureRunbooksPct ?? 0) }),
        tone: 'accent',
        tool: 'exp-incidents',
      },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerTopologie();
  }

  protected libelleMoteur(cible: 'principal' | 'exploitation', ok: boolean): string {
    const nom = cible === 'principal'
      ? texteDuSite('libelle.exp.v2.mnt.topo-moteur-principal')
      : texteDuSite('libelle.exp.v2.mnt.topo-moteur-exploitation');
    const etat = ok
      ? texteDuSite('libelle.exp.v2.mnt.topo-moteur-ok')
      : texteDuSite('libelle.exp.v2.mnt.topo-moteur-ko');
    return `${nom} · ${etat}`;
  }

  protected ouvrirFicheInstance(inst: ExpInstanceRow): void {
    this.tiroirOuvert.set(false);
    this.ficheInstanceId.set(inst.id);
    this.ficheLabel.set(inst.label);
    this.ficheStatus.set(inst.status);
    this.ficheUrl.set(inst.baseUrl);
    this.ficheNotes.set(inst.notes);
    void this.store.selectionnerInstance(inst.id);
  }

  protected async enregistrerFicheInstance(): Promise<void> {
    const inst = this.ficheInstance();
    if (!inst) return;
    const ok = await this.store.modifierInstance(inst.id, inst.revision, {
      label: this.ficheLabel().trim(),
      status: this.ficheStatus(),
      baseUrl: this.ficheUrl().trim(),
      notes: this.ficheNotes().trim(),
    });
    if (ok) {
      this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.fiche-enregistre') });
    }
  }

  protected ouvrirCreation(): void {
    this.ficheInstanceId.set(null);
    this.editionId.set(null);
    this.editionRev.set(0);
    this.formCode.set('');
    this.formLabel.set('');
    this.formEnv.set('staging');
    this.formMode.set('M3');
    this.formStatus.set('actif');
    this.formUrl.set('');
    this.formPg.set('17');
    this.formApp.set('1.3.0');
    this.formNotes.set('');
    this.tiroirOuvert.set(true);
  }

  protected ouvrirEdition(inst: ExpInstanceRow): void {
    this.ficheInstanceId.set(null);
    this.editionId.set(inst.id);
    this.editionRev.set(inst.revision);
    this.formCode.set(inst.code);
    this.formLabel.set(inst.label);
    this.formEnv.set(inst.environment);
    this.formMode.set(inst.installMode);
    this.formStatus.set(inst.status);
    this.formUrl.set(inst.baseUrl);
    this.formPg.set(inst.pgVersion);
    this.formApp.set(inst.appVersion);
    this.formNotes.set(inst.notes);
    this.tiroirOuvert.set(true);
  }

  protected async soumettreInstance(): Promise<void> {
    const id = this.editionId();
    if (id) {
      const ok = await this.store.modifierInstance(id, this.editionRev(), {
        label: this.formLabel().trim(),
        environment: this.formEnv(),
        installMode: this.formMode(),
        status: this.formStatus(),
        baseUrl: this.formUrl().trim(),
        pgVersion: this.formPg().trim(),
        appVersion: this.formApp().trim(),
        notes: this.formNotes().trim(),
      });
      if (ok) this.tiroirOuvert.set(false);
      return;
    }
    const created = await this.store.creerInstance({
      code: this.formCode().trim(),
      label: this.formLabel().trim(),
      environment: this.formEnv(),
      installMode: this.formMode(),
      baseUrl: this.formUrl().trim(),
      pgVersion: this.formPg().trim(),
      appVersion: this.formApp().trim(),
      notes: this.formNotes().trim(),
    });
    if (created) this.tiroirOuvert.set(false);
  }
}
