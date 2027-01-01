// L'interface d'une application de la suite d'exploitation, telle que `npm run app:creer -- --suite <famille>` la prépare :
// la fiche (poupées 3, 4 et 5), le cadre et un premier outil fait des blocs communs. Notice : docs/socle/POUPEES-RUSSES.md.

/** Les fichiers de l'interface, par chemin. Le tampon (accès et relais) et les textes viennent du générateur. */
export function interfaceDeSuite({ id, libelle, basePath, pascal, constante, famille }) {
  const site = `web/src/app/${id}`;
  return {
    [`${site}/${id}.application.ts`]: `import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

export const ${constante}_ID = '${id}';

/** La fiche de ${libelle} : ajouter un écran, c'est ajouter un outil ici (docs/socle/POUPEES-RUSSES.md). */
export const ${constante}_SUITE = defineSuiteApplication({
  id: ${constante}_ID,
  module: '${id}',
  basePath: '${basePath}',
  source: '${id}',
  tone: 'nav-teal',
  icon: 'pilotage',
  texts: {
    title: 'libelle.${id}.titre',
    shortTitle: 'libelle.${id}.titre',
    acronym: 'libelle.${id}.sigle',
    eyebrow: 'libelle.${id}.surtitre',
    mission: 'libelle.${id}.intro',
  },
  frame: () => import('./cadre/${id}-cadre.page').then((m) => m.${pascal}CadrePage),
  families: [
    {
      id: '${id}-famille-principale',
      label: 'libelle.${id}.section',
      help: 'libelle.${id}.intro',
      ops: '${famille}',
      tools: [
        {
          id: '${id}-accueil',
          path: '',
          label: 'libelle.${id}.elements.titre',
          help: 'libelle.${id}.intro',
          icon: 'listes',
          load: () => import('./vues/${id}-accueil.page').then((m) => m.${pascal}AccueilPage),
        },
      ],
    },
  ],
});

/** ${libelle} : application N3 enregistrée via shared/applications/${id}.json. */
export const ${constante}_APPLICATION: ApplicationDeclaration = {
  id: ${constante}_ID,
  role: 'specifique',
  ...suiteDeclaration(${constante}_SUITE),
};
`,
    [`${site}/cadre/${id}-cadre.page.ts`]: `import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { SuiteApplicationComponent } from '../../suite-cadre';
import { ${constante}_SUITE } from '../${id}.application';
import { ${pascal}Relais } from '../tampon/${id}.relais';

/** Poupée 3 · ${libelle} : ce qu'elle dit d'elle-même dans le cadre commun. Le reste vient de sa fiche. */
@Component({
  selector: '${id}-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [${pascal}Relais],
  imports: [SuiteApplicationComponent],
  template: \`
    <rjs-suite-application [application]="fiche" [busy]="relais.enregistrement()" [error]="relais.erreur()" (reload)="relire()" />
  \`,
})
export class ${pascal}CadrePage implements OnInit {
  protected readonly relais = inject(${pascal}Relais);
  protected readonly fiche = ${constante}_SUITE;

  ngOnInit(): void {
    this.relire();
  }

  protected relire(): void {
    void this.relais.charger();
  }
}
`,
    [`${site}/vues/${id}-accueil.page.ts`]: `import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteSubmitComponent,
  type SuiteKpi,
} from '../../suite-cadre';
import { ${pascal}Relais } from '../tampon/${id}.relais';

/** Poupée 5 · le premier outil de ${libelle} : ce qu'il y a (état des lieux), puis ce qu'on peut faire (agir). */
@Component({
  selector: '${id}-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteSubmitComponent,
  ],
  template: \`
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button phaseActions type="button" class="suite-btn suite-btn-primary" (click)="creation.set(true)">
          {{ 'libelle.${id}.creer.titre' | texte }}
        </button>

        <rjs-suite-panel [title]="'libelle.${id}.elements.titre' | texte" accent>
          @for (item of relais.elements() ?? []; track item.id ?? item.titre) {
            <div class="suite-row">
              <strong>{{ item.titre }}</strong>
              <span class="suite-muted">{{ item.note ?? '—' }}</span>
            </div>
          } @empty {
            <p class="suite-muted">{{ 'libelle.${id}.elements.vide' | texte }}</p>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-drawer [open]="creation()" [title]="'libelle.${id}.creer.titre' | texte" [error]="relais.erreur()" (closed)="creation.set(false)">
        <div class="suite-form">
          <rjs-suite-field name="${id}-titre" [label]="'libelle.${id}.champ.titre' | texte" [(value)]="titre" />
          <rjs-suite-field name="${id}-note" kind="longtext" [label]="'libelle.${id}.champ.note' | texte" [(value)]="note" />
        </div>
        <rjs-suite-submit drawerActions [disabled]="!titre().trim() || relais.enregistrement()" (save)="creer()" (cancelled)="creation.set(false)" />
      </rjs-suite-drawer>
    </div>
  \`,
})
export class ${pascal}AccueilPage {
  protected readonly relais = inject(${pascal}Relais);
  protected readonly creation = signal(false);
  protected readonly titre = signal('');
  protected readonly note = signal('');

  protected readonly kpis = computed((): SuiteKpi[] => [
    { id: 'elements', label: texteDuSite('libelle.${id}.elements.titre'), value: this.relais.elements()?.length ?? '—', tone: 'info' },
  ]);

  protected async creer(): Promise<void> {
    if (!await this.relais.creer(this.titre(), this.note())) return;
    this.titre.set('');
    this.note.set('');
    this.creation.set(false);
  }
}
`,
    [`${site}/${id}.spec.ts`]: `import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ${pascal}Acces } from './tampon/${id}-acces';
import { ${pascal}Relais } from './tampon/${id}.relais';
import { ${pascal}AccueilPage } from './vues/${id}-accueil.page';

describe('${pascal}AccueilPage', () => {
  it('montre les éléments lus par le relais', async () => {
    const acces = { lister: vi.fn(async () => ({ elements: [{ id: 'el-1', titre: 'Élément test', note: 'OK' }] })), creer: vi.fn() };
    TestBed.configureTestingModule({
      imports: [${pascal}AccueilPage],
      providers: [provideRouter([]), ${pascal}Relais, { provide: ${pascal}Acces, useValue: acces }],
    });
    await TestBed.inject(${pascal}Relais).charger();
    const fixture = TestBed.createComponent(${pascal}AccueilPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Élément test');
  });
});
`,
  };
}
