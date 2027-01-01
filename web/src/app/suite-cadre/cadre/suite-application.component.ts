import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterOutlet } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { PageObjectLabels, PageTabsNote, injectCurrentUrl } from '../../plan/plan-context';
import {
  suiteApplications,
  suiteGroup,
  suiteHue,
  suiteNeighbours,
  suitePlace,
  suiteReportOrigin,
  suiteToolCard,
  suiteToolLink,
  suiteTools,
  type SuiteAlert,
  type SuiteApplication,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteCreation,
  type SuiteTool,
} from '../contrat/suite-application';
import {
  suiteLigneeDe,
  suiteMembre,
  suiteMembreDe,
  suiteOrdreApplications,
  suiteParente,
} from '../contrat/suite-genealogie';
import type {
  SuiteAppItem,
  SuiteBannerAlert,
  SuiteBridgeItem,
  SuiteCreateItem,
  SuiteEmptyState,
  SuiteEngineStatus,
  SuiteLineageInfo,
  SuiteNavItem,
  SuiteOpsEventDraft,
  SuiteRailFocus,
  SuiteStepItem,
  SuiteToastNotice,
  SuiteToolBadge,
  SuiteToolEntry,
} from '../contrat/suite-display';
import { SuiteRelais } from '../tampon/suite-relais';
import { SuiteCommandPaletteComponent } from './suite-command-palette.component';
import { SuiteLinks } from './suite-links';
import { SuiteScreenSlot } from './suite-screen';
import { SuiteOpsReportButtonComponent } from './suite-ops-report-button.component';
import { SuiteShellComponent } from './suite-shell.component';

/**
 * Poupée 2 · le cadre commun, rempli par une fiche. Une application lui donne sa fiche et ses chiffres du moment ; le reste
 * vient d'ici, pareil partout : où l'on est, les familles, les outils de la famille, le titre, les voisins, la recherche de
 * toute la suite, le signalement et les messages.
 *
 *     <rjs-suite-application [application]="fiche" [badges]="pastilles()" [error]="store.erreur()" (reload)="store.charger()">
 *       <select suiteActions>…</select>      un geste de plus dans la barre de titre
 *       <section suiteBanner>…</section>     un message au-dessus de l'écran
 *       <section suiteRail>…</section>       un module de plus dans la boîte à outils
 *       <mon-tiroir suiteOverlay />          une fenêtre de l'application
 *     </rjs-suite-application>
 */
@Component({
  selector: 'rjs-suite-application',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SuiteScreenSlot],
  host: { '[class.suite-commandes-serrees]': '!!screen()?.commands' },
  imports: [NgTemplateOutlet, RouterOutlet, TextePipe, SuiteShellComponent, SuiteCommandPaletteComponent, SuiteOpsReportButtonComponent],
  styles: ':host { display: contents; }',
  template: `
    <rjs-suite-shell
      [apps]="apps()"
      [brandIcon]="application().icon"
      [steps]="steps()"
      [family]="familyLabel()"
      [part]="hue()"
      [familyAir]="lineage().air"
      [lineage]="lineage()"
      [title]="title()"
      [code]="place().tool.code ?? ''"
      [helpText]="help()"
      [up]="up()"
      [navItems]="tabs()"
      [prevTab]="neighbours().previous"
      [nextTab]="neighbours().next"
      [carry]="screen()?.carry ?? null"
      [tabsNote]="pageNote() ?? note()"
      [createItems]="createItems()"
      [bridges]="bridgeItems()"
      [closingBanner]="banner()"
      [toast]="ownToast() ?? toast()"
      [priorityFocus]="screen() ? null : focus()"
      [engines]="engines()"
      [backLabel]="'libelle.suite.cadre.toutes-les-applications' | texte"
      (createSelect)="creer($event)"
      (toastDismiss)="dismissToast()"
    >
      <ng-container ngProjectAs="[shellActions]">
        @if (screen()?.commands; as commands) {
          <ng-container [ngTemplateOutlet]="commands" />
        } @else {
          <ng-content select="[suiteActions]" />
        }
        <button type="button" class="suite-btn suite-search" [attr.title]="'libelle.commun.rechercher' | texte" (click)="openSearch()">
          <span data-astra-icon="recherche" aria-hidden="true"></span>{{ 'libelle.commun.rechercher' | texte }}
        </button>
        <rjs-suite-ops-report-button
          [origin]="reportLabel()"
          [component]="origin().composant"
          [busy]="relais.envoiEnCours()"
          [error]="relais.erreurEnvoi()"
          (opened)="relais.oublierErreurEnvoi()"
          (submitted)="report($event)"
        />
        <button type="button" class="suite-btn suite-reload" [disabled]="busy()" (click)="reload.emit()">{{ 'libelle.commun.relire' | texte }}</button>
      </ng-container>

      <ng-container ngProjectAs="[shellBanner]">
        @if (error()) {
          <p class="suite-alert suite-alert-error" role="alert">{{ error() }}</p>
        }
        @if (screen() ? null : emptyState(); as empty) {
          <section class="suite-alert suite-empty-state" [attr.aria-label]="empty.title">
            <p><strong>{{ empty.title }}</strong> {{ empty.text }}</p>
            <button type="button" class="suite-btn suite-btn-primary" [disabled]="busy()" (click)="initialize.emit()">{{ empty.action }}</button>
          </section>
        }
        <ng-content select="[suiteBanner]" />
      </ng-container>

      <ng-container ngProjectAs="[railExtra]"><ng-content select="[suiteRail]" /></ng-container>

      <router-outlet />

      <ng-container ngProjectAs="[shellOverlay]">
        <rjs-suite-command-palette
          [open]="searchOpen()"
          [tools]="suite()"
          [results]="relais.resultats()"
          [loading]="relais.rechercheEnCours()"
          [error]="relais.erreurRecherche()"
          (openRequested)="openSearch()"
          (closed)="searchOpen.set(false)"
          (queryChange)="relais.rechercher($event)"
          (picked)="go($event)"
        />
        <ng-content select="[suiteOverlay]" />
      </ng-container>
    </rjs-suite-shell>
  `,
})
export class SuiteApplicationComponent<A extends SuiteApplication = SuiteApplication> {
  private readonly router = inject(Router);
  private readonly links = inject(SuiteLinks);
  private readonly objectLabels = inject(PageObjectLabels);
  protected readonly pageNote = inject(PageTabsNote).note;
  protected readonly relais = inject(SuiteRelais);
  /** Ce que l'outil ouvert met dans le cadre, s'il y met quelque chose. */
  protected readonly screen = inject(SuiteScreenSlot).parts;
  private readonly url = injectCurrentUrl();
  private readonly reportButton = viewChild.required(SuiteOpsReportButtonComponent);

  /** La fiche de l'application ouverte. */
  readonly application = input.required<A>();
  /** Ses chiffres du moment : pastilles d'onglets, boîte à outils, moteurs, messages. */
  readonly badges = input<SuiteBadges<A>>({});
  readonly note = input('');
  readonly creations = input<readonly SuiteCreation[]>([]);
  readonly bridges = input<readonly SuiteBridge[]>([]);
  readonly alert = input<SuiteAlert | null>(null);
  readonly focus = input<SuiteRailFocus | null>(null);
  readonly engines = input<readonly SuiteEngineStatus[]>([]);
  readonly toast = input<SuiteToastNotice | null>(null);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly emptyState = input<SuiteEmptyState | null>(null);
  /** Ce que l'application ajoute à un signalement : le programme ouvert, l'instance choisie. */
  readonly reportContext = input<{ readonly programId?: string | null; readonly contexte?: Readonly<Record<string, string>> }>({});

  readonly reload = output<void>();
  readonly initialize = output<void>();
  /** Un geste de « Nouveau » est choisi : le `kind` d'une des `creations`. */
  readonly create = output<string>();
  readonly toastDismiss = output<void>();
  /** Un signalement est parti : l'application relit ce qu'il a changé chez elle. */
  readonly reported = output<void>();

  // ---------- Où l'on est ----------
  protected readonly place = computed(() => suitePlace(this.application(), this.url()) ?? suiteTools(this.application())[0]);
  protected readonly hue = computed(() => suiteHue(this.place().family));
  protected readonly familyLabel = computed(() => texteDuSite(this.place().family.label));
  protected readonly lineage = computed((): SuiteLineageInfo => {
    const application = this.application();
    const place = this.place();
    const lignee = suiteLigneeDe(application, place);
    const membre = suiteMembreDe(application, place);
    const relation = membre
      ? texteDuSite(suiteParente(membre).lienLabel)
      : texteDuSite(lignee.label);
    return {
      familyName: lignee.nomFamille,
      relation,
      air: lignee.air,
      airLabel: texteDuSite(lignee.airLabel),
    };
  });
  protected readonly title = computed(() => {
    const { tool, detail } = this.place();
    return detail ? this.objectLabels.labelFor(this.url()) ?? texteDuSite(detail.label) : texteDuSite(tool.label);
  });
  protected readonly help = computed(() => (this.place().detail ? '' : texteDuSite(this.place().tool.help)));
  protected readonly up = computed(() => (this.place().detail ? this.linkTo(this.place().tool) : null));

  // ---------- Où l'on peut aller : applications, familles, outils ----------
  protected readonly apps = computed(() => suiteOrdreApplications(suiteApplications()).map((entry): SuiteAppItem => {
    const membre = suiteMembre(entry.genealogie) ?? suiteMembre(entry.id);
    const parente = membre ? suiteParente(membre) : null;
    return {
      id: entry.id,
      label: texteDuSite(entry.texts.shortTitle),
      link: entry.basePath,
      active: entry.id === this.application().id,
      lineage: parente ? `${parente.nomFamille} · ${texteDuSite(parente.lienLabel)}` : undefined,
    };
  }));
  protected readonly steps = computed(() => this.application().families.map((family): SuiteStepItem => ({
    id: family.id, label: texteDuSite(family.label), help: texteDuSite(family.help), link: suiteToolLink(this.application(), family.tools[0]),
    teinte: suiteHue(family), active: family.id === this.place().family.id,
  })));
  protected readonly tabs = computed((): SuiteNavItem[] => {
    const { family, tool: open } = this.place();
    const badges: Readonly<Record<string, SuiteToolBadge | undefined>> = this.badges();
    return [
      ...suiteGroup(family, open).map((tool): SuiteNavItem => ({
        id: tool.id, label: texteDuSite(tool.label), help: texteDuSite(tool.help), link: suiteToolLink(this.application(), tool),
        active: tool.id === open.id, badge: badges[tool.id]?.value ?? null, badgeTone: badges[tool.id]?.tone,
      })),
      ...(family.linked ?? []).map((tool): SuiteNavItem => ({
        id: tool.id, label: texteDuSite(tool.label), help: texteDuSite(tool.help), link: this.links.link(tool.id), linked: true,
      })),
    ];
  });
  protected readonly neighbours = computed(() => {
    const { previous, next } = suiteNeighbours(this.application(), this.place().tool);
    return { previous: previous && this.linkTo(previous), next: next && this.linkTo(next) };
  });

  private linkTo(tool: SuiteTool): { label: string; link: string } {
    return { label: texteDuSite(tool.label), link: suiteToolLink(this.application(), tool) };
  }

  // ---------- Ce que l'application dit en nommant un outil : le cadre ajoute l'adresse, la teinte et l'icône ----------
  protected readonly createItems = computed(() => (this.screen()?.creations ?? this.creations()).map((item): SuiteCreateItem => {
    const card = suiteToolCard(item.tool);
    return { kind: item.kind, label: item.label, key: item.key, icon: item.icon ?? card?.icon ?? 'plus', teinte: card?.hue ?? this.hue() };
  }));
  protected creer(kind: string): void {
    const screen = this.screen();
    if (screen) screen.create(kind);
    else this.create.emit(kind);
  }
  /** L'outil ouvert ne se propose pas lui-même. */
  protected readonly bridgeItems = computed(() => (this.screen()?.bridges ?? this.bridges()).filter((item) => item.tool !== this.place().tool.id).map((item): SuiteBridgeItem => {
    const card = suiteToolCard(item.tool);
    return {
      id: item.tool, partLabel: card ? texteDuSite(card.family) : '', label: item.label, value: item.value, hint: item.hint, state: item.state,
      link: this.links.link(item.tool), icon: card?.icon ?? 'ouvrir', teinte: card?.hue ?? this.hue(),
    };
  }));
  protected readonly banner = computed((): SuiteBannerAlert | null => {
    const alert = this.alert();
    return alert && { title: alert.title, text: alert.text, link: this.links.link(alert.tool), linkLabel: alert.action, icon: suiteToolCard(alert.tool)?.icon };
  });

  // ---------- Chercher dans toute la suite ----------
  protected readonly searchOpen = signal(false);
  protected readonly suite = computed(() => suiteApplications().flatMap((application) => suiteTools(application).map(({ family, tool }): SuiteToolEntry => ({
    id: tool.id, label: texteDuSite(tool.label), help: texteDuSite(tool.help), code: tool.code ?? '', link: suiteToolLink(application, tool),
    place: `${texteDuSite(application.texts.shortTitle)} › ${texteDuSite(family.label)}`, icon: tool.icon, teinte: suiteHue(family),
  }))));

  protected openSearch(): void {
    void this.relais.rechercher('');
    this.searchOpen.set(true);
  }

  protected go(link: string): void {
    this.searchOpen.set(false);
    void this.router.navigateByUrl(link);
  }

  // ---------- Signaler ----------
  protected readonly origin = computed(() => suiteReportOrigin(this.application(), this.place()));
  protected readonly reportLabel = computed(() => [this.place().tool.code, texteDuSite(this.place().tool.label)].filter(Boolean).join(' · '));
  protected readonly ownToast = signal<SuiteToastNotice | null>(null);

  protected async report(draft: SuiteOpsEventDraft): Promise<void> {
    const { programId, contexte } = this.reportContext();
    const receipt = await this.relais.signaler({
      ...this.origin(), ...draft, programId: programId ?? null, contexte: { ...contexte, route: this.url(), toolTitle: this.title() },
    });
    if (!receipt) return;
    this.reportButton().fermer();
    const code = receipt.ticket?.code ?? '';
    this.ownToast.set({
      text: receipt.deduplique ? texteDuSite('libelle.suite.signaler.rattache', { code }) : texteDuSite('libelle.suite.signaler.envoye', { code }),
      link: this.links.link('programme-tickets'),
      linkLabel: texteDuSite('libelle.suite.signaler.voir'),
    });
    this.reported.emit();
  }

  protected dismissToast(): void {
    if (this.ownToast()) this.ownToast.set(null);
    else this.toastDismiss.emit();
  }
}
