// Le conseil de famille : une réunion guidée en six temps. Le serveur dit qui présente, qui prend le relais et ce qu'il y a à
// voir ; ce fichier suit la réunion : qui est là, où on en est, ce qu'on note, puis le compte rendu qu'on garde.
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { dateEnClair, shortDate } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import { TamponBrouillons } from '../../platform/tampon';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleAccueil } from './famille-accueil';
import { HUMEURS } from './famille-etapes';
import { FamilleFoyer } from './famille-foyer';
import { FamilleGestes } from './famille-gestes';
import type { Charge, Conseil, SujetDeProjet, TempsDuConseil } from './famille-modeles';
import { FamillePortraits } from './famille-portraits';
import { relaisLecture } from './famille-relais';

/** `secret` : ce qu'on dit à la personne dont le compte ne montre pas ce nombre. */
interface Decor { secret?: string; signe: string; partie: string; titre: string; question: string; aucun: string; phrase: (nombre: number) => string; pistes: readonly string[] }
/** Chaque temps : son signe, sa couleur, la question qu'on se pose, ce qu'on y verra (`aucun` quand il n'y a rien), et de quoi lancer la discussion. */
const DECORS: Readonly<Record<string, Decor>> = {
  mois: {
    signe: '🌤️', partie: 'quotidien', titre: 'libelle.famille.conseil.mois', question: 'libelle.famille.conseil.mois.question', aucun: '', phrase: () => '',
    pistes: ['libelle.famille.conseil.mois.piste-1', 'libelle.famille.conseil.mois.piste-2'],
  },
  comptes: {
    signe: '⚖️', partie: 'budget', titre: 'libelle.famille.conseil.comptes', question: 'libelle.famille.conseil.comptes.question',
    secret: 'libelle.famille.conseil.comptes.secret', aucun: 'libelle.famille.conseil.comptes.aucun', phrase: (nombre) => texteDuSite('libelle.famille.conseil.comptes.phrase', { nombre }),
    pistes: ['libelle.famille.conseil.comptes.piste-1', 'libelle.famille.conseil.comptes.piste-2'],
  },
  decisions: {
    signe: '🗳️', partie: 'projets', titre: 'libelle.famille.conseil.decisions', question: 'libelle.famille.conseil.decisions.question',
    aucun: 'libelle.famille.conseil.decisions.aucun', phrase: (nombre) => texteDuSite('libelle.famille.conseil.decisions.phrase', { nombre }),
    pistes: ['libelle.famille.conseil.decisions.piste-1', 'libelle.famille.conseil.decisions.piste-2'],
  },
  projets: {
    signe: '🌙', partie: 'projets', titre: 'libelle.famille.accueil.nos-projets', question: 'libelle.famille.conseil.projets.question',
    aucun: 'libelle.famille.conseil.projets.aucun', phrase: (nombre) => texteDuSite('libelle.famille.conseil.projets.phrase', { nombre }),
    pistes: ['libelle.famille.conseil.projets.piste-1', 'libelle.famille.conseil.projets.piste-2'],
  },
  taches: {
    signe: '🤝', partie: 'projets', titre: 'libelle.famille.accueil.qui-fait-quoi', question: 'libelle.famille.conseil.taches.question',
    aucun: 'libelle.famille.conseil.taches.aucun', phrase: (nombre) => texteDuSite('libelle.famille.conseil.taches.phrase', { nombre }),
    pistes: ['libelle.famille.conseil.taches.piste-1', 'libelle.famille.conseil.taches.piste-2'],
  },
  trace: {
    signe: '📝', partie: 'quotidien', titre: 'libelle.famille.conseil.trace', question: 'libelle.famille.conseil.trace.question', aucun: 'libelle.famille.conseil.trace.phrase', phrase: () => '',
    pistes: ['libelle.famille.conseil.trace.piste-1', 'libelle.famille.conseil.trace.piste-2'],
  },
};
/** Après le compte rendu : l'écran qui félicite tout le monde. */
const FIN = 'fin';

/** Un temps du conseil, prêt à afficher. `qui` : la personne présente qui le présente ; `null` quand aucune ne le peut. */
export interface TempsVu extends Decor { id: string; rang: number; nombre: number | null; qui: string | null; dit: string }

const dire = (d: Decor, nombre: number | null): string => (nombre ? d.phrase(nombre) : texteDuSite(nombre === null ? d.secret ?? d.aucun : d.aucun));
const present = (t: TempsDuConseil, absents: readonly string[]): string | null => [t.membreId, ...t.suppleants].find((id): id is string => id !== null && !absents.includes(id)) ?? null;
/** Le programme du conseil : chaque temps, ce qu'on y verra et qui le présente parmi les personnes présentes. */
export const programmeDuConseil = (conseil: Conseil, humeur: keyof typeof HUMEURS, absents: readonly string[] = []): TempsVu[] =>
  conseil.ordreDuJour.filter((t) => DECORS[t.id]).map((t, i) => {
    const decor = DECORS[t.id];
    return { ...decor, id: t.id, rang: i + 1, nombre: t.nombre, qui: present(t, absents), dit: t.id === 'mois' ? texteDuSite(HUMEURS[humeur].phrase) : dire(decor, t.nombre) };
  });

/** Ce qu'une décision a donné : « Quel hôtel à Kyoto ? Ryokan ». */
const decisionEnClair = (s: SujetDeProjet): string => {
  const retenues = s.options.filter((o) => s.resultat?.optionIds.includes(o.id)).map((o) => o.titre).join(', ');
  return texteDuSite('libelle.famille.conseil.trace.decision', { titre: s.titre, reponse: retenues || s.conclusion || texteDuSite('libelle.famille.conseil.trace.sans-suite') });
};
const tacheEnClair = (c: Charge): string => (c.premiere?.jour
  ? texteDuSite('libelle.famille.conseil.trace.tache-datee', { nom: c.nom, titre: c.premiere.titre, date: shortDate(c.premiere.jour) })
  : texteDuSite('libelle.famille.conseil.trace.tache', { nom: c.nom, titre: c.premiere?.titre ?? '' }));

/** La réunion en cours. Fournie par la page du conseil et partagée par ses écrans ; l'étape est dans l'adresse, les notes survivent à un rechargement. */
@Injectable()
export class FamilleConseil {
  private readonly ctx = inject(TamponContextePage);
  private readonly gestes = inject(FamilleGestes);
  private readonly portraits = inject(FamillePortraits);
  readonly foyer = inject(FamilleFoyer);
  readonly relais = inject(FamilleAccueil).relais;
  readonly donnees = computed(() => this.relais.vue().donnees);
  readonly enCours = this.gestes.enCours;

  readonly absents = signal<readonly string[]>([]);
  readonly notes = signal('');
  private readonly brouillon = inject(TamponBrouillons).fields('famille-conseil', this, ['absents', 'notes'], inject(DestroyRef));

  private readonly etape = this.ctx.q('etape');
  readonly fini = computed(() => this.etape() === FIN);
  readonly presents = computed(() => this.foyer.membres().filter((m) => !this.absents().includes(m.id)));
  readonly ordre = computed((): TempsVu[] => { const lu = this.donnees(); return lu ? programmeDuConseil(lu.conseil, lu.humeur, this.absents()) : []; });
  readonly temps = computed(() => this.ordre().find((t) => t.id === this.etape()) ?? null);
  readonly suivant = computed(() => this.ordre()[this.temps()?.rang ?? 0] ?? null);
  /** Ce que la personne connectée présente : elle peut le préparer. */
  readonly mesTemps = computed(() => this.ordre().filter((t) => t.qui === this.foyer.moi()?.id));

  /** Les questions des projets : celles qu'on tranche maintenant, puis celles tranchées depuis le dernier conseil. */
  readonly questions = relaisLecture('CHUB.FAMILLE.SUJETS.LISTER', () => (['decisions', 'trace'].includes(this.etape()) ? {} : null), ({ projets, sujets }) => {
    const depuis = this.depuis();
    const voir = (s: SujetDeProjet) => { const projet = projets.find((p) => p.id === s.projetId); return { sujet: s, participe: projet?.participe ?? false, lots: projet?.lots ?? [] }; };
    return { ouvertes: sujets.filter((s) => s.statut === 'ouvert').map(voir), tranchees: sujets.filter((s) => s.statut !== 'ouvert' && (s.closLe ?? '') >= depuis) };
  });
  private readonly choisie = this.ctx.q('question');
  readonly question = computed(() => { const o = this.questions.vue().donnees?.ouvertes ?? []; return o.find((x) => x.sujet.id === this.choisie()) ?? o[0] ?? null; });
  /** Où est parti l'argent du mois : les groupes de postes, du plus gros au plus petit. Pour qui voit le budget complet. */
  readonly depenses = relaisLecture('CHUB.FAMILLE.RECAPITULATIF.LIRE', () => (this.etape() === 'mois' && this.foyer.droits().voirBudget ? {} : null), (brut) => brut.repartitions.groupe.filter((g) => g.depensesTotalCents > 0).slice(0, 6));
  /** Les comptes rendus gardés, du plus récent au plus ancien. */
  readonly passes = relaisLecture('CHUB.FAMILLE.PHOTOS.LISTER', () => (!this.temps() && this.foyer.droits().voirBudget ? {} : null), ({ photos }) => photos.filter((p) => p.type === 'conseil'));

  /** Des phrases prêtes à ajouter au compte rendu, tant qu'elles n'y sont pas. */
  readonly propositions = computed(() => {
    const decisions = (this.questions.vue().donnees?.tranchees ?? []).map(decisionEnClair);
    const taches = (this.donnees()?.charges ?? []).filter((c) => c.premiere).map(tacheEnClair);
    return [{ cle: 'decisions', titre: 'libelle.famille.conseil.decisions', lignes: decisions }, { cle: 'taches', titre: 'libelle.famille.conseil.trace.nos-taches', lignes: taches }]
      .filter((p) => p.lignes.some((l) => !this.notes().includes(l)));
  });

  estLa(id: string): boolean { return !this.absents().includes(id); }
  changerPresence(id: string): void { this.absents.update((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id])); this.brouillon.save(); }
  noter(texte: string): void { this.notes.set(texte); this.brouillon.save(); }
  ajouter(lignes: readonly string[]): void { this.noter([this.notes().trimEnd(), ...lignes.filter((l) => !this.notes().includes(l))].filter(Boolean).join('\n')); }

  aller(etape: string | null): void { void this.ctx.setQuery({ etape, question: null }); }
  commencer(): void { this.aller(this.ordre()[0]?.id ?? null); }
  avancer(): void { this.aller(this.suivant()?.id ?? null); }
  reculer(): void { this.aller(this.ordre()[(this.temps()?.rang ?? 1) - 2]?.id ?? null); }
  choisir(question: string): void { void this.ctx.setQuery({ question }); }

  /** Garde le compte rendu : la note, qui était là, et la photo des comptes du jour. */
  async garder(): Promise<void> {
    const presents = texteDuSite('libelle.famille.conseil.trace.presents', { noms: this.presents().map((m) => this.portraits.de(m.id).nom).join(', ') });
    const titre = texteDuSite('libelle.famille.conseil.trace.titre', { date: dateEnClair(this.donnees()?.aujourdhui ?? '', 'jourMoisAnnee') });
    if (!(await this.gestes.faire('CHUB.FAMILLE.PHOTOS.PRENDRE', { type: 'conseil', titre, note: [this.notes().trim(), presents].filter(Boolean).join('\n') }, undefined, 'libelle.famille.message.conseil-garde'))) return;
    this.noter('');
    this.aller(FIN);
  }

  /** Le début de la période que ce conseil regarde : le conseil d'avant, sinon le premier jour du cycle. */
  private depuis(): string { const lu = this.donnees(); return lu?.conseil.dernier?.jour ?? lu?.cycle.debut ?? ''; }
}
