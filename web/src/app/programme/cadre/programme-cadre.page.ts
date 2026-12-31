import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteCommandPaletteComponent,
  SuiteDrawerComponent,
  SuiteOpsReportButtonComponent,
  SuiteShellComponent,
  type SuiteBannerAlert,
  type SuiteBridgeItem,
  type SuiteCreateItem,
  type SuiteEngineStatus,
  type SuiteNavItem,
  type SuiteOpsEventDraft,
  type SuitePartTone,
  type SuiteRailFocus,
  type SuiteSearchResult,
  type SuiteStepItem,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { KbArticleRow, McoTaskRow, ProjectRow, ProjectTaskRow, RiskRow, TicketRow } from '../tampon/programme.types';

type QuickCreateKind = 'project' | 'task' | 'risk' | 'ticket' | 'kb' | 'mco';

interface RubriqueInfo {
  readonly id: 'cockpit' | 'projets' | 'gouvernance' | 'operations' | 'portail';
  readonly teinte: SuitePartTone;
  readonly icon: string;
  readonly titreCle: string;
  readonly aideCle: string;
  readonly ordre: number;
}

const RUBRIQUES: readonly RubriqueInfo[] = [
  { id: 'cockpit', teinte: 'quotidien', icon: 'quotidien', titreCle: 'libelle.programme.nav.cockpit', aideCle: 'libelle.programme.aide.cockpit', ordre: 1 },
  { id: 'projets', teinte: 'projets', icon: 'projets', titreCle: 'libelle.programme.nav.projets', aideCle: 'libelle.programme.aide.projets', ordre: 2 },
  { id: 'gouvernance', teinte: 'budget', icon: 'listes', titreCle: 'libelle.programme.nav.gouvernance', aideCle: 'libelle.programme.aide.gouvernance', ordre: 3 },
  { id: 'operations', teinte: 'cycles', icon: 'cycle', titreCle: 'libelle.programme.etape.operations', aideCle: 'libelle.programme.aide.operations', ordre: 4 },
  { id: 'portail', teinte: 'patrimoine', icon: 'patrimoine', titreCle: 'libelle.programme.nav.portail', aideCle: 'libelle.programme.aide.portail', ordre: 5 },
];

/**
 * Cadre 2 (« Pilotage Programme V2 & Poste de Commandement ») :
 * spécialise le Cadre 1 MPV (`rjs-suite-shell`) avec 5 rubriques teintées calquées sur *Mon projet de vie*,
 * menu `+ Nouveau` `<kbd>+</kbd>`, rail droit à 5 modules, ponts chiffrés live et tiroirs de création rapide.
 */
@Component({
  selector: 'programme-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProgrammeStore],
  imports: [
    RouterOutlet,
    TextePipe,
    SuiteShellComponent,
    SuiteDrawerComponent,
    SuiteCommandPaletteComponent,
    SuiteOpsReportButtonComponent,
  ],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <rjs-suite-shell
      [brandMark]="'libelle.programme.sigle' | texte"
      [brandIcon]="rubriqueActive().icon"
      brandLink="/programme"
      [brandTitle]="'libelle.programme.titre-court' | texte"
      [brandSubtitle]="'libelle.programme.moteur-sous-titre' | texte"
      [eyebrow]="'libelle.programme.surtitre' | texte"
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
      [backLabel]="'libelle.programme.retour-accueil' | texte"
      (createSelect)="ouvrirCreationRapide($event)"
      (toastDismiss)="store.effacerToast()"
    >
      @if (store.cockpit(); as c) {
        @if (c.programmes.length > 1) {
          <select
            shellActions
            class="prg-select"
            [value]="store.programId() ?? ''"
            [attr.aria-label]="'libelle.programme.cockpit.programme-actif' | texte"
            (change)="store.selectionnerProgramme(inputValue($event))"
          >
            @for (p of c.programmes; track p.id) {
              <option [value]="p.id" [selected]="p.id === (store.programId() ?? '')">{{ p.code }}</option>
            }
          </select>
        }
      }

      <button
        shellActions
        type="button"
        class="prg-btn"
        (click)="ouvrirCmdK()"
      >
        {{ 'libelle.programme.cmdk.bouton' | texte }}
      </button>
      <rjs-suite-ops-report-button
        #signalement
        shellActions
        [buttonLabel]="'libelle.programme.ops.signaler' | texte"
        [drawerTitle]="'libelle.programme.ops.titre-tiroir' | texte"
        [categoryLabel]="'libelle.programme.ops.categorie' | texte"
        [severityLabel]="'libelle.programme.col.severite' | texte"
        [titleLabel]="'libelle.programme.champ.titre' | texte"
        [componentLabel]="'libelle.programme.champ.composant' | texte"
        [descriptionLabel]="'libelle.programme.champ.description' | texte"
        [dedupLabel]="'libelle.programme.ops.dedup' | texte"
        [submitLabel]="'libelle.programme.ops.envoyer' | texte"
        [cancelLabel]="'libelle.commun.annuler' | texte"
        [closeLabel]="'libelle.commun.fermer' | texte"
        defaultComponent="pilotage-programme"
        [busy]="store.actionEnCours()"
        (submitted)="soumettreEvenementOps($event, signalement)"
      />
      <button
        shellActions
        type="button"
        class="prg-btn"
        [disabled]="store.actionEnCours()"
        (click)="synchroniserTout()"
      >
        {{ 'libelle.programme.synchroniser-corpus' | texte }}
      </button>
      <button
        shellActions
        type="button"
        class="prg-btn"
        [disabled]="store.chargement()"
        (click)="store.chargerTout()"
      >
        {{ 'libelle.commun.relire' | texte }}
      </button>

      @if (store.erreur()) {
        <p shellBanner class="prg-alert-error" role="alert">{{ store.erreur() }}</p>
      }

      @if (store.cockpit(); as c) {
        @if (!c.initialise) {
          <section shellBanner class="prg-alert-info" [attr.aria-label]="'libelle.programme.initialiser' | texte">
            <p>{{ 'libelle.programme.initialiser-intro' | texte }}</p>
            <button
              type="button"
              class="prg-btn prg-btn-primary"
              [disabled]="store.actionEnCours()"
              (click)="store.initialiserProgramme()"
            >
              {{ 'libelle.programme.initialiser' | texte }}
            </button>
          </section>
        }
      }

      <router-outlet />
    </rjs-suite-shell>

    <!-- Palette de recherche globale Cmd+K (FUNC_EP_SAV_recherche_globale sur Program + Operations) -->
    <rjs-suite-command-palette
      [open]="cmdKOpen()"
      [title]="'libelle.programme.cmdk.titre' | texte"
      [placeholder]="'libelle.programme.cmdk.placeholder' | texte"
      [hintText]="'libelle.programme.cmdk.vide' | texte"
      [emptyText]="'libelle.programme.cmdk.aucun' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      [loading]="store.rechercheGlobaleEnCours()"
      [results]="store.rechercheGlobaleResultats()"
      (openRequested)="ouvrirCmdK()"
      (closed)="cmdKOpen.set(false)"
      (queryChange)="store.rechercherGlobal($event)"
      (selectItem)="naviguerDepuisCmdK($event)"
    />

    <!-- Tiroir de création rapide global (+ Nouveau / Module 4 Créer du rail droit) -->
    <rjs-suite-drawer
      [open]="quickCreate() !== null"
      [title]="titreQuickCreate()"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="quickCreate.set(null)"
    >
      <div class="prg-form">
        @switch (quickCreate()) {
          @case ('project') {
            <div class="prg-field">
              <label class="prg-field-label" for="qc-prj-wave">{{ 'libelle.programme.champ.vague' | texte }}</label>
              <select id="qc-prj-wave" class="prg-select" [value]="qcStreamId()" (change)="qcStreamId.set(inputValue($event))">
                @for (w of vagues(); track w.id) {
                  <option [value]="w.id" [selected]="w.id === qcStreamId()">{{ w.code }} — {{ w.title }}</option>
                }
              </select>
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-prj-code">{{ 'libelle.programme.champ.code' | texte }}</label>
              <input id="qc-prj-code" class="prg-input" [value]="qcCode()" (input)="qcCode.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-prj-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="qc-prj-title" class="prg-input" [value]="qcTitre()" (input)="qcTitre.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-prj-prio">{{ 'libelle.programme.col.severite' | texte }}</label>
              <select id="qc-prj-prio" class="prg-select" [value]="qcPrio()" (change)="qcPrio.set(inputValue($event))">
                @for (p of prioritesProjet; track p) {
                  <option [value]="p" [selected]="p === qcPrio()">{{ p }}</option>
                }
              </select>
            </div>
          }
          @case ('task') {
            <div class="prg-field">
              <label class="prg-field-label" for="qc-tsk-prj">{{ 'libelle.programme.champ.projet' | texte }}</label>
              <select id="qc-tsk-prj" class="prg-select" [value]="qcProjectId()" (change)="qcProjectId.set(inputValue($event))">
                @for (p of store.projets(); track p.id) {
                  <option [value]="p.id" [selected]="p.id === qcProjectId()">{{ p.code }} — {{ p.title }}</option>
                }
              </select>
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-tsk-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="qc-tsk-title" class="prg-input" [value]="qcTitre()" (input)="qcTitre.set(inputValue($event))" />
            </div>
            <div class="prg-grid-2">
              <div class="prg-field">
                <label class="prg-field-label" for="qc-tsk-owner">{{ 'libelle.programme.projets.responsable' | texte }}</label>
                <input id="qc-tsk-owner" class="prg-input" [value]="qcOwner()" (input)="qcOwner.set(inputValue($event))" />
              </div>
              <div class="prg-field">
                <label class="prg-field-label" for="qc-tsk-due">{{ 'libelle.programme.projets.echeance-cible' | texte }}</label>
                <input id="qc-tsk-due" type="date" class="prg-input" [value]="qcDueDate()" (input)="qcDueDate.set(inputValue($event))" />
              </div>
            </div>
            <label class="prg-actions" for="qc-tsk-mile">
              <input id="qc-tsk-mile" type="checkbox" [checked]="qcMilestone()" (change)="qcMilestone.set(!qcMilestone())" />
              <span>{{ 'libelle.programme.projets.badge-jalon' | texte }}</span>
            </label>
          }
          @case ('risk') {
            <div class="prg-field">
              <label class="prg-field-label" for="qc-rsk-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="qc-rsk-title" class="prg-input" [value]="qcTitre()" (input)="qcTitre.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-rsk-prj">{{ 'libelle.programme.champ.projet' | texte }}</label>
              <select id="qc-rsk-prj" class="prg-select" [value]="qcProjectId()" (change)="qcProjectId.set(inputValue($event))">
                <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
                @for (p of store.projets(); track p.id) {
                  <option [value]="p.id" [selected]="p.id === qcProjectId()">{{ p.code }} — {{ p.title }}</option>
                }
              </select>
            </div>
            <div class="prg-grid-2">
              <div class="prg-field">
                <label class="prg-field-label" for="qc-rsk-prob">{{ 'libelle.programme.risques.probabilite' | texte }}</label>
                <input id="qc-rsk-prob" type="number" min="1" max="5" class="prg-input" [value]="qcProb()" (input)="qcProb.set(Number(inputValue($event)) || 3)" />
              </div>
              <div class="prg-field">
                <label class="prg-field-label" for="qc-rsk-imp">{{ 'libelle.programme.risques.impact' | texte }}</label>
                <input id="qc-rsk-imp" type="number" min="1" max="5" class="prg-input" [value]="qcImpact()" (input)="qcImpact.set(Number(inputValue($event)) || 3)" />
              </div>
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-rsk-mit">{{ 'libelle.programme.risques.mitigation' | texte }}</label>
              <textarea id="qc-rsk-mit" class="prg-textarea" [value]="qcDesc()" (input)="qcDesc.set(inputValue($event))"></textarea>
            </div>
          }
          @case ('ticket') {
            <div class="prg-field">
              <label class="prg-field-label" for="qc-tck-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="qc-tck-title" class="prg-input" [value]="qcTitre()" (input)="qcTitre.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-tck-comp">{{ 'libelle.programme.champ.composant' | texte }}</label>
              <input id="qc-tck-comp" class="prg-input" [value]="qcCode()" (input)="qcCode.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-tck-desc">{{ 'libelle.programme.champ.description' | texte }}</label>
              <textarea id="qc-tck-desc" class="prg-textarea" [value]="qcDesc()" (input)="qcDesc.set(inputValue($event))"></textarea>
            </div>
          }
          @case ('kb') {
            <div class="prg-field">
              <label class="prg-field-label" for="qc-kb-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="qc-kb-title" class="prg-input" [value]="qcTitre()" (input)="qcTitre.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-kb-sum">{{ 'libelle.programme.champ.resume' | texte }}</label>
              <input id="qc-kb-sum" class="prg-input" [value]="qcOwner()" (input)="qcOwner.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-kb-body">{{ 'libelle.programme.champ.contenu' | texte }}</label>
              <textarea id="qc-kb-body" class="prg-textarea" [value]="qcDesc()" (input)="qcDesc.set(inputValue($event))"></textarea>
            </div>
          }
          @case ('mco') {
            <div class="prg-field">
              <label class="prg-field-label" for="qc-mco-code">{{ 'libelle.programme.champ.code' | texte }}</label>
              <input id="qc-mco-code" class="prg-input" [value]="qcCode()" (input)="qcCode.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-mco-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="qc-mco-title" class="prg-input" [value]="qcTitre()" (input)="qcTitre.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="qc-mco-cmd">{{ 'libelle.programme.champ.commande' | texte }}</label>
              <input id="qc-mco-cmd" class="prg-input" [value]="qcDesc()" (input)="qcDesc.set(inputValue($event))" />
            </div>
          }
        }
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!qcTitre().trim() || store.actionEnCours()" (click)="soumettreQuickCreate()">
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="quickCreate.set(null)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammeCadrePage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly Number = Number;
  protected readonly prioritesProjet = ['P0', 'P1', 'P2', 'P3'] as const;
  private readonly router = inject(Router);
  private readonly currentUrl = signal(this.router.url || '/programme');

  protected readonly quickCreate = signal<QuickCreateKind | null>(null);
  protected readonly cmdKOpen = signal(false);
  protected readonly qcStreamId = signal('');
  protected readonly qcProjectId = signal('');
  protected readonly qcCode = signal('');
  protected readonly qcTitre = signal('');
  protected readonly qcPrio = signal('P1');
  protected readonly qcOwner = signal('');
  protected readonly qcDueDate = signal('');
  protected readonly qcMilestone = signal(false);
  protected readonly qcProb = signal(3);
  protected readonly qcImpact = signal(3);
  protected readonly qcDesc = signal('');

  protected readonly vagues = computed(() => this.store.cockpit()?.feuilleRoute ?? []);

  protected readonly rubriqueActive = computed<RubriqueInfo>(() => {
    const url = this.currentUrl();
    if (url.startsWith('/programme/projets')) return RUBRIQUES[1];
    if (url.startsWith('/programme/gouvernance') || url.startsWith('/programme/livrables') || url.startsWith('/programme/decisions')) return RUBRIQUES[2];
    if (url.startsWith('/programme/exploitation') || url.startsWith('/programme/tickets') || url.startsWith('/programme/connaissance')) return RUBRIQUES[3];
    if (url.startsWith('/programme/portail')) return RUBRIQUES[4];
    return RUBRIQUES[0];
  });

  protected readonly titrePage = computed(() => texteDuSite(this.rubriqueActive().titreCle));
  protected readonly aidePage = computed(() => texteDuSite(this.rubriqueActive().aideCle));

  protected readonly steps = computed<SuiteStepItem[]>(() => {
    const cur = this.rubriqueActive();
    const links: Record<RubriqueInfo['id'], string> = {
      cockpit: '/programme',
      projets: '/programme/projets',
      gouvernance: '/programme/gouvernance',
      operations: '/programme/exploitation',
      portail: '/programme/portail',
    };
    const labels: Record<RubriqueInfo['id'], string> = {
      cockpit: texteDuSite('libelle.programme.etape.cockpit'),
      projets: texteDuSite('libelle.programme.etape.projets'),
      gouvernance: texteDuSite('libelle.programme.etape.gouvernance'),
      operations: texteDuSite('libelle.programme.etape.operations'),
      portail: texteDuSite('libelle.programme.etape.portail'),
    };
    return RUBRIQUES.map((r) => ({
      id: r.id,
      label: labels[r.id],
      link: links[r.id],
      teinte: r.teinte,
      active: r.id === cur.id,
      before: r.ordre < cur.ordre,
    }));
  });

  protected readonly engines = computed<SuiteEngineStatus[]>(() => {
    const c = this.store.cockpit();
    return [
      { id: 'm1', label: texteDuSite('libelle.programme.moteur1-court'), ok: true, detail: 'public' },
      { id: 'm2', label: texteDuSite('libelle.programme.moteur2-court'), ok: c !== null, detail: 'Program + Operations' },
    ];
  });

  protected readonly navItems = computed<SuiteNavItem[]>(() => {
    const syn = this.store.cockpit()?.syntheseProgramme;
    const exp = this.store.cockpit()?.statsExploitation;
    const rsk = this.store.cockpit()?.risquesMatrice ?? this.store.risquesMatrice()?.synthese;
    const ticketsOuverts = exp?.ticketsOuverts ?? 0;
    const p1 = exp?.ticketsP1Ouverts ?? 0;
    return [
      {
        id: 'cockpit',
        label: texteDuSite('libelle.programme.nav.cockpit'),
        icon: 'quotidien',
        link: '/programme',
        exact: true,
        teinte: 'quotidien',
      },
      {
        id: 'projets',
        label: texteDuSite('libelle.programme.nav.projets'),
        icon: 'projets',
        link: '/programme/projets',
        badge: syn ? `${syn.projetsTermines}/${syn.projetsTotal}` : null,
        badgeTone: 'info',
        teinte: 'projets',
      },
      {
        id: 'gouvernance',
        label: texteDuSite('libelle.programme.nav.gouvernance'),
        icon: 'listes',
        link: '/programme/gouvernance',
        badge: rsk && rsk.risquesCritiques > 0 ? rsk.risquesCritiques : (syn ? syn.livrablesTotal : null),
        badgeTone: rsk && rsk.risquesCritiques > 0 ? 'danger' : 'info',
        teinte: 'budget',
      },
      {
        id: 'exploitation',
        label: texteDuSite('libelle.programme.nav.exploitation'),
        icon: 'cycle',
        link: '/programme/exploitation',
        badge: exp?.mcoTachesActives ? exp.mcoTachesActives : null,
        badgeTone: (exp?.mcoTachesEnRetard ?? 0) > 0 ? 'warn' : 'neutral',
        teinte: 'cycles',
      },
      {
        id: 'tickets',
        label: texteDuSite('libelle.programme.nav.tickets'),
        icon: 'meteo',
        link: '/programme/tickets',
        badge: ticketsOuverts > 0 ? ticketsOuverts : null,
        badgeTone: p1 > 0 ? 'danger' : 'warn',
        teinte: 'cycles',
      },
      {
        id: 'connaissance',
        label: texteDuSite('libelle.programme.nav.kb'),
        icon: 'historique',
        link: '/programme/connaissance',
        badge: exp?.kbPublies ? exp.kbPublies : null,
        badgeTone: 'ok',
        teinte: 'cycles',
      },
      {
        id: 'portail',
        label: texteDuSite('libelle.programme.nav.portail'),
        icon: 'patrimoine',
        link: '/programme/portail',
        badge: exp?.outilsTotal ? exp.outilsTotal : null,
        badgeTone: 'accent',
        teinte: 'patrimoine',
      },
    ];
  });

  protected readonly prevTab = computed(() => {
    const items = this.navItems();
    const url = this.currentUrl();
    const idx = items.findIndex((i) => (i.exact ? url === i.link : url.startsWith(i.link)));
    const prev = idx > 0 ? items[idx - 1] : items[items.length - 1];
    return prev ? { label: prev.label, link: prev.link } : null;
  });

  protected readonly nextTab = computed(() => {
    const items = this.navItems();
    const url = this.currentUrl();
    const idx = items.findIndex((i) => (i.exact ? url === i.link : url.startsWith(i.link)));
    const next = idx >= 0 && idx < items.length - 1 ? items[idx + 1] : items[0];
    return next ? { label: next.label, link: next.link } : null;
  });

  protected readonly tabsNote = computed(() => {
    const syn = this.store.cockpit()?.syntheseProgramme;
    const exp = this.store.cockpit()?.statsExploitation;
    if (!syn || !exp) return '';
    return texteDuSite('libelle.programme.note.avancement', {
      pct: syn.avancementProgrammePct,
      outils: `${exp.outilsOperationnels}/${exp.outilsTotal}`,
    });
  });

  protected readonly createItems = computed<SuiteCreateItem[]>(() => [
    { kind: 'project', label: texteDuSite('libelle.programme.creer.projet'), icon: 'projets', key: 'P', teinte: 'projets' },
    { kind: 'task', label: texteDuSite('libelle.programme.creer.tache'), icon: 'taches', key: 'J', teinte: 'projets' },
    { kind: 'risk', label: texteDuSite('libelle.programme.creer.risque'), icon: 'meteo', key: 'R', teinte: 'budget' },
    { kind: 'ticket', label: texteDuSite('libelle.programme.creer.ticket'), icon: 'echeance', key: 'T', teinte: 'cycles' },
    { kind: 'kb', label: texteDuSite('libelle.programme.creer.kb'), icon: 'historique', key: 'K', teinte: 'cycles' },
    { kind: 'mco', label: texteDuSite('libelle.programme.creer.mco'), icon: 'cycle', key: 'M', teinte: 'patrimoine' },
  ]);

  protected readonly closingBanner = computed<SuiteBannerAlert | null>(() => {
    const c = this.store.cockpit();
    if (!c?.initialise) return null;
    if (c.statsExploitation.ticketsP1Ouverts > 0) {
      return {
        title: texteDuSite('libelle.programme.alerte.p1-titre'),
        text: texteDuSite('libelle.programme.alerte.p1-texte', { p1: c.statsExploitation.ticketsP1Ouverts }),
        link: '/programme/tickets',
        linkLabel: texteDuSite('libelle.programme.alerte.voir'),
        icon: 'meteo',
      };
    }
    const critiques = c.risquesMatrice?.risquesCritiques ?? 0;
    if (critiques > 0) {
      return {
        title: texteDuSite('libelle.programme.alerte.risque-titre'),
        text: texteDuSite('libelle.programme.alerte.risque-texte', { critiques }),
        link: '/programme/gouvernance',
        linkLabel: texteDuSite('libelle.programme.alerte.voir'),
        icon: 'listes',
      };
    }
    return null;
  });

  protected readonly priorityFocus = computed<SuiteRailFocus | null>(() => {
    const c = this.store.cockpit();
    if (!c) return null;
    if (!c.initialise) {
      return {
        title: texteDuSite('libelle.programme.focus.init'),
        detail: texteDuSite('libelle.programme.focus.init-detail'),
        tone: 'warning',
      };
    }
    if (c.statsExploitation.ticketsP1Ouverts > 0) {
      return {
        title: texteDuSite('libelle.programme.alerte.p1-titre'),
        detail: texteDuSite('libelle.programme.alerte.p1-texte', { p1: c.statsExploitation.ticketsP1Ouverts }),
        tone: 'danger',
      };
    }
    return {
      title: texteDuSite('libelle.programme.focus.nominal'),
      detail: texteDuSite('libelle.programme.focus.nominal-detail', {
        prets: c.syntheseProgramme?.livrablesPretsPromotion ?? 0,
        outils: `${c.statsExploitation.outilsOperationnels}/${c.statsExploitation.outilsTotal}`,
      }),
      tone: 'success',
    };
  });

  protected readonly bridges = computed<SuiteBridgeItem[]>(() => {
    const c = this.store.cockpit();
    if (!c) return [];
    const syn = c.syntheseProgramme;
    const exp = c.statsExploitation;
    const rsk = c.risquesMatrice;
    return [
      {
        id: 'br-projets',
        partLabel: texteDuSite('libelle.programme.etape.projets'),
        label: texteDuSite('libelle.programme.pont.projets'),
        value: `${syn?.avancementProgrammePct ?? 0} %`,
        hint: texteDuSite('libelle.programme.kpi.projets-hint', {
          termines: syn?.projetsTermines ?? 0,
          total: syn?.projetsTotal ?? 0,
        }),
        link: '/programme/projets',
        teinte: 'projets',
        icon: 'projets',
        state: 'ok',
      },
      {
        id: 'br-risques',
        partLabel: texteDuSite('libelle.programme.etape.gouvernance'),
        label: texteDuSite('libelle.programme.pont.risques'),
        value: rsk?.risquesCritiques ?? 0,
        hint: texteDuSite('libelle.programme.kpi.risques-hint', {
          ouverts: rsk?.risquesOuverts ?? 0,
          taux: rsk?.tauxMitigationPct ?? 100,
        }),
        link: '/programme/gouvernance',
        teinte: 'budget',
        icon: 'listes',
        state: (rsk?.risquesCritiques ?? 0) > 0 ? 'watch' : 'ok',
      },
      {
        id: 'br-portail',
        partLabel: texteDuSite('libelle.programme.etape.portail'),
        label: texteDuSite('libelle.programme.pont.portail'),
        value: `${exp.outilsOperationnels}/${exp.outilsTotal}`,
        hint: texteDuSite('libelle.programme.pont.exploitation-hint'),
        link: '/programme/portail',
        teinte: 'patrimoine',
        icon: 'patrimoine',
        state: 'ok',
      },
      {
        id: 'br-exp',
        partLabel: texteDuSite('libelle.programme.pont.exploitation'),
        label: texteDuSite('libelle.programme.pont.tickets'),
        value: exp.ticketsOuverts,
        hint: texteDuSite('libelle.programme.kpi.p1-hint', { p1: exp.ticketsP1Ouverts }),
        link: '/exploitation',
        teinte: 'cycles',
        icon: 'cycle',
        state: exp.ticketsP1Ouverts > 0 ? 'watch' : 'ok',
      },
    ];
  });

  protected readonly titreQuickCreate = computed(() => {
    const q = this.quickCreate();
    if (q === 'project') return texteDuSite('libelle.programme.gouv.creer-projet');
    if (q === 'task') return texteDuSite('libelle.programme.projets.tache-creer');
    if (q === 'risk') return texteDuSite('libelle.programme.risques.creer');
    if (q === 'ticket') return texteDuSite('libelle.programme.tickets.creer');
    if (q === 'kb') return texteDuSite('libelle.programme.kb.creer');
    if (q === 'mco') return texteDuSite('libelle.programme.exp.creer-mco');
    return '';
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

  protected async synchroniserTout(): Promise<void> {
    await Promise.all([
      this.store.synchroniserCorpus(),
      this.store.synchroniserManifesteOutils(),
    ]);
  }

  protected ouvrirCmdK(): void {
    this.store.rechercheGlobaleResultats.set([]);
    this.cmdKOpen.set(true);
  }

  protected naviguerDepuisCmdK(item: SuiteSearchResult): void {
    this.cmdKOpen.set(false);
    if (item.route) void this.router.navigateByUrl(item.route);
  }

  protected async soumettreEvenementOps(draft: SuiteOpsEventDraft, bouton?: SuiteOpsReportButtonComponent): Promise<void> {
    const res = await this.store.emettreEvenementOps({
      sourceOutil: 'pilotage-programme',
      famille: 'pilotage',
      categorie: draft.categorie,
      severite: draft.severite,
      titre: draft.titre,
      description: draft.description,
      composant: draft.composant,
      cleDeduplication: draft.cleDeduplication || undefined,
      programId: this.store.programId(),
      acteur: { type: 'humain' },
      contexte: { route: this.currentUrl() },
    });
    if (res) {
      bouton?.fermer();
      this.store.notifier({
        text: texteDuSite(res.deduplique ? 'libelle.programme.ops.emis-dedup' : 'libelle.programme.ops.emis-nouveau', { code: res.ticket.code }),
        link: '/programme/tickets',
        linkLabel: texteDuSite('libelle.programme.toast.ouvrir'),
      });
    }
  }

  protected ouvrirCreationRapide(kind: string): void {
    this.qcCode.set('');
    this.qcTitre.set('');
    this.qcDesc.set('');
    this.qcOwner.set('');
    this.qcDueDate.set('');
    this.qcMilestone.set(false);
    this.qcProb.set(3);
    this.qcImpact.set(3);
    this.qcStreamId.set(this.vagues()[0]?.id ?? '');
    this.qcProjectId.set(this.store.projets()[0]?.id ?? '');
    this.quickCreate.set(kind as QuickCreateKind);
  }

  protected async soumettreQuickCreate(): Promise<void> {
    const kind = this.quickCreate();
    const pid = this.store.programId();
    if (!kind) return;
    let ok = false;
    let link = '/programme';

    if (kind === 'project' && pid) {
      const streamId = this.qcStreamId() || this.vagues()[0]?.id;
      if (!streamId) return;
      const created = await this.store.creerProjet({
        programId: pid,
        streamId,
        code: this.qcCode().trim() || 'PRJ-NEW',
        title: this.qcTitre().trim(),
        priority: this.qcPrio() as ProjectRow['priority'],
      });
      ok = Boolean(created);
      if (created) link = `/programme/projets/${created.id}`;
    } else if (kind === 'task') {
      const projectId = this.qcProjectId() || this.store.projets()[0]?.id;
      if (!projectId) return;
      const created = await this.store.creerTacheProjet({
        projectId,
        title: this.qcTitre().trim(),
        owner: this.qcOwner().trim(),
        dueDate: this.qcDueDate() || null,
        isMilestone: this.qcMilestone(),
        priority: 'P1' as ProjectTaskRow['priority'],
      });
      ok = Boolean(created);
      link = `/programme/projets/${projectId}`;
    } else if (kind === 'risk' && pid) {
      const created = await this.store.creerRisque({
        programId: pid,
        projectId: this.qcProjectId() || null,
        title: this.qcTitre().trim(),
        category: 'technique' as RiskRow['category'],
        probability: this.qcProb(),
        impact: this.qcImpact(),
        mitigationPlan: this.qcDesc().trim(),
      });
      ok = Boolean(created);
      link = '/programme/gouvernance';
    } else if (kind === 'ticket') {
      const created = await this.store.creerTicket({
        programId: pid,
        ticketType: 'incident' as TicketRow['ticketType'],
        severity: 'P2' as TicketRow['severity'],
        component: this.qcCode().trim() || 'plateforme',
        title: this.qcTitre().trim(),
        description: this.qcDesc().trim(),
      });
      ok = Boolean(created);
      link = '/programme/tickets';
    } else if (kind === 'kb') {
      const created = await this.store.creerKb({
        programId: pid,
        title: this.qcTitre().trim(),
        category: 'procedure' as KbArticleRow['category'],
        summary: this.qcOwner().trim() || this.qcTitre().trim(),
        content: this.qcDesc().trim() || this.qcTitre().trim(),
      });
      ok = Boolean(created);
      link = '/programme/connaissance';
    } else if (kind === 'mco') {
      ok = await this.store.creerTacheMco({
        programId: pid,
        code: this.qcCode().trim() || 'MCO-NEW',
        title: this.qcTitre().trim(),
        category: 'integrite' as McoTaskRow['category'],
        cadence: 'hebdomadaire' as McoTaskRow['cadence'],
        commandHint: this.qcDesc().trim(),
        autoOpenTicketOnFail: true,
      });
      link = '/programme/exploitation';
    }

    if (ok) {
      const label = this.titreQuickCreate();
      this.quickCreate.set(null);
      this.store.notifier({
        text: texteDuSite('libelle.programme.toast.cree', { label }),
        link,
        linkLabel: texteDuSite('libelle.programme.toast.ouvrir'),
      });
    }
  }
}
