import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteFamilleComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  suiteRate,
  type SuiteEnfantEtat,
  type SuiteKpi,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';

/** Outil d'accueil de MCO : ce que ses enfants ont à dire, puis ce qui attend quelqu'un, l'échéance et l'incident d'abord. */
@Component({
  selector: 'mco-accueil-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, TextePipe, SuiteFamilleComponent, SuiteKpiStripComponent, SuiteLinkPipe, SuiteMomentPipe, SuitePanelComponent,
    SuitePhaseComponent, SuiteStateComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
        <rjs-suite-famille membre="mco" [etats]="enfants()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button phaseActions type="button" class="suite-btn suite-btn-primary" [disabled]="store.actionEnCours() || !store.instanceId()" (click)="store.synchroniserNuits()">
          {{ 'libelle.exp.v2.cadre.action-nuits' | texte }}
        </button>

        <div class="suite-grid-2">
          <rjs-suite-panel [title]="'libelle.exp.union.incidents-titre' | texte">
            <a panelActions class="suite-btn" [routerLink]="'exp-incidents' | suiteLink">{{ 'libelle.site.calendar.ouvrir' | texte }}</a>
            @for (incident of incidentsOuverts(); track incident.id) {
              <div class="suite-row">
                <div>
                  <span class="suite-code">{{ incident.code }}</span>
                  <strong>{{ incident.title }}</strong>
                  <div class="suite-muted">{{ incident.openedAt | suiteMoment }}</div>
                </div>
                <div class="suite-actions">
                  <rjs-suite-state [of]="etats.gravite" [value]="incident.severity" />
                  <rjs-suite-state [of]="etats.incident" [value]="incident.status" />
                </div>
              </div>
            } @empty {
              <p class="suite-muted">{{ 'libelle.exp.union.incidents-vide' | texte }}</p>
            }
          </rjs-suite-panel>

          <rjs-suite-panel [title]="'libelle.exp.union.echeances-titre' | texte">
            <a panelActions class="suite-btn" [routerLink]="'exp-mco' | suiteLink">{{ 'libelle.site.calendar.ouvrir' | texte }}</a>
            @for (point of echeances(); track point) {
              <div class="suite-row"><strong>{{ point }}</strong></div>
            } @empty {
              <p class="suite-muted">{{ 'libelle.exp.union.echeances-vide' | texte }}</p>
            }
          </rjs-suite-panel>
        </div>
      </rjs-suite-phase>
    </div>
  `,
})
export class McoAccueilPage {
  protected readonly store = inject(ExpStore);
  protected readonly etats = EXP_ETATS;

  protected readonly incidentsOuverts = computed(() => this.store.incidents().filter((i) => i.status !== 'resolu' && i.status !== 'clos'));

  protected readonly enfants = computed((): Record<string, SuiteEnfantEtat | undefined> => {
    const synthese = this.store.syntheseCourante();
    if (!synthese) return {};
    return {
      sauvegarde: {
        value: synthese.ageDerniereNuitHeures === null ? '—' : texteDuSite('libelle.exp.kpi.nuit-heures', { heures: synthese.ageDerniereNuitHeures }),
        label: texteDuSite('libelle.exp.union.etat-sauvegarde'),
        tone: synthese.dernierEtatNuit === 'ok' ? 'ok' : synthese.dernierEtatNuit === 'echec' ? 'danger' : 'warn',
      },
      incidents: {
        value: synthese.incidentsOuverts,
        label: texteDuSite('libelle.exp.union.etat-incidents'),
        tone: synthese.incidentsP1P2Ouverts > 0 ? 'danger' : synthese.incidentsOuverts > 0 ? 'warn' : 'ok',
      },
    };
  });

  /** Ce que le serveur compte comme dû : rien n'est calculé ici. */
  protected readonly echeances = computed((): string[] => {
    const etat = this.store.etatMco()?.etat;
    if (!etat) return [];
    return [
      etat.regle321Conforme ? '' : texteDuSite('libelle.exp.union.echeance-copies'),
      etat.rituelsEnRetard > 0 ? texteDuSite('libelle.exp.union.echeance-rituels', { nb: etat.rituelsEnRetard }) : '',
      etat.rotationsDues > 0 ? texteDuSite('libelle.exp.union.echeance-secrets', { nb: etat.rotationsDues }) : '',
      etat.secretsEnAttenteRetrait > 0 ? texteDuSite('libelle.exp.union.echeance-anciens-secrets', { nb: etat.secretsEnAttenteRetrait }) : '',
    ].filter(Boolean);
  });

  protected readonly kpis = computed((): SuiteKpi[] => {
    const synthese = this.store.syntheseCourante();
    const etat = this.store.etatMco()?.etat;
    if (!synthese || !etat) return [];
    return [
      {
        id: 'nuits', tool: 'exp-mco', label: texteDuSite('libelle.exp.mco.kpi-nuits'), ...suiteRate(etat.tauxReussiteNuits30jPct, etat.nuitsTotal30j, 90),
        hint: texteDuSite('libelle.exp.mco.kpi-nuits-hint', { ok: etat.nuitsOk30j, total: etat.nuitsTotal30j }),
      },
      {
        id: 'regle321', tool: 'exp-mco', label: texteDuSite('libelle.exp.kpi.regle-321'),
        value: texteDuSite(etat.regle321Conforme ? 'libelle.exp.kpi.conforme' : 'libelle.exp.kpi.incomplete'), tone: etat.regle321Conforme ? 'ok' : 'warn',
        hint: texteDuSite('libelle.exp.kpi.regle-321-hint', { locales: synthese.sauvegardesLocales, externes: synthese.sauvegardesExternesChiffrees }),
      },
      {
        id: 'rituels', tool: 'exp-mco', label: texteDuSite('libelle.exp.kpi.rituels-retard'), value: etat.rituelsEnRetard, tone: etat.rituelsEnRetard > 0 ? 'warn' : 'ok',
        hint: texteDuSite('libelle.exp.kpi.rituels-hint', { actifs: synthese.rituelsActifs }),
      },
      {
        id: 'incidents', tool: 'exp-incidents', label: texteDuSite('libelle.exp.kpi.incidents-critiques'), value: synthese.incidentsP1P2Ouverts,
        tone: synthese.incidentsP1P2Ouverts > 0 ? 'danger' : 'ok', hint: texteDuSite('libelle.exp.kpi.incidents-hint', { ouverts: synthese.incidentsOuverts }),
      },
    ];
  });
}
