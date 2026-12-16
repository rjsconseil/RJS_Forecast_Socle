import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, untracked, viewChild, type Type } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CentsPipe } from '../../core/format';
import { DataChanges } from '../../core/data-changes';
import { TextePipe, texteDuSite } from '../../core/textes';
import { BpmApi } from '../../bpm/contrat-interface/ecrans';
import { BPM_GOAL_CREATOR, BpmOperationEditor, BpmPageContext, BpmRefresh, bpmLoader, shiftPeriod } from '../../bpm/contrat-interface/ecrans';
import { BpmProjectEditor, BpmTaskEditor } from '../../bpm/contrat-interface/ecrans';
import { BpmGoalEditor, type GoalTypeOption } from '../../bpm/contrat-interface/ecrans';
import type { Direction } from '../../bpm/contrat-interface/ecrans';
import { projectLink } from '../../bpm/contrat-interface/ecrans';
import { PAGE_GUIDANCE } from '../../shared/page-guidance';
import { PAGE_TOOLBAR_SLOT, type PageToolbarSlot } from '../../shared/page-toolbar.component';
import { injectCurrentUrl, PageObjectLabels, PageTabsNote } from '../../plan/plan-context';
import { MPV_ETAPES, MPV_ETAPES_DU_CYCLE, mpvEtape, mpvEtapeOf, mpvLibelle, mpvMenuSlug, mpvNomDEtape, mpvOngletsDe, mpvUrl } from '../mpv-parcours';
import type { MpvEtapeCle } from '../mpv-types';
import { mpvPonts } from './mpv-ponts';
import { MPV_CREATIONS, MpvActions, mpvLienDoubleUnOnglet, type MpvCreation } from './mpv-actions';
import { ForecastStylesHost } from '../../presentation/forecast-styles';

/**
 * Cadre commun des pages de Mon projet de vie :
 * - le bandeau du parcours : Mon quotidien, puis les cinq étapes du cycle, l'étape ouverte mise en avant ;
 * - la barre de titre collante : titre, période et ID du cycle, « Nouveau », onglets de la page, précédent et suivant
 *   qui lisent tout le parcours de bout en bout ;
 * - le panneau d'outils de l'écran et les ponts chiffrés vers les autres étapes ;
 * - les créations en fenêtre, sans quitter la page, confirmées par un message ;
 * - les raccourcis clavier (+ : nouveau, puis la lettre de l'objet ; [ et ] : période).
 * Les styles sont ceux de la couche de présentation commune (même balisage, `presentation/styles`).
 */
@Component({
  selector: 'mpv-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, NgComponentOutlet, RouterLink, CentsPipe, BpmOperationEditor, BpmProjectEditor, BpmTaskEditor, BpmGoalEditor, ForecastStylesHost],
  providers: [
    BpmPageContext, MpvActions,
    { provide: PAGE_TOOLBAR_SLOT, useFactory: () => inject(MpvCadre).slot },
    { provide: BPM_GOAL_CREATOR, useFactory: () => { const a = inject(MpvActions); return () => a.create('goal'); } },
  ],
  host: {
    'data-interface-frame': '', '[attr.data-part]': 'etape().teinte', '[attr.data-etape]': 'etape().cle', '[attr.data-titled]': 'titled() || null',
    '(document:click)': 'outside($event)', '(calendarlayout)': 'calendarLayout($event)',
  },
  template: `
    <rjs-forecast-styles />
    @let e = etape();
    <div class="astra-part-band mpv-parcours">
      <a class="astra-part-id" [routerLink]="url('')" [queryParams]="ctx.carry()">
        <span class="astra-part-mark" data-astra-icon="quotidien" aria-hidden="true"></span>
        <span><b>{{ accueil.label | texte }}</b><small>{{ e.role | texte }}</small></span>
      </a>
      <ol class="astra-part-steps" [attr.aria-label]="'libelle.mpv.cadre.parcours' | texte">
        @for (etape of etapes; track etape.cle) {
          <li [class.is-current]="etape.cle === e.cle" [class.is-before]="etape.numero < e.numero" [attr.data-teinte]="etape.teinte">
            <a [routerLink]="url(etape.pages[0].slug)" [queryParams]="ctx.carry()" [attr.aria-current]="etape.cle === e.cle ? 'step' : null"
               [attr.title]="nomDEtape(etape)"><span class="astra-step-dot" aria-hidden="true"></span><span class="astra-step-label">{{ nomDEtape(etape) }}</span></a>
          </li>
        }
      </ol>
    </div>

    <!-- Barre de titre : le titre de la page, ses outils communs, puis les onglets de la page. -->
    <header class="astra-titlebar" role="toolbar" [attr.aria-label]="'libelle.mpv.cadre.outils-de-la-page' | texte: { page: pageTitle() }">
      <div class="astra-titlebar-head">
        @if (titled()) {
          <div class="astra-titlebar-title"><h1>{{ pageTitle() }}</h1>@if (guidance?.lead) { <p>{{ guidance!.lead }}</p> }</div>
        }
        <div class="astra-tools">
          <div #barSlot class="astra-bar-primary" [attr.aria-label]="'libelle.navigation.cadre.action-principale-de-la-page' | texte"></div>
          @if (nav().period && period(); as per) {
            <div class="astra-period" role="group" [attr.aria-label]="'libelle.navigation.cadre.periode-budgetaire' | texte">
              <button type="button" class="astra-tool-icon" [disabled]="per.atFirst" (click)="shift(-1)" [title]="'libelle.navigation.cadre.periode-precedente' | texte" [attr.aria-label]="'libelle.navigation.cadre.periode-precedente-2' | texte"><span data-astra-icon="precedent" aria-hidden="true"></span></button>
              <span class="astra-period-label"><span data-astra-icon="cycle" aria-hidden="true"></span>{{ per.label }}@if (per.idCycle) { <small class="astra-period-id" [title]="'libelle.navigation.cadre.id-cycle' | texte: { idCycle: per.idCycle }" [attr.aria-label]="'libelle.navigation.cadre.id-cycle' | texte: { idCycle: per.idCycle }">{{ per.idCycle }}</small> }</span>
              <button type="button" class="astra-tool-icon" [disabled]="per.atCurrent" (click)="shift(1)" [title]="'libelle.navigation.cadre.periode-suivante' | texte" [attr.aria-label]="'libelle.navigation.cadre.periode-suivante-2' | texte"><span data-astra-icon="suivant" aria-hidden="true"></span></button>
              @if (!per.atCurrent) { <button type="button" class="astra-tool-text" (click)="today()">{{ 'libelle.commun.aujourdhui' | texte }}</button> }
            </div>
          }
          <div class="astra-new">
            <button type="button" class="astra-new-button" aria-haspopup="menu" [attr.aria-expanded]="menu()" (click)="menu.set(!menu()); $event.stopPropagation()">
              <span data-astra-icon="plus" aria-hidden="true"></span>{{ 'libelle.navigation.cadre.nouveau' | texte }}<kbd aria-hidden="true">+</kbd>
            </button>
            @if (menu()) {
              <ul class="astra-new-menu" role="menu" [attr.aria-label]="'libelle.navigation.cadre.creer' | texte">
                @for (item of createMenu(); track item.kind) {
                  <li role="none"><button type="button" role="menuitem" [attr.data-to]="item.teinte" (click)="create(item.kind)">
                    <span class="astra-new-icon" [attr.data-astra-icon]="item.icon" aria-hidden="true"></span>{{ item.label | texte }}<kbd aria-hidden="true">{{ item.key }}</kbd>
                  </button></li>
                }
              </ul>
            }
          </div>
          <button type="button" class="astra-tools-jump" (click)="showTools()" aria-controls="mpv-workspace-tools" [attr.aria-label]="'libelle.navigation.cadre.filtres-et-outils-de-la-page' | texte" [title]="'libelle.navigation.cadre.filtres-et-outils-de-la-page' | texte">
            <span data-astra-icon="reglages" aria-hidden="true"></span><span>{{ 'libelle.navigation.cadre.outils' | texte }}</span>
          </button>
        </div>
      </div>
      <nav class="astra-tabs" [attr.aria-label]="'libelle.mpv.cadre.pages-de-l-etape' | texte: { etape: nomDEtape(e) }">
        <a class="astra-tab-step" [routerLink]="nav().prev.url" [queryParams]="ctx.carry()"
           [attr.aria-label]="'libelle.mpv.cadre.page-precedente' | texte: { page: nav().prev.label }" [attr.title]="nav().prev.label"><span data-astra-icon="precedent" aria-hidden="true"></span></a>
        @for (tab of nav().tabs; track tab.slug) {
          <a [routerLink]="tab.url" [queryParams]="ctx.carry()" [class.is-current]="tab.current" [attr.data-part]="e.teinte"
             [attr.aria-current]="tab.current ? 'page' : null">{{ tab.label }}</a>
        }
        <a class="astra-tab-step" [routerLink]="nav().next.url" [queryParams]="ctx.carry()"
           [attr.aria-label]="'libelle.mpv.cadre.page-suivante' | texte: { page: nav().next.label }" [attr.title]="nav().next.label"><span data-astra-icon="suivant" aria-hidden="true"></span></a>
        <!-- L'indication de la page ouverte (avancement d'une fiche…), au bout droit de la barre d'onglets. -->
        @if (tabsNote.note(); as note) { <span class="astra-tabs-note" role="status">{{ note }}</span> }
      </nav>
    </header>

    <!-- Mode clôture : visible sur toutes les pages tant que le cycle terminé attend sa clôture. -->
    @if (closingBanner(); as cb) {
      <div class="astra-closing-banner" role="status">
        <span data-astra-icon="cycle" aria-hidden="true"></span>
        <p><b>{{ cb.title }}</b> {{ cb.text }}</p>
        <a [routerLink]="url('cloture')" [queryParams]="ctx.carry()">{{ 'libelle.navigation.cadre.finaliser-la-cloture' | texte }}</a>
      </div>
    }

    <div class="astra-body">
      <div class="astra-screen">
        @if (screen(); as s) { <ng-container *ngComponentOutlet="s" /> }
      </div>
      <aside #toolsRail id="mpv-workspace-tools" class="astra-rail" tabindex="-1" [attr.aria-label]="'libelle.navigation.cadre.commandes-de-la-page-et-liens-vers-les-a' | texte">
        <!-- Boîte à outils : mêmes modules, même ordre, sur toutes les pages ; chacun s'adapte à la page. -->
        <section class="astra-mod" data-mod="focus" data-empty><h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2><p>{{ 'libelle.navigation.cadre.rien-durgent-sur-cette-page' | texte }}</p></section>
        <section class="astra-mod" data-mod="act" data-empty><h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2><p>{{ 'libelle.navigation.cadre.les-gestes-se-font-sur-les-lignes-de-la' | texte }}</p></section>
        <section class="astra-mod" data-mod="refine" data-empty><h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.affiner' | texte }}</h2><p>{{ 'libelle.navigation.cadre.pas-de-filtre-sur-cette-page' | texte }}</p></section>
        <div #slot class="astra-rail-slot"></div>
        <section class="astra-mod" data-mod="create" [attr.aria-label]="'libelle.navigation.cadre.creer' | texte">
          <h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.creer' | texte }}</h2>
          <div class="astra-rail-create">
            @for (item of createMenu(); track item.kind) {
              <button type="button" [attr.data-to]="item.teinte" [class.is-own]="item.teinte === e.teinte" (click)="create(item.kind)">
                <span class="astra-new-icon" [attr.data-astra-icon]="item.icon" aria-hidden="true"></span>{{ item.label | texte }}
              </button>
            }
          </div>
        </section>
        @if (bridges().length) {
          <nav class="astra-mod astra-bridges" data-mod="go" [attr.aria-label]="'libelle.mpv.cadre.aller-vers-les-autres-etapes' | texte">
            <h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.aller-vers' | texte }}</h2>
            @for (b of bridges(); track b.vers) {
              <a class="astra-bridge" [attr.data-to]="teinteDe(b.vers)" [attr.data-state]="b.state" [routerLink]="url(b.link)" [queryParams]="ctx.carry()">
                <span class="astra-bridge-part"><span [attr.data-astra-icon]="iconeDe(b.vers)" aria-hidden="true"></span>{{ nomDe(b.vers) }}</span>
                <span class="astra-bridge-label">{{ b.label }}</span>
                <strong>{{ b.valueCents | cents:'carte' }}</strong>
                <small>{{ b.note }}</small>
              </a>
            }
          </nav>
        }
      </aside>
    </div>

    @if (actions.creating(); as c) {
      @switch (c.kind) {
        @case ('project') { <bpm-project-editor (closed)="actions.close()" (saved)="projectSaved($event)" /> }
        @case ('task') { <bpm-task-editor [projects]="taskOptions()" [defaultProjectId]="c.projectId ?? ''" (closed)="actions.close()" (saved)="saved($event, 'taches')" /> }
        @case ('goal') { @if (goalTypes(); as types) { <bpm-goal-editor [types]="types" (closed)="actions.close()" (saved)="saved($event, 'objectif/echeances')" /> } }
        @default { @if (budgets().length) { <bpm-operation-editor [budgets]="budgets()" [defaults]="{ direction: direction(c.kind) }" (closed)="actions.close()" (saved)="saved($event, 'mouvements')" /> } }
      }
    }
    @if (actions.toast(); as t) {
      <div class="astra-toast" role="status">
        <span data-astra-icon="continuer" aria-hidden="true"></span><span>{{ t.text }}</span>
        @if (t.link) { <a [routerLink]="t.link" [queryParams]="ctx.carry()" (click)="actions.toast.set(null)">{{ t.linkLabel }}</a> }
        <button type="button" [attr.aria-label]="'libelle.navigation.cadre.fermer-le-message' | texte" (click)="actions.toast.set(null)">{{ 'libelle.commun.x' | texte }}</button>
      </div>
    }
  `,
})
export class MpvCadre {
  protected readonly ctx = inject(BpmPageContext);
  protected readonly actions = inject(MpvActions);
  private readonly api = inject(BpmApi);
  private readonly refresh = inject(BpmRefresh);
  private readonly route = inject(ActivatedRoute);
  private readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });

  protected readonly etapes = MPV_ETAPES_DU_CYCLE;
  protected readonly accueil = MPV_ETAPES[0];
  protected readonly slug = computed(() => String(this.data()['mpvSlug'] ?? ''));
  protected readonly etape = computed(() => mpvEtapeOf(this.slug()));
  protected readonly menuSlug = computed(() => mpvMenuSlug(this.slug()));
  /** Onglets de la page, avec l'identifiant de la fiche ouverte ; précédent et suivant lisent tout le parcours. */
  protected readonly nav = computed(() => {
    const { onglets, periode, precedent, suivant } = mpvOngletsDe(this.slug());
    const params = this.ctx.params();
    const fill = (slug: string) => slug.replace(':id', params.get('id') ?? '');
    const lien = (slug: string) => ({ slug, url: mpvUrl(fill(slug)), label: texteDuSite(mpvLibelle(slug)) });
    return {
      tabs: onglets.map(o => ({ ...o, url: mpvUrl(fill(o.slug)), label: texteDuSite(o.label) })),
      period: periode, prev: lien(precedent), next: lien(suivant),
    };
  });
  protected readonly screen = signal<Type<unknown> | null>(null);
  protected readonly menu = signal(false);
  protected readonly guidance = inject(PAGE_GUIDANCE, { optional: true });
  /** Nom de l'objet ouvert sur une fiche (« Voyage au Japon »), tel que l'écran le publie au plan du site. */
  private readonly objectLabels = inject(PageObjectLabels);
  protected readonly tabsNote = inject(PageTabsNote);
  private readonly currentUrl = injectCurrentUrl();
  protected readonly objectName = computed(() => {
    if (!this.slug().includes(':')) return null;
    const id = this.ctx.params().get('id');
    return this.objectLabels.labelFor(this.currentUrl()) ?? (id ? this.objectLabels.labelFor(projectLink(id)) : null);
  });
  /**
   * La barre de titre porte le titre de la page, ou le nom de l'objet sur une fiche : le bandeau de l'écran, qui le
   * répétait dessous, est alors masqué. Une fiche qui ne publie pas encore son nom garde son bandeau.
   */
  protected readonly titled = computed(() => !this.slug().includes(':') || this.objectName() !== null);
  protected readonly pageTitle = computed(() => this.objectName() ?? this.guidance?.title ?? texteDuSite(mpvLibelle(this.slug())));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly slotHost = viewChild.required<ElementRef<HTMLElement>>('slot');
  private readonly barHost = viewChild.required<ElementRef<HTMLElement>>('barSlot');
  private readonly toolsRail = viewChild.required<ElementRef<HTMLElement>>('toolsRail');
  protected readonly slotUsed = signal(false);

  protected showTools(): void {
    const rail = this.toolsRail().nativeElement;
    rail.scrollIntoView({ block: 'start' });
    rail.focus({ preventScroll: true });
  }
  /** Les commandes de l'écran (action principale, outils, filtres) se rangent dans le panneau latéral. */
  readonly slot: PageToolbarSlot = {
    claim: ({ host, primary, actions }) => {
      if (this.slotUsed()) return null;
      this.slotHost().nativeElement.append(host);
      this.barHost().nativeElement.append(primary);
      this.claimedActions = actions;
      this.marks.observe(actions, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
      this.markTabLinks();
      this.slotUsed.set(true);
      return () => { primary.remove(); this.marks.disconnect(); this.claimedActions = null; this.slotUsed.set(false); };
    },
  };
  private claimedActions: HTMLElement | null = null;
  private readonly marks = new MutationObserver(() => this.markTabLinks());

  private readonly life = bpmLoader(this.ctx.period, period => this.api.lifeManagement(period));
  /**
   * Ouverture du cycle courant : un cycle que le temps a ouvert reçoit son ID_CYCLE (CL_cycles) dès qu'une page le lit
   * sans qu'il soit encore enregistré. Une seule demande par cycle et par user ; un refus ne gêne pas la page.
   */
  private openingAsked: string | null = null;
  private readonly openCurrentCycle = effect(() => {
    const d = this.life.data();
    const p = d?.context.period;
    if (!d || !p || p.opened !== false || p.key !== d.context.periods?.currentKey) return;
    const asked = `${d.context.user.id}:${p.key}`;
    if (this.openingAsked === asked) return;
    this.openingAsked = asked;
    void this.api.openCycles().catch(() => undefined);
  });
  protected readonly bridges = computed(() => {
    const d = this.life.data();
    return d ? mpvPonts(this.etape().cle, d) : [];
  });
  protected readonly budgets = computed(() => this.life.data()?.context.budgets ?? []);
  protected readonly taskOptions = computed(() => (this.life.data()?.projects.projects ?? []).map(p => ({ projectId: p.coreProjectId, title: p.name })));
  protected readonly goalTypes = signal<GoalTypeOption[] | null>(null);

  /** Les créations de l'étape ouverte viennent en premier. */
  protected readonly createMenu = computed(() => {
    const teinte = this.etape().teinte;
    return [...MPV_CREATIONS].sort((a, b) => Number(b.teinte === teinte) - Number(a.teinte === teinte));
  });

  /**
   * Suivi de clôture sur toutes les pages : relu à chaque écriture. Un point qui se clôt est signalé à l'instant ; tant
   * que le cycle terminé attend sa clôture, un bandeau l'annonce.
   */
  private readonly changes = inject(DataChanges);
  private readonly brief = bpmLoader(() => this.changes.localVersion(), () => Promise.resolve().then(() => this.api.closingBrief()).catch(() => null));
  protected readonly closingBanner = computed(() => {
    const b = this.brief.data();
    if (!b?.closingMode.active || !b.period || this.menuSlug() === 'cloture') return null;
    const open = b.counts?.open ?? 0;
    return {
      title: texteDuSite(open ? 'libelle.mpv.cadre.cloture-en-cours' : 'libelle.mpv.cadre.cloture-prete', { periode: b.period.label, nombre: open }),
      text: texteDuSite('libelle.mpv.cadre.cloture-points-figes', { suivant: b.next?.label ?? texteDuSite('libelle.mpv.cadre.le-cycle-suivant') }),
    };
  });
  private briefSeen: { period: string; open: Set<string> } | null = null;

  protected readonly period = computed(() => {
    const d = this.life.data();
    const key = d?.context.period?.key ?? null;
    if (!d || !key) return null;
    const bounds = d.context.periods;
    return { key, label: d.cycle.period?.label ?? key, idCycle: d.context.period?.idCycle ?? null, atFirst: key === bounds?.firstKey, atCurrent: key === bounds?.currentKey };
  });

  constructor() {
    const load = this.route.snapshot.data['mpvScreen'] as () => Promise<Type<unknown>>;
    void load().then(type => this.screen.set(type));
    // Le nom de la fiche projet, publié par l'écran à son adresse d'origine, vaut aussi pour l'adresse de l'interface.
    effect(() => {
      const id = this.ctx.params().get('id'), name = this.objectName();
      if (id && name && this.slug().startsWith('projets/:id')) untracked(() => this.objectLabels.set(mpvUrl('projets/' + id), name));
    });
    // Les types d'objectif ne sont lus qu'à la première création d'un objectif daté.
    effect(() => {
      if (this.actions.creating()?.kind === 'goal' && !untracked(this.goalTypes)) void this.api.setupProfile().then(p => this.goalTypes.set(p.goalTypes));
    });
    // Un point du cycle qui se clôt (règlement, écart, décision) est signalé à l'instant, sans attendre la clôture.
    effect(() => {
      const b = this.brief.data();
      if (!b?.period) return;
      const seen = this.briefSeen;
      const open = new Set(b.points.filter(p => p.state === 'open' || p.state === 'deferred').map(p => p.id));
      this.briefSeen = { period: b.period.key, open };
      if (!seen || seen.period !== b.period.key || untracked(this.menuSlug) === 'cloture') return;
      const closed = b.points.filter(p => p.state === 'closed' && seen.open.has(p.id));
      if (!closed.length) return;
      untracked(() => this.actions.notify({
        text: closed.length === 1
          ? texteDuSite('libelle.mpv.cadre.point-clos', { point: closed[0].label, periode: b.period!.label, pourcentage: b.percent })
          : texteDuSite('libelle.mpv.cadre.points-clos', { nombre: closed.length, periode: b.period!.label, pourcentage: b.percent }),
        link: mpvUrl('cloture'),
        linkLabel: texteDuSite('libelle.mpv.cadre.suivi-de-cloture'),
      }));
    });
    // Une seule place pour chaque navigation : les liens de la boîte à outils qui ouvrent une page déjà en onglet
    // sont marqués (et masqués). Relu quand les onglets changent et quand l'écran réécrit ses commandes.
    effect(() => { this.nav(); untracked(() => this.markTabLinks()); });
    // Sur un écran étroit, l'onglet de la page ouverte reste visible dans la barre (qui défile de côté).
    effect(() => {
      this.nav();
      afterNextRender(() => this.host.nativeElement.querySelector('.astra-tabs a.is-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), { injector: this.injector });
    });
    inject(DestroyRef).onDestroy(() => this.marks.disconnect());
    // Un lien de création d'un écran (« Créer un projet », « Nouvelle tâche »…) ouvre la fenêtre ici, au lieu d'emmener
    // sur la page qui liste ces objets. Sur cette page même, l'écran garde sa fenêtre.
    inject(ElementRef<HTMLElement>).nativeElement.addEventListener('click', (event: MouseEvent) => this.intercept(event), true);
    // Capturés avant les raccourcis du site (N, P : onglets) pour que la lettre choisie dans le menu ne navigue pas.
    const keys = (event: KeyboardEvent) => this.shortcut(event);
    window.addEventListener('keydown', keys, true);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('keydown', keys, true));
  }

  /** Marque les liens de « Autres actions » qui mènent à une page déjà en onglet : l'onglet est leur place. */
  private markTabLinks(): void {
    const actions = this.claimedActions;
    if (!actions) return;
    const tabs = new Set(this.nav().tabs.map(t => t.url));
    for (const link of Array.from(actions.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
      const duplicate = mpvLienDoubleUnOnglet(link.href, location.href, tabs, link.hasAttribute('data-astra-keep'));
      if (duplicate !== link.hasAttribute('data-astra-tab')) link.toggleAttribute('data-astra-tab', duplicate);
    }
  }

  private intercept(event: MouseEvent): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    const q = url.searchParams;
    const kind: MpvCreation | null = q.get('editProject') === 'new' || url.pathname === mpvUrl('nouveau') ? 'project'
      : q.get('editTask') === 'new' || url.pathname === mpvUrl('taches/nouvelle') ? 'task'
      : q.get('entry') === 'new' ? ((q.get('entryDirection') ?? q.get('direction')) === 'income' ? 'income' : 'charge') : null;
    if (!kind || url.pathname === location.pathname) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const project = [q.get('project'), q.get('projectId')].find(v => v?.startsWith('prj_'));
    this.create(kind, project ?? undefined);
  }

  protected create(kind: MpvCreation, projectId?: string): void {
    this.menu.set(false);
    this.actions.create(kind, { projectId });
  }

  protected direction(kind: MpvCreation): Direction {
    return kind === 'income' ? 'income' : 'charge';
  }

  protected saved(text: string, slug: string): void {
    this.actions.close();
    this.refresh.bump();
    this.actions.notify({ text, link: slug === this.slug() ? undefined : mpvUrl(slug), linkLabel: texteDuSite('libelle.mpv.cadre.ouvrir-la-liste') });
  }

  protected projectSaved(e: { projectId: string; title: string }): void {
    this.actions.close();
    this.refresh.bump();
    this.actions.notify({ text: texteDuSite('libelle.mpv.cadre.projet-cree', { titre: e.title }), link: mpvUrl('projets/' + e.projectId), linkLabel: texteDuSite('libelle.mpv.cadre.ouvrir-sa-fiche') });
  }

  protected shift(delta: number): void {
    const p = this.period();
    if (!p || (delta < 0 && p.atFirst) || (delta > 0 && p.atCurrent)) return;
    void this.ctx.setQuery({ period: shiftPeriod(p.key, delta) });
  }

  protected today(): void {
    void this.ctx.setQuery({ period: null });
  }

  /** Raccourcis : jamais pendant une saisie ni dans une fenêtre ouverte. */
  private shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (event.metaKey || event.ctrlKey || event.altKey || this.actions.creating() || document.querySelector('dialog[open]')) return;
    if (target?.closest('input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"]')) return;
    const key = event.key.toUpperCase();
    if (event.key === 'Escape' && this.menu()) { this.menu.set(false); return; }
    if (this.menu()) {
      const item = MPV_CREATIONS.find(i => i.key === key);
      if (item) { event.preventDefault(); event.stopPropagation(); this.create(item.kind); }
      return;
    }
    if (event.key === '+') { event.preventDefault(); this.menu.set(true); }
    else if (event.key === '[' && this.nav().period) this.shift(-1);
    else if (event.key === ']' && this.nav().period) this.shift(1);
  }

  /** Le calendrier annonce la hauteur de ses outils et de sa grille : la colonne d'outils s'y aligne. */
  protected calendarLayout(event: Event): void {
    const height = (event as CustomEvent<{ toolsHeight: number | null }>).detail?.toolsHeight ?? null;
    const host = this.host.nativeElement as HTMLElement;
    host.toggleAttribute('data-calendar-tools', height !== null);
    if (height === null) host.style.removeProperty('--astra-calendar-tools-height');
    else host.style.setProperty('--astra-calendar-tools-height', `${height}px`);
  }

  protected outside(event: Event): void {
    if (this.menu() && !(event.target as HTMLElement | null)?.closest('.astra-new')) this.menu.set(false);
  }

  protected url = mpvUrl;
  protected nomDEtape = mpvNomDEtape;
  protected nomDe = (cle: MpvEtapeCle) => mpvNomDEtape(mpvEtape(cle));
  protected teinteDe = (cle: MpvEtapeCle) => mpvEtape(cle).teinte;
  protected iconeDe = (cle: MpvEtapeCle) => mpvEtape(cle).icone;
}
