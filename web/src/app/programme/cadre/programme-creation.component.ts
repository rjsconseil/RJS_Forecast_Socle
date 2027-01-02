import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteCheckComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteLinks,
  SuiteSubmitComponent,
  suiteStateOptions,
  type SuiteCreation,
  type SuiteIcon,
  type SuiteText,
} from '../../suite-cadre';
import { nomProjet, PROGRAMME_ETATS } from '../programme.etats';
import { ProgrammeStore } from '../tampon/programme.store';
import type { ProjectRow } from '../tampon/programme.types';

interface Genre {
  readonly key: string;
  /** L'outil où l'objet se range : le menu en prend la teinte, le message de confirmation y mène. */
  readonly tool: string;
  readonly icon: SuiteIcon;
  readonly menu: SuiteText;
  readonly titre: SuiteText;
}

const GENRES = {
  project: { key: 'P', tool: 'programme-projets', icon: 'projets', menu: 'libelle.programme.creer.projet', titre: 'libelle.programme.gouv.creer-projet' },
  task: { key: 'J', tool: 'programme-projets', icon: 'taches', menu: 'libelle.programme.creer.tache', titre: 'libelle.programme.projets.tache-creer' },
  risk: { key: 'R', tool: 'programme-gouvernance', icon: 'meteo', menu: 'libelle.programme.creer.risque', titre: 'libelle.programme.risques.creer' },
  ticket: { key: 'T', tool: 'ticketing-file', icon: 'echeance', menu: 'libelle.programme.creer.ticket', titre: 'libelle.programme.tickets.creer' },
  kb: { key: 'K', tool: 'connaissance-articles', icon: 'historique', menu: 'libelle.programme.creer.kb', titre: 'libelle.programme.kb.creer' },
  mco: { key: 'M', tool: 'programme-exploitation', icon: 'cycle', menu: 'libelle.programme.creer.mco', titre: 'libelle.programme.exp.creer-mco' },
} as const satisfies Record<string, Genre>;
type GenreId = keyof typeof GENRES;

/** Les gestes de « Nouveau » dans Programme (touche +, puis la lettre). */
export const programmeCreations = (): SuiteCreation[] =>
  Object.entries(GENRES).map(([kind, genre]) => ({ kind, key: genre.key, tool: genre.tool, icon: genre.icon, label: texteDuSite(genre.menu) }));

/**
 * Le tiroir de création rapide, ouvert par « Nouveau » depuis n'importe quel outil de Programme. Il demande le minimum ; le
 * reste se complète sur l'écran de l'objet. Une création refusée laisse le tiroir ouvert avec la raison.
 */
@Component({
  selector: 'programme-creation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteCheckComponent, SuiteDrawerComponent, SuiteFieldComponent, SuiteSubmitComponent],
  template: `
    <rjs-suite-drawer [open]="genre() !== null" [title]="titreDuTiroir()" [error]="store.erreur()" (closed)="genre.set(null)">
      <div class="suite-form">
        <rjs-suite-field name="qc-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="titre" />
        @switch (genre()) {
          @case ('project') {
            <rjs-suite-field name="qc-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="code" />
            <rjs-suite-field name="qc-wave" [label]="'libelle.programme.champ.vague' | texte" [options]="vagues()" [(value)]="vagueId" />
            <rjs-suite-field name="qc-prio" [label]="'libelle.programme.col.severite' | texte" [options]="priorites" [(value)]="priorite" />
          }
          @case ('task') {
            <rjs-suite-field name="qc-project" [label]="'libelle.programme.champ.projet' | texte" [options]="projets()" [(value)]="projetId" />
            <div class="suite-grid-2">
              <rjs-suite-field name="qc-owner" [label]="'libelle.programme.projets.responsable' | texte" [(value)]="responsable" />
              <rjs-suite-field name="qc-due" kind="date" [label]="'libelle.programme.projets.echeance-cible' | texte" [(value)]="echeance" />
            </div>
            <rjs-suite-check [label]="'libelle.programme.projets.badge-jalon' | texte" [(checked)]="jalon" />
          }
          @case ('risk') {
            <rjs-suite-field
              name="qc-project"
              [label]="'libelle.programme.champ.projet' | texte"
              [options]="projets()"
              [emptyLabel]="'libelle.programme.cadre.tous' | texte"
              [(value)]="projetId"
            />
            <div class="suite-grid-2">
              <rjs-suite-field name="qc-prob" kind="number" min="1" max="5" [label]="'libelle.programme.risques.probabilite' | texte" [(value)]="probabilite" />
              <rjs-suite-field name="qc-impact" kind="number" min="1" max="5" [label]="'libelle.programme.risques.impact' | texte" [(value)]="impact" />
            </div>
            <rjs-suite-field name="qc-text" kind="longtext" [label]="'libelle.programme.risques.mitigation' | texte" [(value)]="texte" />
          }
          @case ('ticket') {
            <rjs-suite-field name="qc-code" [label]="'libelle.programme.champ.composant' | texte" [(value)]="code" />
            <rjs-suite-field name="qc-text" kind="longtext" [label]="'libelle.programme.champ.description' | texte" [(value)]="texte" />
          }
          @case ('kb') {
            <rjs-suite-field name="qc-summary" [label]="'libelle.programme.champ.resume' | texte" [(value)]="resume" />
            <rjs-suite-field name="qc-text" kind="longtext" [label]="'libelle.programme.champ.contenu' | texte" [(value)]="texte" />
          }
          @case ('mco') {
            <rjs-suite-field name="qc-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="code" />
            <rjs-suite-field name="qc-text" [label]="'libelle.programme.champ.commande' | texte" [(value)]="texte" />
          }
        }
      </div>
      <rjs-suite-submit drawerActions [disabled]="!titre().trim() || store.actionEnCours()" (save)="enregistrer()" (cancelled)="genre.set(null)" />
    </rjs-suite-drawer>
  `,
})
export class ProgrammeCreationComponent {
  protected readonly store = inject(ProgrammeStore);
  private readonly liens = inject(SuiteLinks);
  protected readonly priorites = suiteStateOptions(PROGRAMME_ETATS.priorite);

  protected readonly genre = signal<GenreId | null>(null);
  protected readonly titre = signal('');
  protected readonly code = signal('');
  protected readonly texte = signal('');
  protected readonly resume = signal('');
  protected readonly vagueId = signal('');
  protected readonly projetId = signal('');
  protected readonly priorite = signal<ProjectRow['priority']>('medium');
  protected readonly responsable = signal('');
  protected readonly echeance = signal('');
  protected readonly jalon = signal(false);
  protected readonly probabilite = signal(3);
  protected readonly impact = signal(3);

  protected readonly titreDuTiroir = computed(() => {
    const genre = this.genre();
    return genre ? texteDuSite(GENRES[genre].titre) : '';
  });
  protected readonly vagues = computed(() => (this.store.cockpit()?.feuilleRoute ?? []).map((w) => ({ value: w.id, label: `${w.code} · ${w.title}` })));
  protected readonly projets = computed(() => this.store.projets().map((p) => ({ value: p.id, label: nomProjet(p) })));

  ouvrir(genre: string): void {
    if (!(genre in GENRES)) return;
    for (const champ of [this.titre, this.code, this.texte, this.resume, this.responsable, this.echeance]) champ.set('');
    this.vagueId.set(this.vagues()[0]?.value ?? '');
    this.projetId.set(this.projets()[0]?.value ?? '');
    this.priorite.set('medium');
    this.jalon.set(false);
    this.probabilite.set(3);
    this.impact.set(3);
    this.genre.set(genre as GenreId);
  }

  protected async enregistrer(): Promise<void> {
    const genre = this.genre();
    if (!genre || !this.titre().trim()) return;
    const lien = await this.creer(genre);
    if (!lien) return;
    this.genre.set(null);
    this.store.notifier({
      text: texteDuSite('libelle.programme.toast.cree', { label: texteDuSite(GENRES[genre].menu) }),
      link: lien,
      linkLabel: texteDuSite('libelle.programme.toast.ouvrir'),
    });
  }

  /** Crée l'objet et rend l'adresse où le retrouver ; `null` s'il est refusé (`store.erreur` dit pourquoi). */
  private async creer(genre: GenreId): Promise<string | null> {
    const programId = this.store.programId();
    const title = this.titre().trim();
    const code = this.code().trim();
    const texte = this.texte().trim();
    const outil = this.liens.link(GENRES[genre].tool);
    switch (genre) {
      case 'project': {
        if (!programId) return null;
        const projet = await this.store.creerProjet({ programId, streamId: this.vagueId() || null, code: code || 'PRJ-NEW', title, priority: this.priorite() });
        return projet && this.liens.link('programme-projets', projet.id);
      }
      case 'task': {
        const projectId = this.projetId();
        if (!projectId) return null;
        const tache = await this.store.creerTacheProjet({
          projectId, title, owner: this.responsable().trim(), dueDate: this.echeance() || null, isMilestone: this.jalon(), priority: 'medium',
        });
        return tache && this.liens.link('programme-projets', projectId);
      }
      case 'risk': {
        if (!programId) return null;
        const risque = await this.store.creerRisque({
          programId, projectId: this.projetId() || null, title, category: 'technique', probability: this.probabilite(), impact: this.impact(), mitigationPlan: texte,
        });
        return risque && outil;
      }
      case 'ticket': {
        const ticket = await this.store.creerTicket({ programId, ticketType: 'incident', severity: 'P2', component: code || 'plateforme', title, description: texte });
        return ticket && outil;
      }
      case 'kb': {
        const article = await this.store.creerKb({ programId, title, category: 'procedure', summary: this.resume().trim() || title, content: texte || title });
        return article && outil;
      }
      case 'mco': {
        const creee = await this.store.creerTacheMco({
          programId, code: code || 'MCO-NEW', title, category: 'integrite', cadence: 'hebdomadaire', commandHint: texte, autoOpenTicketOnFail: true,
        });
        return creee ? outil : null;
      }
    }
  }
}
