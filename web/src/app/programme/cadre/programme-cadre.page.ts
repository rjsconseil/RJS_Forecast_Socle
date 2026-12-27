import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { SuiteShellComponent, type SuiteEngineStatus, type SuiteNavItem } from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';

/**
 * Cadre 2 (« Pilotage Programme & Poste de Commandement Exploitation ») :
 * spécialise le Cadre 1 générique (`rjs-suite-shell`) pour l'ensemble des 6 vues 2.0–2.5.
 */
@Component({
  selector: 'programme-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProgrammeStore],
  imports: [RouterOutlet, TextePipe, SuiteShellComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <rjs-suite-shell
      [brandMark]="'libelle.programme.sigle' | texte"
      [brandTitle]="'libelle.programme.titre-court' | texte"
      [brandSubtitle]="'libelle.programme.moteur-sous-titre' | texte"
      [eyebrow]="'libelle.programme.surtitre' | texte"
      [title]="'libelle.programme.titre' | texte"
      [navItems]="navItems()"
      [engines]="engines()"
      backLink="/modules"
      [backLabel]="'libelle.programme.retour-accueil' | texte"
    >
      <button
        shellActions
        type="button"
        class="prg-btn"
        [disabled]="store.actionEnCours()"
        (click)="store.synchroniserCorpus()"
      >
        {{ 'libelle.programme.synchroniser-corpus' | texte }}
      </button>
      <button
        shellActions
        type="button"
        class="prg-btn prg-btn-primary"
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
  `,
})
export class ProgrammeCadrePage implements OnInit {
  protected readonly store = inject(ProgrammeStore);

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
    const ticketsOuverts = exp?.ticketsOuverts ?? 0;
    const p1 = exp?.ticketsP1Ouverts ?? 0;
    return [
      {
        id: 'cockpit',
        label: texteDuSite('libelle.programme.nav.cockpit'),
        icon: '⌘',
        link: '/programme',
        exact: true,
      },
      {
        id: 'gouvernance',
        label: texteDuSite('libelle.programme.nav.gouvernance'),
        icon: '◫',
        link: '/programme/gouvernance',
        badge: syn ? syn.livrablesTotal : null,
        badgeTone: 'info',
      },
      {
        id: 'tickets',
        label: texteDuSite('libelle.programme.nav.tickets'),
        icon: '⚑',
        link: '/programme/tickets',
        badge: ticketsOuverts > 0 ? ticketsOuverts : null,
        badgeTone: p1 > 0 ? 'danger' : 'warn',
      },
      {
        id: 'connaissance',
        label: texteDuSite('libelle.programme.nav.kb'),
        icon: '▤',
        link: '/programme/connaissance',
        badge: exp?.kbPublies ? exp.kbPublies : null,
        badgeTone: 'ok',
      },
      {
        id: 'exploitation',
        label: texteDuSite('libelle.programme.nav.exploitation'),
        icon: '⚙',
        link: '/programme/exploitation',
        badge: exp?.mcoTachesActives ? exp.mcoTachesActives : null,
        badgeTone: (exp?.mcoTachesEnRetard ?? 0) > 0 ? 'warn' : 'neutral',
      },
      {
        id: 'portail',
        label: texteDuSite('libelle.programme.nav.portail'),
        icon: '◈',
        link: '/programme/portail',
        badge: exp?.outilsTotal ? exp.outilsTotal : null,
        badgeTone: 'accent',
      },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerTout();
  }
}
