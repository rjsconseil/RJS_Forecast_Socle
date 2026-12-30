import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteBadgeComponent,
  SuiteShellComponent,
  type SuiteBridgeItem,
  type SuiteCreateItem,
  type SuiteEngineStatus,
  type SuiteNavItem,
  type SuitePartTone,
  type SuiteStepItem,
} from '../../suite-cadre';
import { ForgeStore } from '../tampon/forge.store';

interface RubriqueForge {
  readonly id: 'catalogue' | 'creer' | 'manuel' | 'chub' | 'logs';
  readonly teinte: SuitePartTone;
  readonly icon: string;
  readonly titreCle: string;
  readonly aideCle: string;
  readonly route: string;
}

const RUBRIQUES: readonly RubriqueForge[] = [
  { id: 'catalogue', teinte: 'projets', icon: 'projets', titreCle: 'libelle.forge.nav.catalogue', aideCle: 'libelle.forge.aide.catalogue', route: '/forge' },
  { id: 'creer', teinte: 'budget', icon: 'listes', titreCle: 'libelle.forge.nav.creer', aideCle: 'libelle.forge.aide.creer', route: '/forge/creer' },
  { id: 'manuel', teinte: 'patrimoine', icon: 'historique', titreCle: 'libelle.forge.nav.manuel', aideCle: 'libelle.forge.aide.manuel', route: '/forge/manuel' },
  { id: 'chub', teinte: 'quotidien', icon: 'equilibre', titreCle: 'libelle.forge.nav.chub', aideCle: 'libelle.forge.aide.chub', route: '/forge/chub' },
  { id: 'logs', teinte: 'cycles', icon: 'cycle', titreCle: 'libelle.forge.nav.logs', aideCle: 'libelle.forge.aide.logs', route: '/forge/journal-2iam' },
];

/**
 * Cadre 2 « Forge Forecast » : spécialise le Cadre 1 MPV (`rjs-suite-shell`) sur la Jambe 2
 * avec la navigation dédiée (Catalogue N3/N2, Formulaire N3+Lignes N2, Manuel 2IAM, Console CHUB, Journal Back 2IAM),
 * les ponts chiffrés `.astra-bridges`, le menu `+ Nouveau` et le bandeau inspecteur 2IAM.
 */
@Component({
  selector: 'forge-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ForgeStore],
  imports: [RouterOutlet, TextePipe, SuiteShellComponent, SuiteBadgeComponent, Rjs2iamDirective, Rjs2iamStatusForDirective],
  styleUrls: ['../forge-ui.scss'],
  template: `
    <rjs-suite-shell
      [brandMark]="'libelle.forge.sigle' | texte"
      [brandIcon]="rubriqueActive().icon"
      brandLink="/forge"
      [brandTitle]="'libelle.forge.titre-court' | texte"
      [brandSubtitle]="'libelle.forge.moteur-sous-titre' | texte"
      [eyebrow]="'libelle.forge.surtitre' | texte"
      [title]="titrePage()"
      [helpText]="aidePage()"
      [part]="rubriqueActive().teinte"
      [steps]="steps()"
      [navItems]="navItems()"
      [createItems]="createItems()"
      [bridges]="bridges()"
      [toast]="store.toast()"
      [engines]="engines()"
      backLink="/modules"
      [backLabel]="'libelle.site.app.tous-les-modules' | texte"
      (createSelect)="executerCreationRapide($event)"
      (toastDismiss)="store.effacerToast()"
    >
      <button
        shellActions
        type="button"
        class="forge-btn forge-btn--ghost"
        attribut="NAV_ONGLET_CHUB"
        rjs2iam="41"
        rjs2iamKind="ui_navigation"
        rjs2iamTarget="40"
        (click)="store.naviguer2iam('41', '40', '/forge/chub')"
      >
        {{ 'libelle.forge.nav.chub' | texte }}
      </button>

      <router-outlet />

      @if (store.dernierResultat2iam(); as res2iam) {
        <section
          class="forge-2iam-status"
          attribut="ZONE_INSPECTEUR_2IAM"
          rjs2iam="21"
          [class.forge-2iam-status--ok]="res2iam.status === 'ok'"
          [class.forge-2iam-status--warn]="res2iam.status === 'warning'"
          [class.forge-2iam-status--err]="res2iam.status === 'error' || res2iam.status === 'refused'"
          [rjs2iamStatusFor]="res2iam.triggerSeq ? String(res2iam.triggerSeq) : (res2iam.triggerUiId ?? '21')"
          [rjs2iamResult]="res2iam"
        >
          <div class="forge-head-row">
            <strong>{{ 'libelle.forge.2iam.inspecteur' | texte }}</strong>
            <div class="forge-chips">
              <rjs-suite-badge [tone]="res2iam.status === 'ok' ? 'ok' : res2iam.status === 'warning' ? 'warn' : 'danger'" [label]="res2iam.status ?? 'ok'" />
              @if (res2iam.triggerUiId) {
                <code class="forge-mono">{{ res2iam.triggerUiId }}</code>
              }
              @if (res2iam.targetUiId) {
                <code class="forge-mono">→ {{ res2iam.targetUiId }}</code>
              }
              @if (res2iam.backendActionId) {
                <code class="forge-mono">{{ res2iam.backendActionId }}</code>
              }
              @if (res2iam.runId) {
                <button
                  type="button"
                  class="forge-btn forge-btn--ghost"
                  (click)="store.ouvrirLogAction(res2iam.backendActionId, res2iam.runId)"
                >
                  {{ 'libelle.forge.btn.voir-logs-action' | texte }}
                </button>
              }
            </div>
          </div>
          @if (res2iam.summary) {
            <div class="forge-muted">{{ res2iam.summary }}</div>
          }
        </section>
      }
    </rjs-suite-shell>
  `,
})
export class ForgeCadrePage implements OnInit {
  protected readonly String = String;
  protected readonly store = inject(ForgeStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly urlCourante = signal(this.router.url);

  protected readonly rubriqueActive = computed<RubriqueForge>(() => {
    const url = this.urlCourante();
    if (url.startsWith('/forge/creer') || url.startsWith('/forge/modifier')) return RUBRIQUES[1];
    if (url.startsWith('/forge/manuel')) return RUBRIQUES[2];
    if (url.startsWith('/forge/chub')) return RUBRIQUES[3];
    if (url.startsWith('/forge/journal-2iam')) return RUBRIQUES[4];
    return RUBRIQUES[0];
  });

  protected readonly titrePage = computed(() => texteDuSite(this.rubriqueActive().titreCle));
  protected readonly aidePage = computed(() => texteDuSite(this.rubriqueActive().aideCle));

  protected readonly steps = computed<readonly SuiteStepItem[]>(() => {
    const activeId = this.rubriqueActive().id;
    const activeIdx = RUBRIQUES.findIndex((r) => r.id === activeId);
    return RUBRIQUES.map((r, i) => ({
      id: r.id,
      label: texteDuSite(r.titreCle),
      link: r.route,
      teinte: r.teinte,
      active: i === activeIdx,
      before: i < activeIdx,
    }));
  });

  protected readonly navItems = computed<readonly SuiteNavItem[]>(() => {
    const chub = this.store.chubParams();
    const ids = this.store.idsBase();
    return RUBRIQUES.map((r) => ({
      id: r.id,
      label: texteDuSite(r.titreCle),
      link: r.route,
      icon: r.icon,
      teinte: r.teinte,
      exact: r.id === 'catalogue',
      badge: r.id === 'chub' && chub
        ? String(chub.synthese.nbInstancesTotal)
        : r.id === 'manuel' && ids && ids.enAttenteSync > 0
          ? String(ids.enAttenteSync)
          : undefined,
      badgeTone: r.id === 'chub' ? 'info' : 'warn',
    }));
  });

  protected readonly createItems = computed<readonly SuiteCreateItem[]>(() => [
    { kind: 'nouvelle-app', label: texteDuSite('libelle.forge.btn.nouvelle'), key: 'A', icon: 'listes', teinte: 'budget' },
    { kind: 'ouvrir-chub', label: texteDuSite('libelle.forge.nav.chub'), key: 'C', icon: 'equilibre', teinte: 'quotidien' },
    { kind: 'synchro-ids', label: texteDuSite('libelle.forge.btn.synchro-ids'), key: 'S', icon: 'historique', teinte: 'patrimoine' },
  ]);

  protected readonly bridges = computed<readonly SuiteBridgeItem[]>(() => {
    const v = this.store.vue();
    const chub = this.store.chubParams();
    const ids = this.store.idsBase();
    return [
      {
        id: 'bridge-apps',
        partLabel: texteDuSite('libelle.forge.nav.catalogue'),
        label: texteDuSite('libelle.forge.kpi.apps'),
        value: v ? String(v.applications.length) : '—',
        link: '/forge',
        icon: 'projets',
        teinte: 'projets',
        state: 'ok',
      },
      {
        id: 'bridge-chub',
        partLabel: texteDuSite('libelle.forge.nav.chub'),
        label: texteDuSite('libelle.forge.chub.kpi.parametres'),
        value: chub ? String(chub.synthese.totalParametres) : '—',
        hint: chub ? chub.synthese.modeActif : undefined,
        link: '/forge/chub',
        icon: 'equilibre',
        teinte: 'quotidien',
        state: 'ok',
      },
      {
        id: 'bridge-ids',
        partLabel: texteDuSite('libelle.forge.nav.manuel'),
        label: texteDuSite('libelle.forge.kpi.ids2iam'),
        value: ids ? String(ids.total) : (v ? String(v.manuel2iam.validation.totalElements) : '—'),
        hint: ids && ids.enAttenteSync > 0 ? `${ids.enAttenteSync}` : undefined,
        link: '/forge/manuel',
        icon: 'historique',
        teinte: 'patrimoine',
        state: ids && ids.enAttenteSync > 0 ? 'watch' : 'ok',
      },
    ];
  });

  protected readonly engines = computed<readonly SuiteEngineStatus[]>(() => {
    const v = this.store.vue();
    const chub = this.store.chubParams();
    return [
      {
        id: 'moteur2',
        label: 'Moteur #2 · Jambe 2',
        detail: v ? `${v.applications.length} N3 · ${v.transverses.length} MW` : 'CHUB #2',
        ok: true,
      },
      {
        id: 'chub',
        label: 'CHUB',
        detail: chub ? `${chub.synthese.modeActif} · ${chub.synthese.nbInstancesTotal} inst.` : 'Bi-CHUB',
        ok: true,
      },
      {
        id: 'ops2iam',
        label: '2IAM Forecast',
        detail: v ? `${v.manuel2iam.validation.totalElements} IDs (RAM)` : 'JSON RAM',
        ok: v?.manuel2iam.validation.ok !== false,
      },
    ];
  });

  protected executerCreationRapide(kind: string): void {
    if (kind === 'nouvelle-app') {
      this.store.naviguer2iam('5', '2', '/forge/creer');
    } else if (kind === 'ouvrir-chub') {
      this.store.naviguer2iam('41', '40', '/forge/chub');
    } else if (kind === 'synchro-ids') {
      void this.store.synchroniserIdsJson();
    }
  }

  ngOnInit(): void {
    const sub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.urlCourante.set(e.urlAfterRedirects));
    this.destroyRef.onDestroy(() => sub.unsubscribe());
    void this.store.chargerVue();
    void this.store.chargerManuel('forge');
    void this.store.chargerParametresChub();
  }
}
