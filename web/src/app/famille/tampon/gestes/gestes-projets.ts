import { Injectable, inject } from '@angular/core';
import { traduireErreurTampon } from '../../../platform/tampon';
import { texteDuSite } from '../../../core/textes';
import { FamilleAcces } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import type { Champ, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import type { Depassement, Jalon, LectureProjet, Lot, Nomme, Projet, ProjetOuvert } from '../famille-modeles';
import { champ, depuisListe, depuisNoms, depuisTitres, depuisVisages, detacher, enEtape, enSaisie, enTexte } from './champs';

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
        champ('gabarit', 'choix', 'libelle.famille.champ.gabarit', { requis: true, choix: () => depuisListe(this.foyer.liste('familleGabarit')) }),
        ...(creation ? [champ('statut', 'choix', 'libelle.commun.statut', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleStatutProjet'), ['termine', 'abandonne']) })] : []),
        champ('description', 'zone', 'libelle.bpm.project-editors.description'),
      ]),
      ...enEtape('libelle.famille.etape.quand-avec-qui', [
        champ('debut', 'date', 'libelle.commun.debut'),
        champ('fin', 'date', 'libelle.site.mini-calendar.fin'),
        champ('responsableId', 'choix', 'libelle.famille.champ.responsable', { vide: creation ? 'libelle.famille.vide.moi' : undefined, requis: !creation, choix: this.membres }),
        champ('participants', 'plusieurs', 'libelle.famille.champ.participants', { requis: true, choix: this.membres }),
      ]),
      ...enEtape('libelle.site.project-detail.le-budget-du-projet', [
        champ('enveloppeCycle', 'montant', 'libelle.famille.champ.enveloppe-cycle', { aide: 'libelle.famille.aide.enveloppe-cycle' }),
        champ('enveloppePatrimoine', 'montant', 'libelle.famille.champ.enveloppe-patrimoine', { aide: 'libelle.famille.aide.enveloppe-patrimoine' }),
        champ('enveloppeCagnotte', 'montant', 'libelle.famille.champ.enveloppe-cagnotte', { aide: 'libelle.famille.aide.enveloppe-cagnotte' }),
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

  creer(apres: (projetId: string) => void): void {
    this.gestes.ouvrir({
      cle: 'projet', titre: 'libelle.famille.geste.creer-un-projet', demande: 'CHUB.FAMILLE.PROJETS.CREER', champs: this.champs(true), composer: this.composer,
      valeurs: { gabarit: 'voyage', statut: 'ideation', participants: this.foyer.membres().map((m) => m.id) }, apres: (r) => apres(String(r['projetId'])),
    });
  }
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
  /** Déplacer un projet dans une autre colonne, ou l'abandonner. Un abandon se confirme : il libère le reste de l'enveloppe. */
  deplacer(p: Projet, statut: string): void {
    if (statut !== 'abandonne') { void this.gestes.faire('CHUB.FAMILLE.PROJETS.STATUER', { id: p.id, statut }, p.revision, 'libelle.famille.message.projet-deplace'); return; }
    this.gestes.ouvrir({
      cle: 'abandon', titre: 'libelle.projets.fiche.abandonner-le-projet', sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.STATUER', fixe: { id: p.id, statut }, revision: p.revision, champs: [], valider: 'libelle.projets.fiche.abandonner-le-projet', danger: true,
    });
  }
  statuer(p: Projet): void {
    this.gestes.ouvrir({
      cle: 'statut', titre: 'libelle.famille.geste.changer-le-statut', sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.STATUER', fixe: { id: p.id }, revision: p.revision, valeurs: { statut: p.statut },
      champs: [champ('statut', 'choix', 'libelle.commun.statut', { requis: true, aide: 'libelle.famille.aide.statut-du-projet', boutons: true, choix: () => depuisListe(this.foyer.liste('familleStatutProjet')).filter((c) => c.valeur === p.statut || p.statutsPossibles.includes(c.valeur)) })],
    });
  }

  // ---------- lots ----------

  private readonly champsDuLot = [
    champ('nom', 'texte', 'libelle.site.calendar-settings-editor.nom', { requis: true }),
    champ('categorie', 'texte', 'libelle.object-management.object-management.categorie', { aide: 'libelle.famille.aide.categorie' }),
    champ('montant', 'montant', 'libelle.famille.champ.budget-du-lot', { requis: true }),
  ];
  creerLot(projetId: string): void {
    this.gestes.ouvrir({ cle: 'lot', titre: 'libelle.famille.geste.ajouter-un-lot', demande: 'CHUB.FAMILLE.LOTS.CREER', fixe: { id: projetId }, champs: this.champsDuLot });
  }
  modifierLot(l: Lot): void {
    this.gestes.ouvrir({
      cle: 'lot', titre: 'libelle.famille.geste.modifier-un-lot', sujet: l.nom, demande: 'CHUB.FAMILLE.LOTS.MODIFIER', fixe: { id: l.id }, revision: l.revision,
      champs: [...this.champsDuLot, champ('statut', 'choix', 'libelle.commun.statut', { requis: true, choix: () => depuisListe(this.foyer.liste('familleStatutLot')) })],
      valeurs: { nom: l.nom, categorie: enTexte(l.categorie), montant: enSaisie(l.chiffres.montantCents), statut: l.statut },
    });
  }

  // ---------- programme ----------

  private champsDuJalon(lots: (saisie: Saisie) => readonly Nomme[], avant: readonly Champ[] = []): Champ[] {
    return [
      ...enEtape('libelle.famille.etape.a-faire', [
        champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true }),
        ...avant,
        champ('type', 'choix', 'libelle.parcours.demarrage.type', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleTypeJalon')) }),
        champ('note', 'zone', 'libelle.astra.historique.note'),
      ]),
      ...enEtape('libelle.famille.etape.qui-quand', [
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
      champs: this.champsDuJalon(lots, [champ('id', 'choix', 'libelle.commun.projet', { requis: true, choix: () => depuisTitres(projets) })]),
    });
  }
  /** Une tâche notée d'une ligne : elle arrive dans « À faire », le reste se complète ensuite. */
  noterTache(projetId: string, titre: string): Promise<boolean> { return this.gestes.faire('CHUB.FAMILLE.JALONS.CREER', { id: projetId, titre, type: 'tache' }, undefined, 'libelle.famille.message.tache-ajoutee'); }
  modifierJalon(j: Jalon, lots: readonly Nomme[]): void {
    this.gestes.ouvrir({
      cle: 'jalon', titre: 'libelle.famille.geste.modifier-le-programme', sujet: j.titre, demande: 'CHUB.FAMILLE.JALONS.MODIFIER', fixe: { id: j.id }, revision: j.revision, champs: this.champsDuJalon(() => lots),
      valeurs: { titre: j.titre, type: j.type, jour: enTexte(j.jour), heure: enTexte(j.heure), dureeMinutes: enTexte(j.dureeMinutes), responsableId: enTexte(j.responsableId), lotId: enTexte(j.lotId), note: enTexte(j.note) },
    });
  }
  /** Faire avancer une tâche. « C'est fait » se reprend depuis l'annonce : la tâche retrouve son statut d'avant. */
  avancerJalon(j: { id: string; revision: number; statut: string }, statut: string): void {
    const placer = (vers: string, revision: number, message?: string, annuler?: (r: Record<string, unknown>) => void) => void this.gestes.faire('CHUB.FAMILLE.JALONS.MODIFIER', { id: j.id, statut: vers }, revision, message, annuler);
    if (statut === 'fait') placer(statut, j.revision, 'libelle.famille.message.tache-faite', (r) => placer(j.statut, Number(r['revision'])));
    else placer(statut, j.revision);
  }

  // ---------- dépassements ----------

  demanderDepassement(projetId: string): void {
    this.gestes.ouvrir({
      cle: 'depassement', titre: 'libelle.famille.geste.demander-un-depassement', demande: 'CHUB.FAMILLE.DEPASSEMENTS.DEMANDER', fixe: { id: projetId }, valider: 'libelle.projets.suivi.envoyer-la-demande', message: 'libelle.famille.message.demande-envoyee',
      champs: [champ('montant', 'montant', 'libelle.commun.montant', { requis: true }), champ('motif', 'zone', 'libelle.quotidien.indicateurs.pourquoi', { requis: true })],
    });
  }
  deciderDepassement(d: Depassement, accorde: boolean): void {
    this.gestes.ouvrir({
      cle: 'arbitrage', titre: accorde ? 'libelle.famille.geste.accorder-le-depassement' : 'libelle.famille.geste.refuser-le-depassement', sujet: d.motif, demande: 'CHUB.FAMILLE.DEPASSEMENTS.DECIDER', fixe: { id: d.id, accorde }, revision: d.revision, complet: true,
      valider: accorde ? 'libelle.famille.action.accorder' : 'libelle.famille.action.refuser', danger: !accorde, champs: [champ('reponse', 'zone', 'libelle.famille.champ.reponse')],
    });
  }
}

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
