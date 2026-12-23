import { Injectable, inject } from '@angular/core';
import { texteDuSite } from '../../../core/textes';
import { FamilleFoyer } from '../famille-foyer';
import type { Champ } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import type { Depassement, Jalon, LectureProjet, Lot, Projet } from '../famille-modeles';
import { champ, depuisListe, depuisNoms, detacher, enSaisie, enTexte } from './champs';

/** Un projet du foyer : son enveloppe, ses participants, ses lots, son programme et ses dépassements. */
@Injectable({ providedIn: 'root' })
export class GestesProjets {
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);
  private readonly membres = () => depuisNoms(this.foyer.membres());

  private champs(creation: boolean): Champ[] {
    return [
      champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true }),
      champ('gabarit', 'choix', 'libelle.famille.champ.gabarit', { requis: true, choix: () => depuisListe(this.foyer.liste('familleGabarit')) }),
      ...(creation ? [champ('statut', 'choix', 'libelle.commun.statut', { requis: true, choix: () => depuisListe(this.foyer.liste('familleStatutProjet'), ['termine', 'abandonne']) })] : []),
      champ('description', 'zone', 'libelle.bpm.project-editors.description'),
      champ('debut', 'date', 'libelle.commun.debut'),
      champ('fin', 'date', 'libelle.site.mini-calendar.fin'),
      champ('responsableId', 'choix', 'libelle.famille.champ.responsable', { vide: creation ? 'libelle.famille.vide.moi' : undefined, requis: !creation, choix: this.membres }),
      champ('enveloppeCycle', 'montant', 'libelle.famille.champ.enveloppe-cycle', { aide: 'libelle.famille.aide.enveloppe-cycle' }),
      champ('enveloppePatrimoine', 'montant', 'libelle.famille.champ.enveloppe-patrimoine', { aide: 'libelle.famille.aide.enveloppe-patrimoine' }),
      champ('enveloppeCagnotte', 'montant', 'libelle.famille.champ.enveloppe-cagnotte', { aide: 'libelle.famille.aide.enveloppe-cagnotte' }),
      champ('participants', 'plusieurs', 'libelle.famille.champ.participants', { requis: true, choix: this.membres }),
      ...this.foyer.membres().map((m) => champ('cagnotte:' + m.id, 'montant', 'libelle.famille.champ.cagnotte-visee', { intitule: texteDuSite('libelle.famille.champ.cagnotte-visee', { nom: m.nom }), aide: 'libelle.famille.aide.cagnotte-visee', visible: (s) => !!s['enveloppeCagnotte'] && (s['participants'] as string[]).includes(m.id) })),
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
  statuer(p: Projet): void {
    this.gestes.ouvrir({
      cle: 'statut', titre: 'libelle.famille.geste.changer-le-statut', sujet: p.titre, demande: 'CHUB.FAMILLE.PROJETS.STATUER', fixe: { id: p.id }, revision: p.revision, valeurs: { statut: p.statut },
      champs: [champ('statut', 'choix', 'libelle.commun.statut', { requis: true, aide: 'libelle.famille.aide.statut-du-projet', choix: () => depuisListe(this.foyer.liste('familleStatutProjet')) })],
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

  private champsDuJalon(lots: readonly Lot[]): Champ[] {
    return [
      champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true }),
      champ('type', 'choix', 'libelle.parcours.demarrage.type', { requis: true, choix: () => depuisListe(this.foyer.liste('familleTypeJalon')) }),
      champ('jour', 'date', 'libelle.famille.champ.jour'),
      champ('heure', 'heure', 'libelle.famille.champ.heure'),
      champ('dureeMinutes', 'nombre', 'libelle.famille.champ.duree'),
      champ('responsableId', 'choix', 'libelle.famille.champ.responsable', { vide: 'libelle.famille.vide.personne', choix: this.membres }),
      champ('lotId', 'choix', 'libelle.famille.champ.lot', { vide: 'libelle.famille.vide.hors-lot', choix: () => depuisNoms(lots) }),
      champ('note', 'zone', 'libelle.astra.historique.note'),
    ];
  }
  creerJalon(projetId: string, lots: readonly Lot[]): void {
    this.gestes.ouvrir({ cle: 'jalon', titre: 'libelle.famille.geste.ajouter-au-programme', demande: 'CHUB.FAMILLE.JALONS.CREER', fixe: { id: projetId }, champs: this.champsDuJalon(lots), valeurs: { type: 'tache' } });
  }
  modifierJalon(j: Jalon, lots: readonly Lot[]): void {
    this.gestes.ouvrir({
      cle: 'jalon', titre: 'libelle.famille.geste.modifier-le-programme', sujet: j.titre, demande: 'CHUB.FAMILLE.JALONS.MODIFIER', fixe: { id: j.id }, revision: j.revision, champs: this.champsDuJalon(lots),
      valeurs: { titre: j.titre, type: j.type, jour: enTexte(j.jour), heure: enTexte(j.heure), dureeMinutes: enTexte(j.dureeMinutes), responsableId: enTexte(j.responsableId), lotId: enTexte(j.lotId), note: enTexte(j.note) },
    });
  }
  avancerJalon(j: { id: string; revision: number }, statut: string): void { void this.gestes.faire('CHUB.FAMILLE.JALONS.MODIFIER', { id: j.id, statut }, j.revision); }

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
