import { vueMouvements } from './mpv-volets';
import { computed, DestroyRef, inject, OnInit, signal, Directive } from '@angular/core';
import { texteDuSite } from '../../../../core/rjsf-texte/textes';
import { ApiError, newRequestKey, toApiError } from '../../../../core/api.service';
import { CostCenter, Direction } from '../../../../core/models';
import { injectPageWorkspace } from '../../../../plan/page-workspace';
import { PageResult } from '../../../../shared/page-toolbar.component';
import { MpvAcces, creerEcriture, creerLectureTampon, TamponBrouillons } from '../../contrats/connexion';
import { BpmPageFocus } from '../../contrats/vivre';
import { inputValue } from '../../../../shared/dom-events';

/**
 * Mouvements › Postes et sources. Le catalogue reste indépendant du cycle.
 * La liste des postes (standard puis personnels) et l'ajout d'un poste personnel ; mêmes lectures et commandes que BPM.
 */
@Directive()
export abstract class MpvPostesController implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly vue = vueMouvements;
  protected readonly workspace = injectPageWorkspace();
  private readonly bpmApi = inject(MpvAcces);
  /** Contexte du bandeau commun (utilisateur, périmètre, période, date de calcul), en lecture seule. */
  protected readonly summary = creerLectureTampon(() => 0, () => this.bpmApi.summary());

  protected readonly centers = signal<CostCenter[]>([]);
  protected readonly loaded = signal(false);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly standardCenters = computed(() => this.centers().filter((c) => c.standard));
  protected readonly personalCenters = computed(() => this.centers().filter((c) => !c.standard));

  protected readonly ccLabel = signal('');
  protected readonly ccDirection = signal<Direction>('charge');
  private readonly ajout = creerEcriture<ApiError | null>(null, (_traduite, origine) => origine);
  protected readonly ccSaving = this.ajout.enCours;
  protected readonly ccError = this.ajout.erreur;
  private ccRequestKey = newRequestKey();
  protected readonly pendingLabel = computed(() => this.ccLabel().trim());

  constructor() {
    // Brouillon propre à cette page : le nom et le sens d'un poste commencé se retrouvent après un rechargement.
    inject(TamponBrouillons).connect('mpv-postes', () => ({ label: this.ccLabel(), direction: this.ccDirection(), requestKey: this.ccRequestKey }), (draft) => {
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
    if (this.pendingLabel()) return { title: '1 réglage à enregistrer', detail: texteDuSite('libelle.budget.parametres.les-commandes-ci-dessus-enregistrent-chaque'), tone: 'warning' };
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
    this.ajout.signaler(new ApiError(400, { code: 'VALIDATION', action: null, message, details: { field: 'label' } }));
  }

  async addCenter() {
    if (this.ccSaving()) return;
    const label = this.pendingLabel();
    if (!label) return this.invalid(texteDuSite('libelle.budget.parametres.indiquez-le-nom-du-centre'));
    await this.ajout.lancer(async () => {
      const r = await this.bpmApi.addCostCenter({ requestKey: this.ccRequestKey, label, direction: this.ccDirection() });
      this.ccRequestKey = newRequestKey();
      this.centers.set(r.costCenters);
      this.ccLabel.set('');
      return r;
    });
  }
}
