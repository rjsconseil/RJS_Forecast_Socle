import { Injectable, inject } from '@angular/core';
import { FamilleAcces } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import { effetsDeLaDecision } from '../famille-effets';
import type { Champ, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import type { Choix, Nomme, Option, Sujet } from '../famille-modeles';
import { champ, depuisListe, depuisNoms, depuisTitres, enEtape, enSaisie, enTexte } from './champs';
import { projetsOuRefus } from './gestes-projets';

/** Les décisions d'un projet : ouvrir un vote, proposer, donner son avis, voter, relancer et décider. */
@Injectable({ providedIn: 'root' })
export class GestesDecisions {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);

  private champsDuSujet(lots: (saisie: Saisie) => readonly Nomme[], avant: readonly Champ[] = []): Champ[] {
    return [
      ...enEtape('libelle.famille.etape.question', [
        ...avant,
        champ('titre', 'texte', 'libelle.famille.champ.question', { requis: true }),
        champ('description', 'zone', 'libelle.bpm.project-editors.description'),
      ]),
      ...enEtape('libelle.famille.etape.comment-voter', [
        champ('mode', 'choix', 'libelle.famille.champ.mode', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleMode')) }),
        champ('secret', 'case', 'libelle.famille.champ.secret', { aide: 'libelle.famille.aide.secret' }),
        champ('consultatif', 'case', 'libelle.famille.champ.consultatif', { aide: 'libelle.famille.aide.consultatif' }),
      ]),
      ...enEtape('libelle.famille.etape.delai', [
        champ('dateLimite', 'date', 'libelle.famille.champ.date-limite'),
        champ('quorum', 'nombre', 'libelle.famille.champ.quorum', { aide: 'libelle.famille.aide.quorum' }),
        champ('lotId', 'choix', 'libelle.famille.champ.lot-du-vote', { vide: 'libelle.famille.vide.nouveau-lot', aide: 'libelle.famille.aide.lot-du-vote', choix: (s) => depuisNoms(lots(s)) }),
      ]),
    ];
  }
  ouvrirSujet(projetId: string, lots: readonly Nomme[]): void {
    this.gestes.ouvrir({ cle: 'sujet', titre: 'libelle.famille.geste.ouvrir-un-vote', demande: 'CHUB.FAMILLE.SUJETS.CREER', fixe: { id: projetId }, champs: this.champsDuSujet(() => lots), valeurs: { mode: 'unique' } });
  }
  /** Ouvrir un vote depuis n'importe quelle page : le projet se choisit dans la fenêtre. */
  async ouvrirVote(): Promise<void> {
    const projets = await projetsOuRefus(this.acces, this.gestes, this.foyer.droits().gerer);
    if (!projets) return;
    const lots = (s: Saisie) => projets.find((p) => p.id === s['id'])?.lots ?? [];
    this.gestes.ouvrir({
      cle: 'sujet', titre: 'libelle.famille.geste.ouvrir-un-vote', demande: 'CHUB.FAMILLE.SUJETS.CREER', valeurs: { id: projets[0].id, mode: 'unique' },
      champs: this.champsDuSujet(lots, [champ('id', 'choix', 'libelle.commun.projet', { requis: true, choix: () => depuisTitres(projets) })]),
    });
  }
  modifierSujet(s: Sujet, lots: readonly Nomme[]): void {
    this.gestes.ouvrir({
      cle: 'sujet', titre: 'libelle.famille.geste.modifier-un-vote', sujet: s.titre, demande: 'CHUB.FAMILLE.SUJETS.MODIFIER', fixe: { id: s.id }, revision: s.revision, champs: this.champsDuSujet(() => lots),
      valeurs: { titre: s.titre, description: enTexte(s.description), mode: s.mode, dateLimite: enTexte(s.dateLimite), quorum: String(s.quorum), lotId: enTexte(s.lotId), secret: s.secret, consultatif: s.consultatif },
    });
  }
  annulerSujet(s: Sujet): void {
    this.gestes.ouvrir({
      cle: 'annuler-sujet', titre: 'libelle.famille.geste.annuler-un-vote', sujet: s.titre, demande: 'CHUB.FAMILLE.SUJETS.MODIFIER', fixe: { id: s.id, statut: 'annule' }, revision: s.revision, champs: [],
      valider: 'libelle.famille.action.annuler-le-vote', danger: true,
    });
  }
  relancer(s: Sujet): void { void this.gestes.faire('CHUB.FAMILLE.SUJETS.RELANCER', { id: s.id }, s.revision, 'libelle.famille.message.relance'); }

  private readonly champsDeLOption = [
    ...enEtape('libelle.famille.etape.proposition', [
      champ('titre', 'texte', 'libelle.famille.champ.proposition', { requis: true }),
      champ('cout', 'montant', 'libelle.famille.champ.cout', { aide: 'libelle.famille.aide.cout' }),
      champ('description', 'zone', 'libelle.bpm.project-editors.description'),
    ]),
    ...enEtape('libelle.famille.etape.pour-contre', [
      champ('avantages', 'zone', 'libelle.famille.champ.avantages'),
      champ('inconvenients', 'zone', 'libelle.famille.champ.inconvenients'),
    ]),
    ...enEtape('libelle.famille.etape.details', [
      champ('jour', 'date', 'libelle.famille.champ.jour'),
      champ('heure', 'heure', 'libelle.famille.champ.heure'),
      champ('dureeMinutes', 'nombre', 'libelle.famille.champ.duree'),
      champ('etiquettes', 'texte', 'libelle.famille.champ.etiquettes', { aide: 'libelle.famille.aide.etiquettes' }),
      champ('lien', 'texte', 'libelle.famille.champ.lien', { aide: 'libelle.famille.aide.lien' }),
    ]),
  ];
  proposer(s: Sujet, contre?: Option): void {
    this.gestes.ouvrir({
      cle: 'option', titre: contre ? 'libelle.famille.geste.contre-proposer' : 'libelle.famille.geste.proposer-une-option', sujet: contre?.titre ?? s.titre, demande: 'CHUB.FAMILLE.OPTIONS.PROPOSER',
      fixe: { id: s.id, ...(contre ? { contrePropositionDeId: contre.id } : {}) }, champs: this.champsDeLOption, valider: 'libelle.famille.action.proposer',
    });
  }
  modifierOption(o: Option): void {
    this.gestes.ouvrir({
      cle: 'option', titre: 'libelle.famille.geste.modifier-une-option', sujet: o.titre, demande: 'CHUB.FAMILLE.OPTIONS.MODIFIER', fixe: { id: o.id }, revision: o.revision, champs: this.champsDeLOption,
      valeurs: {
        titre: o.titre, description: enTexte(o.description), cout: enSaisie(o.coutCents), lien: enTexte(o.lien), jour: enTexte(o.jour), heure: enTexte(o.heure), dureeMinutes: enTexte(o.dureeMinutes),
        etiquettes: enTexte(o.etiquettes), avantages: enTexte(o.avantages), inconvenients: enTexte(o.inconvenients),
      },
    });
  }
  retirerOption(o: Option): void { void this.gestes.faire('CHUB.FAMILLE.OPTIONS.MODIFIER', { id: o.id, statut: o.statut === 'ecartee' ? 'proposee' : 'ecartee' }, o.revision); }

  /** Un avis court part au clic ; un veto ou une réserve ouvre la fenêtre pour dire pourquoi. */
  donnerAvis(o: Option, position: string): void {
    if (position === 'veto_motive' || position === 'reserve') this.commenter(o, position);
    else void this.gestes.faire('CHUB.FAMILLE.AVIS.DONNER', { id: o.id, position }, undefined, 'libelle.famille.message.avis-donne');
  }
  reagir(o: Option, reaction: string): void { void this.gestes.faire('CHUB.FAMILLE.AVIS.DONNER', { id: o.id, reaction }, undefined, 'libelle.famille.message.avis-donne'); }
  commenter(o: Option, position?: string): void {
    const mien = o.avis.find((a) => a.moi);
    this.gestes.ouvrir({
      cle: 'avis', titre: 'libelle.famille.geste.donner-mon-avis', sujet: o.titre, demande: 'CHUB.FAMILLE.AVIS.DONNER', fixe: { id: o.id }, message: 'libelle.famille.message.avis-donne',
      champs: [
        champ('position', 'choix', 'libelle.famille.champ.position', { vide: 'libelle.famille.vide.sans-position', choix: () => depuisListe(this.foyer.liste('famillePosition')) }),
        champ('commentaire', 'zone', 'libelle.famille.champ.pourquoi', { requis: true }),
      ],
      valeurs: { position: position ?? enTexte(mien?.position), commentaire: enTexte(mien?.commentaire) },
      composer: ({ position: choisie, ...reste }) => ({ ...reste, ...(choisie ? { position: choisie } : {}) }),
    });
  }

  voter(s: Sujet, choix: readonly Choix[]): Promise<boolean> { return this.gestes.faire('CHUB.FAMILLE.VOTES.EXPRIMER', { id: s.id, choix }, undefined, 'libelle.famille.message.vote-enregistre'); }

  /** Décider : l'option retenue devient un lot budgété et une étape du programme ; l'effet sur l'enveloppe se lit avant. */
  clore(s: Sujet): void {
    const enLice = s.options.filter((o) => o.statut !== 'ecartee');
    this.gestes.ouvrir({
      cle: 'decision', titre: 'libelle.famille.geste.prendre-la-decision', sujet: s.titre, demande: 'CHUB.FAMILLE.SUJETS.CLORE', fixe: { id: s.id }, revision: s.revision, complet: true, valider: 'libelle.famille.action.valider-la-decision', message: 'libelle.famille.message.decision-prise',
      champs: [
        champ('optionIds', 'plusieurs', 'libelle.famille.champ.options-retenues', { requis: true, aide: s.cache ? 'libelle.famille.aide.vote-secret' : 'libelle.famille.aide.options-retenues', choix: () => depuisTitres(enLice) }),
        champ('depassement', 'montant', 'libelle.famille.champ.depassement-accorde', { aide: 'libelle.famille.aide.depassement-accorde' }),
        ...(s.quorumAtteint ? [] : [champ('forcer', 'case', 'libelle.famille.champ.forcer', { aide: 'libelle.famille.aide.forcer' })]),
        champ('conclusion', 'zone', 'libelle.famille.champ.conclusion'),
      ],
      valeurs: { optionIds: s.gagnantId && !s.exAequo ? [s.gagnantId] : [] },
      apercu: { demande: 'CHUB.FAMILLE.SUJETS.APERCEVOIR', projeter: effetsDeLaDecision },
    });
  }
}
