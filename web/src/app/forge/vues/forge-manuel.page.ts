import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  SuiteFactsComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  type SuiteFact,
  type SuiteKpi,
} from '../../suite-cadre';
import { FORGE_ETATS } from '../forge.etats';
import { ForgeStore } from '../tampon/forge.store';

/**
 * Outil « Manuel & Carte 2IAM » : les parcours documentés et le registre des numéros, c'est-à-dire, pour chaque bouton ou
 * champ, où il mène à l'écran et ce qu'il demande au serveur.
 */
@Component({
  selector: 'forge-manuel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    Rjs2iamDirective,
    SuiteFactsComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
        @if (store.manuel(); as doc) {
          <rjs-suite-facts [items]="reperes()" />
          @for (erreur of doc.validation.erreurs; track erreur) {
            <div class="suite-alert suite-alert-error">{{ erreur }}</div>
          }
        }
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button
          phaseActions
          type="button"
          class="suite-btn suite-btn-primary"
          attribut="ACT_SYNCHRO_IDS_JSON"
          rjs2iam="20"
          rjs2iamKind="back_action"
          rjs2iamTarget="3"
          rjs2iamBackend="63"
          [rjs2iamResult]="store.statutDe('20')"
          (click)="store.synchroniserIdsJson()"
        >
          {{ 'libelle.forge.btn.synchro-ids' | texte }}
        </button>
        <button
          phaseActions
          type="button"
          class="suite-btn"
          [class.suite-btn-warn]="aConfirmer()"
          attribut="ACT_MAJ_CODE_IDS"
          rjs2iam="24"
          rjs2iamKind="back_action"
          rjs2iamTarget="3"
          rjs2iamBackend="74"
          [rjs2iamResult]="store.statutDe('24')"
          (click)="majCodeIds()"
        >
          {{ (aConfirmer() ? 'libelle.forge.btn.maj-code-ids-confirmer' : 'libelle.forge.btn.maj-code-ids') | texte }}
        </button>
        <button
          phaseActions
          type="button"
          class="suite-btn"
          attribut="ACT_VERIFIER_COHERENCE_IDS"
          rjs2iam="25"
          rjs2iamKind="back_action"
          rjs2iamTarget="3"
          rjs2iamBackend="75"
          [rjs2iamResult]="store.statutDe('25')"
          (click)="store.verifierCoherenceIds()"
        >
          {{ 'libelle.forge.btn.verifier-coherence-ids' | texte }}
        </button>

        @if (store.manuel(); as doc) {
          <rjs-suite-panel [title]="'libelle.forge.2iam.parcours' | texte" accent>
            <div class="suite-stack">
              @for (parcours of doc.manuel.parcours; track parcours.id) {
                <div class="suite-card">
                  <strong>{{ parcours.titre }}</strong>
                  <p class="suite-muted">{{ parcours.objectif }}</p>
                  <ol class="parcours">
                    @for (etape of parcours.etapes; track etape.ordre) {
                      <li>
                        <code class="suite-code suite-code-long">{{ etape.seqCode ?? etape.uiId }}</code> {{ etape.explication }}
                      </li>
                    }
                  </ol>
                </div>
              }
            </div>
          </rjs-suite-panel>

          <rjs-suite-panel [title]="'libelle.forge.2iam.elements' | texte">
            <rjs-suite-toolbar [searchPlaceholder]="'libelle.forge.2iam.recherche' | texte" [(search)]="recherche">
              <rjs-suite-filter toolbarFilters [label]="'libelle.site.project-detail.nature' | texte" [options]="natures" [(value)]="nature" />
            </rjs-suite-toolbar>
            @if (elements().length === 0) {
              <p class="suite-muted">{{ 'libelle.forge.2iam.elements.vide' | texte }}</p>
            } @else {
              <div class="suite-table-wrap">
                <table class="suite-table">
                  <thead>
                    <tr>
                      <th>{{ 'libelle.forge.2iam.col.numero' | texte }}</th>
                      <th>{{ 'libelle.forge.2iam.col.uiid' | texte }}</th>
                      <th>{{ 'libelle.site.project-detail.nature' | texte }}</th>
                      <th>{{ 'libelle.forge.2iam.col.identifiants' | texte }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (element of elements(); track element.uiId) {
                      <tr>
                        <td><strong>{{ element.seqCode ?? '—' }}</strong></td>
                        <td>
                          <strong>{{ element.libelle }}</strong>
                          <div class="suite-muted">{{ element.description }}</div>
                        </td>
                        <td><rjs-suite-state [of]="etats.nature" [value]="element.kind" /></td>
                        <td>
                          <code class="suite-code suite-code-long">{{ element.uiId }}</code>
                          <div><span class="suite-muted">{{ 'libelle.forge.2iam.col.cible' | texte }} :</span>&ngsp;<code class="suite-code suite-code-long">{{ element.targetUiId }}</code></div>
                          @if (element.backendActionId) {
                            <div><span class="suite-muted">{{ 'libelle.forge.2iam.col.back' | texte }} :</span>&ngsp;<code class="suite-code suite-code-long">{{ element.backendActionId }}</code></div>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </rjs-suite-panel>
        } @else {
          <p class="suite-muted">{{ 'libelle.forge.2iam.manuel.vide' | texte }}</p>
        }
      </rjs-suite-phase>
    </div>
  `,
  styles: [`
    .parcours {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-4);
      margin: 0;
      padding-left: var(--ecart-20);
      font-size: var(--fs-sm);
    }
  `],
})
export class ForgeManuelPage {
  protected readonly store = inject(ForgeStore);
  protected readonly etats = FORGE_ETATS;
  protected readonly natures = suiteStateOptions(FORGE_ETATS.nature);
  /** La mise à jour réécrit des fichiers du code : le premier clic demande confirmation. */
  protected readonly aConfirmer = signal(false);

  protected readonly recherche = signal('');
  protected readonly nature = signal<keyof typeof FORGE_ETATS.nature | ''>('');

  protected readonly elements = computed(() => {
    const cherche = this.recherche().trim().toLowerCase();
    const nature = this.nature();
    return (this.store.manuel()?.manuel.elements ?? []).filter((element) => (!nature || element.kind === nature)
      && (!cherche || `${element.seqCode} ${element.uiId} ${element.backendActionId ?? ''} ${element.libelle} ${element.description}`.toLowerCase().includes(cherche)));
  });

  protected readonly kpis = computed<readonly SuiteKpi[]>(() => {
    const doc = this.store.manuel();
    const ids = this.store.idsBase();
    return [
      { id: 'ids', label: texteDuSite('libelle.forge.kpi.ids2iam'), value: ids?.total ?? '—', tone: 'info' },
      {
        id: 'a-synchroniser',
        label: texteDuSite('libelle.forge.2iam.kpi.a-synchroniser'),
        value: ids?.enAttenteSync ?? '—',
        tone: ids?.enAttenteSync ? 'warn' : 'neutral',
      },
      { id: 'ecrans', label: texteDuSite('libelle.forge.2iam.kpi.ecrans'), value: doc?.validation.totalEcrans ?? '—', tone: 'neutral' },
      { id: 'elements', label: texteDuSite('libelle.forge.2iam.kpi.elements'), value: doc?.validation.totalElements ?? '—', tone: 'neutral' },
      { id: 'parcours', label: texteDuSite('libelle.forge.2iam.kpi.parcours'), value: doc?.validation.totalParcours ?? '—', tone: 'neutral' },
    ];
  });

  protected readonly reperes = computed((): SuiteFact[] => {
    const doc = this.store.manuel();
    return [
      { label: texteDuSite('libelle.forge.2iam.fichier'), value: doc?.cheminRelatif },
      { label: texteDuSite('libelle.forge.2iam.source'), value: doc?.source },
      { label: texteDuSite('libelle.forge.2iam.version'), value: doc?.manuel.version, tone: doc?.validation.ok ? 'ok' : 'danger' },
    ];
  });

  protected majCodeIds(): void {
    if (!this.aConfirmer()) {
      this.aConfirmer.set(true);
      return;
    }
    this.aConfirmer.set(false);
    void this.store.appliquerMajCodeIds();
  }
}
