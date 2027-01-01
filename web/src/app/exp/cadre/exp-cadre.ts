import { Directive, computed, inject, type OnInit, type Signal } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteLinks,
  suiteState,
  type SuiteAlert,
  type SuiteApplication,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteCreation,
  type SuiteEmptyState,
  type SuiteEngineStatus,
  type SuiteRailFocus,
  type SuiteText,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore, type ExpLecture } from '../tampon/exp.store';

/**
 * Poupée 3 · ce que les trois unions de Programme ont en commun : l'instance choisie, sa santé, son moteur, le premier
 * démarrage. Chacune garde ses pastilles, ses gestes, ses alertes et ses liens (`maintenance-`, `mco-` et `supervision-cadre.page.ts`),
 * et ne lit que ce que ses enfants montrent. Le dessin commun est dans `exp-cadre.html`.
 */
@Directive()
export abstract class ExpCadre implements OnInit {
  protected readonly store = inject(ExpStore);
  protected readonly liens = inject(SuiteLinks);
  protected readonly inputValue = inputValue;
  protected readonly etats = EXP_ETATS;

  protected abstract readonly fiche: SuiteApplication;
  protected abstract readonly lectures: readonly ExpLecture[];
  protected abstract readonly pastilles: Signal<SuiteBadges>;
  protected abstract readonly creations: Signal<SuiteCreation[]>;
  /** La plus pressante des alertes de ses enfants. */
  protected abstract readonly alerte: Signal<SuiteAlert | null>;
  protected abstract readonly ponts: Signal<SuiteBridge[]>;
  /** Un geste de « Nouveau » : une mesure se lance d'ici, une saisie s'ouvre dans son outil. */
  protected abstract lancer(geste: string): Promise<void>;

  protected readonly note = computed(() => {
    const synthese = this.store.syntheseCourante();
    return synthese ? texteDuSite('libelle.exp.v2.cadre.note-instance', { code: synthese.code, score: synthese.scoreSante }) : '';
  });

  protected readonly aInitialiser = computed((): SuiteEmptyState | null => {
    const data = this.store.syntheseData();
    if (!data || data.initialise) return null;
    return { title: texteDuSite(this.fiche.texts.title), text: texteDuSite('libelle.exp.initialiser-intro'), action: texteDuSite('libelle.exp.initialiser') };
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

  /** Le moteur 2 répond quand la synthèse est lue ; rien n'est dit de ce que cet écran ne mesure pas. */
  protected readonly moteurs = computed((): SuiteEngineStatus[] => [
    { id: 'moteur-2', label: texteDuSite('libelle.exp.moteur2-court'), ok: this.store.syntheseData() ? true : this.store.erreur() ? false : null },
  ]);

  /** Un signalement dit de quelle instance il parle. */
  protected readonly contexteDuSignalement = computed(() => {
    const instance = this.store.instanceCourante();
    return instance ? { contexte: { instance: instance.code } } : {};
  });

  ngOnInit(): void {
    void this.store.ouvrir(this.lectures);
  }

  // ---------- « Aller vers » : les deux autres unions, puis la tante qui garde les tickets et le portail du père ----------
  protected versMaintenance(): SuiteBridge {
    const synthese = this.store.syntheseCourante();
    return {
      tool: 'exp-inventaire', label: texteDuSite('libelle.exp.kpi.score-sante'), value: synthese ? `${synthese.scoreSante}/100` : '—',
      state: !synthese || synthese.niveauSante === 'en_ordre' ? 'ok' : 'watch',
    };
  }

  protected versMco(): SuiteBridge {
    const synthese = this.store.syntheseCourante();
    return {
      tool: 'mco-accueil', label: texteDuSite('libelle.exp.v2.cadre.pont-incidents'), value: synthese?.incidentsOuverts ?? '—',
      state: (synthese?.incidentsP1P2Ouverts ?? 0) > 0 ? 'watch' : 'ok',
    };
  }

  protected versSupervision(): SuiteBridge {
    return { tool: 'supervision-accueil', label: texteDuSite('libelle.exp.union.pont-supervision'), hint: texteDuSite('libelle.exp.v2.cadre.pont-slo-hint') };
  }

  protected versLaFratrie(): SuiteBridge[] {
    return [
      { tool: 'ticketing-file', label: texteDuSite('libelle.exp.v2.cadre.pont-tickets'), hint: texteDuSite('libelle.exp.v2.cadre.pont-tickets-hint') },
      { tool: 'programme-portail', label: texteDuSite('libelle.exp.v2.cadre.pont-portail-outils'), hint: texteDuSite('libelle.exp.v2.cadre.pont-portail-hint') },
    ];
  }

  protected alerteVers(tool: string, title: SuiteText, text: string): SuiteAlert {
    return { tool, title: texteDuSite(title), text, action: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir') };
  }

  protected confirmer(outil: string, texte: SuiteText): void {
    this.store.notifier({ text: texteDuSite(texte), link: this.liens.link(outil), linkLabel: texteDuSite('libelle.exp.v2.cadre.alerte-ouvrir') });
  }
}
