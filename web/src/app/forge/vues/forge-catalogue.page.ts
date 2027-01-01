import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  type SuiteKpi,
} from '../../suite-cadre';
import { FORGE_ETATS } from '../forge.etats';
import { ForgeStore } from '../tampon/forge.store';

/**
 * Outil « Applications N3 & Lignes N2 » : les applications de la plateforme, leurs lignes de service, ce que coûtent les
 * services communs qu'elles emploient, et l'audit de conformité. Chaque geste porte son numéro 2IAM.
 */
@Component({
  selector: 'forge-catalogue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, Rjs2iamDirective, Rjs2iamStatusForDirective, SuiteKpiStripComponent, SuitePanelComponent, SuitePhaseComponent, SuiteStateComponent],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />

        @if (store.conformite(); as conf) {
          <div class="suite-stack" attribut="ZONE_STATUT_CONF" rjs2iam="23" rjs2iamStatusFor="8" [rjs2iamResult]="store.statutDe('8')">
            <div class="suite-chips">
              <rjs-suite-state [of]="etats.conformite" [value]="conf.conformeGlobal ? 'conforme' : 'ecarts'" />
              <span class="suite-muted">{{ 'libelle.forge.cat.audit' | texte: { applications: conf.applicationsAuditees, ecarts: conf.totalViolations, avertissements: conf.totalAvertissements } }}</span>
            </div>
            @for (rapport of ecarts(); track rapport.code) {
              <div class="suite-alert suite-alert-error">
                <strong>{{ rapport.nom }}</strong>
                <ul class="suite-issues">
                  @for (ecart of rapport.violations; track ecart) {
                    <li>{{ ecart }}</li>
                  }
                </ul>
              </div>
            }
          </div>
        }
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button
          phaseActions
          type="button"
          class="suite-btn suite-btn-primary"
          attribut="NAV_NOUVELLE_APP"
          rjs2iam="5"
          rjs2iamKind="ui_navigation"
          rjs2iamTarget="2"
          (click)="store.naviguer2iam('5', '2', 'forge-creer')"
        >
          {{ 'libelle.forge.btn.nouvelle' | texte }}
        </button>
        <button
          phaseActions
          type="button"
          class="suite-btn"
          attribut="ACT_VERIFIER_CONFORMITE"
          rjs2iam="8"
          rjs2iamKind="back_action"
          rjs2iamTarget="1"
          rjs2iamBackend="70"
          [rjs2iamResult]="store.statutDe('8')"
          (click)="store.verifierConformite()"
        >
          {{ 'libelle.forge.btn.conformite' | texte }}
        </button>
        <button
          phaseActions
          type="button"
          class="suite-btn suite-btn-ghost"
          attribut="ACT_RAFRAICHIR"
          rjs2iam="7"
          rjs2iamKind="back_action"
          rjs2iamTarget="1"
          rjs2iamBackend="53"
          [rjs2iamResult]="store.statutDe('7')"
          (click)="store.chargerVue({ forcer: true, triggerUiId: '7' })"
        >
          {{ 'libelle.forge.btn.rafraichir' | texte }}
        </button>

        <rjs-suite-panel [title]="'libelle.forge.kpi.apps' | texte" accent>
          @if (store.applications().length === 0) {
            <p class="suite-muted">{{ 'libelle.forge.cat.vide' | texte }}</p>
          } @else {
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.forge.cat.col.app' | texte }}</th>
                    <th>{{ 'libelle.forge.cat.col.jambe' | texte }}</th>
                    <th>{{ 'libelle.forge.cat.col.lignes' | texte }}</th>
                    <th>{{ 'libelle.astra.droits.actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (app of store.applications(); track app.code) {
                    <tr>
                      <td>
                        <strong>{{ app.nom }}</strong>
                        <div><code class="suite-code">{{ app.code }}</code></div>
                        <div class="suite-muted">{{ app.description }}</div>
                      </td>
                      <td><rjs-suite-state [of]="etats.jambe" [value]="app.jambe" /></td>
                      <td>
                        @for (ligne of app.lignesService; track ligne.code) {
                          <div class="suite-chips">
                            <code class="suite-code">{{ ligne.code }} → {{ ligne.moduleN2 }}</code>
                            @if (ligne.impactPerf; as impact) {
                              <rjs-suite-state [of]="etats.perf" [value]="impact.niveauGlobal" />
                            }
                          </div>
                          <div class="suite-muted">{{ ligne.transverses.join(', ') }}</div>
                        } @empty {
                          <span class="suite-muted">—</span>
                        }
                      </td>
                      <td>
                        @if (app.gelee) {
                          <span class="suite-muted">{{ 'libelle.forge.cat.gelee' | texte }}</span>
                        } @else {
                          <button
                            type="button"
                            class="suite-btn"
                            attribut="NAV_MODIFIER_APP"
                            rjs2iam="6"
                            rjs2iamKind="ui_navigation"
                            rjs2iamTarget="2"
                            (click)="store.naviguer2iam('6', '2', 'forge-creer', app.code)"
                          >
                            {{ 'libelle.commun.modifier' | texte }}
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>
    </div>
  `,
})
export class ForgeCataloguePage {
  protected readonly store = inject(ForgeStore);
  protected readonly etats = FORGE_ETATS;

  /** Les applications que l'audit refuse, avec ce qu'il leur reproche. */
  protected readonly ecarts = computed(() => this.store.conformite()?.rapports.filter((rapport) => rapport.violations.length > 0) ?? []);

  protected readonly kpis = computed<readonly SuiteKpi[]>(() => {
    const vue = this.store.vue();
    const conf = this.store.conformite();
    return [
      { id: 'apps', label: texteDuSite('libelle.forge.kpi.apps'), value: vue?.applications.length ?? '—', tone: 'info' },
      { id: 'transverses', label: texteDuSite('libelle.forge.kpi.transverses'), value: vue?.transverses.length ?? '—', tone: 'neutral' },
      {
        id: 'conformite',
        label: texteDuSite('libelle.forge.kpi.conformite'),
        value: conf ? (conf.conformeGlobal ? percentText(100) : conf.totalViolations) : '—',
        tone: conf ? (conf.conformeGlobal ? 'ok' : 'danger') : 'neutral',
      },
      {
        id: 'ids2iam',
        label: texteDuSite('libelle.forge.2iam.kpi.elements'),
        value: vue?.manuel2iam.validation.totalElements ?? '—',
        tone: 'ok',
        tool: 'forge-manuel',
      },
    ];
  });
}
