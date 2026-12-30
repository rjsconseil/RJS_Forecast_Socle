import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteBadgeComponent,
  SuiteKpiStripComponent,
  type SuiteKpi,
} from '../../suite-cadre';
import { ForgeStore } from '../tampon/forge.store';

@Component({
  selector: 'forge-catalogue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, SuiteKpiStripComponent, Rjs2iamDirective, Rjs2iamStatusForDirective],
  styleUrls: ['../forge-ui.scss'],
  template: `
    <rjs-suite-kpi-strip [items]="kpis()" />

    <section class="forge-card">
      <div class="forge-head-row">
        <div class="forge-actions">
          <button
            type="button"
            class="forge-btn forge-btn--primary"
            attribut="NAV_NOUVELLE_APP"
            rjs2iam="5"
            rjs2iamKind="ui_navigation"
            rjs2iamTarget="2"
            (click)="store.naviguer2iam('5', '2', '/forge/creer')"
          >
            {{ 'libelle.forge.btn.nouvelle' | texte }}
          </button>

          <button
            type="button"
            class="forge-btn"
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
            type="button"
            class="forge-btn forge-btn--ghost"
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
        </div>

        @if (store.conformite(); as conf) {
          <div
            attribut="ZONE_STATUT_CONF"
            rjs2iam="23"
            rjs2iamStatusFor="8"
            [rjs2iamResult]="store.statutDe('8')"
          >
            <rjs-suite-badge
              [tone]="conf.conformeGlobal ? 'ok' : 'danger'"
              [label]="conf.conformeGlobal ? ('libelle.forge.cat.conforme' | texte) : ('libelle.astra.etat-du-site.anomalies' | texte)"
            />
          </div>
        }
      </div>

      @if (store.applications().length === 0) {
        <p class="forge-muted">{{ 'libelle.forge.cat.vide' | texte }}</p>
      } @else {
        <table class="forge-table">
          <thead>
            <tr>
              <th>{{ 'libelle.forge.cat.col.app' | texte }}</th>
              <th>{{ 'libelle.forge.cat.col.jambe' | texte }}</th>
              <th>{{ 'libelle.forge.cat.col.lignes' | texte }}</th>
              <th>{{ 'libelle.forge.cat.col.transverses' | texte }}</th>
              <th>{{ 'libelle.astra.droits.actions' | texte }}</th>
            </tr>
          </thead>
          <tbody>
            @for (app of store.applications(); track app.code) {
              <tr>
                <td>
                  <strong>{{ app.nom }}</strong>
                  <div><code class="forge-mono">{{ app.code }}</code></div>
                  <div class="forge-muted">{{ app.description }}</div>
                </td>
                <td>
                  <rjs-suite-badge [tone]="app.gelee ? 'info' : 'ok'" [label]="app.jambe" />
                </td>
                <td>
                  @if (app.lignesService.length === 0) {
                    <span class="forge-muted">—</span>
                  } @else {
                    <div class="forge-chips">
                      @for (l of app.lignesService; track l.code) {
                        <code class="forge-mono">{{ l.code }} → {{ l.moduleN2 }}</code>
                      }
                    </div>
                  }
                </td>
                <td>
                  <div class="forge-chips">
                    @for (l of app.lignesService; track l.code) {
                      @for (tr of l.transverses; track tr) {
                        <rjs-suite-badge [tone]="l.impactPerf?.niveauGlobal === 'lourd' ? 'warn' : 'neutral'" [label]="tr" />
                      }
                    }
                  </div>
                </td>
                <td>
                  @if (app.gelee) {
                    <span class="forge-muted">{{ 'libelle.forge.cat.gelee' | texte }}</span>
                  } @else {
                    <button
                      type="button"
                      class="forge-btn"
                      attribut="NAV_MODIFIER_APP"
                      rjs2iam="6"
                      rjs2iamKind="ui_navigation"
                      rjs2iamTarget="2"
                      (click)="store.naviguer2iam('6', '2', '/forge/modifier/' + app.code)"
                    >
                      {{ 'libelle.commun.modifier' | texte }}
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
})
export class ForgeCataloguePage {
  protected readonly store = inject(ForgeStore);

  protected readonly kpis = computed<readonly SuiteKpi[]>(() => {
    const v = this.store.vue();
    const conf = this.store.conformite();
    return [
      { id: 'apps', label: texteDuSite('libelle.forge.kpi.apps'), value: v ? String(v.applications.length) : '—', tone: 'info' },
      { id: 'transverses', label: texteDuSite('libelle.forge.kpi.transverses'), value: v ? String(v.transverses.length) : '—', tone: 'neutral' },
      {
        id: 'conformite',
        label: texteDuSite('libelle.forge.kpi.conformite'),
        value: conf ? (conf.conformeGlobal ? '100 %' : String(conf.totalViolations)) : '—',
        tone: conf?.conformeGlobal ? 'ok' : 'danger',
      },
      {
        id: 'ids2iam',
        label: texteDuSite('libelle.forge.kpi.ids2iam'),
        value: v ? String(v.manuel2iam.validation.totalElements) : '—',
        tone: 'ok',
      },
    ];
  });
}
