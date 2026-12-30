import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteShellComponent,
  type SuiteBannerAlert,
  type SuiteBridgeItem,
  type SuiteCreateItem,
  type SuiteEngineStatus,
  type SuiteNavItem,
  type SuitePartTone,
  type SuiteRailFocus,
  type SuiteStepItem,
  type SuiteTone,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';

interface ExpRubriqueInfo {
  readonly id: 'parc' | 'maintenance' | 'mco' | 'supervision';
  readonly teinte: SuitePartTone;
  readonly icon: string;
  readonly titreCle: string;
  readonly aideCle: string;
  readonly lien: string;
  readonly ordre: number;
}

const EP_EXP_RUBRIQUES: readonly ExpRubriqueInfo[] = [
  { id: 'parc', teinte: 'quotidien', icon: 'quotidien', titreCle: 'libelle.exp.nav.inventaire', aideCle: 'libelle.exp.intro', lien: '/exploitation', ordre: 1 },
  { id: 'maintenance', teinte: 'projets', icon: 'projets', titreCle: 'libelle.exp.v2.cadre.rubrique-maintenance', aideCle: 'libelle.exp.v2.cadre.aide-maintenance', lien: '/exploitation/installation', ordre: 2 },
  { id: 'mco', teinte: 'cycles', icon: 'cycle', titreCle: 'libelle.exp.v2.cadre.rubrique-mco', aideCle: 'libelle.exp.v2.cadre.aide-mco', lien: '/exploitation/mco', ordre: 3 },
  { id: 'supervision', teinte: 'patrimoine', icon: 'patrimoine', titreCle: 'libelle.exp.v2.cadre.rubrique-supervision', aideCle: 'libelle.exp.v2.cadre.aide-supervision', lien: '/exploitation/supervision', ordre: 4 },
];

/**
 * Coquille extérieure V2 de la Suite Exploitation (`exp-cadre`) sur `/exploitation/*` :
 * spécialise le Cadre 1 MPV (`rjs-suite-shell`) avec 4 rubriques teintées calquées sur *Mon projet de vie*
 * (Parc, 1_Maintenance, 2_MCO, 3_Supervision), sélecteur d'instance intégré dans `.astra-titlebar`,
 * bandeau d'urgence transverse, menu `+ Nouveau` `<kbd>+</kbd>` et ponts chiffrés vers Programme & `/admin`.
 */
@Component({
  selector: 'exp-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExpStore],
  imports: [RouterOutlet, TextePipe, SuiteShellComponent, SuiteBadgeComponent],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <rjs-suite-shell
      [brandMark]="'libelle.exp.sigle' | texte"
      [brandIcon]="rubriqueActive().icon"
      brandLink="/exploitation"
      [brandTitle]="'libelle.exp.titre-court' | texte"
      [brandSubtitle]="'libelle.exp.moteur-sous-titre' | texte"
      [eyebrow]="'libelle.exp.surtitre' | texte"
      [title]="titrePage()"
      [helpText]="aidePage()"
      [part]="rubriqueActive().teinte"
      [steps]="steps()"
      [navItems]="navItems()"
      [prevTab]="prevTab()"
      [nextTab]="nextTab()"
      [tabsNote]="tabsNote()"
      [createItems]="createItems()"
      [bridges]="bridges()"
      [closingBanner]="closingBanner()"
      [priorityFocus]="priorityFocus()"
      [toast]="store.toast()"
      [engines]="engines()"
      backLink="/modules"
      [backLabel]="'libelle.exp.retour-accueil' | texte"
      (createSelect)="executerActionRapide($event)"
      (toastDismiss)="store.effacerToast()"
    >
      @if (store.instances().length > 0) {
        <select
          shellActions
          class="exp-select"
          [value]="store.instanceId() ?? ''"
          [attr.aria-label]="'libelle.exp.selecteur-instance' | texte"
          (change)="store.selectionnerInstance(inputValue($event))"
        >
          @for (inst of store.instances(); track inst.id) {
            <option [value]="inst.id" [selected]="inst.id === store.instanceId()">{{ inst.code }}</option>
          }
        </select>
      }

      @if (store.syntheseCourante(); as syn) {
        <rjs-suite-badge shellActions [label]="libelleSante(syn.niveauSante)" [tone]="toneSante(syn.niveauSante)" />
      }

      <button
        shellActions
        type="button"
        class="exp-btn exp-btn-primary"
        [disabled]="store.chargement()"
        (click)="store.chargerTout()"
      >
        {{ 'libelle.commun.relire' | texte }}
      </button>

      @if (store.erreur()) {
        <p shellBanner class="exp-alert-error" role="alert">{{ store.erreur() }}</p>
      }

      @if (store.syntheseData(); as data) {
        @if (!data.initialise) {
          <section shellBanner class="exp-alert-info" [attr.aria-label]="'libelle.exp.initialiser' | texte">
            <p>{{ 'libelle.exp.initialiser-intro' | texte }}</p>
            <button
              type="button"
              class="exp-btn exp-btn-primary"
              [disabled]="store.actionEnCours()"
              (click)="store.initialiserSuite()"
            >
              {{ 'libelle.exp.initialiser' | texte }}
            </button>
          </section>
        }
      }

      <router-outlet />
    </rjs-suite-shell>
  `,
})
export class ExpCadrePage implements OnInit {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  private readonly router = inject(Router);
  private readonly currentUrl = signal(this.router.url || '/exploitation');

  protected readonly rubriqueActive = computed<ExpRubriqueInfo>(() => {
    const url = this.currentUrl();
    if (url.startsWith('/exploitation/installation') || url.startsWith('/exploitation/catalogue-n3')) return EP_EXP_RUBRIQUES[1];
    if (url.startsWith('/exploitation/mco') || url.startsWith('/exploitation/incidents')) return EP_EXP_RUBRIQUES[2];
    if (url.startsWith('/exploitation/supervision') || url.startsWith('/exploitation/disponibilite') || url.startsWith('/exploitation/performances')) return EP_EXP_RUBRIQUES[3];
    return EP_EXP_RUBRIQUES[0];
  });

  protected readonly titrePage = computed(() => texteDuSite(this.rubriqueActive().titreCle));
  protected readonly aidePage = computed(() => texteDuSite(this.rubriqueActive().aideCle));

  protected readonly steps = computed<SuiteStepItem[]>(() => {
    const cur = this.rubriqueActive();
    return EP_EXP_RUBRIQUES.map((r) => ({
      id: r.id,
      label: texteDuSite(r.titreCle),
      link: r.lien,
      teinte: r.teinte,
      active: r.id === cur.id,
      before: r.ordre < cur.ordre,
    }));
  });

  protected readonly engines = computed<SuiteEngineStatus[]>(() => {
    const ok2 = this.store.syntheseData() !== null;
    return [
      { id: 'm1', label: texteDuSite('libelle.exp.moteur1-court'), ok: true, detail: 'public' },
      { id: 'm2', label: texteDuSite('libelle.exp.moteur2-court'), ok: ok2, detail: 'Operations' },
    ];
  });

  protected readonly navItems = computed<SuiteNavItem[]>(() => {
    const syn = this.store.syntheseCourante();
    const inc = this.store.syntheseData()?.incStats ?? this.store.incStats();
    const nbInst = this.store.instances().length;
    const nbMan = this.store.manifestes().length;
    const ritRetard = syn?.rituelsEnRetard ?? 0;
    const incOuv = inc?.incidentsOuverts ?? 0;
    const p1p2 = syn?.incidentsP1P2Ouverts ?? 0;
    const alertesOuv = this.store.alertesOuvertes().length;
    const alertesCrit = this.store.alertesCritiques().length;
    const slo = this.store.sloCourant();
    const regCount = this.store.regressionsCount();
    const nbPaquets = this.store.paquets().length;
    const nbMaj = this.store.matriceFlotte().filter((m) => m.aMettreAJour).length;

    return [
      {
        id: 'inventaire',
        label: texteDuSite('libelle.exp.nav.inventaire'),
        icon: 'quotidien',
        link: '/exploitation',
        exact: true,
        badge: nbInst > 0 ? nbInst : null,
        badgeTone: 'info',
        teinte: 'quotidien',
      },
      {
        id: 'installation',
        label: texteDuSite('libelle.exp.nav.installation'),
        icon: 'projets',
        link: '/exploitation/installation',
        badge: nbMan > 0 ? nbMan : null,
        badgeTone: 'neutral',
        teinte: 'projets',
      },
      {
        id: 'catalogue-n3',
        label: texteDuSite('libelle.exp.nav.catalogue-n3'),
        icon: 'listes',
        link: '/exploitation/catalogue-n3',
        badge: nbMaj > 0 ? nbMaj : (nbPaquets > 0 ? nbPaquets : null),
        badgeTone: nbMaj > 0 ? 'warn' : 'info',
        teinte: 'projets',
      },
      {
        id: 'mco',
        label: texteDuSite('libelle.exp.nav.mco'),
        icon: 'cycle',
        link: '/exploitation/mco',
        badge: ritRetard > 0 ? ritRetard : null,
        badgeTone: ritRetard > 0 ? 'warn' : 'ok',
        teinte: 'cycles',
      },
      {
        id: 'incidents',
        label: texteDuSite('libelle.exp.nav.incidents'),
        icon: 'meteo',
        link: '/exploitation/incidents',
        badge: incOuv > 0 ? incOuv : (inc?.runbooksTotal ? inc.runbooksTotal : null),
        badgeTone: p1p2 > 0 ? 'danger' : incOuv > 0 ? 'warn' : 'accent',
        teinte: 'cycles',
      },
      {
        id: 'supervision',
        label: texteDuSite('libelle.exp.nav.supervision'),
        icon: 'patrimoine',
        link: '/exploitation/supervision',
        badge: alertesOuv > 0 ? alertesOuv : null,
        badgeTone: alertesCrit > 0 ? 'danger' : alertesOuv > 0 ? 'warn' : 'ok',
        teinte: 'patrimoine',
      },
      {
        id: 'disponibilite',
        label: texteDuSite('libelle.exp.nav.disponibilite'),
        icon: 'historique',
        link: '/exploitation/disponibilite',
        badge: slo && slo.sondes30jTotal > 0 ? `${slo.disponibilite30jPct}%` : null,
        badgeTone: slo?.etatSlo === 'critical' ? 'danger' : slo?.etatSlo === 'warning' ? 'warn' : 'ok',
        teinte: 'patrimoine',
      },
      {
        id: 'performances',
        label: texteDuSite('libelle.exp.nav.performances'),
        icon: 'echeance',
        link: '/exploitation/performances',
        badge: regCount > 0 ? regCount : null,
        badgeTone: regCount > 0 ? 'danger' : 'info',
        teinte: 'patrimoine',
      },
    ];
  });

  protected readonly prevTab = computed(() => {
    const items = this.navItems();
    const url = this.currentUrl().split('?')[0];
    const idx = items.findIndex((i) => (i.exact ? url === i.link : url.startsWith(i.link)));
    const prev = idx > 0 ? items[idx - 1] : items[items.length - 1];
    return prev ? { label: prev.label, link: prev.link } : null;
  });

  protected readonly nextTab = computed(() => {
    const items = this.navItems();
    const url = this.currentUrl().split('?')[0];
    const idx = items.findIndex((i) => (i.exact ? url === i.link : url.startsWith(i.link)));
    const next = idx >= 0 && idx < items.length - 1 ? items[idx + 1] : items[0];
    return next ? { label: next.label, link: next.link } : null;
  });

  protected readonly tabsNote = computed(() => {
    const syn = this.store.syntheseCourante();
    if (!syn) return '';
    return texteDuSite('libelle.exp.v2.cadre.note-instance', {
      code: syn.code,
      score: syn.scoreSante,
    });
  });

  protected readonly createItems = computed<SuiteCreateItem[]>(() => [
    { kind: 'capture', label: texteDuSite('libelle.exp.v2.cadre.action-capturer'), icon: 'patrimoine', key: 'C', teinte: 'patrimoine' },
    { kind: 'probes', label: texteDuSite('libelle.exp.v2.cadre.action-sondes'), icon: 'historique', key: 'S', teinte: 'patrimoine' },
    { kind: 'sync-night', label: texteDuSite('libelle.exp.v2.cadre.action-nuits'), icon: 'cycle', key: 'N', teinte: 'cycles' },
    { kind: 'incident', label: texteDuSite('libelle.exp.v2.cadre.action-incident'), icon: 'meteo', key: 'I', teinte: 'cycles' },
    { kind: 'install', label: texteDuSite('libelle.exp.v2.cadre.action-yaml'), icon: 'projets', key: 'Y', teinte: 'projets' },
  ]);

  protected readonly closingBanner = computed<SuiteBannerAlert | null>(() => {
    const syn = this.store.syntheseCourante();
    const crit = this.store.alertesCritiques().length;
    if (crit > 0) {
      return {
        title: texteDuSite('libelle.exp.v2.cadre.alerte-crit-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-crit-texte', { nb: crit }),
        link: '/exploitation/supervision',
        linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir'),
        icon: 'meteo',
      };
    }
    if (syn && (syn.dernierEtatNuit === 'echec' || !syn.regle321Conforme)) {
      return {
        title: texteDuSite('libelle.exp.v2.cadre.alerte-mco-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-mco-texte', { code: syn.code }),
        link: '/exploitation/mco',
        linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir'),
        icon: 'cycle',
      };
    }
    const slo = this.store.sloCourant();
    if (slo && (slo.etatSlo === 'critical' || slo.budgetConsommePct >= 75)) {
      return {
        title: texteDuSite('libelle.exp.v2.cadre.alerte-slo-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-slo-texte', { pct: slo.budgetConsommePct }),
        link: '/exploitation/disponibilite',
        linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir'),
        icon: 'historique',
      };
    }
    const reg = this.store.regressionsCount();
    if (reg > 0) {
      return {
        title: texteDuSite('libelle.exp.v2.cadre.alerte-perf-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-perf-texte', { nb: reg }),
        link: '/exploitation/performances',
        linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir'),
        icon: 'echeance',
      };
    }
    return null;
  });

  protected readonly priorityFocus = computed<SuiteRailFocus | null>(() => {
    const syn = this.store.syntheseCourante();
    if (!syn) return null;
    if (syn.niveauSante === 'critique') {
      return {
        title: texteDuSite('libelle.exp.sante.critique'),
        detail: texteDuSite('libelle.exp.v2.cadre.focus-detail', {
          code: syn.code,
          score: syn.scoreSante,
          p1: syn.incidentsP1P2Ouverts,
        }),
        tone: 'danger',
      };
    }
    if (syn.niveauSante === 'attention') {
      return {
        title: texteDuSite('libelle.exp.sante.attention'),
        detail: texteDuSite('libelle.exp.v2.cadre.focus-detail', {
          code: syn.code,
          score: syn.scoreSante,
          p1: syn.incidentsP1P2Ouverts,
        }),
        tone: 'warning',
      };
    }
    return {
      title: texteDuSite('libelle.exp.sante.en-ordre'),
      detail: texteDuSite('libelle.exp.v2.cadre.focus-detail', {
        code: syn.code,
        score: syn.scoreSante,
        p1: syn.incidentsP1P2Ouverts,
      }),
      tone: 'success',
    };
  });

  protected readonly bridges = computed<SuiteBridgeItem[]>(() => {
    const syn = this.store.syntheseCourante();
    const slo = this.store.sloCourant();
    return [
      {
        id: 'exp-br-portail',
        partLabel: texteDuSite('libelle.exp.v2.cadre.pont-programme'),
        label: texteDuSite('libelle.exp.v2.cadre.pont-portail-outils'),
        value: '3×3',
        hint: texteDuSite('libelle.exp.v2.cadre.pont-portail-hint'),
        link: '/programme/portail',
        teinte: 'patrimoine',
        icon: 'patrimoine',
        state: 'ok',
      },
      {
        id: 'exp-br-kb',
        partLabel: texteDuSite('libelle.exp.v2.cadre.pont-programme'),
        label: texteDuSite('libelle.exp.v2.cadre.pont-mco-kb'),
        value: syn?.incidentsOuverts ?? 0,
        hint: texteDuSite('libelle.exp.v2.cadre.pont-mco-kb-hint'),
        link: '/programme/connaissance',
        teinte: 'cycles',
        icon: 'historique',
        state: (syn?.incidentsP1P2Ouverts ?? 0) > 0 ? 'watch' : 'ok',
      },
      {
        id: 'exp-br-slo',
        partLabel: texteDuSite('libelle.exp.v2.cadre.rubrique-supervision'),
        label: texteDuSite('libelle.exp.nav.disponibilite'),
        value: slo ? `${slo.disponibilite30jPct} %` : '—',
        hint: texteDuSite('libelle.exp.v2.cadre.pont-slo-hint'),
        link: '/exploitation/disponibilite',
        teinte: 'projets',
        icon: 'quotidien',
        state: slo?.etatSlo === 'ok' ? 'ok' : 'watch',
      },
      {
        id: 'exp-br-admin',
        partLabel: texteDuSite('libelle.exp.v2.cadre.rubrique-maintenance'),
        label: texteDuSite('libelle.exp.v2.cadre.pont-admin'),
        value: '4',
        hint: texteDuSite('libelle.exp.v2.cadre.pont-admin-hint'),
        link: '/admin',
        teinte: 'budget',
        icon: 'listes',
        state: 'ok',
      },
    ];
  });

  constructor() {
    const sub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  ngOnInit(): void {
    void this.store.chargerTout();
  }

  protected toneSante(niveau: string): SuiteTone {
    if (niveau === 'en_ordre') return 'ok';
    if (niveau === 'attention') return 'warn';
    return 'danger';
  }

  protected libelleSante(niveau: string): string {
    if (niveau === 'en_ordre') return texteDuSite('libelle.exp.sante.en-ordre');
    if (niveau === 'attention') return texteDuSite('libelle.exp.sante.attention');
    return texteDuSite('libelle.exp.sante.critique');
  }

  protected async executerActionRapide(kind: string): Promise<void> {
    if (kind === 'capture') {
      const snap = await this.store.capturerMetriques();
      if (snap) {
        this.store.notifier({
          text: texteDuSite('libelle.exp.v2.cadre.toast-capture'),
          link: '/exploitation/supervision',
          linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir'),
        });
      }
      return;
    }
    if (kind === 'probes') {
      const ok = await this.store.executerSondes({ mode: 'simule' });
      if (ok) {
        this.store.notifier({
          text: texteDuSite('libelle.exp.v2.cadre.toast-sondes'),
          link: '/exploitation/disponibilite',
          linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir'),
        });
      }
      return;
    }
    if (kind === 'sync-night') {
      await this.store.synchroniserNuits();
      void this.router.navigateByUrl('/exploitation/mco');
      return;
    }
    if (kind === 'incident') {
      void this.router.navigateByUrl('/exploitation/incidents');
      return;
    }
    if (kind === 'install') {
      void this.router.navigateByUrl('/exploitation/installation');
    }
  }
}
