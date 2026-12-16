import { vueMouvements } from './mpv-volets';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ApiError, newRequestKey, toApiError } from '../../../core/api.service';
import { CostCenter, Direction } from '../../../core/models';
import { TextePipe } from '../../../core/textes';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { PageResult } from '../../../shared/page-toolbar.component';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageFocus, BpmPageFrame, bpmLoader } from '../../../bpm/contrat-interface/ecrans';
import { BpmRouterLink } from '../../../bpm/contrat-interface/ecrans';
import { BpmDrafts } from '../../../bpm/contrat-interface/ecrans';
import { inputValue } from '../../../shared/dom-events';

/**
 * Mouvements › Postes et sources. Le catalogue reste indépendant du cycle.
 * La liste des postes (standard puis personnels) et l'ajout d'un poste personnel ; mêmes lectures et commandes que BPM.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-postes',
  imports: [TextePipe, BpmRouterLink, BpmPageFrame],
  templateUrl: './mpv-postes.page.html',
  styles: `
    :host { display: block; }
    .bc-inline { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-8) var(--ecart-12); }
    .bc-inline > span { flex: 1 1 16rem; min-width: 0; }
    .bc-form { display: grid; gap: var(--ecart-12); min-width: 0; }
    .bc-controls input { width: var(--part-100); min-width: 0; min-height: var(--dim-48); }
    .bc-table th a { color: inherit; text-decoration: underline dotted var(--muted); text-underline-offset: .2em; }
    .bc-table th a:hover, .bc-table th a:focus-visible { color: var(--astra-iris, var(--app-accent)); text-decoration-style: solid; }
    .bc-centers { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); gap: var(--ecart-16); padding: var(--ecart-28); }
    @media (max-width: 640px) {
      .bc-centers { padding: var(--ecart-16); }
      .bc-centers .bc-controls { display: grid; grid-template-columns: minmax(0, 1fr); }
      .bc-table th a { overflow-wrap: anywhere; }
    }
  `,
})
export class MpvPostesPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly vue = vueMouvements;
  protected readonly workspace = injectPageWorkspace();
  private readonly bpmApi = inject(BpmApi);
  /** Contexte du bandeau commun (utilisateur, périmètre, période, date de calcul), en lecture seule. */
  protected readonly summary = bpmLoader(() => 0, () => this.bpmApi.summary());

  protected readonly centers = signal<CostCenter[]>([]);
  protected readonly loaded = signal(false);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly standardCenters = computed(() => this.centers().filter((c) => c.standard));
  protected readonly personalCenters = computed(() => this.centers().filter((c) => !c.standard));

  protected readonly ccLabel = signal('');
  protected readonly ccDirection = signal<Direction>('charge');
  protected readonly ccSaving = signal(false);
  protected readonly ccError = signal<ApiError | null>(null);
  private ccRequestKey = newRequestKey();
  protected readonly pendingLabel = computed(() => this.ccLabel().trim());

  constructor() {
    // Brouillon propre à cette page : le nom et le sens d'un poste commencé se retrouvent après un rechargement.
    inject(BpmDrafts).connect('mpv-postes', () => ({ label: this.ccLabel(), direction: this.ccDirection(), requestKey: this.ccRequestKey }), (draft) => {
      this.ccLabel.set(draft.label); this.ccDirection.set(draft.direction); this.ccRequestKey = draft.requestKey;
    }, inject(DestroyRef));
  }

  protected readonly result = computed<PageResult | null>(() => {
    const error = this.ccError();
    if (error) return { message: error.message + texteDuSite('libelle.budget.parametres.votre-saisie-est-conservee'), tone: 'danger' };
    if (this.ccSaving()) return { message: texteDuSite('libelle.site.workspace-parts.enregistrement-en-cours'), tone: 'info' };
    return null;
  });
  protected readonly focus = computed<BpmPageFocus | null>(() => {
    if (!this.loaded()) return null;
    const error = this.ccError();
    if (error) return { title: texteDuSite('libelle.budget.parametres.un-reglage-demande-votre-attention'), detail: error.message + texteDuSite('libelle.budget.parametres.votre-saisie-est-conservee'), tone: 'warning' };
    if (this.pendingLabel()) return { title: '1 réglage(s) à enregistrer', detail: texteDuSite('libelle.budget.parametres.les-commandes-ci-dessus-enregistrent-chaque'), tone: 'warning' };
    return {
      title: texteDuSite('libelle.budget.parametres.nombre-accord-nombre-poste-postes-accord', { nombre: this.personalCenters().length }),
      detail: texteDuSite('libelle.budget.parametres.ajoutez-un-poste-de-charge-ou'), tone: 'info',
    };
  });

  async ngOnInit() {
    await this.load();
  }

  async load() {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      this.centers.set(await this.bpmApi.costCenters());
      this.loaded.set(true);
    } catch (err) {
      this.loadError.set(toApiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  private invalid(message: string) {
    this.ccError.set(new ApiError(400, { code: 'VALIDATION', action: null, message, details: { field: 'label' } }));
  }

  async addCenter() {
    if (this.ccSaving()) return;
    const label = this.pendingLabel();
    if (!label) return this.invalid(texteDuSite('libelle.budget.parametres.indiquez-le-nom-du-centre'));
    this.ccSaving.set(true);
    this.ccError.set(null);
    try {
      const r = await this.bpmApi.addCostCenter({ requestKey: this.ccRequestKey, label, direction: this.ccDirection() });
      this.ccRequestKey = newRequestKey();
      this.centers.set(r.costCenters);
      this.ccLabel.set('');
    } catch (err) {
      this.ccError.set(toApiError(err));
    } finally {
      this.ccSaving.set(false);
    }
  }
}
