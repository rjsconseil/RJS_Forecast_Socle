import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteApplicationComponent,
  SuiteLinks,
  SuiteStateComponent,
  suiteState,
  type SuiteAlert,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteCreation,
  type SuiteEmptyState,
  type SuiteEngineStatus,
  type SuiteRailFocus,
  type SuiteText,
} from '../../suite-cadre';
import { EP_EXP_SUITE } from '../exp.application';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';

/**
 * Poupée 3 · Suite Exploitation : elle remplit le cadre commun avec les chiffres de l'instance choisie et lance les gestes
 * de « Nouveau ». Ses familles, ses outils et leurs adresses sont dans sa fiche (`exp.application.ts`).
 */
@Component({
  selector: 'exp-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExpStore],
  imports: [TextePipe, SuiteApplicationComponent, SuiteStateComponent],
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
      [reportContext]="contexteDuSignalement()"
      (reload)="store.chargerTout()"
      (initialize)="store.initialiserSuite()"
      (create)="lancer($event)"
      (toastDismiss)="store.effacerToast()"
    >
      @if (store.instances().length > 0) {
        <select
          suiteActions
          class="suite-input"
          [attr.aria-label]="'libelle.exp.selecteur-instance' | texte"
          (change)="store.selectionnerInstance(inputValue($event))"
        >
          @for (inst of store.instances(); track inst.id) {
            <option [value]="inst.id" [selected]="inst.id === store.instanceId()">{{ inst.code }}</option>
          }
        </select>
      }
      @if (store.syntheseCourante(); as synthese) {
        <rjs-suite-state suiteActions [of]="etats.sante" [value]="synthese.niveauSante" />
      }
    </rjs-suite-application>
  `,
})
export class ExpCadrePage implements OnInit {
  protected readonly store = inject(ExpStore);
  private readonly liens = inject(SuiteLinks);
  protected readonly inputValue = inputValue;
  protected readonly fiche = EP_EXP_SUITE;
  protected readonly etats = EXP_ETATS;

  protected readonly pastilles = computed((): SuiteBadges<typeof EP_EXP_SUITE> => {
    const synthese = this.store.syntheseCourante();
    const disponibilite = this.store.sloCourant();
    const incidents = synthese?.incidentsOuverts ?? 0;
    const alertes = this.store.alertesOuvertes().length;
    return {
      'exp-inventaire': { value: this.store.instances().length || null, tone: 'info' },
      'exp-installation': { value: this.store.manifestes().length || null, tone: 'neutral' },
      'exp-catalogue-n3': { value: this.store.matriceFlotte().filter((m) => m.aMettreAJour).length || null, tone: 'warn' },
      'exp-mco': { value: synthese?.rituelsEnRetard || null, tone: 'warn' },
      'exp-incidents': { value: incidents || null, tone: (synthese?.incidentsP1P2Ouverts ?? 0) > 0 ? 'danger' : 'warn' },
      'exp-supervision': { value: alertes || null, tone: this.store.alertesCritiques().length > 0 ? 'danger' : 'warn' },
      'exp-disponibilite': disponibilite && disponibilite.sondes30jTotal > 0
        ? { value: percentText(disponibilite.disponibilite30jPct), tone: suiteState(EXP_ETATS.mesure, disponibilite.etatSlo).tone }
        : undefined,
      'exp-performances': { value: this.store.regressionsCount() || null, tone: 'danger' },
    };
  });

  protected readonly note = computed(() => {
    const synthese = this.store.syntheseCourante();
    return synthese ? texteDuSite('libelle.exp.v2.cadre.note-instance', { code: synthese.code, score: synthese.scoreSante }) : '';
  });

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'capture', key: 'C', tool: 'exp-supervision', label: texteDuSite('libelle.exp.v2.cadre.action-capturer') },
    { kind: 'probes', key: 'S', tool: 'exp-disponibilite', label: texteDuSite('libelle.exp.v2.cadre.action-sondes') },
    { kind: 'sync-night', key: 'N', tool: 'exp-mco', label: texteDuSite('libelle.exp.v2.cadre.action-nuits') },
    { kind: 'incident', key: 'I', tool: 'exp-incidents', label: texteDuSite('libelle.exp.v2.cadre.action-incident') },
    { kind: 'install', key: 'Y', tool: 'exp-installation', label: texteDuSite('libelle.exp.v2.cadre.action-yaml') },
  ]);

  protected readonly aInitialiser = computed((): SuiteEmptyState | null => {
    const data = this.store.syntheseData();
    if (!data || data.initialise) return null;
    return { title: texteDuSite('libelle.exp.titre-court'), text: texteDuSite('libelle.exp.initialiser-intro'), action: texteDuSite('libelle.exp.initialiser') };
  });

  /** L'alerte du moment, de la plus pressante à la moins pressante : supervision, sauvegardes, disponibilité, performances. */
  protected readonly alerte = computed((): SuiteAlert | null => {
    const action = texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir');
    const critiques = this.store.alertesCritiques().length;
    if (critiques > 0) {
      return {
        tool: 'exp-supervision', action, title: texteDuSite('libelle.exp.v2.cadre.alerte-crit-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-crit-texte', { nb: critiques }),
      };
    }
    const synthese = this.store.syntheseCourante();
    if (synthese && (synthese.dernierEtatNuit === 'echec' || !synthese.regle321Conforme)) {
      return {
        tool: 'exp-mco', action, title: texteDuSite('libelle.exp.v2.cadre.alerte-mco-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-mco-texte', { code: synthese.code }),
      };
    }
    const disponibilite = this.store.sloCourant();
    if (disponibilite && (disponibilite.etatSlo === 'critical' || disponibilite.budgetConsommePct >= 75)) {
      return {
        tool: 'exp-disponibilite', action, title: texteDuSite('libelle.exp.v2.cadre.alerte-slo-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-slo-texte', { pct: percentText(disponibilite.budgetConsommePct) }),
      };
    }
    const regressions = this.store.regressionsCount();
    if (regressions > 0) {
      return {
        tool: 'exp-performances', action, title: texteDuSite('libelle.exp.v2.cadre.alerte-perf-titre'),
        text: texteDuSite('libelle.exp.v2.cadre.alerte-perf-texte', { nb: regressions }),
      };
    }
    return null;
  });

  protected readonly priorite = computed((): SuiteRailFocus | null => {
    const synthese = this.store.syntheseCourante();
    if (!synthese) return null;
    const { label, tone } = suiteState(EXP_ETATS.sante, synthese.niveauSante);
    return {
      title: label,
      detail: texteDuSite('libelle.exp.v2.cadre.focus-detail', { code: synthese.code, score: synthese.scoreSante, urgents: synthese.incidentsP1P2Ouverts }),
      tone,
    };
  });

  protected readonly ponts = computed((): SuiteBridge[] => {
    const synthese = this.store.syntheseCourante();
    const disponibilite = this.store.sloCourant();
    return [
      {
        tool: 'exp-incidents', label: texteDuSite('libelle.exp.v2.cadre.pont-incidents'), value: synthese?.incidentsOuverts ?? '—',
        state: (synthese?.incidentsP1P2Ouverts ?? 0) > 0 ? 'watch' : 'ok',
      },
      {
        tool: 'exp-disponibilite', label: texteDuSite('libelle.exp.v2.cadre.pont-slo'), value: disponibilite && disponibilite.sondes30jTotal > 0 ? percentText(disponibilite.disponibilite30jPct) : '—',
        hint: texteDuSite('libelle.exp.v2.cadre.pont-slo-hint'), state: !disponibilite || disponibilite.etatSlo === 'ok' ? 'ok' : 'watch',
      },
      { tool: 'programme-tickets', label: texteDuSite('libelle.exp.v2.cadre.pont-tickets'), hint: texteDuSite('libelle.exp.v2.cadre.pont-tickets-hint') },
      { tool: 'programme-portail', label: texteDuSite('libelle.exp.v2.cadre.pont-portail-outils'), hint: texteDuSite('libelle.exp.v2.cadre.pont-portail-hint') },
    ];
  });

  /** Le moteur 2 répond quand la synthèse est lue ; rien n'est dit de ce que cet écran ne mesure pas. */
  protected readonly moteurs = computed((): SuiteEngineStatus[] => [
    { id: 'moteur-2', label: texteDuSite('libelle.exp.moteur2-court'), ok: this.store.syntheseData() ? true : this.store.erreur() ? false : null },
  ]);

  /** Un signalement fait depuis Exploitation dit de quelle instance il parle. */
  protected readonly contexteDuSignalement = computed(() => {
    const instance = this.store.instanceCourante();
    return instance ? { contexte: { instance: instance.code } } : {};
  });

  ngOnInit(): void {
    void this.store.chargerTout();
  }

  /** Les gestes de « Nouveau » : une mesure se lance d'ici, une saisie s'ouvre dans son outil. */
  protected async lancer(geste: string): Promise<void> {
    switch (geste) {
      case 'capture':
        if (await this.store.capturerMetriques()) this.confirmer('exp-supervision', 'libelle.exp.v2.cadre.toast-capture');
        return;
      case 'probes':
        if (await this.store.executerSondes()) this.confirmer('exp-disponibilite', 'libelle.exp.v2.cadre.toast-sondes');
        return;
      case 'sync-night':
        await this.store.synchroniserNuits();
        void this.liens.open('exp-mco');
        return;
      case 'incident':
        void this.liens.open('exp-incidents');
        return;
      case 'install':
        void this.liens.open('exp-installation');
    }
  }

  private confirmer(outil: string, texte: SuiteText): void {
    this.store.notifier({ text: texteDuSite(texte), link: this.liens.link(outil), linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir') });
  }
}
