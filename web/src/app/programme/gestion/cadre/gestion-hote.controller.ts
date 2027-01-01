import { computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild, type TemplateRef, type Type, Directive } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { toApiError } from '../../../core/api-error';
import { DataChanges } from '../../../core/data-changes';
import { texteDuSite } from '../../../core/textes';
import { MpvAcces, TamponContextePage, TamponRafraichissement, creerLectureTampon } from '../contrats/connexion';
import { shiftPeriod, type GoalTypeOption, projectLink } from '../contrats/cadre';
import type { BpmLifeManagement, Direction } from '../contrats/connexion';
import { ChubClient } from '../../../chub/chub-client.service';
import { cents } from '../../../core/format';
import { SuiteScreenSlot, type SuiteBridge, type SuiteCreation } from '../../../suite-cadre';
import { PAGE_TOOLBAR_SLOT, type PageToolbarSlot } from '../../../shared/page-toolbar.component';
import { injectCurrentUrl, PageObjectLabels } from '../../../plan/plan-context';
import { mpvEtapeOf, mpvMenuSlug, mpvOngletsDe, mpvUrl } from '../mpv-parcours';
import type { MpvEtapeCle } from '../mpv-types';
import { mpvPonts } from './mpv-ponts';
import { MPV_CREATIONS, MpvActions, mpvLienDoubleUnOnglet, type MpvCreation } from './mpv-actions';

/** L'outil de la fiche où mène chaque étape, et où se range chaque création. */
const OUTIL_DE: Record<MpvEtapeCle, string> = {
  quotidien: 'gestion-quotidien', preparer: 'gestion-budget', vivre: 'gestion-mouvements', projets: 'gestion-projets',
  cloturer: 'gestion-cloture', patrimoine: 'gestion-patrimoine',
};
const OUTIL_DE_CREATION: Record<MpvCreation, string> = {
  charge: 'gestion-mouvements', income: 'gestion-mouvements', project: 'gestion-projets', task: 'gestion-taches', goal: 'gestion-echeances',
};
/**
 * Les services que le bloc fait servir par la Jambe 2, y compris quand un composant commun du site (calendrier, tâches) les
 * appelle. Les services du site lui-même (session, textes, formats) restent à la Jambe 1.
 */
export const SERVICES_DE_LA_JAMBE_2 = ['mon-projet-de-vie', 'core', 'calendar', 'budget', 'patrimoine', 'financement'] as const;

/**
 * L'hôte des écrans repris, dans le cadre de Programme. Le cadre commun dessine le titre, les onglets, « Nouveau », la boîte à
 * outils et la navigation ; l'hôte y pose ce que le bloc a en propre :
 * - le choix de la période et l'ID du cycle, emportés d'un onglet à l'autre ;
 * - les créations en fenêtre, sans quitter la page, confirmées par un message ;
 * - les ponts chiffrés vers les autres étapes et le suivi de clôture ;
 * - les vues d'une fiche projet ; les raccourcis [ et ] pour la période.
 */
@Directive()
export abstract class GestionHoteController {
  protected readonly ctx = inject(TamponContextePage);
  protected readonly actions = inject(MpvActions);
  private readonly chub = inject(ChubClient);
  private readonly api = inject(MpvAcces);
  private readonly refresh = inject(TamponRafraichissement);
  private readonly route = inject(ActivatedRoute);
  private readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });

  protected readonly slug = computed(() => String(this.data()['mpvSlug'] ?? ''));
  protected readonly etape = computed(() => mpvEtapeOf(this.slug()));
  protected readonly menuSlug = computed(() => mpvMenuSlug(this.slug()));
  /** Les vues d'une fiche ouverte (aperçu, budget, tâches), avec son identifiant ; ailleurs, les onglets sont ceux du cadre. */
  protected readonly vues = computed(() => {
    const id = this.ctx.params().get('id');
    if (!id) return [];
    return mpvOngletsDe(this.slug()).onglets.filter(o => o.slug.includes(':'))
      .map(o => ({ slug: o.slug, url: mpvUrl(o.slug.replace(':id', id)), label: texteDuSite(o.label), current: o.current }));
  });
  protected readonly avecPeriode = computed(() => mpvOngletsDe(this.slug()).periode);
  protected readonly screen = signal<Type<unknown> | null>(null);
  /** Nom de l'objet ouvert sur une fiche (« Voyage au Japon »), tel que l'écran le publie au plan du site. */
  private readonly objectLabels = inject(PageObjectLabels);
  private readonly currentUrl = injectCurrentUrl();
  protected readonly objectName = computed(() => {
    if (!this.slug().includes(':')) return null;
    const id = this.ctx.params().get('id');
    return this.objectLabels.labelFor(this.currentUrl()) ?? (id ? this.objectLabels.labelFor(projectLink(id)) : null);
  });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cadre = inject(SuiteScreenSlot);
  private readonly cadreSlot = inject(PAGE_TOOLBAR_SLOT, { skipSelf: true, optional: true });
  protected readonly commandes = viewChild.required<TemplateRef<unknown>>('commandes');

  /** La barre de commandes de l'écran se range dans le cadre ; l'hôte y marque les liens qui doublent un onglet. */
  readonly slot: PageToolbarSlot = {
    claim: parts => {
      const release = this.cadreSlot?.claim(parts);
      if (!release) return null;
      this.claimedActions = parts.actions;
      this.marks.observe(parts.actions, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
      this.markTabLinks();
      return () => { release(); this.marks.disconnect(); this.claimedActions = null; };
    },
  };
  private claimedActions: HTMLElement | null = null;
  private readonly marks = new MutationObserver(() => this.markTabLinks());

  private readonly life = creerLectureTampon(this.ctx.period, period => this.lireLaVie(period));
  /**
   * Première visite : l'espace de l'équipe n'a pas encore son budget ni son patrimoine. On le prépare une fois, sans rien
   * demander, puis les pages se relisent. Un refus (droits) laisse le message du serveur à l'écran.
   */
  private async lireLaVie(period: string | undefined): Promise<BpmLifeManagement> {
    try {
      return await this.api.lifeManagement(period);
    } catch (err) {
      const preparation = toApiError(err).body.details?.['preparation'] as { status?: string } | undefined;
      if (preparation?.status !== 'to-prepare') throw err;
      await this.chub.executerDonnees('CHUB.COMPOSITION.PREPARER').catch(() => { throw err; });
      this.refresh.bump();
      return this.api.lifeManagement(period);
    }
  }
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
  private readonly ponts = computed((): SuiteBridge[] => {
    const d = this.life.data();
    return d ? mpvPonts(this.etape().cle, d).map(p => ({
      tool: OUTIL_DE[p.vers], label: p.label, value: cents(p.valueCents, 'carte'), hint: p.note, state: p.state === 'watch' ? 'watch' : 'ok',
    })) : [];
  });
  protected readonly budgets = computed(() => this.life.data()?.context.budgets ?? []);
  protected readonly taskOptions = computed(() => (this.life.data()?.projects.projects ?? []).map(p => ({ projectId: p.coreProjectId, title: p.name })));
  protected readonly goalTypes = signal<GoalTypeOption[] | null>(null);

  private readonly creations = computed(() => MPV_CREATIONS.map((c): SuiteCreation =>
    ({ kind: c.kind, label: texteDuSite(c.label), key: c.key, icon: c.icon, tool: OUTIL_DE_CREATION[c.kind] })));

  /**
   * Suivi de clôture sur toutes les pages : relu à chaque écriture. Un point qui se clôt est signalé à l'instant ; tant
   * que le cycle terminé attend sa clôture, un bandeau l'annonce.
   */
  private readonly changes = inject(DataChanges);
  private readonly brief = creerLectureTampon(() => this.changes.localVersion(), () => Promise.resolve().then(() => this.api.closingBrief()).catch(() => null));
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
    const finir = this.chub.orienter('jambe2', SERVICES_DE_LA_JAMBE_2);
    inject(DestroyRef).onDestroy(finir);
    effect(() => this.cadre.parts.set({
      creations: this.creations(), create: kind => this.create(kind as MpvCreation), bridges: this.ponts(),
      commands: this.commandes(), carry: this.ctx.carry(),
    }));
    inject(DestroyRef).onDestroy(() => this.cadre.parts.set(null));
    const load = this.route.snapshot.data['mpvScreen'] as () => Promise<Type<unknown>>;
    void load().then(type => this.screen.set(type), (err: unknown) => this.actions.notify({ text: toApiError(err).message }));
    // Le nom de la fiche projet, publié par l'écran à son adresse d'origine, vaut aussi pour l'adresse de l'interface.
    effect(() => {
      const id = this.ctx.params().get('id'), name = this.objectName();
      if (id && name && this.slug().startsWith('projets/:id')) untracked(() => this.objectLabels.set(mpvUrl('projets/' + id), name));
    });
    // Les types d'objectif ne sont lus qu'à la première création d'un objectif daté.
    effect(() => {
      if (this.actions.creating()?.kind === 'goal' && !untracked(this.goalTypes)) void this.api.setupProfile().then(p => this.goalTypes.set(p.goalTypes), (err: unknown) => this.actions.notify({ text: toApiError(err).message }));
    });
    // Raccourci PWA mobile (`?action=depense` ou `?action=revenu`) : ouvre directement la fenêtre de saisie.
    effect(() => {
      const action = this.ctx.query().get('action');
      if (action !== 'depense' && action !== 'revenu') return;
      untracked(() => {
        this.create(action === 'revenu' ? 'income' : 'charge');
        void this.ctx.setQuery({ action: null }, { replace: true });
      });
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
    // Une seule place pour chaque navigation : les liens de la boîte à outils qui ouvrent une page déjà en onglet sont masqués.
    effect(() => { this.slug(); untracked(() => this.markTabLinks()); });
    inject(DestroyRef).onDestroy(() => this.marks.disconnect());
    // Un lien de création d'un écran (« Créer un projet », « Nouvelle tâche »…) ouvre la fenêtre ici, au lieu d'emmener
    // sur la page qui liste ces objets. Sur cette page même, l'écran garde sa fenêtre.
    inject(ElementRef<HTMLElement>).nativeElement.addEventListener('click', (event: MouseEvent) => this.intercept(event), true);
    const keys = (event: KeyboardEvent) => this.shortcut(event);
    window.addEventListener('keydown', keys, true);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('keydown', keys, true));
  }

  /** Marque les liens de « Autres actions » qui mènent à une page déjà en onglet : l'onglet est leur place. */
  private markTabLinks(): void {
    const actions = this.claimedActions;
    if (!actions) return;
    const tabs = new Set(mpvOngletsDe(this.slug()).onglets.map(o => mpvUrl(o.slug.replace(':id', this.ctx.params().get('id') ?? ''))));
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

  /** Raccourcis de période : jamais pendant une saisie ni dans une fenêtre ouverte. */
  private shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (event.metaKey || event.ctrlKey || event.altKey || this.actions.creating() || document.querySelector('dialog[open]')) return;
    if (target?.closest('input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"]') || !this.avecPeriode()) return;
    if (event.key === '[') this.shift(-1);
    else if (event.key === ']') this.shift(1);
  }

  /** Le calendrier annonce la hauteur de ses outils et de sa grille : la colonne d'outils s'y aligne. */
  protected calendarLayout(event: Event): void {
    const height = (event as CustomEvent<{ toolsHeight: number | null }>).detail?.toolsHeight ?? null;
    const host = this.host.nativeElement as HTMLElement;
    host.toggleAttribute('data-calendar-tools', height !== null);
    if (height === null) host.style.removeProperty('--astra-calendar-tools-height');
    else host.style.setProperty('--astra-calendar-tools-height', `${height}px`);
  }

  protected url = mpvUrl;
}
