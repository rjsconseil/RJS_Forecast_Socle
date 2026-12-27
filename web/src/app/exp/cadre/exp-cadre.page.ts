import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import { SuiteBadgeComponent, SuiteShellComponent, type SuiteEngineStatus, type SuiteNavItem, type SuiteTone } from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';

/**
 * Coquille extérieure de la Suite Exploitation (`exp-cadre`) sur `/exploitation` :
 * spécialise le Cadre 1 générique (`rjs-suite-shell`) avec le sélecteur d'instance cible,
 * la pastille santé en direct et la navigation extensible prête pour P2/P3.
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
      [brandTitle]="'libelle.exp.titre-court' | texte"
      [brandSubtitle]="'libelle.exp.moteur-sous-titre' | texte"
      [eyebrow]="'libelle.exp.surtitre' | texte"
      [title]="'libelle.exp.titre' | texte"
      [navItems]="navItems()"
      [engines]="engines()"
      backLink="/modules"
      [backLabel]="'libelle.exp.retour-accueil' | texte"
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
        icon: '◫',
        link: '/exploitation',
        exact: true,
        badge: nbInst > 0 ? nbInst : null,
        badgeTone: 'info',
      },
      {
        id: 'installation',
        label: texteDuSite('libelle.exp.nav.installation'),
        icon: '⚙',
        link: '/exploitation/installation',
        badge: nbMan > 0 ? nbMan : null,
        badgeTone: 'neutral',
      },
      {
        id: 'mco',
        label: texteDuSite('libelle.exp.nav.mco'),
        icon: '↻',
        link: '/exploitation/mco',
        badge: ritRetard > 0 ? ritRetard : null,
        badgeTone: ritRetard > 0 ? 'warn' : 'ok',
      },
      {
        id: 'incidents',
        label: texteDuSite('libelle.exp.nav.incidents'),
        icon: '⚑',
        link: '/exploitation/incidents',
        badge: incOuv > 0 ? incOuv : (inc?.runbooksTotal ? inc.runbooksTotal : null),
        badgeTone: p1p2 > 0 ? 'danger' : incOuv > 0 ? 'warn' : 'accent',
      },
      {
        id: 'supervision',
        label: texteDuSite('libelle.exp.nav.supervision'),
        icon: '◉',
        link: '/exploitation/supervision',
        badge: alertesOuv > 0 ? alertesOuv : null,
        badgeTone: alertesCrit > 0 ? 'danger' : alertesOuv > 0 ? 'warn' : 'ok',
      },
      {
        id: 'disponibilite',
        label: texteDuSite('libelle.exp.nav.disponibilite'),
        icon: '◎',
        link: '/exploitation/disponibilite',
        badge: slo && slo.sondes30jTotal > 0 ? `${slo.disponibilite30jPct}%` : null,
        badgeTone: slo?.etatSlo === 'critical' ? 'danger' : slo?.etatSlo === 'warning' ? 'warn' : 'ok',
      },
      {
        id: 'performances',
        label: texteDuSite('libelle.exp.nav.performances'),
        icon: '⚡',
        link: '/exploitation/performances',
        badge: regCount > 0 ? regCount : null,
        badgeTone: regCount > 0 ? 'danger' : 'info',
      },
      {
        id: 'catalogue-n3',
        label: texteDuSite('libelle.exp.nav.catalogue-n3'),
        icon: '▤',
        link: '/exploitation/catalogue-n3',
        badge: nbMaj > 0 ? nbMaj : (nbPaquets > 0 ? nbPaquets : null),
        badgeTone: nbMaj > 0 ? 'warn' : 'info',
      },
    ];
  });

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

  ngOnInit(): void {
    void this.store.chargerTout();
  }
}
