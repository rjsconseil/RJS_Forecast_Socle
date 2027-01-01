import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteApplicationComponent,
  type SuiteAlert,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteEmptyState,
  type SuiteEngineStatus,
  type SuiteRailFocus,
} from '../../suite-cadre';
import { PROGRAMME_SUITE } from '../programme.application';
import { ProgrammeStore } from '../tampon/programme.store';
import { ProgrammeCreationComponent, programmeCreations } from './programme-creation.component';

/**
 * Poupée 3 · Pilotage Programme : il remplit le cadre commun avec ses chiffres du moment, choisit le programme ouvert et
 * apporte son tiroir de création. Ses familles, ses outils et leurs adresses sont dans sa fiche (`programme.application.ts`).
 */
@Component({
  selector: 'programme-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProgrammeStore],
  imports: [TextePipe, SuiteApplicationComponent, ProgrammeCreationComponent],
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
      [busy]="store.chargement() || store.actionEnCours()"
      [error]="store.erreur()"
      [emptyState]="aInitialiser()"
      [reportContext]="{ programId: store.programId() }"
      (reload)="store.chargerTout()"
      (initialize)="store.initialiserProgramme()"
      (create)="creation.ouvrir($event)"
      (toastDismiss)="store.effacerToast()"
      (reported)="store.relireApresSignalement()"
    >
      @if (programmes().length > 1) {
        <select
          suiteActions
          class="suite-input"
          [attr.aria-label]="'libelle.programme.cockpit.programme-actif' | texte"
          (change)="store.selectionnerProgramme(inputValue($event))"
        >
          @for (p of programmes(); track p.id) {
            <option [value]="p.id" [selected]="p.id === store.programId()">{{ p.code }}</option>
          }
        </select>
      }
      <button suiteActions type="button" class="suite-btn programme-synchroniser" [disabled]="store.actionEnCours()" (click)="synchroniser()">
        {{ 'libelle.programme.synchroniser-corpus' | texte }}
      </button>

      <programme-creation #creation suiteOverlay />
    </rjs-suite-application>
  `,
})
export class ProgrammeCadrePage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly fiche = PROGRAMME_SUITE;
  protected readonly creations = computed(programmeCreations);

  protected readonly programmes = computed(() => this.store.cockpit()?.programmes ?? []);

  protected readonly pastilles = computed((): SuiteBadges<typeof PROGRAMME_SUITE> => {
    const cockpit = this.store.cockpit();
    if (!cockpit) return {};
    const { syntheseProgramme: programme, statsExploitation: exploitation } = cockpit;
    return {
      'programme-projets': { value: programme && `${programme.projetsTermines}/${programme.projetsTotal}`, tone: 'info' },
      'programme-gouvernance': { value: cockpit.risquesMatrice?.risquesCritiques || null, tone: 'danger' },
      'programme-portail': { value: exploitation.outilsTotal || null, tone: 'accent' },
      'programme-exploitation': { value: exploitation.mcoTachesActives || null, tone: exploitation.mcoTachesEnRetard > 0 ? 'warn' : 'neutral' },
      'programme-tickets': { value: exploitation.ticketsOuverts || null, tone: exploitation.ticketsP1Ouverts > 0 ? 'danger' : 'warn' },
      'programme-kb': { value: exploitation.kbPublies || null, tone: 'ok' },
    };
  });

  protected readonly note = computed(() => {
    const cockpit = this.store.cockpit();
    if (!cockpit?.syntheseProgramme) return '';
    return texteDuSite('libelle.programme.note.avancement', { pct: percentText(cockpit.syntheseProgramme.avancementProgrammePct), outils: this.outils() });
  });
  private readonly outils = computed(() => {
    const exploitation = this.store.cockpit()?.statsExploitation;
    return exploitation ? `${exploitation.outilsOperationnels}/${exploitation.outilsTotal}` : '';
  });

  protected readonly aInitialiser = computed((): SuiteEmptyState | null => {
    const cockpit = this.store.cockpit();
    if (!cockpit || cockpit.initialise) return null;
    return {
      title: texteDuSite('libelle.programme.focus.init'),
      text: texteDuSite('libelle.programme.initialiser-intro'),
      action: texteDuSite('libelle.programme.initialiser'),
    };
  });

  /** L'alerte du moment : d'abord les tickets critiques, puis les risques critiques. */
  protected readonly alerte = computed((): SuiteAlert | null => {
    const cockpit = this.store.cockpit();
    if (!cockpit?.initialise) return null;
    const action = texteDuSite('libelle.programme.alerte.voir');
    const tickets = cockpit.statsExploitation.ticketsP1Ouverts;
    if (tickets > 0) {
      return {
        tool: 'programme-tickets', action, title: texteDuSite('libelle.programme.alerte.p1-titre'),
        text: texteDuSite('libelle.programme.alerte.p1-texte', { nombre: tickets }),
      };
    }
    const critiques = cockpit.risquesMatrice?.risquesCritiques ?? 0;
    if (critiques > 0) {
      return {
        tool: 'programme-gouvernance', action, title: texteDuSite('libelle.programme.alerte.risque-titre'),
        text: texteDuSite('libelle.programme.alerte.risque-texte', { critiques }),
      };
    }
    return null;
  });

  protected readonly priorite = computed((): SuiteRailFocus | null => {
    const cockpit = this.store.cockpit();
    if (!cockpit) return null;
    if (!cockpit.initialise) {
      return { title: texteDuSite('libelle.programme.focus.init'), detail: texteDuSite('libelle.programme.focus.init-detail'), tone: 'warn' };
    }
    const tickets = cockpit.statsExploitation.ticketsP1Ouverts;
    if (tickets > 0) {
      return {
        title: texteDuSite('libelle.programme.alerte.p1-titre'),
        detail: texteDuSite('libelle.programme.alerte.p1-texte', { nombre: tickets }),
        tone: 'danger',
      };
    }
    return {
      title: texteDuSite('libelle.programme.focus.nominal'),
      detail: texteDuSite('libelle.programme.focus.nominal-detail', {
        prets: cockpit.syntheseProgramme?.livrablesPretsPromotion ?? 0, outils: this.outils(),
      }),
      tone: 'ok',
    };
  });

  protected readonly ponts = computed((): SuiteBridge[] => {
    const cockpit = this.store.cockpit();
    if (!cockpit) return [];
    const { syntheseProgramme: programme, statsExploitation: exploitation, risquesMatrice: risques } = cockpit;
    return [
      {
        tool: 'programme-projets', label: texteDuSite('libelle.programme.pont.projets'), value: percentText(programme?.avancementProgrammePct ?? 0),
        hint: texteDuSite('libelle.programme.kpi.projets-hint', { termines: programme?.projetsTermines ?? 0, total: programme?.projetsTotal ?? 0 }),
      },
      {
        tool: 'programme-gouvernance', label: texteDuSite('libelle.programme.pont.risques'), value: risques?.risquesCritiques ?? 0,
        hint: texteDuSite('libelle.programme.kpi.risques-hint', { ouverts: risques?.risquesOuverts ?? 0, taux: percentText(risques?.tauxMitigationPct ?? 100) }),
        state: (risques?.risquesCritiques ?? 0) > 0 ? 'watch' : 'ok',
      },
      {
        tool: 'programme-tickets', label: texteDuSite('libelle.programme.pont.tickets'), value: exploitation.ticketsOuverts,
        hint: texteDuSite('libelle.programme.kpi.p1-hint', { nombre: exploitation.ticketsP1Ouverts }),
        state: exploitation.ticketsP1Ouverts > 0 ? 'watch' : 'ok',
      },
      {
        tool: 'programme-portail', label: texteDuSite('libelle.programme.pont.portail'), value: this.outils(),
        hint: texteDuSite('libelle.programme.pont.exploitation-hint'),
      },
    ];
  });

  /** Le moteur 2 répond quand le cockpit est lu ; rien n'est dit de ce que cet écran ne mesure pas. */
  protected readonly moteurs = computed((): SuiteEngineStatus[] => [
    { id: 'moteur-2', label: texteDuSite('libelle.programme.moteur2-court'), ok: this.store.cockpit() ? true : this.store.erreur() ? false : null },
  ]);

  ngOnInit(): void {
    void this.store.chargerTout();
  }

  /** Relit les manifestes des livrables et des outils. */
  protected async synchroniser(): Promise<void> {
    await Promise.all([this.store.synchroniserCorpus(), this.store.synchroniserManifesteOutils()]);
  }
}
