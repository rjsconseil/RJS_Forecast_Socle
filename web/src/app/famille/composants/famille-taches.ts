import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import {
  ECHEANCES, FamilleCodePipe, FamilleFoyer, GestesProjets, colonnesDeTaches, grouperTaches, jourLocal, rangementDesTaches, statutsDeTache, texteDuCode,
  type AxeDeTaches, type ChiffresLot, type Groupe, type GroupeDeTaches, type Lot, type ProjetDeLaTache, type Saisie, type TacheVue,
} from '../tampon';
import { FamilleCompteurs } from './famille-compteurs';
import { FamilleReplis, Replis } from './famille-replis';
import { FamilleSection } from './famille-section';
import { FamilleStatuts } from './famille-statuts';
import { FamilleTacheCarte } from './famille-tache-carte';
import { FamilleTacheRapide } from './famille-tache-rapide';
import { FamilleTachesGroupe } from './famille-taches-groupe';
import { FamilleVide } from './famille-vide';
import { FamilleEmbleme, FamilleVisage, FamilleVoirPour } from './famille-visage';

const TONS: Record<string, 'danger' | 'attente'> = { retard: 'danger', aujourdhui: 'attente' };
/** Un projet où l'on peut ranger une tâche. */
type ProjetDeTaches = { id: string; titre: string; gabarit: string };

/**
 * Les tâches d'un projet, ou de tous : en colonnes par statut, ou réunies par échéance, personne, lot ou projet. Les compteurs
 * disent ce qui presse et filtrent ; chaque groupe reçoit une nouvelle tâche d'une ligne. Tous les choix vivent dans l'adresse.
 */
@Component({
  selector: 'famille-taches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleCodePipe, FamilleCompteurs, FamilleReplis, FamilleSection, FamilleStatuts, FamilleTacheCarte, FamilleTacheRapide, FamilleTachesGroupe, FamilleVide, FamilleEmbleme, FamilleVisage, FamilleVoirPour],
  templateUrl: './famille-taches.html',
})
export class FamilleTaches {
  readonly taches = input.required<readonly TacheVue[]>();
  readonly groupes = input.required<readonly Groupe[]>();
  /** Les façons de ranger, la première au départ. */
  readonly axes = input.required<readonly AxeDeTaches[]>();
  readonly titres = input.required<Readonly<Record<AxeDeTaches, string>>>();
  /** Les projets qui peuvent recevoir une tâche, et celui choisi d'avance. */
  readonly projets = input.required<readonly ProjetDeTaches[]>();
  readonly projet = input('');
  readonly personnes = input.required<readonly string[]>();
  /** Le projet d'une tâche, toujours le même objet d'un affichage à l'autre. */
  readonly projetDe = input.required<(t: TacheVue) => ProjetDeLaTache>();
  /** Les lots d'un seul projet, avec leurs chiffres pour qui voit le budget. */
  readonly rangementParLot = input<readonly Lot[]>([]);
  readonly ajouter = input(false);
  readonly actif = input(true);
  /** D'autres filtres de la page réduisent déjà la liste : les sous-totaux de la base ne la décrivent plus. */
  readonly reduite = input(false);

  protected readonly gestes = inject(GestesProjets);
  private readonly foyer = inject(FamilleFoyer);
  protected readonly r = rangementDesTaches(this.taches, this.axes);
  protected readonly replis = new Replis();
  protected readonly lien = familleProjetUrl;
  protected readonly noms: Record<AxeDeTaches, string> = {
    statut: 'libelle.commun.statut', echeance: 'libelle.famille.resume.echeance', personne: 'libelle.famille.vide.personne', lot: 'libelle.famille.champ.lot', projet: 'libelle.commun.projet',
  };
  /** Rangées par échéance, les tâches terminées arrivent repliées. */
  constructor() { this.replis.basculer('faite'); }

  protected readonly compteurs = computed(() => this.r.compteurs().map((c) => ({ ...c, libelle: texteDuCode('echeance', c.cle), ton: TONS[c.cle] })));
  protected readonly colonnes = computed(() => colonnesDeTaches(this.r.montrees()));
  protected readonly possibles = computed(() => (this.actif() ? statutsDeTache : () => []));
  /** Les groupes, dans l'ordre où ils se lisent ; sans filtre, une personne ou un lot sans tâche se voit aussi. */
  protected readonly blocs = computed(() => {
    const axe = this.r.axe();
    const ordre: Record<AxeDeTaches, readonly string[]> = {
      statut: [], echeance: [...ECHEANCES, 'faite'], personne: [...new Set(['personne', ...this.personnes(), ...this.r.montrees().flatMap((t) => t.responsableId ?? [])])], lot: [...this.rangementParLot().map((l) => l.id), 'aucun'], projet: this.projets().map((p) => p.id),
    };
    const partielle = this.r.filtre() || this.reduite();
    return grouperTaches(this.r.montrees(), axe, ordre[axe], this.groupes(), partielle)
      .filter((g) => g.ouvertes.length || g.faites.length || (!partielle && axe !== 'echeance' && !['personne', 'aucun'].includes(g.cle)));
  });
  protected readonly cles = computed(() => this.blocs().map((g) => g.cle));
  protected readonly lotsChiffres = computed(() => new Map<string, ChiffresLot>(this.foyer.droits().voirBudget ? this.rangementParLot().map((l) => [l.id, l.chiffres]) : []));

  protected nomDe(cle: string): string {
    switch (this.r.axe()) {
      case 'personne': return this.foyer.membres().find((m) => m.id === cle)?.nom ?? texteDuCode('groupement', cle);
      case 'lot': return this.rangementParLot().find((l) => l.id === cle)?.nom ?? texteDuCode('groupement', cle);
      case 'projet': return this.projets().find((p) => p.id === cle)?.titre ?? '';
      default: return texteDuCode('echeance', cle);
    }
  }
  protected gabaritDe(projetId: string): string | undefined { return this.projets().find((p) => p.id === projetId)?.gabarit; }
  protected ton(g: GroupeDeTaches): 'danger' | 'attente' | null { return g.ouvertes.length ? (this.r.axe() === 'echeance' ? TONS[g.cle] : g.cle === 'personne' && g.ouvertes.some((t) => t.type === 'tache') ? 'attente' : null) ?? null : null; }
  /** Ce qu'une tâche notée dans ce groupe reçoit d'avance ; `null` quand le groupe ne peut pas en décider. */
  protected naissance(cle: string): Saisie | null {
    switch (this.r.axe()) {
      case 'personne': return cle === 'personne' ? {} : { responsableId: cle };
      case 'lot': return cle === 'aucun' ? {} : { lotId: cle };
      case 'projet': return {};
      default: return cle === 'aujourdhui' ? { jour: jourLocal() } : cle === 'sans_date' ? {} : null;
    }
  }
  protected ranger(axe: AxeDeTaches): void { this.r.choisir({ par: axe === this.axes()[0] ? null : axe }); }
}
