import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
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
import { ExpStore } from '../tampon/exp.store';
import type {
  ExpEnvironment,
  ExpInstallMode,
  ExpInstanceRow,
  ExpInstanceStatus,
  ExpTopologieSchemaRow,
} from '../tampon/exp.types';

const OPTIONS_ENV: readonly { value: '' | ExpEnvironment; key: string }[] = [
  { value: '', key: 'libelle.exp.inv.tous-envs' },
  { value: 'local', key: 'libelle.exp.inv.env-local' },
  { value: 'staging', key: 'libelle.exp.inv.env-staging' },
  { value: 'prod', key: 'libelle.exp.inv.env-prod' },
];

const OPTIONS_ENV_FORM: readonly { value: ExpEnvironment; key: string }[] = [
  { value: 'local', key: 'libelle.exp.inv.env-local' },
  { value: 'staging', key: 'libelle.exp.inv.env-staging' },
  { value: 'prod', key: 'libelle.exp.inv.env-prod' },
];

const OPTIONS_MODE: readonly ExpInstallMode[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];

const OPTIONS_STATUT: readonly { value: ExpInstanceStatus; key: string }[] = [
  { value: 'actif', key: 'libelle.exp.inv.statut-actif' },
  { value: 'maintenance', key: 'libelle.exp.inv.statut-maintenance' },
  { value: 'hors_ligne', key: 'libelle.exp.inv.statut-hors-ligne' },
  { value: 'archive', key: 'libelle.exp.inv.statut-archive' },
];

/** Vue `/exploitation` (OUT-MNT-01 & OUT-MNT-03) : synthèse SQL de santé, topologie 4 schémas & parc instances. */
@Component({
  selector: 'exp-inventaire-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PercentPipe,
    TextePipe,
    SuiteKpiStripComponent,
    SuiteToolbarComponent,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
  ],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <section class="exp-phase" aria-labelledby="exp-inv-phase-1">
      <p id="exp-inv-phase-1" class="exp-phase-tag">{{ 'libelle.exp.v2.mnt.phase-etat' | texte }}</p>

      @if (store.syntheseCourante()) {
        <rjs-suite-kpi-strip [items]="kpis()" (selectKpi)="onKpiClick($event)" />
      }

      <section class="exp-panel exp-panel-accent" aria-labelledby="exp-topo-heading">
        <header class="exp-panel-head">
          <h2 id="exp-topo-heading" class="exp-panel-title">{{ 'libelle.exp.v2.mnt.topo-titre' | texte }}</h2>
          <div class="exp-actions">
            @if (store.topologie(); as topo) {
              @for (lien of topo.liensAdmin; track lien.code) {
                <a class="exp-btn" [routerLink]="lien.route">{{ libelleLienAdmin(lien.code, lien.label) }}</a>
              }
            } @else {
              <a class="exp-btn" routerLink="/admin">{{ 'libelle.exp.v2.mnt.lien-admin' | texte }}</a>
              <a class="exp-btn" routerLink="/reglages">{{ 'libelle.exp.v2.mnt.lien-reglages' | texte }}</a>
              <a class="exp-btn" routerLink="/programme/portail">{{ 'libelle.exp.v2.mnt.lien-portail' | texte }}</a>
            }
          </div>
        </header>

        @if (store.topologie(); as topo) {
          <div class="exp-actions">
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
            <code class="exp-code">{{ topo.sbomPath }}</code>
          </div>

          <div class="exp-stat-grid">
            @for (sc of topo.schemas; track sc.nom) {
              <div class="exp-stat-box">
                <div class="exp-panel-head">
                  <span class="exp-code">{{ sc.nom }}</span>
                  <rjs-suite-badge [label]="libelleStatutSchema(sc.status)" [tone]="toneStatutSchema(sc.status)" />
                </div>
                <strong class="exp-field-label">{{ sc.moteur }}</strong>
                <span class="exp-muted">{{ sc.role }}</span>
                <span class="exp-muted">{{ 'libelle.exp.v2.mnt.topo-tables' | texte: { nombre: sc.tablesCount } }}</span>
              </div>
            }
          </div>
        } @else {
          <p class="exp-muted">{{ 'libelle.exp.v2.mnt.topo-chargement' | texte }}</p>
        }
      </section>
    </section>

    <section class="exp-phase" aria-labelledby="exp-inv-phase-2">
      <p id="exp-inv-phase-2" class="exp-phase-tag">{{ 'libelle.exp.v2.mnt.phase-agir' | texte }}</p>

      <rjs-suite-toolbar
        [search]="recherche()"
        [searchPlaceholder]="'libelle.exp.inv.recherche' | texte"
        (searchChange)="recherche.set($event)"
      >
        <select
          toolbarFilters
          class="exp-select"
          [value]="filtreEnv()"
          [attr.aria-label]="'libelle.exp.inv.filtre-env' | texte"
          (change)="filtreEnv.set(inputValue($event))"
        >
          @for (opt of optionsEnv; track opt.value) {
            <option [value]="opt.value" [selected]="opt.value === filtreEnv()">{{ opt.key | texte }}</option>
          }
        </select>

        <button
          toolbarActions
          type="button"
          class="exp-btn"
          [disabled]="store.actionEnCours() || !store.instanceId()"
          (click)="store.executerControleLocal()"
        >
          {{ 'libelle.exp.inst.executer-local' | texte }}
        </button>
        <button
          toolbarActions
          type="button"
          class="exp-btn"
          [disabled]="store.actionEnCours() || !store.instanceId()"
          (click)="store.synchroniserNuits()"
        >
          {{ 'libelle.exp.mco.sync-nuits' | texte }}
        </button>
        <button
          toolbarActions
          type="button"
          class="exp-btn exp-btn-primary"
          (click)="ouvrirCreation()"
        >
          {{ 'libelle.exp.inv.creer-btn' | texte }}
        </button>
      </rjs-suite-toolbar>

      <section class="exp-panel" aria-labelledby="exp-inv-heading">
        <header class="exp-panel-head">
          <h2 id="exp-inv-heading" class="exp-panel-title">{{ 'libelle.exp.inv.titre' | texte }}</h2>
        </header>

        @if (instancesFiltrees().length === 0) {
          <p class="exp-muted">{{ 'libelle.exp.aucune-instance' | texte }}</p>
        } @else {
          <div class="exp-table-wrap">
            <table class="exp-table">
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
                  <tr
                    class="exp-row-click"
                    tabindex="0"
                    (click)="ouvrirFicheInstance(inst)"
                    (keydown.enter)="ouvrirFicheInstance(inst)"
                  >
                    <td>
                      <span class="exp-code">{{ inst.code }}</span>
                    </td>
                    <td>
                      <strong>{{ inst.label }}</strong>
                      @if (inst.baseUrl) {
                        <div class="exp-muted">{{ inst.baseUrl }}</div>
                      }
                    </td>
                    <td><rjs-suite-badge [label]="inst.environment" tone="info" /></td>
                    <td><rjs-suite-badge [label]="inst.installMode" tone="neutral" /></td>
                    <td><span class="exp-code">{{ 'libelle.exp.inv.versions-val' | texte: { pg: inst.pgVersion, app: inst.appVersion } }}</span></td>
                    <td>
                      @if (inst.synthese; as s) {
                        <rjs-suite-badge [label]="s.scoreSante + '/100'" [tone]="toneSante(s.niveauSante)" />
                      } @else {
                        <rjs-suite-badge [label]="inst.status" tone="neutral" />
                      }
                    </td>
                    <td>
                      <div class="exp-actions">
                        @if (inst.id === store.instanceId()) {
                          <rjs-suite-badge [label]="'libelle.exp.inv.active' | texte" tone="ok" />
                        } @else {
                          <button
                            type="button"
                            class="exp-btn"
                            (click)="$event.stopPropagation(); store.selectionnerInstance(inst.id)"
                          >
                            {{ 'libelle.exp.inv.selectionner' | texte }}
                          </button>
                        }
                        <button
                          type="button"
                          class="exp-btn"
                          (click)="$event.stopPropagation(); ouvrirEdition(inst)"
                        >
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
      </section>
    </section>

    <rjs-suite-drawer
      [open]="ficheInstance() !== null"
      [title]="'libelle.exp.v2.mnt.fiche-titre' | texte"
      [subtitle]="ficheInstance()?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="ficheInstanceId.set(null)"
    >
      @if (ficheInstance(); as inst) {
        <div class="exp-form">
          <div class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-identite' | texte }}</span>
            <div class="exp-actions">
              <rjs-suite-badge [label]="inst.environment" tone="info" />
              <rjs-suite-badge [label]="inst.installMode" tone="neutral" />
              <rjs-suite-badge [label]="inst.status" [tone]="inst.status === 'actif' ? 'ok' : 'warn'" />
              @if (inst.synthese; as s) {
                <rjs-suite-badge [label]="s.scoreSante + '/100'" [tone]="toneSante(s.niveauSante)" />
              }
            </div>
            <div class="exp-muted">
              <span class="exp-code">{{ 'libelle.exp.inv.versions-val' | texte: { pg: inst.pgVersion, app: inst.appVersion } }}</span>
              · {{ 'libelle.exp.v2.mnt.fiche-node' | texte }}
              <code class="exp-code">{{ inst.nodeVersion }}</code>
            </div>
          </div>

          <div class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-resume-ops' | texte }}</span>
            <div class="exp-stat-grid">
              <div class="exp-stat-box">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-manifeste' | texte }}</span>
                @if (dernierManifesteFiche(); as man) {
                  <span class="exp-code">{{ man.versionLabel }}</span>
                  <rjs-suite-badge
                    [label]="man.validationOk ? ('libelle.exp.inst.manifeste-valide' | texte) : ('libelle.exp.inst.manifeste-invalide' | texte)"
                    [tone]="man.validationOk ? 'ok' : 'danger'"
                  />
                } @else {
                  <span class="exp-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                }
              </div>

              <div class="exp-stat-box">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-deploiement' | texte }}</span>
                @if (dernierDeploiementFiche(); as dep) {
                  <span class="exp-code">{{ dep.targetRef }}</span>
                  <rjs-suite-badge [label]="dep.status" [tone]="dep.status === 'reussi' ? 'ok' : dep.status === 'echec' ? 'danger' : 'warn'" />
                } @else {
                  <span class="exp-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                }
              </div>

              <div class="exp-stat-box">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-nuit' | texte }}</span>
                @if (derniereNuitFiche(); as nuit) {
                  <span class="exp-code">{{ nuit.ranAt ?? '—' }}</span>
                  <rjs-suite-badge [label]="nuit.nightState" [tone]="nuit.nightState === 'ok' ? 'ok' : nuit.nightState === 'anomalies' ? 'warn' : 'danger'" />
                } @else {
                  <span class="exp-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                }
              </div>

              <div class="exp-stat-box">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-slo' | texte }}</span>
                @if (sloFiche(); as slo) {
                  <span class="exp-stat-value">{{ slo.disponibilite30jPct | pct }}</span>
                  <rjs-suite-badge [label]="slo.etatSlo" [tone]="slo.etatSlo === 'ok' ? 'ok' : slo.etatSlo === 'warning' ? 'warn' : 'danger'" />
                } @else {
                  <span class="exp-muted">{{ 'libelle.exp.v2.mnt.fiche-aucune-donnee' | texte }}</span>
                }
              </div>
            </div>
          </div>

          <div class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-raccourcis' | texte }}</span>
            <div class="exp-actions">
              <button type="button" class="exp-btn" (click)="naviguerDepuisFiche('/exploitation/installation')">
                {{ 'libelle.exp.v2.mnt.fiche-aller-install' | texte }}
              </button>
              <button type="button" class="exp-btn" (click)="naviguerDepuisFiche('/exploitation/mco')">
                {{ 'libelle.exp.v2.mnt.fiche-aller-mco' | texte }}
              </button>
              <button type="button" class="exp-btn" (click)="naviguerDepuisFiche('/exploitation/supervision')">
                {{ 'libelle.exp.v2.mnt.fiche-aller-sup' | texte }}
              </button>
            </div>
          </div>

          <div class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.fiche-edition-titre' | texte }}</span>
          </div>

          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.commun.libelle' | texte }}</span>
            <input id="exp-fiche-label" class="exp-input" [value]="ficheLabel()" (input)="ficheLabel.set(inputValue($event))" />
          </label>

          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.commun.statut' | texte }}</span>
            <select id="exp-fiche-status" class="exp-select" [value]="ficheStatus()" (change)="ficheStatus.set(inputValue($event))">
              @for (st of optionsStatut; track st.value) {
                <option [value]="st.value" [selected]="st.value === ficheStatus()">{{ st.key | texte }}</option>
              }
            </select>
          </label>

          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.inv.champ-url' | texte }}</span>
            <input id="exp-fiche-url" class="exp-input" [value]="ficheUrl()" (input)="ficheUrl.set(inputValue($event))" />
          </label>

          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.inv.champ-notes' | texte }}</span>
            <textarea id="exp-fiche-notes" class="exp-textarea" [value]="ficheNotes()" (input)="ficheNotes.set(inputValue($event))"></textarea>
          </label>

          <div class="exp-actions">
            <button
              type="button"
              class="exp-btn exp-btn-primary"
              [disabled]="store.actionEnCours() || !ficheLabel().trim()"
              (click)="enregistrerFicheInstance()"
            >
              {{ 'libelle.commun.enregistrer' | texte }}
            </button>
            <button type="button" class="exp-btn" (click)="ficheInstanceId.set(null)">
              {{ 'libelle.commun.fermer' | texte }}
            </button>
          </div>
        </div>
      }
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirOuvert()"
      [title]="editionId() ? ('libelle.exp.inv.modifier-titre' | texte) : ('libelle.exp.inv.creer-btn' | texte)"
      [subtitle]="formCode()"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirOuvert.set(false)"
    >
      <div class="exp-form">
        @if (!editionId()) {
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.inv.champ-code' | texte }}</span>
            <input id="exp-inst-code" class="exp-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </label>
        }

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.commun.libelle' | texte }}</span>
          <input id="exp-inst-label" class="exp-input" [value]="formLabel()" (input)="formLabel.set(inputValue($event))" />
        </label>

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inv.col-env' | texte }}</span>
          <select id="exp-inst-env" class="exp-select" [value]="formEnv()" (change)="formEnv.set(inputValue($event))">
            @for (opt of optionsEnvForm; track opt.value) {
              <option [value]="opt.value" [selected]="opt.value === formEnv()">{{ opt.key | texte }}</option>
            }
          </select>
        </label>

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inv.col-mode' | texte }}</span>
          <select id="exp-inst-mode" class="exp-select" [value]="formMode()" (change)="formMode.set(inputValue($event))">
            @for (m of optionsMode; track m) {
              <option [value]="m" [selected]="m === formMode()">{{ m }}</option>
            }
          </select>
        </label>

        @if (editionId()) {
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.commun.statut' | texte }}</span>
            <select id="exp-inst-status" class="exp-select" [value]="formStatus()" (change)="formStatus.set(inputValue($event))">
              @for (st of optionsStatut; track st.value) {
                <option [value]="st.value" [selected]="st.value === formStatus()">{{ st.key | texte }}</option>
              }
            </select>
          </label>
        }

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inv.champ-url' | texte }}</span>
          <input id="exp-inst-url" class="exp-input" [value]="formUrl()" (input)="formUrl.set(inputValue($event))" />
        </label>

        <div class="exp-grid-2">
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.inv.champ-pg' | texte }}</span>
            <input id="exp-inst-pg" class="exp-input" [value]="formPg()" (input)="formPg.set(inputValue($event))" />
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.inv.champ-app' | texte }}</span>
            <input id="exp-inst-app" class="exp-input" [value]="formApp()" (input)="formApp.set(inputValue($event))" />
          </label>
        </div>

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inv.champ-notes' | texte }}</span>
          <textarea id="exp-inst-notes" class="exp-textarea" [value]="formNotes()" (input)="formNotes.set(inputValue($event))"></textarea>
        </label>

        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours() || !formLabel().trim() || (!editionId() && !formCode().trim())"
            (click)="soumettreInstance()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirOuvert.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ExpInventairePage implements OnInit {
  protected readonly store = inject(ExpStore);
  private readonly router = inject(Router);
  protected readonly inputValue = inputValue;

  protected readonly optionsEnv = OPTIONS_ENV;
  protected readonly optionsEnvForm = OPTIONS_ENV_FORM;
  protected readonly optionsMode = OPTIONS_MODE;
  protected readonly optionsStatut = OPTIONS_STATUT;

  protected readonly recherche = signal('');
  protected readonly filtreEnv = signal('');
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
        tone: this.toneSante(syn.niveauSante),
        clickable: false,
      },
      {
        id: 'nuit',
        label: texteDuSite('libelle.exp.kpi.derniere-nuit'),
        value: syn.ageDerniereNuitHeures !== null
          ? texteDuSite('libelle.exp.kpi.nuit-heures', { heures: syn.ageDerniereNuitHeures })
          : texteDuSite('libelle.exp.kpi.nuit-aucune'),
        hint: texteDuSite('libelle.exp.kpi.nuit-hint', { etat: syn.dernierEtatNuit }),
        tone: syn.dernierEtatNuit === 'ok' ? 'ok' : syn.dernierEtatNuit === 'echec' ? 'danger' : 'warn',
        clickable: true,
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
        clickable: true,
      },
      {
        id: 'rituels',
        label: texteDuSite('libelle.exp.kpi.rituels-retard'),
        value: syn.rituelsEnRetard,
        hint: texteDuSite('libelle.exp.kpi.rituels-hint', { actifs: syn.rituelsActifs }),
        tone: syn.rituelsEnRetard > 0 ? 'warn' : 'ok',
        clickable: true,
      },
      {
        id: 'incidents',
        label: texteDuSite('libelle.exp.kpi.incidents-critiques'),
        value: syn.incidentsP1P2Ouverts,
        hint: texteDuSite('libelle.exp.kpi.incidents-hint', { ouverts: syn.incidentsOuverts }),
        tone: syn.incidentsP1P2Ouverts > 0 ? 'danger' : 'ok',
        clickable: true,
      },
      {
        id: 'runbooks',
        label: texteDuSite('libelle.exp.kpi.runbooks-eprouves'),
        value: `${inc?.runbooksEprouves ?? 0}/${inc?.runbooksTotal ?? 12}`,
        hint: texteDuSite('libelle.exp.kpi.runbooks-hint', { pct: inc?.couvertureRunbooksPct ?? 0 }),
        tone: 'accent',
        clickable: true,
      },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerTopologie();
  }

  protected toneSante(niveau: string): SuiteTone {
    if (niveau === 'en_ordre') return 'ok';
    if (niveau === 'attention') return 'warn';
    return 'danger';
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

  protected libelleStatutSchema(status: ExpTopologieSchemaRow['status']): string {
    if (status === 'ok') return texteDuSite('libelle.exp.v2.mnt.topo-schema-ok');
    if (status === 'warning') return texteDuSite('libelle.exp.v2.mnt.topo-schema-warn');
    return texteDuSite('libelle.exp.v2.mnt.topo-schema-missing');
  }

  protected toneStatutSchema(status: ExpTopologieSchemaRow['status']): SuiteTone {
    if (status === 'ok') return 'ok';
    if (status === 'warning') return 'warn';
    return 'danger';
  }

  protected libelleLienAdmin(code: string, fallback: string): string {
    if (code === 'ADMIN') return texteDuSite('libelle.exp.v2.mnt.lien-admin');
    if (code === 'REGLAGES') return texteDuSite('libelle.exp.v2.mnt.lien-reglages');
    if (code === 'PORTAIL') return texteDuSite('libelle.exp.v2.mnt.lien-portail');
    return fallback;
  }

  protected onKpiClick(kpi: SuiteKpi): void {
    const routes: Record<string, string> = {
      nuit: '/exploitation/mco',
      regle321: '/exploitation/mco',
      rituels: '/exploitation/mco',
      incidents: '/exploitation/incidents',
      runbooks: '/exploitation/incidents',
    };
    const cible = routes[kpi.id];
    if (cible) void this.router.navigateByUrl(cible);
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

  protected naviguerDepuisFiche(route: string): void {
    this.ficheInstanceId.set(null);
    void this.router.navigateByUrl(route);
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
