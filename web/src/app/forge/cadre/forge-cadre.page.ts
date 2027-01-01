import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteApplicationComponent,
  SuiteBadgeComponent,
  type SuiteAlert,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteCreation,
  type SuiteEngineStatus,
  type SuiteRailFocus,
  suiteState,
} from '../../suite-cadre';
import { FORGE_SUITE } from '../forge.application';
import { FORGE_ETATS } from '../forge.etats';
import { ForgeStore } from '../tampon/forge.store';

/**
 * Poupée 3 · Forge Forecast : elle remplit le cadre commun avec ses chiffres du moment et montre, sous l'écran ouvert, le
 * dernier résultat 2IAM. Ses familles, ses outils et leurs adresses sont dans sa fiche (`forge.application.ts`).
 */
@Component({
  selector: 'forge-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ForgeStore],
  imports: [TextePipe, SuiteApplicationComponent, SuiteBadgeComponent, Rjs2iamDirective, Rjs2iamStatusForDirective],
  template: `
    <rjs-suite-application
      [application]="fiche"
      [badges]="pastilles()"
      [note]="note()"
      [creations]="creations()"
      [bridges]="ponts()"
      [alert]="alerte()"
      [focus]="priorite()"
      [engines]="moteurs()"
      [toast]="store.toast()"
      [busy]="store.chargement()"
      (reload)="relire()"
      (create)="lancer($event)"
      (toastDismiss)="store.effacerToast()"
    >
      <button
        suiteActions
        type="button"
        class="suite-btn"
        attribut="NAV_ONGLET_CHUB"
        rjs2iam="41"
        rjs2iamKind="ui_navigation"
        rjs2iamTarget="40"
        (click)="store.naviguer2iam('41', '40', 'forge-chub')"
      >
        {{ 'libelle.forge.nav.chub' | texte }}
      </button>

      @if (store.dernierResultat2iam(); as res) {
        <section
          suiteRail
          class="astra-mod suite-rail-focus"
          data-mod="focus"
          attribut="ZONE_INSPECTEUR_2IAM"
          rjs2iam="21"
          [attr.data-tone]="issue().tone"
          [rjs2iamStatusFor]="'' + (res.triggerSeq ?? res.triggerUiId ?? 21)"
          [rjs2iamResult]="res"
        >
          <h2 class="astra-rail-title">{{ 'libelle.forge.2iam.inspecteur' | texte }}</h2>
          <div class="suite-chips">
            <rjs-suite-badge [tone]="issue().tone" [label]="issue().label" />
            @if (res.triggerUiId) {
              <code class="suite-code">{{ res.triggerUiId }}</code>
            }
            @if (res.targetUiId) {
              <code class="suite-code">→ {{ res.targetUiId }}</code>
            }
            @if (res.backendActionId) {
              <code class="suite-code">{{ res.backendActionId }}</code>
            }
          </div>
          @if (res.summary) {
            <p>{{ res.summary }}</p>
          }
          @if (res.runId) {
            <button type="button" class="suite-btn" (click)="store.ouvrirLogAction(res.backendActionId, res.runId)">
              {{ 'libelle.forge.btn.voir-logs-action' | texte }}
            </button>
          }
        </section>
      }
    </rjs-suite-application>
  `,
})
export class ForgeCadrePage implements OnInit {
  protected readonly store = inject(ForgeStore);
  protected readonly fiche = FORGE_SUITE;

  /** L'issue du dernier geste 2IAM ; une réponse du serveur qui n'en dit rien est une réussite. */
  protected readonly issue = computed(() => suiteState(FORGE_ETATS.resultat, this.store.dernierResultat2iam()?.status ?? 'ok'));

  protected readonly pastilles = computed((): SuiteBadges<typeof FORGE_SUITE> => ({
    'forge-manuel': { value: this.store.idsBase()?.enAttenteSync || null, tone: 'warn' },
    'forge-chub': { value: this.store.chubParams()?.synthese.nbInstancesTotal, tone: 'info' },
  }));

  protected readonly note = computed(() => {
    const vue = this.store.vue();
    const ids = this.store.idsBase();
    if (!vue && !ids) return '';
    return texteDuSite('libelle.forge.cadre.note', {
      applications: vue?.applications.length ?? 0,
      ids: ids?.total ?? vue?.manuel2iam.validation.totalElements ?? 0,
    });
  });

  protected readonly alerte = computed((): SuiteAlert | null => {
    const enAttente = this.store.idsBase()?.enAttenteSync ?? 0;
    if (enAttente <= 0) return null;
    return {
      tool: 'forge-manuel',
      action: texteDuSite('libelle.forge.alerte.voir'),
      title: texteDuSite('libelle.forge.alerte.sync-titre'),
      text: texteDuSite('libelle.forge.alerte.sync-texte', { nombre: enAttente }),
    };
  });

  protected readonly priorite = computed((): SuiteRailFocus | null => {
    const enAttente = this.store.idsBase()?.enAttenteSync ?? 0;
    if (enAttente > 0) {
      return {
        title: texteDuSite('libelle.forge.alerte.sync-titre'),
        detail: texteDuSite('libelle.forge.alerte.sync-texte', { nombre: enAttente }),
        tone: 'warn',
      };
    }
    const vue = this.store.vue();
    if (!vue) return null;
    return {
      title: texteDuSite('libelle.forge.focus.ok-titre'),
      detail: texteDuSite('libelle.forge.focus.ok-detail', {
        applications: vue.applications.length,
        transverses: vue.transverses.length,
      }),
      tone: 'ok',
    };
  });

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'nouvelle-app', key: 'A', tool: 'forge-creer', label: texteDuSite('libelle.forge.btn.nouvelle') },
    { kind: 'synchro-ids', key: 'S', tool: 'forge-manuel', label: texteDuSite('libelle.forge.creation.synchro-ids') },
    { kind: 'ouvrir-chub', key: 'C', tool: 'forge-chub', label: texteDuSite('libelle.forge.creation.chub') },
  ]);

  protected readonly ponts = computed((): SuiteBridge[] => {
    const vue = this.store.vue();
    const chub = this.store.chubParams();
    const ids = this.store.idsBase();
    const aSynchroniser = ids?.enAttenteSync ?? 0;
    return [
      { tool: 'forge-catalogue', label: texteDuSite('libelle.forge.kpi.apps'), value: vue?.applications.length ?? '—' },
      {
        tool: 'forge-manuel', label: texteDuSite('libelle.forge.kpi.ids2iam'), value: ids?.total ?? vue?.manuel2iam.validation.totalElements ?? '—',
        hint: aSynchroniser > 0 ? texteDuSite('libelle.forge.pont.a-synchroniser', { nombre: aSynchroniser }) : undefined,
        state: aSynchroniser > 0 ? 'watch' : 'ok',
      },
      {
        tool: 'forge-chub', label: texteDuSite('libelle.forge.chub.kpi.parametres'), value: chub?.synthese.totalParametres ?? '—',
        hint: chub ? suiteState(FORGE_ETATS.mode, chub.synthese.modeActif).label : undefined,
      },
      { tool: 'programme-portail', label: texteDuSite('libelle.forge.nav.portail'), value: '→' },
      { tool: 'ticketing-file', label: texteDuSite('libelle.forge.pont.ticketing'), value: '→' },
      { tool: 'connaissance-espaces', label: texteDuSite('libelle.forge.nav.connaissance'), value: '→' },
    ];
  });

  /** Chaque pastille dit ce qu'une lecture vient de rendre ; avant elle, rien n'est annoncé en marche. */
  protected readonly moteurs = computed((): SuiteEngineStatus[] => {
    const vue = this.store.vue();
    const chub = this.store.chubParams();
    return [
      {
        id: 'moteur-2', label: texteDuSite('libelle.forge.moteur.jambe2'), ok: vue ? true : null,
        detail: vue ? texteDuSite('libelle.forge.moteur.jambe2-detail', { applications: vue.applications.length, transverses: vue.transverses.length }) : undefined,
      },
      {
        id: 'chub', label: texteDuSite('libelle.forge.moteur.chub'), ok: chub ? true : null,
        detail: chub ? texteDuSite('libelle.forge.moteur.chub-detail', { mode: suiteState(FORGE_ETATS.mode, chub.synthese.modeActif).label, instances: chub.synthese.nbInstancesTotal }) : undefined,
      },
      {
        id: '2iam', label: texteDuSite('libelle.forge.moteur.2iam'), ok: vue ? vue.manuel2iam.validation.ok !== false : null,
        detail: vue ? texteDuSite('libelle.forge.moteur.2iam-detail', { nombre: vue.manuel2iam.validation.totalElements }) : undefined,
      },
    ];
  });

  ngOnInit(): void {
    this.relire();
  }

  protected relire(): void {
    void this.store.chargerVue();
    void this.store.chargerManuel('forge');
    void this.store.chargerParametresChub();
  }

  /** Les gestes de « Nouveau » passent par 2IAM : le journal garde la trace de chacun. */
  protected lancer(geste: string): void {
    if (geste === 'nouvelle-app') this.store.naviguer2iam('5', '2', 'forge-creer');
    else if (geste === 'ouvrir-chub') this.store.naviguer2iam('41', '40', 'forge-chub');
    else if (geste === 'synchro-ids') void this.store.synchroniserIdsJson();
  }
}
