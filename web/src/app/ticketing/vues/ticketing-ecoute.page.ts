import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  suiteStateOptions,
  type SuiteFact,
  type SuiteKpi,
} from '../../suite-cadre';
import { TICKETING_ETATS } from '../ticketing.etats';
import { TicketingStore } from '../tampon/ticketing.store';
import type { TicketingOpsActorType, TicketingOpsFamily, TicketingOpsNature, TicketingSeverity } from '../tampon/ticketing.types';

/**
 * Outil « Écoute OPS-EVENT » de Ticketing Forecast :
 * permet d'émettre une enveloppe `RJSF-OPS-EVENT v1.0`, de vérifier la déduplication,
 * les réactions N2 et les suggestions KB retournées immédiatement.
 */
@Component({
  selector: 'ticketing-ecoute-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <rjs-suite-panel [title]="'libelle.ticketing.ecoute.titre-formulaire' | texte" accent>
          <div class="suite-form">
            <div class="suite-grid-2">
              <rjs-suite-field name="ops-nature" [label]="'libelle.ticketing.ecoute.nature' | texte" [options]="natures" [(value)]="nature" />
              <rjs-suite-field name="ops-sev" [label]="'libelle.ticketing.col.severite' | texte" [options]="severites" [(value)]="severite" />
            </div>
            <div class="suite-grid-2">
              <rjs-suite-field name="ops-famille" [label]="'libelle.ticketing.ecoute.famille' | texte" [options]="familles" [(value)]="famille" />
              <rjs-suite-field name="ops-source" [label]="'libelle.ticketing.ecoute.source' | texte" [(value)]="sourceOutil" />
            </div>
            <div class="suite-grid-2">
              <rjs-suite-field name="ops-acteur" [label]="'libelle.ticketing.ecoute.acteur' | texte" [options]="acteurs" [(value)]="acteurType" />
              <rjs-suite-field name="ops-acteur-nom" [label]="'libelle.ticketing.ecoute.acteur-nom' | texte" [(value)]="acteurNom" />
            </div>
            <div class="suite-grid-2">
              <rjs-suite-field name="ops-comp" [label]="'libelle.ticketing.col.composant' | texte" [(value)]="composant" />
              <rjs-suite-field name="ops-dedup" [label]="'libelle.ticketing.ecoute.dedup' | texte" [(value)]="cleDeduplication" />
            </div>
            <rjs-suite-field name="ops-titre" [label]="'libelle.ticketing.champ.titre' | texte" [(value)]="titre" />
            <rjs-suite-field name="ops-desc" kind="longtext" [label]="'libelle.astra.calculs-saisis.description' | texte" [(value)]="description" />
            <div class="suite-actions">
              <button
                type="button"
                class="suite-btn suite-btn-primary"
                [disabled]="!titre().trim() || store.actionEnCours()"
                (click)="emettre()"
              >
                {{ 'libelle.ticketing.ecoute.envoyer' | texte }}
              </button>
            </div>
          </div>
        </rjs-suite-panel>

        @if (store.dernierRecuOps(); as recu) {
          <rjs-suite-panel [title]="'libelle.ticketing.ecoute.recu-titre' | texte">
            <div class="suite-actions">
              <rjs-suite-state [of]="etats.natureOps" [value]="recu.nature" />
              @if (recu.deduplique) {
                <rjs-suite-badge [label]="'libelle.ticketing.ecoute.deduplique' | texte" tone="warn" />
              } @else {
                <rjs-suite-badge [label]="'libelle.ticketing.ecoute.nouveau' | texte" tone="ok" />
              }
            </div>
            <rjs-suite-facts [items]="recuReperes()" />
            @if (recu.ticket) {
              <div class="suite-actions">
                <a class="suite-btn suite-btn-primary" [routerLink]="'ticketing-file' | suiteLink">
                  {{ 'libelle.ticketing.ecoute.voir-file' | texte }}
                </a>
              </div>
            }
            @if (recu.suggestionsKb.length) {
              <div class="suite-form">
                <span class="suite-field-label">{{ 'libelle.ticketing.champ.suggestions-kb' | texte }}</span>
                @for (sug of recu.suggestionsKb; track sug.id) {
                  <div class="suite-row">
                    <div>
                      <span class="suite-code">{{ sug.code }}</span>
                      <strong>{{ sug.title }}</strong>
                      <div class="suite-muted">{{ sug.summary }}</div>
                    </div>
                    <a class="suite-btn" [routerLink]="'connaissance-articles' | suiteLink" [queryParams]="{ article: sug.id }">
                      {{ 'libelle.ticketing.detail.ouvrir-article' | texte }}
                    </a>
                  </div>
                }
              </div>
            }
          </rjs-suite-panel>
        }
      </rjs-suite-phase>
    </div>
  `,
})
export class TicketingEcoutePage implements OnInit {
  protected readonly store = inject(TicketingStore);
  protected readonly etats = TICKETING_ETATS;
  protected readonly natures = suiteStateOptions(TICKETING_ETATS.natureOps);
  protected readonly severites = suiteStateOptions(TICKETING_ETATS.gravite);
  protected readonly familles = suiteStateOptions(TICKETING_ETATS.familleOps);
  protected readonly acteurs = suiteStateOptions(TICKETING_ETATS.acteurOps);

  protected readonly nature = signal<TicketingOpsNature>('bug');
  protected readonly severite = signal<TicketingSeverity>('P2');
  protected readonly famille = signal<TicketingOpsFamily>('pilotage');
  protected readonly sourceOutil = signal('ticketing-forecast');
  protected readonly acteurType = signal<TicketingOpsActorType>('humain');
  protected readonly acteurNom = signal('');
  protected readonly composant = signal('plateforme');
  protected readonly cleDeduplication = signal('');
  protected readonly titre = signal('');
  protected readonly description = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const sla = this.store.sla()?.global;
    if (!sla) return [];
    return [
      {
        id: 'total',
        label: texteDuSite('libelle.ticketing.kpi.ops'),
        value: sla.evenementsOpsTotal,
        hint: texteDuSite('libelle.ticketing.kpi.ops-hint', {
          ia: sla.evenementsIa,
          outil: sla.evenementsOutil,
          humain: sla.evenementsHumain,
        }),
        tone: 'accent',
      },
      {
        id: 'ouverts',
        label: texteDuSite('libelle.ticketing.kpi.ouverts'),
        value: sla.ouverts,
        tone: 'info',
        tool: 'ticketing-file',
      },
    ];
  });

  protected readonly recuReperes = computed<SuiteFact[]>(() => {
    const recu = this.store.dernierRecuOps();
    if (!recu) return [];
    return [
      {
        label: texteDuSite('libelle.ticketing.ecoute.ticket-ouvert'),
        value: recu.ticket ? `${recu.ticket.code} · ${recu.ticket.title}` : texteDuSite('libelle.ticketing.ecoute.sans-ticket'),
      },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerSlaEtUnifies();
  }

  protected async emettre(): Promise<void> {
    const res = await this.store.emettreEvenementOps({
      sourceOutil: this.sourceOutil().trim() || 'ticketing-forecast',
      famille: this.famille(),
      categorie: this.nature(),
      severite: this.severite(),
      titre: this.titre().trim(),
      description: this.description().trim(),
      composant: this.composant().trim() || this.sourceOutil().trim() || 'plateforme',
      cleDeduplication: this.cleDeduplication().trim() || undefined,
      acteur: { type: this.acteurType(), nom: this.acteurNom().trim() || undefined },
    });
    if (res) {
      this.titre.set('');
      this.description.set('');
    }
  }
}
