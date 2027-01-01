import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteApplicationComponent,
  SuiteLinks,
  type SuiteAlert,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteCreation,
  type SuiteEngineStatus,
  type SuiteRailFocus,
} from '../../suite-cadre';
import { TICKETING_SUITE } from '../ticketing.application';
import { TicketingStore } from '../tampon/ticketing.store';

/**
 * Poupée 3 · Ticketing Forecast : elle remplit le cadre commun avec ses compteurs de file, de SLA et d'unification
 * incidents, sans jamais dépendre de Programme.
 */
@Component({
  selector: 'ticketing-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TicketingStore],
  imports: [TextePipe, SuiteApplicationComponent],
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
      (reload)="store.chargerTout()"
      (create)="lancer($event)"
      (toastDismiss)="store.effacerToast()"
      (reported)="store.chargerTout()"
    >
      <button
        suiteActions
        type="button"
        class="suite-btn"
        [disabled]="store.actionEnCours()"
        (click)="synchroniser()"
      >
        {{ 'libelle.ticketing.btn.synchroniser' | texte }}
      </button>
    </rjs-suite-application>
  `,
})
export class TicketingCadrePage implements OnInit {
  protected readonly store = inject(TicketingStore);
  private readonly liens = inject(SuiteLinks);
  protected readonly fiche = TICKETING_SUITE;

  protected readonly pastilles = computed((): SuiteBadges<typeof TICKETING_SUITE> => {
    const ouverts = this.store.ouverts().length;
    const horsSla = this.store.horsSlaOuverts();
    const opsEvents = this.store.sla()?.global.evenementsOpsTotal ?? 0;
    return {
      'ticketing-file': { value: ouverts || null, tone: this.store.p1Ouverts().length > 0 ? 'danger' : 'warn' },
      'ticketing-sla': { value: horsSla || null, tone: horsSla > 0 ? 'danger' : 'ok' },
      'ticketing-ecoute': { value: opsEvents || null, tone: 'accent' },
    };
  });

  protected readonly note = computed(() => {
    const sla = this.store.sla()?.global;
    if (!sla) return '';
    return texteDuSite('libelle.ticketing.cadre.note', {
      ouverts: sla.ouverts,
      conformite: sla.total > 0 ? percentText(sla.conformiteSlaPct) : '—',
    });
  });

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'ticket', key: 'T', tool: 'ticketing-file', label: texteDuSite('libelle.ticketing.creation.ticket') },
    { kind: 'event', key: 'E', tool: 'ticketing-ecoute', label: texteDuSite('libelle.ticketing.creation.evenement') },
    { kind: 'sync', key: 'S', tool: 'ticketing-sla', label: texteDuSite('libelle.ticketing.creation.synchro') },
  ]);

  protected readonly alerte = computed((): SuiteAlert | null => {
    const p1 = this.store.p1Ouverts().length;
    if (p1 > 0) {
      return {
        tool: 'ticketing-file',
        action: texteDuSite('libelle.ticketing.alerte.ouvrir'),
        title: texteDuSite('libelle.ticketing.alerte.p1-titre'),
        text: texteDuSite('libelle.ticketing.alerte.p1-texte', { nombre: p1 }),
      };
    }
    const horsSla = this.store.horsSlaOuverts();
    if (horsSla > 0) {
      return {
        tool: 'ticketing-sla',
        action: texteDuSite('libelle.ticketing.alerte.ouvrir'),
        title: texteDuSite('libelle.ticketing.alerte.sla-titre'),
        text: texteDuSite('libelle.ticketing.alerte.sla-texte', { nombre: horsSla }),
      };
    }
    return null;
  });

  protected readonly priorite = computed((): SuiteRailFocus | null => {
    const sla = this.store.sla()?.global;
    if (!sla) return null;
    if (this.store.p1Ouverts().length > 0) {
      return {
        title: texteDuSite('libelle.ticketing.alerte.p1-titre'),
        detail: texteDuSite('libelle.ticketing.alerte.p1-texte', { nombre: this.store.p1Ouverts().length }),
        tone: 'danger',
      };
    }
    if (sla.horsSlaOuverts > 0) {
      return {
        title: texteDuSite('libelle.ticketing.alerte.sla-titre'),
        detail: texteDuSite('libelle.ticketing.alerte.sla-texte', { nombre: sla.horsSlaOuverts }),
        tone: 'warn',
      };
    }
    return {
      title: texteDuSite('libelle.ticketing.focus.nominal'),
      detail: texteDuSite('libelle.ticketing.focus.nominal-detail', {
        ouverts: sla.ouverts,
        resolus: sla.resolus,
      }),
      tone: 'ok',
    };
  });

  protected readonly ponts = computed((): SuiteBridge[] => {
    const sla = this.store.sla()?.global;
    const unifies = this.store.unifies();
    return [
      {
        tool: 'ticketing-file',
        label: texteDuSite('libelle.ticketing.pont.file'),
        value: sla?.ouverts ?? this.store.ouverts().length,
        hint: texteDuSite('libelle.ticketing.pont.file-hint', { p1: this.store.p1Ouverts().length }),
        state: this.store.p1Ouverts().length > 0 ? 'watch' : 'ok',
      },
      {
        tool: 'ticketing-sla',
        label: texteDuSite('libelle.ticketing.pont.sla'),
        value: sla && sla.total > 0 ? percentText(sla.conformiteSlaPct) : '—',
        hint: unifies ? texteDuSite('libelle.ticketing.pont.unifies-hint', { nombre: unifies.unsyncedIncidentsCount }) : undefined,
        state: (sla?.horsSlaOuverts ?? 0) > 0 ? 'watch' : 'ok',
      },
      {
        tool: 'connaissance-articles',
        label: texteDuSite('libelle.ticketing.pont.connaissance'),
        hint: texteDuSite('libelle.ticketing.pont.connaissance-hint'),
      },
      {
        tool: 'exp-incidents',
        label: texteDuSite('libelle.ticketing.pont.incidents'),
        hint: texteDuSite('libelle.ticketing.pont.incidents-hint'),
      },
    ];
  });

  protected readonly moteurs = computed((): SuiteEngineStatus[] => [
    {
      id: 'moteur-2',
      label: texteDuSite('libelle.ticketing.moteur.jambe2'),
      ok: this.store.sla() ? true : this.store.erreur() ? false : null,
      detail: this.store.sla()
        ? texteDuSite('libelle.ticketing.moteur.jambe2-detail', { total: this.store.sla()!.global.total })
        : undefined,
    },
  ]);

  ngOnInit(): void {
    void this.store.chargerTout();
  }

  protected async synchroniser(): Promise<void> {
    const res = await this.store.synchroniserIncidents();
    if (!res) return;
    this.store.notifier({
      text: texteDuSite('libelle.ticketing.toast.synchro', { crees: res.createdCount, verifies: res.checked }),
      link: this.liens.link('ticketing-sla'),
      linkLabel: texteDuSite('libelle.ticketing.alerte.ouvrir'),
    });
  }

  protected lancer(geste: string): void {
    if (geste === 'ticket') void this.liens.open('ticketing-file');
    else if (geste === 'event') void this.liens.open('ticketing-ecoute');
    else if (geste === 'sync') void this.synchroniser();
  }
}
