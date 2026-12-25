import { Injectable, inject } from '@angular/core';
import { cents, enCentimes, parseAmount, plageDeDates, shortDate } from '../../../core/format';
import { traduireErreurTampon } from '../../../platform/tampon';
import { texteDuSite } from '../../../core/textes';
import { FamilleAcces } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import type { Champ, ChoixDeChamp, LigneDeResume, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import type { Depassement, Jalon, LectureProjet, Lot, Nomme, Projet, ProjetOuvert } from '../famille-modeles';
import { imageDuProjet } from '../famille-portraits';
import { partsDeLEnveloppe } from '../famille-tuiles';
import { champ, depuisListe, depuisNoms, depuisTitres, depuisVisages, detacher, enEtape, enSaisie, enTexte } from './champs';

const t = texteDuSite;
/** D'où vient l'argent d'un projet : trois sources, dans cet ordre partout. */
const ENVELOPPE = [
  champ('enveloppeCycle', 'montant', 'libelle.famille.champ.enveloppe-cycle', { aide: 'libelle.famille.aide.enveloppe-cycle' }),
  champ('enveloppePatrimoine', 'montant', 'libelle.famille.champ.enveloppe-patrimoine', { aide: 'libelle.famille.aide.enveloppe-patrimoine' }),
  champ('enveloppeCagnotte', 'montant', 'libelle.famille.champ.enveloppe-cagnotte', { aide: 'libelle.famille.aide.enveloppe-cagnotte' }),
];
/** Ce que veut dire chaque type et chaque statut, sous son nom. */
const AIDES: Record<string, string> = {
  voyage: 'libelle.famille.projet.type-voyage', travaux: 'libelle.famille.projet.type-travaux', evenement: 'libelle.famille.projet.type-evenement',
  achat: 'libelle.famille.projet.type-achat', autre: 'libelle.famille.projet.type-autre',
  ideation: 'libelle.famille.projet.statut-ideation', preparation: 'libelle.famille.projet.statut-preparation', en_cours: 'libelle.famille.projet.statut-en-cours',
  termine: 'libelle.famille.projet.statut-termine', abandonne: 'libelle.famille.projet.statut-abandonne',
  actif: 'libelle.famille.lot.statut-actif', clos: 'libelle.famille.lot.statut-clos',
  tache: 'libelle.famille.tache.type-tache', jalon: 'libelle.famille.tache.type-etape', activite: 'libelle.famille.tache.type-activite',
};
const PARENTS: readonly string[] = ['parent_pilote', 'co_pilote'];
const expliques = (choix: readonly ChoixDeChamp[]): ChoixDeChamp[] => choix.map((c) => ({ ...c, aide: t(AIDES[c.valeur]) }));
/** Un montant saisi, tel qu'il se lira ; vide tant qu'il ne se comprend pas. */
const montantSaisi = (saisie: unknown): string => { const euros = parseAmount(String(saisie ?? '')); return typeof euros === 'number' ? cents(enCentimes(euros)) : ''; };
const periode = (debut: string, fin: string): string => (debut && fin ? plageDeDates(debut, fin, 'jourMoisAnnee') : debut || fin ? shortDate(debut || fin) : '');

/** Un projet du foyer : son enveloppe, ses participants, ses lots, son programme et ses dépassements. */
@Injectable({ providedIn: 'root' })
export class GestesProjets {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);
  private readonly membres = () => depuisVisages(this.foyer.membres());

  private champs(creation: boolean): Champ[] {
    return [
      ...enEtape('libelle.famille.etape.projet', [
        champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true }),
        champ('gabarit', 'choix', 'libelle.famille.champ.gabarit', { requis: true, choix: () => expliques(depuisListe(this.foyer.liste('familleGabarit'))).map((c) => ({ ...c, signe: imageDuProjet(c.valeur) })) }),
        champ('description', 'zone', 'libelle.bpm.project-editors.description'),
        ...(creation ? [champ('statut', 'choix', 'libelle.famille.champ.ou-en-est-il', { requis: true, boutons: true, choix: () => expliques(depuisListe(this.foyer.liste('familleStatutProjet'), ['termine', 'abandonne'])) })] : []),
      ]),
      ...enEtape('libelle.famille.etape.quand-avec-qui', [
        champ('debut', 'date', 'libelle.commun.debut'),
        champ('fin', 'date', 'libelle.site.mini-calendar.fin'),
        champ('responsableId', 'choix', 'libelle.famille.champ.qui-mene', { requis: true, choix: this.membres }),
        champ('participants', 'plusieurs', 'libelle.famille.champ.participants', { requis: true, choix: this.membres }),
      ]),
      ...enEtape('libelle.site.project-detail.le-budget-du-projet', [
        ...ENVELOPPE,
        ...this.foyer.membres().map((m) => champ('cagnotte:' + m.id, 'montant', 'libelle.famille.champ.cagnotte-visee', { intitule: texteDuSite('libelle.famille.champ.cagnotte-visee', { nom: m.nom }), aide: 'libelle.famille.aide.cagnotte-visee', visible: (s) => !!s['enveloppeCagnotte'] && (s['participants'] as string[]).includes(m.id) })),
      ]),
    ];
  }
  /** Participants et cagnottes visées partent ensemble : la liste entière remplace la précédente. */
  private readonly composer = (entree: Record<string, unknown>, saisie: Record<string, unknown>) => {
    const { reste, groupe } = detacher(entree, 'cagnotte');
    if (!groupe.length && !('participants' in reste)) return reste;
    const visees = new Map(groupe);
    return { ...reste, participants: (saisie['participants'] as string[]).map((membreId) => ({ membreId, cagnotteVisee: visees.get(membreId) ?? null })) };
  };

  /** Trois étapes : le projet, quand et avec qui, puis l'argent. Le résumé redit ce qui est choisi, au fur et à mesure. */
  creer(apres: (projetId: string) => void): void {
    this.gestes.ouvrir({
      cle: 'projet', titre: 'libelle.famille.geste.creer-un-projet', demande: 'CHUB.FAMILLE.PROJETS.CREER', champs: this.champs(true), composer: this.composer, pas: true, resume: this.resumer, valider: 'libelle.famille.action.creer-le-projet', message: 'libelle.famille.message.projet-cree',
      valeurs: { gabarit: 'voyage', statut: 'ideation', responsableId: enTexte(this.foyer.moi()?.id), participants: this.foyer.membres().map((m) => m.id) }, apres: (r) => apres(String(r['projetId'])),
    });
  }
  private readonly resumer = (s: Saisie): LigneDeResume[] => {
    const montants = ENVELOPPE.map((c) => ({ libelle: t(c.label), euros: parseAmount(String(s[c.cle])) })).filter((x): x is { libelle: string; euros: number } => typeof x.euros === 'number' && x.euros > 0);
    return [
      { libelle: t('libelle.commun.projet'), valeur: String(s['titre']) || t('libelle.famille.resume.sans-nom') },
      { libelle: t('libelle.famille.champ.gabarit'), valeur: this.foyer.libelle('familleGabarit', String(s['gabarit'])) },
      { libelle: t('libelle.astra.historique.quand'), valeur: periode(String(s['debut']), String(s['fin'])) || t('libelle.famille.projet.sans-dates') },
      { libelle: t('libelle.famille.champ.participants'), valeur: this.foyer.membres().filter((m) => (s['participants'] as string[]).includes(m.id)).map((m) => m.nom).join(', ') || t('libelle.famille.vide.personne') },
      ...(montants.length ? montants.map((m) => ({ libelle: m.libelle, valeur: cents(enCentimes(m.euros)) })) : [{ libelle: t('libelle.famille.projet.enveloppe'), valeur: t('libelle.famille.resume.plus-tard') }]),
    ];
  };
  modifier({ projet: p, participants }: LectureProjet): void {
    this.gestes.ouvrir({
      cle: 'projet', titre: 'libelle.famille.geste.modifier-un-projet', sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.MODIFIER', fixe: { id: p.id }, revision: p.revision, complet: true, champs: this.champs(false), composer: this.composer,
      valeurs: {
        titre: p.titre, gabarit: p.gabarit, description: enTexte(p.description), debut: enTexte(p.debut), fin: enTexte(p.fin), responsableId: enTexte(p.responsableId), enveloppeCycle: enSaisie(p.enveloppeCycleCents),
        enveloppePatrimoine: enSaisie(p.enveloppePatrimoineCents), enveloppeCagnotte: enSaisie(p.enveloppeCagnotteCents), participants: participants.map((x) => x.membreId),
        ...Object.fromEntries(participants.map((x) => ['cagnotte:' + x.membreId, enSaisie(x.cagnotteViseeCents)])),
      },
    });
  }
  /** L'enveloppe seule, sans rouvrir tout le projet : ce qui est déjà réglé, engagé ou réservé se lit à côté. */
  fixerEnveloppe(p: Projet): void {
    const c = p.chiffres;
    const etalementActif = Boolean(p.etalementActif);
    const champsEtalement: Champ[] = etalementActif ? [
      champ('etalementActif', 'case', 'libelle.famille.etalement.activer'),
      champ('etalementPeriodes', 'nombre', 'libelle.famille.etalement.periodes', { requis: true, visible: (s) => s['etalementActif'] === true }),
      champ('etalementDebut', 'texte', 'libelle.famille.etalement.debut', { visible: (s) => s['etalementActif'] === true }),
    ] : [];
    this.gestes.ouvrir({
      cle: 'enveloppe', titre: 'libelle.famille.action.enveloppe', sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.MODIFIER', fixe: { id: p.id }, revision: p.revision,
      champs: [...ENVELOPPE, ...champsEtalement], message: 'libelle.famille.message.enveloppe',
      valeurs: {
        enveloppeCycle: enSaisie(p.enveloppeCycleCents || null), enveloppePatrimoine: enSaisie(p.enveloppePatrimoineCents || null), enveloppeCagnotte: enSaisie(p.enveloppeCagnotteCents || null),
        ...(etalementActif ? {
          etalementActif: Boolean(p.etalement),
          etalementPeriodes: p.etalement ? String(p.etalement.periodes) : '',
          etalementDebut: enTexte(p.etalement?.debut),
        } : {}),
      },
      composer: (entree, saisie) => {
        if (!etalementActif) return entree;
        const { etalementActif: _a, etalementPeriodes: _p, etalementDebut: _d, ...reste } = entree;
        if (saisie['etalementActif'] === true) {
          const periodes = Number(String(saisie['etalementPeriodes'] ?? '').trim());
          const debut = String(saisie['etalementDebut'] ?? '').trim();
          return { ...reste, etalement: { periodes, ...(debut ? { debut } : { debut: null }) } };
        }
        if (p.etalement) return { ...reste, etalement: null };
        return reste;
      },
      resume: () => [
        { libelle: t('libelle.famille.resume.enveloppe-actuelle'), valeur: cents(c.enveloppeCents) },
        ...partsDeLEnveloppe(c).filter((part) => part.montantCents).map((part) => ({ libelle: part.libelle, valeur: cents(part.montantCents) })),
        ...(c.demandeCents ? [{ libelle: t('libelle.famille.resume.demande'), valeur: cents(c.demandeCents), ton: 'attente' as const }] : []),
      ],
    });
  }

  /**
   * Déplacer un projet dans une autre colonne ; l'annonce propose de revenir en arrière. Terminer alors qu'il reste à faire,
   * ou abandonner, se confirme : la fenêtre montre d'abord ce qui reste.
   */
  deplacer(p: Projet, statut: string): void {
    const placer = (vers: string, revision: number, annuler?: (r: Record<string, unknown>) => void) => void this.gestes.faire('CHUB.FAMILLE.PROJETS.STATUER', { id: p.id, statut: vers }, revision, 'libelle.famille.message.projet-deplace', annuler);
    const abandon = statut === 'abandonne';
    if (!abandon && (statut !== 'termine' || !resteAFaire(p))) { placer(statut, p.revision, (r) => placer(p.statut, Number(r['revision']))); return; }
    const titre = abandon ? 'libelle.projets.fiche.abandonner-le-projet' : 'libelle.famille.action.terminer';
    this.gestes.ouvrir({ cle: abandon ? 'abandon' : 'fin', titre, sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.STATUER', fixe: { id: p.id, statut }, revision: p.revision, champs: [], valider: titre, danger: abandon, message: 'libelle.famille.message.projet-deplace', resume: () => this.pointer(p) });
  }
  statuer(p: Projet): void {
    this.gestes.ouvrir({
      cle: 'statut', titre: 'libelle.famille.geste.changer-le-statut', sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.STATUER', fixe: { id: p.id }, revision: p.revision, valeurs: { statut: p.statut }, message: 'libelle.famille.message.projet-deplace', resume: () => this.pointer(p),
      champs: [champ('statut', 'choix', 'libelle.famille.champ.ou-en-est-il', { requis: true, boutons: true, aide: 'libelle.famille.aide.statut-du-projet', choix: () => expliques(depuisListe(this.foyer.liste('familleStatutProjet')).filter((c) => c.valeur === p.statut || p.statutsPossibles.includes(c.valeur))) })],
    });
  }
  /** Ce qui est prêt et ce qui manque, avant de changer le statut. */
  private pointer(p: Projet): LigneDeResume[] {
    const c = p.chiffres, argent = this.foyer.droits().voirBudget;
    const dates = periode(enTexte(p.debut), enTexte(p.fin));
    return [
      { libelle: t('libelle.famille.resume.dates'), valeur: dates || t('libelle.famille.resume.a-choisir'), ton: dates ? 'succes' : 'attente' },
      ...(argent ? [{ libelle: t('libelle.famille.projet.enveloppe'), valeur: c.enveloppeCents ? cents(c.enveloppeCents) : t('libelle.famille.resume.a-fixer'), ton: c.enveloppeCents ? 'succes' as const : 'attente' as const }] : []),
      { libelle: t('libelle.famille.page.taches'), valeur: p.suivi ? t('libelle.famille.projet.etapes-courtes', { faites: p.suivi.faites, total: p.suivi.nombre }) : t('libelle.bpm.act-budget-type.aucune'), ton: p.suivi?.enRetard ? 'danger' : p.suivi?.ouvertes ? 'attente' : 'succes' },
      { libelle: t('libelle.famille.resume.votes'), valeur: c.sujetsOuverts ? t('libelle.famille.projet.votes-ouverts', { nombre: c.sujetsOuverts }) : t('libelle.famille.resume.votes-clos'), ton: c.sujetsOuverts ? 'attente' : 'succes' },
      ...(argent ? [{ libelle: t('libelle.famille.tuile.a-regler-titre'), valeur: c.engageCents ? cents(c.engageCents) : t('libelle.famille.resume.rien'), ton: c.engageCents ? 'attente' as const : 'succes' as const }] : []),
    ];
  }

  /** Le geste d'une action qui se fait sur place ; les autres mènent à une page. */
  gesteDe(p: Projet, action: string): (() => void) | null {
    switch (action) {
      case 'premiere_tache': return () => void this.ajouterTache(p.id);
      case 'enveloppe': return () => this.fixerEnveloppe(p);
      case 'terminer': return () => this.deplacer(p, 'termine');
      default: return null;
    }
  }

  // ---------- lots ----------

  private readonly champsDuLot = [
    champ('nom', 'texte', 'libelle.site.calendar-settings-editor.nom', { requis: true, aide: 'libelle.famille.aide.nom-du-lot' }),
    champ('montant', 'montant', 'libelle.famille.champ.budget-du-lot', { requis: true, aide: 'libelle.famille.aide.budget-du-lot' }),
    champ('categorie', 'texte', 'libelle.object-management.object-management.categorie', { aide: 'libelle.famille.aide.categorie' }),
  ];
  creerLot(p: Projet): void {
    this.gestes.ouvrir({
      cle: 'lot', titre: 'libelle.famille.geste.ajouter-un-lot', sujet: p.titre, demande: 'CHUB.FAMILLE.LOTS.CREER', fixe: { id: p.id }, champs: this.champsDuLot,
      resume: (s) => [...this.argentDe(p), { libelle: t('libelle.famille.resume.pour-ce-lot'), valeur: montantSaisi(s['montant']) || t('libelle.famille.resume.a-choisir'), ton: 'attente' }],
    });
  }
  modifierLot(l: Lot): void {
    const x = l.chiffres;
    this.gestes.ouvrir({
      cle: 'lot', titre: 'libelle.famille.geste.modifier-un-lot', sujet: l.nom, demande: 'CHUB.FAMILLE.LOTS.MODIFIER', fixe: { id: l.id }, revision: l.revision,
      champs: [...this.champsDuLot, champ('statut', 'choix', 'libelle.commun.statut', { requis: true, boutons: true, choix: () => expliques(depuisListe(this.foyer.liste('familleStatutLot'))) })],
      valeurs: { nom: l.nom, categorie: enTexte(l.categorie), montant: enSaisie(x.montantCents), statut: l.statut },
      resume: () => [
        { libelle: t('libelle.famille.champ.budget-du-lot'), valeur: cents(x.montantCents) }, { libelle: t('libelle.patrimoine.situation.regle'), valeur: cents(x.regleCents) }, { libelle: t('libelle.famille.tuile.a-regler-titre'), valeur: cents(x.engageCents) },
        (x.depassementCents ?? 0) > 0 ? { libelle: t('libelle.famille.resume.lot-depasse'), valeur: cents(x.depassementCents), ton: 'danger' } : { libelle: t('libelle.famille.effet.lot-reste'), valeur: cents(x.libreCents), ton: 'succes' },
      ],
    });
  }

  // ---------- programme ----------

  private champsDuJalon(lots: (saisie: Saisie) => readonly Nomme[], { avant = [], modifiee = false }: { avant?: readonly Champ[]; modifiee?: boolean } = {}): Champ[] {
    return [
      ...enEtape('libelle.famille.etape.a-faire', [
        champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true }),
        ...avant,
        champ('type', 'choix', 'libelle.parcours.demarrage.type', { requis: true, boutons: true, choix: () => expliques(depuisListe(this.foyer.liste('familleTypeJalon'))) }),
        champ('note', 'zone', 'libelle.astra.historique.note'),
      ]),
      ...enEtape('libelle.famille.etape.qui-quand', [
        ...(modifiee ? [champ('statut', 'choix', 'libelle.famille.champ.ou-en-est-il', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleStatutJalon')) })] : []),
        champ('responsableId', 'choix', 'libelle.famille.champ.responsable', { vide: 'libelle.famille.vide.personne', choix: this.membres }),
        champ('jour', 'date', 'libelle.famille.champ.jour'),
        champ('heure', 'heure', 'libelle.famille.champ.heure'),
        champ('dureeMinutes', 'nombre', 'libelle.famille.champ.duree'),
        champ('lotId', 'choix', 'libelle.famille.champ.lot', { vide: 'libelle.famille.vide.hors-lot', choix: (s) => depuisNoms(lots(s)), visible: (s) => lots(s).length > 0 }),
      ]),
    ];
  }
  creerJalon(projetId: string, lots: readonly Lot[]): void {
    this.gestes.ouvrir({ cle: 'jalon', titre: 'libelle.famille.geste.ajouter-une-tache', demande: 'CHUB.FAMILLE.JALONS.CREER', fixe: { id: projetId }, champs: this.champsDuJalon(() => lots), valeurs: { type: 'tache' } });
  }
  /** Ajouter une tâche depuis n'importe quelle page : le projet se choisit dans la fenêtre ; `valeurs` la préremplit. */
  async ajouterTache(projetId?: string, valeurs: Saisie = {}): Promise<void> {
    const projets = await projetsOuRefus(this.acces, this.gestes, this.foyer.droits().gerer);
    if (!projets) return;
    const lots = (s: Saisie) => projets.find((p) => p.id === s['id'])?.lots ?? [];
    this.gestes.ouvrir({
      cle: 'jalon', titre: 'libelle.famille.geste.ajouter-une-tache', demande: 'CHUB.FAMILLE.JALONS.CREER', valeurs: { id: projetId ?? projets[0].id, type: 'tache', ...valeurs },
      champs: this.champsDuJalon(lots, { avant: [champ('id', 'choix', 'libelle.commun.projet', { requis: true, choix: () => depuisTitres(projets) })] }),
    });
  }
  /** Une tâche notée d'une ligne : `valeurs` lui donne le statut, la personne, le lot ou le jour du groupe où on l'écrit. */
  noterTache(projetId: string, titre: string, valeurs: Saisie = {}): Promise<boolean> { return this.gestes.faire('CHUB.FAMILLE.JALONS.CREER', { ...valeurs, id: projetId, titre, type: 'tache' }, undefined, 'libelle.famille.message.tache-ajoutee'); }
  modifierJalon(j: Jalon, lots: readonly Nomme[]): void {
    this.gestes.ouvrir({
      cle: 'jalon', titre: 'libelle.famille.geste.modifier-le-programme', sujet: j.titre, demande: 'CHUB.FAMILLE.JALONS.MODIFIER', fixe: { id: j.id }, revision: j.revision, champs: this.champsDuJalon(() => lots, { modifiee: true }), resume: () => this.pointDeLaTache(j),
      valeurs: { titre: j.titre, type: j.type, statut: j.statut, jour: enTexte(j.jour), heure: enTexte(j.heure), dureeMinutes: enTexte(j.dureeMinutes), responsableId: enTexte(j.responsableId), lotId: enTexte(j.lotId), note: enTexte(j.note) },
    });
  }
  /** D'où vient une tâche et ce qu'elle coûte, à côté de ce qu'on modifie. */
  private pointDeLaTache(j: Jalon): LigneDeResume[] {
    const lot = j.lotChiffres;
    return [
      { libelle: t('libelle.famille.resume.echeance'), valeur: j.jour ? shortDate(j.jour) : t('libelle.famille.programme.sans-date'), ton: j.echeance === 'retard' ? 'danger' : undefined },
      { libelle: t('libelle.famille.resume.d-ou-vient'), valeur: t(j.optionId ? 'libelle.famille.resume.d-un-vote' : 'libelle.famille.resume.d-une-idee') },
      ...(j.coutCents ? [{ libelle: t('libelle.commun.prevu-2'), valeur: cents(j.coutCents) }] : []),
      ...(lot ? [{ libelle: t('libelle.calendrier.taches.engage'), valeur: cents(lot.engageCents) }, { libelle: t('libelle.patrimoine.situation.regle'), valeur: cents(lot.regleCents) }] : []),
    ];
  }
  /** Faire avancer une tâche. « C'est fait » se reprend depuis l'annonce : la tâche retrouve son statut d'avant. */
  avancerJalon(j: { id: string; revision: number; statut: string }, statut: string): void {
    const placer = (vers: string, revision: number, message?: string, annuler?: (r: Record<string, unknown>) => void) => void this.gestes.faire('CHUB.FAMILLE.JALONS.MODIFIER', { id: j.id, statut: vers }, revision, message, annuler);
    if (statut === 'fait') placer(statut, j.revision, 'libelle.famille.message.tache-faite', (r) => placer(j.statut, Number(r['revision'])));
    else placer(statut, j.revision);
  }
  /** Confier une tâche que personne ne prend ; « Annuler » la rend libre. */
  confier(j: { id: string; revision: number }, responsableId: string | null): void {
    void this.gestes.faire('CHUB.FAMILLE.JALONS.MODIFIER', { id: j.id, responsableId }, j.revision, responsableId ? 'libelle.famille.message.tache-confiee' : undefined, responsableId ? (r) => this.confier({ id: j.id, revision: Number(r['revision']) }, null) : undefined);
  }

  // ---------- dépassements ----------

  /** Demander plus que l'enveloppe : la fenêtre redit où on en est et qui répondra. */
  demanderDepassement(p: Projet): void {
    this.gestes.ouvrir({
      cle: 'depassement', titre: 'libelle.famille.geste.demander-un-depassement', sujet: p.titre, demande: 'CHUB.FAMILLE.DEPASSEMENTS.DEMANDER', fixe: { id: p.id }, valider: 'libelle.projets.suivi.envoyer-la-demande', message: 'libelle.famille.message.demande-envoyee',
      champs: [champ('montant', 'montant', 'libelle.famille.champ.combien-en-plus', { requis: true }), champ('motif', 'zone', 'libelle.quotidien.indicateurs.pourquoi', { requis: true, aide: 'libelle.famille.aide.motif-du-depassement' })],
      resume: (s) => [
        ...this.argentDe(p),
        { libelle: t('libelle.famille.resume.demande-en-plus'), valeur: montantSaisi(s['montant']) || t('libelle.famille.resume.a-choisir'), ton: 'attente' },
        { libelle: t('libelle.famille.resume.qui-repond'), valeur: this.foyer.membres().filter((m) => PARENTS.includes(m.role)).map((m) => m.nom).join(', ') },
      ],
    });
  }
  deciderDepassement(d: Depassement, accorde: boolean, p: Projet): void {
    this.gestes.ouvrir({
      cle: 'arbitrage', titre: accorde ? 'libelle.famille.geste.accorder-le-depassement' : 'libelle.famille.geste.refuser-le-depassement', sujet: d.motif, demande: 'CHUB.FAMILLE.DEPASSEMENTS.DECIDER', fixe: { id: d.id, accorde }, revision: d.revision, complet: true,
      valider: accorde ? 'libelle.famille.action.accorder' : 'libelle.famille.action.refuser', danger: !accorde, champs: [champ('reponse', 'zone', 'libelle.famille.champ.reponse', { aide: 'libelle.famille.aide.reponse-au-depassement' })],
      resume: () => [
        { libelle: t('libelle.famille.resume.demande-par'), valeur: d.demandeur ?? '' }, { libelle: t('libelle.commun.montant'), valeur: cents(d.montantCents), ton: 'attente' }, ...this.argentDe(p),
        { libelle: t('libelle.famille.projet.depassements'), valeur: t(accorde ? 'libelle.famille.resume.accord-effet' : 'libelle.famille.resume.refus-effet') },
      ],
    });
  }
  /** L'enveloppe et ce qui reste à répartir, pour qui voit le budget complet. */
  private argentDe(p: Projet): LigneDeResume[] {
    if (!this.foyer.droits().voirBudget) return [];
    const c = p.chiffres;
    return [
      { libelle: t('libelle.famille.resume.enveloppe-actuelle'), valeur: cents(c.enveloppeCents) },
      (c.depassementCents ?? 0) > 0 ? { libelle: t('libelle.famille.projet.depasse'), valeur: cents(c.depassementCents), ton: 'danger' } : { libelle: t('libelle.bpm.funding-dialogs.disponible-a-repartir'), valeur: cents(c.disponibleCents), ton: 'succes' },
    ];
  }
}

/** Terminer un projet mérite un dernier regard s'il reste une tâche, un vote ou un paiement. */
const resteAFaire = (p: Projet): boolean => !!(p.suivi?.ouvertes || p.chiffres.sujetsOuverts || p.chiffres.engageCents);

/** Les projets où la personne peut ajouter une tâche ou un vote ; sans aucun, un message le dit. */
export async function projetsOuRefus(acces: FamilleAcces, gestes: FamilleGestes, parent: boolean): Promise<ProjetOuvert[] | null> {
  try {
    const projets = (await acces.lire('CHUB.FAMILLE.JALONS.LISTER')).projets.filter((p) => parent || p.participe);
    if (projets.length) return projets;
    gestes.annoncer(texteDuSite('libelle.famille.message.sans-projet'), true);
  } catch (erreur) {
    gestes.annoncer(traduireErreurTampon(erreur).messageUtilisateur, true);
  }
  return null;
}
