import { NgComponentOutlet } from '@angular/common';
import { ResponsiveNavigationDirective } from './navigation/responsive-navigation';
import { NavigationLabel, NavigationSurfaceDirective } from './navigation/navigation-ui';
import { Journey, JourneyBar } from './plan/journey';
import { visitLabel } from './plan/journey-model';
import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, OnInit, signal, Type, untracked, viewChild } from '@angular/core';
import { applicationOf, settingsMenuApplication } from './platform/applications';
import { ZONE_APPLICATIONS_AUTONOMES } from './platform/applications-autonomes';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { RecetteContext, toApiError, UserDirectory } from './core/api.service';
import { AuthSession, LOGIN_PATH, pageDemandee } from './core/auth-session';
import { AccountChipComponent } from './shared/account-chip.component';
import { StickyPageHeroDirective } from './shared/sticky-page-hero.directive';
import { SectionPageMenu } from './plan/section-page-menu.component';
import { workspaceContextQuery } from './plan/page-workspace';
import { PageObjectLabels } from './plan/plan-context';
import { CommandPalette } from './plan/command-palette';
import { contextLinks } from './plan/quick-nav';
import { PinnedPages, ShellPreferences } from './plan/shell-preferences';
import {
  hasPageMenu,
  hasSectionHome,
  locate,
  menuPages,
  orderedZones,
  planContext,
  PLAN_OVERVIEW_TONE,
  PlanSection,
  PlanZone,
  sectionEntry,
  sectionHomeLink,
  zoneHomeLink,
  zoneSections,
  sectionMark,
} from './plan/site-plan';
import { planOrder } from './plan/plan-order';
import { NavigationSystem } from './navigation/navigation.service';
import { sidebarNavigation, type AppNavigationPage } from './navigation/navigation-engine';
import { CATEGORIES_REGLAGES, ongletsDe, pageAReglerDepuis, REGLAGES_LABEL, REGLAGES_URL, reglagesUrl, type PageReglages } from './platform/reglage-du-site';
import { DroitsReglagesService } from './core/droits-reglages';
import { ReperesDesTextes } from './core/reperes-des-textes';
import { ApparenceService, appareilEnModeSombre, styleApplique, StyleDInterface, STYLES_D_INTERFACE } from './core/apparence';
import { ChubInterfaceService } from './core/chub-interface';
import { ChubClient } from './chub/chub-client.service';
import { ChubContextService } from './chub/chub-context.service';
import { dateEnClair } from './core/format';
import { TextePipe } from './core/textes';
import { PwaService } from './core/pwa';
import { inputValue } from './shared/dom-events';

/**
 * Coquille du site de référence (`app.ts` de rjsconseil/rjs-forecast, `_shell.scss`, `_zones.scss`) :
 * barre latérale (marque, utilisateur connecté, identité de la zone, sections, pages de la section, bas du menu),
 * barre du haut (fil d'Ariane Accueil / zone / section / page, date, utilisateur), zone principale et pied de page.
 * Sous 820 px, le menu devient un popover natif ouvert par le bouton « Menu ».
 */
@Component({
  selector: 'app-root',
  imports: [TextePipe, NgComponentOutlet, NavigationLabel, NavigationSurfaceDirective, SectionPageMenu, JourneyBar, RouterOutlet, RouterLink, AccountChipComponent, ResponsiveNavigationDirective, StickyPageHeroDirective, CommandPalette, ReperesDesTextes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly journey = inject(Journey);
  protected ctx = inject(RecetteContext);
  private directory = inject(UserDirectory);
  private router = inject(Router);
  private readonly title = inject(Title);
  protected users = this.directory.users;
  protected ready = signal(false);
  private auth = inject(AuthSession);
  /** Les pages de Réglages proposées au compte : celles qu'il a le droit de voir (un administrateur les voit toutes). */
  private readonly droitsReglages = inject(DroitsReglagesService);
  protected readonly reglagesVisibles = this.droitsReglages.pagesVisibles;
  /** La page de connexion s'affiche seule, sans annuaire ni choix de profil. */
  protected readonly onLoginPage = computed(() => this.url().startsWith(LOGIN_PATH));
  protected error = signal<string | null>(null);
  private readonly chub = inject(ChubInterfaceService);
  private readonly chubContext = inject(ChubContextService);
  private readonly chubClient = inject(ChubClient);
  protected readonly mutationsEnAttente = this.chubClient.mutationsEnAttente;
  protected synchroniserHorsLigne(): void {
    void this.chubClient.rejouerFileHorsLigne();
  }
  protected readonly zones = computed(() => orderedZones());
  /** Zones hors bande phare : les interfaces Forecast s'ouvrent via `/forecast`, et celles que l'administration a fermées ne se montrent pas. */
  protected readonly nonFlagshipZones = computed(() => {
    return this.zones().filter((z) => z.band !== 'flagship' && this.chub.bandeOuverte(z.band));
  });
  protected readonly forecastMark = 'RF';
  protected readonly todayIso = new Date().toISOString().slice(0, 10);
  protected readonly todayLabel = dateEnClair(new Date(), 'dateLongue', { local: true });
  protected readonly showBackToTop = signal(false);
  protected readonly horsLigne = inject(PwaService).horsLigne;

  private readonly navigation = viewChild(ResponsiveNavigationDirective);

  protected url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects),
    ),
    // Avant la première navigation, le routeur ne connaît que « / » : l'adresse du navigateur situe déjà la zone.
    { initialValue: this.router.navigated ? this.router.url : window.location.pathname + window.location.search },
  );
  protected readonly path = computed(() => this.url().split(/[?#]/)[0]);
  /** Où se trouve l'adresse courante dans le plan : zone, section, page. */
  protected location = computed(() => locate(this.url()));
  /** L'application de la zone ouverte (sa déclaration) : présentation, marque, accueil. */
  protected readonly application = computed(() => applicationOf(this.location().zone?.id));
  // Les réglages restent une zone autonome. Seul le menu reprend l'interface de cet onglet.
  private readonly previousInterface = signal(this.readMenuInterface());
  private readMenuInterface() {
    try { return settingsMenuApplication(sessionStorage.getItem(this.chubContext.storageKey('rjs.menu.interface'))); }
    catch { return settingsMenuApplication(); }
  }
  protected readonly menuInterface = computed(() =>
    this.location().zone?.id === 'reglages' ? this.previousInterface() : this.application()
  );
  /** L'interface choisit le niveau de détail du menu. Les droits déterminent les réglages visibles. */
  protected readonly zoneReglagesEtendue = computed(() => this.application()?.menuReglages !== 'lien');
  protected readonly presentationForecast = computed(() => this.application()?.presentation === 'forecast' || this.location().zone?.id === 'reglages');
  private readonly navigationSystem = inject(NavigationSystem);
  /**
   * Le menu de l'interface ouverte (BPM-Astra, Mon projet de vie…), demandé au Navigation system : la coquille ne lit
   * pas le plan elle-même. Chaque interface reçoit SA navigation (sections, pages, pages secondaires).
   */
  protected readonly interfaceNavigation = computed(() => {
    const app = this.menuInterface();
    if (app?.presentation !== 'forecast') return null;
    const menu = this.navigationSystem.navigationOf(app.id, this.ctx.connected());
    return menu && sidebarNavigation(menu, this.location().page?.link);
  });
  /** Les pages secondaires d'une page du menu servi : sans l'entrée de la page elle-même ni modèle d'adresse. */
  protected secondaryOf(page: AppNavigationPage) {
    return page.subpages.filter((sub) => !sub.home && !sub.link.includes(':'));
  }
  /** La marque de l'application dans la coquille (nom, aide) et son accueil. */
  protected readonly marque = computed(() => {
    const application = this.menuInterface();
    return application?.marque ? { ...application.marque, lien: application.zone.home ?? '/modules' } : null;
  });
  /** Réglage du site : le lien du bas du menu latéral. */
  protected readonly reglagesUrl = REGLAGES_URL;
  protected readonly reglagesLabel = REGLAGES_LABEL;
  protected readonly reglagesLink = reglagesUrl;
  /** Catégories des pages de Réglages : un intitulé avant la première page de chaque catégorie autre que le pilotage. */
  protected readonly categoriesReglages = CATEGORIES_REGLAGES;
  /** Les onglets de Réglages ; les pages d'un onglet se montrent sous lui quand l'une d'elles est ouverte. */
  protected readonly ongletsReglages = computed(() => ongletsDe(this.reglagesVisibles()));
  /**
   * Bouton « Réglages de cette page » (administration) : l'adresse de la page affichée, à passer à la Vue d'ensemble
   * de Réglages. Absent hors d'une page du site, dans Réglages même, ou sans accès à la Vue d'ensemble.
   */
  protected readonly reglagesDeCettePage = computed(() => pageAReglerDepuis(this.path(), !!this.location().zone, this.reglagesVisibles()));
  /** Repères des textes réglables (`?reperes=textes`) : la page affichée, quand le bouton de ses réglages y a droit. */
  protected readonly reperesDeLaPage = computed(() => (/[?&]reperes=/.test(this.url().split('#')[0]) ? this.reglagesDeCettePage() : null));
  protected readonly estOuverte = (page: PageReglages) => this.path() === reglagesUrl(page.slug);
  protected nouvelleCategorieReglages(i: number): boolean {
    const o = this.ongletsReglages();
    return o[i].onglet.categorie !== 'pilotage' && (i === 0 || o[i - 1].onglet.categorie !== o[i].onglet.categorie);
  }
  /** La barre de parcours structure les zones du plan ; une application autonome garde sa propre interface, sans elle. */
  protected readonly showJourney = computed(() => !!this.location().zone && !this.presentationForecast() && this.location().zone?.id !== ZONE_APPLICATIONS_AUTONOMES);
  /** L'écran « choisir un profil » de l'application courante (point d'extension `profilePicker`), chargé à la demande. */
  protected readonly profilePicker = signal<Type<unknown> | null>(null);
  private readonly loadProfilePicker = effect((onCleanup) => {
    const load = applicationOf(this.location().zone?.id)?.profilePicker;
    if (!load) { untracked(() => this.profilePicker.set(null)); return; }
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    void load().then((component) => { if (!cancelled) this.profilePicker.set(component); });
  });
  protected readonly astraReading = computed(() => {
    const { period } = workspaceContextQuery(this.url());
    return period ? { period } : {};
  });
  /** L'identité de couleur suit la zone et la nuance de l'espace courant (`_identities.scss`). */
  protected readonly workspaceIdentity = computed(() => {
    const { zone, section, page } = this.location();
    if (!zone) return { module: 'core', space: 'projects' };
    const first = section ?? zone.sections[0];
    return { module: zone.module ?? section?.module ?? zone.tone, space: page?.space ?? first?.space ?? 'projects' };
  });
  protected readonly isOverview = computed(() => {
    const { kind, page, section } = this.location();
    return kind === 'zone' || !!page?.overview || (kind === 'section' && section?.id === 'ensemble');
  });
  protected readonly sectionTone = computed(() => {
    const { section, page } = this.location();
    return page?.overview || !section ? PLAN_OVERVIEW_TONE : section.tone;
  });
  private readonly objectLabels = inject(PageObjectLabels);
  /** Le nom de l'objet ouvert (fiche projet) quand la page l'a publié. */
  protected readonly objectLabel = computed(() => this.objectLabels.labelFor(this.url()));
  /** Le fil d'Ariane suit le plan : zone, section, page, fiche, sous-page ; la lecture (période, filtres) suit les liens. */
  protected breadcrumb = computed(() =>
    planContext(this.url(), this.objectLabel()).crumbs.map((crumb) => ({
      ...crumb,
      navigationKey: crumb.label === this.location().zone?.label ? 'zone:' + this.location().zone!.id
        : crumb.label === this.location().section?.label ? 'section:' + this.location().zone!.id + ':' + this.location().section!.id
        : crumb.link ?? this.url(),
      query: crumb.link ? workspaceContextQuery(this.url(), crumb.link.startsWith('/zones/') ? '' : crumb.link) : null,
    })),
  );
  protected activeUser = computed(() => this.users().find((u) => u.id === this.ctx.userId()) ?? null);
  protected activeInitial = computed(() => this.activeUser()?.label.trim()[0]?.toUpperCase() ?? '·');
  /** Accueil, accueils de zone (hors BPM), utilisateurs, administration et Object Management restent consultables sans user. */
  protected needsUser = computed(() => !/^\/($|navigation|utilisateurs|app\/bienvenue|admin|object-management|zones(?!\/bpm(\/|$)))/.test(this.path()));

  protected readonly prefs = inject(ShellPreferences);
  protected readonly pinned = inject(PinnedPages);
  private readonly paletteView = viewChild<CommandPalette>('palette');
  protected openPalette(mode: 'go' | 'help' = 'go'): void {
    this.paletteView()?.open(mode);
  }
  /** Les épingles de l'utilisateur ; dans la zone affichée, elles gardent la période lue. */
  protected readonly pins = computed(() => {
    const url = this.url();
    const zone = this.location().zone?.id;
    const here = this.path().replace(/\/+$/, '') || '/';
    return this.pinned.pins().map((pin) => {
      const query = locate(pin.link).zone?.id === zone ? workspaceContextQuery(url) : {};
      return { ...pin, query: Object.keys(query).length ? query : null, current: pin.link === here };
    });
  });
  protected readonly isPinned = computed(() => this.pinned.has(this.url()));
  /** « Poursuivre » : page précédente, niveau supérieur, autres vues, page suivante — dans l'ordre du plan. */
  protected readonly dock = computed(() => {
    if (!this.ready() || !this.location().zone || (this.users().length === 0 && this.needsUser())) return [];
    const links = contextLinks(this.url(), this.objectLabel());
    const of = (kind: string, mark?: string) => links.filter((link) => link.kind === kind && (!mark || link.mark === mark));
    return [...of('sibling', '←'), ...of('up'), ...of('view').slice(0, 4), ...of('sibling', '→')];
  });

  private static readonly appearanceKey = 'rjs-forecast-appearance';
  private readonly apparence = inject(ApparenceService);
  // Profil connecté : son style (sa préférence, sinon celui du site). Sans profil : le choix du navigateur, sinon classique.
  private readonly personalStyle = signal<StyleDInterface | null>(App.readVisualStyle());
  protected readonly visualStyle = computed<StyleDInterface>(() => (this.ctx.connected() ? this.apparence.style() : null) ?? this.personalStyle() ?? 'classic');
  private readonly appareilSombre = appareilEnModeSombre();
  /** Style appliqué à la coquille : « Automatique » suit le mode clair ou sombre de l'appareil. */
  protected readonly appliedStyle = computed(() => styleApplique(this.visualStyle(), this.appareilSombre()));

  constructor() {
    let lastMenuChub = this.chubContext.chubId();
    effect(() => {
      const chubId = this.chubContext.chubId();
      const app = this.application();
      if (app?.presentation !== 'forecast') {
        if (chubId !== lastMenuChub) {
          lastMenuChub = chubId;
          untracked(() => this.previousInterface.set(this.readMenuInterface()));
        }
        return;
      }
      lastMenuChub = chubId;
      this.previousInterface.set(app);
      try { sessionStorage.setItem(this.chubContext.storageKey('rjs.menu.interface'), app.id); }
      catch { /* Sans stockage, le menu reste disponible pendant la navigation. */ }
    });
    // Droits sur les réglages : relus quand la session ou le profil change (mode local : le profil choisi sur le poste).
    effect(() => {
      this.auth.status();
      this.ctx.userId();
      void untracked(() => this.droitsReglages.charger(true));
      // Lus trop tôt ou refusés avant la connexion, les libellés et l'ordre du menu se relisent ici.
      if (untracked(() => !this.navigationSystem.ready() && !!this.navigationSystem.error())) void this.navigationSystem.reload();
    });
    // Style de l'interface et page d'accueil : relus quand session/profil change (déjà chargés par SiteBootstrapService au boot).
    let apparenceInitial = true;
    effect(() => {
      this.auth.status();
      this.ctx.userId();
      if (apparenceInitial) { apparenceInitial = false; return; }
      void untracked(() => this.apparence.load());
    });
    // L'ordre des liens réglé dans Navigation system vaut pour toutes les listes que le plan projette.
    const navigationSystem = this.navigationSystem;
    effect(() => planOrder.set(navigationSystem.configuration().order ?? {}));
    // Connexion exigée par le serveur et aucune session : toute page mène à la connexion.
    const auth = this.auth;
    effect(() => {
      this.url();
      const retour = pageDemandee(this.router);
      if (auth.required() && !auth.signedIn() && !retour.startsWith(LOGIN_PATH)) {
        untracked(() => void this.router.navigate([LOGIN_PATH], { queryParams: { retour } }));
      }
    });
    // Une navigation referme le menu mobile.
    effect(() => {
      this.url();
      this.navigation()?.close();
    });
    // Une fiche ou un poste ouvert donne son nom à l'onglet du navigateur, comme au fil d'Ariane et au parcours.
    // L'effet passe après le titre de la route, posé à la fin de la navigation.
    effect(() => {
      const url = this.url();
      const name = this.objectLabel();
      if (name) untracked(() => this.title.setTitle(`${visitLabel(url, name)} — RJS Forecast`));
    });
    // Une fiche épinglée avant d'être nommée reprend son nom dès que la page le publie.
    effect(() => {
      const url = this.url();
      const name = this.objectLabel();
      const at = this.location();
      if (name && !at.subpage && (at.object || at.kind === 'detail')) untracked(() => this.pinned.rename(url, name));
    });
  }

  protected togglePin(): void {
    const context = planContext(this.url(), this.objectLabel());
    const { zone, section } = context.location;
    if (!zone) return;
    const hint = [zone.label, section && section.id !== 'ensemble' && section.label !== context.label ? section.label : null].filter(Boolean).join(' › ');
    this.pinned.toggle(this.url(), context.label ?? zone.label, hint);
  }

  /**
   * Raccourcis du cadre. ⌘K / Ctrl K ouvre la recherche partout ; les raccourcis à une touche
   * (désactivables dans l'aide) ne valent que hors d'un champ de saisie et d'une fenêtre ouverte.
   */
  @HostListener('document:keydown', ['$event'])
  protected shortcut(event: KeyboardEvent): void {
    const key = event.key?.toLowerCase();
    if (!key || event.defaultPrevented) return;
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && key === 'k') {
      event.preventDefault();
      this.paletteView()?.toggle();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"], [role="listbox"], [role="grid"]') || document.querySelector('dialog[open], [popover]:popover-open')) return;
    if (key === '/' || key === '?') {
      event.preventDefault();
      this.paletteView()?.open(key === '?' ? 'help' : 'go');
      return;
    }
    if (!this.prefs.singleKeys() || event.shiftKey || event.repeat) return;
    const url = this.url();
    const context = planContext(url, this.objectLabel());
    const go = (link: string | undefined, parent = link) => {
      if (!link) return;
      event.preventDefault();
      void this.router.navigate([link], { queryParams: workspaceContextQuery(url, parent ?? '') });
    };
    const tab = (offset: number) => {
      const index = context.tabs.findIndex((entry) => entry.current);
      go(index < 0 ? undefined : context.tabs[index + offset]?.link);
    };
    if (key === 'h') go(context.up?.link);
    else if (key === 'p') tab(-1);
    else if (key === 'n') tab(1);
    else if (key === 'j' || key === 'k') {
      // Étape suivante / précédente du parcours : les pages de la section, dans l'ordre du menu.
      const { section, page } = context.location;
      const pages = section ? menuPages(section).filter((entry) => !entry.zoneOverview) : [];
      const index = pages.findIndex((entry) => entry.link === page?.link);
      go(index < 0 ? undefined : pages[index + (key === 'j' ? 1 : -1)]?.link, '');
    } else if (key === 'g') {
      // Les gestes de l'onglet affiché (saisir, créer, régler), sinon ceux du premier onglet qui en porte.
      const more = document.querySelector<HTMLElement>('.page-tab-more.is-current') ?? document.querySelector<HTMLElement>('.page-tab-more');
      if (more) {
        event.preventDefault();
        more.click();
      }
    } else if (key === 'e' && context.location.zone) this.togglePin();
    else if (key === 'm') this.prefs.toggleFocus();
    else if (key === 'r') this.journey.back();
    else if (key === 's') this.journey.forward();
    else if (key === 'd') this.journey.toStart();
    else if (key === 'f') this.journey.resume();
    else if (/^[1-9]$/.test(key) && context.location.zone) {
      const section = this.visibleSections(context.location.zone)[Number(key) - 1];
      if (section) go(sectionEntry(context.location.zone, section).link, '');
    }
  }

  async ngOnInit() {
    // Connexion exigée et aucune session : seule la page de connexion s'affiche, l'annuaire attend la connexion.
    if (!this.auth.status()) await this.auth.refresh();
    if (this.auth.required() && !this.auth.signedIn()) { this.ready.set(true); return; }
    try {
      const users = await this.directory.refresh();
      // Sans connexion mémorisée (ou user disparu), le site s'ouvre non connecté : seul « Démarrer un projet » est proposé.
      if (this.ctx.connected() && !users.some((u) => u.id === this.ctx.userId())) this.ctx.select(null);
      this.ready.set(true);
    } catch (err) {
      this.error.set(toApiError(err).message);
    }
  }

  protected zoneHome(zone: PlanZone) {
    return zoneHomeLink(zone);
  }
  protected sectionHomeOf(zone: PlanZone, section: PlanSection) {
    return sectionHomeLink(zone, section);
  }
  protected pageMenu(section: PlanSection) {
    return hasPageMenu(section);
  }
  protected sectionHome(section: PlanSection) {
    return hasSectionHome(section);
  }
  protected markOf = sectionMark;
  protected visibleSections(zone: PlanZone) {
    return zoneSections(zone, this.ctx.connected());
  }
  protected entryOf(zone: PlanZone, section: PlanSection) {
    return sectionEntry(zone, section);
  }

  choose(id: string) {
    this.ctx.select(id || null);
    // Le périmètre change : on revient à l'entrée de la section pour ne pas afficher un objet d'un autre user.
    const { zone, section } = this.location();
    const target = zone && section ? sectionEntry(zone, section).link : this.path();
    this.router.navigateByUrl(target).then(() => location.reload());
  }

  protected closeNavigationOnLink(event: Event): void {
    // Un clic de navigation ferme aussi le volet si l'adresse est déjà active ; les sélecteurs du bas restent utilisables.
    if ((event.target as Element).closest('a[href]')) this.navigation()?.close();
  }

  @HostListener('window:scroll')
  protected updateScrollPosition(): void {
    this.showBackToTop.set(window.scrollY > 600);
  }
  protected backToTop(): void {
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    document.querySelector<HTMLElement>('#main')?.focus({ preventScroll: true });
  }
  protected setVisualStyle(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as StyleDInterface;
    const style: StyleDInterface = STYLES_D_INTERFACE.includes(value) ? value : 'classic';
    this.personalStyle.set(style);
    // Un profil connecté garde son style d'un poste à l'autre (préférence du profil, Mon compte).
    if (this.ctx.connected()) void this.apparence.choisirStyle(style).catch(() => undefined);
    try {
      localStorage.setItem(App.appearanceKey, style);
    } catch {
      // Le choix reste en mémoire pour cette session si le stockage est indisponible.
    }
  }
  private static readVisualStyle(): StyleDInterface | null {
    try {
      const saved = localStorage.getItem(App.appearanceKey);
      return STYLES_D_INTERFACE.includes(saved as StyleDInterface) ? (saved as StyleDInterface) : null;
    } catch {
      return null;
    }
  }
}
